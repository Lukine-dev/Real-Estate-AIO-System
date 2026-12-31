import type {
  ClientListQuery,
  ClientWithPropertiesDto,
  ConvertInquiryInput,
  CreateClientInput,
  InquiryListQuery,
  PublicWebhookInquiryInput,
  QuickAssignClientInput,
  UpdateClientInput,
  UpdateViewingInquiryInput,
} from '@real-estate/shared';
import { BadRequestError, NotFoundError } from '../../common/errors.js';
import { createSupabaseUserClient, supabaseAdmin } from '../../config/supabase.js';
import { decryptField, encryptField } from '../../lib/crypto.js';
import type { AuthContext } from '../../types/express.d.ts';
import { handleInboundLeadPipeline } from '../automations/automations.service.js';
import { ClientsRepository, type ViewingInquiryWithProperty } from './clients.repository.js';

export class ClientsService {
  constructor(private readonly repo = new ClientsRepository()) {}

  private decryptClient(row: ClientWithPropertiesDto): ClientWithPropertiesDto {
    return {
      ...row,
      phone: decryptField(row.phone),
      notes: decryptField(row.notes),
    };
  }

  private decryptInquiry(row: ViewingInquiryWithProperty): ViewingInquiryWithProperty {
    return {
      ...row,
      phone: decryptField(row.phone),
      message: decryptField(row.message) ?? row.message,
    };
  }

  async listClients(auth: AuthContext, query: ClientListQuery) {
    const client = createSupabaseUserClient(auth.accessToken);
    const result = await this.repo.listClients(client, auth.organizationId, query);
    return {
      items: result.items.map((item) => this.decryptClient(item)),
      total: result.total,
    };
  }

  async getClientById(auth: AuthContext, clientId: string) {
    const client = createSupabaseUserClient(auth.accessToken);
    const row = await this.repo.findClientById(client, auth.organizationId, clientId);
    return this.decryptClient(row);
  }

  async createClient(auth: AuthContext, input: CreateClientInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    const encrypted: CreateClientInput = {
      ...input,
      phone: input.phone !== undefined ? encryptField(input.phone) : undefined,
      notes: input.notes !== undefined ? encryptField(input.notes) : undefined,
    };
    const created = await this.repo.createClient(client, auth.organizationId, encrypted);
    return this.decryptClient(created);
  }

  async updateClient(auth: AuthContext, clientId: string, input: UpdateClientInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    const encrypted: UpdateClientInput = {
      ...input,
      ...(input.phone !== undefined ? { phone: encryptField(input.phone) } : {}),
      ...(input.notes !== undefined ? { notes: encryptField(input.notes) } : {}),
    };
    const updated = await this.repo.updateClient(
      client,
      auth.organizationId,
      clientId,
      encrypted,
    );
    return this.decryptClient(updated);
  }

  async deleteClient(auth: AuthContext, clientId: string) {
    const client = createSupabaseUserClient(auth.accessToken);
    await this.repo.findClientById(client, auth.organizationId, clientId);
    return this.repo.deleteClient(supabaseAdmin, auth.organizationId, clientId);
  }

  async quickAssign(auth: AuthContext, input: QuickAssignClientInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    const result = await this.repo.quickAssignClient(client, auth.organizationId, input);
    return {
      lease: result.lease,
      client: this.decryptClient(result.client),
    };
  }

  async listInquiries(auth: AuthContext, query: InquiryListQuery) {
    const client = createSupabaseUserClient(auth.accessToken);
    const result = await this.repo.listInquiries(client, auth.organizationId, query);
    return {
      items: result.items.map((item) => this.decryptInquiry(item)),
      total: result.total,
    };
  }

  async updateInquiry(
    auth: AuthContext,
    inquiryId: string,
    input: UpdateViewingInquiryInput,
  ) {
    const client = createSupabaseUserClient(auth.accessToken);
    const updated = await this.repo.updateInquiryStatus(
      client,
      auth.organizationId,
      inquiryId,
      input.status,
    );
    return this.decryptInquiry(updated);
  }

  async convertInquiryToClient(
    auth: AuthContext,
    inquiryId: string,
    input: ConvertInquiryInput,
  ) {
    const client = createSupabaseUserClient(auth.accessToken);
    const inquiry = await this.repo.findInquiryById(
      client,
      auth.organizationId,
      inquiryId,
    );
    const decryptedInquiry = this.decryptInquiry(inquiry);

    const propertyTitle = decryptedInquiry.properties?.title ?? 'Property';
    const conversionNote = `Converted from inquiry (${propertyTitle}): ${decryptedInquiry.message}`;

    const createdClient = await this.repo.createClient(client, auth.organizationId, {
      full_name: decryptedInquiry.name,
      email: decryptedInquiry.email,
      phone: decryptedInquiry.phone ? encryptField(decryptedInquiry.phone) : null,
      client_type: input.client_type,
      assigned_agent_id: input.assigned_agent_id ?? auth.userId,
      notes: encryptField(conversionNote),
    });

    const updatedInquiry = await this.repo.updateInquiryStatus(
      client,
      auth.organizationId,
      inquiryId,
      'scheduled',
    );

    return {
      client: this.decryptClient(createdClient),
      inquiry: this.decryptInquiry(updatedInquiry),
      property_id: decryptedInquiry.property_id,
    };
  }

  async deleteInquiry(auth: AuthContext, inquiryId: string) {
    const client = createSupabaseUserClient(auth.accessToken);
    await this.repo.findInquiryById(client, auth.organizationId, inquiryId);
    await this.repo.deleteInquiry(supabaseAdmin, auth.organizationId, inquiryId);
  }

  async getClientMessages(auth: AuthContext, clientId: string) {
    const client = createSupabaseUserClient(auth.accessToken);
    await this.repo.findClientById(client, auth.organizationId, clientId);

    const [logsRes, enrollmentsRes] = await Promise.all([
      client
        .from('message_logs')
        .select('*')
        .eq('organization_id', auth.organizationId)
        .eq('client_id', clientId)
        .order('created_at', { ascending: false })
        .limit(50),
      client
        .from('sequence_enrollments')
        .select('*, automation_sequences(id, name)')
        .eq('organization_id', auth.organizationId)
        .eq('client_id', clientId)
        .order('created_at', { ascending: false }),
    ]);

    return {
      messages: logsRes.data ?? [],
      enrollments: enrollmentsRes.data ?? [],
    };
  }

  async ingestPublicOrWebhookInquiry(input: PublicWebhookInquiryInput, source: string) {
    let property: { id: string; organization_id: string } | null = null;
    if (input.property_id) {
      const { data } = await supabaseAdmin
        .from('properties')
        .select('id, organization_id')
        .eq('id', input.property_id)
        .maybeSingle();
      property = data;
    } else if (input.property_slug) {
      const { data } = await supabaseAdmin
        .from('properties')
        .select('id, organization_id')
        .eq('slug', input.property_slug)
        .maybeSingle();
      property = data;
    }

    if (!property && input.organization_id) {
      const { data } = await supabaseAdmin
        .from('properties')
        .select('id, organization_id')
        .eq('organization_id', input.organization_id)
        .eq('status', 'published')
        .limit(1)
        .maybeSingle();
      property = data;
    }

    if (!property) {
      throw new NotFoundError('Target property or organization not found for inquiry');
    }

    const { data: inquiry, error: inqErr } = await supabaseAdmin
      .from('viewing_inquiries')
      .insert({
        organization_id: property.organization_id,
        property_id: property.id,
        name: input.name,
        email: input.email,
        phone: input.phone ? encryptField(input.phone) : null,
        message: encryptField(input.message) ?? input.message,
        status: 'new',
      })
      .select('*')
      .single();

    if (inqErr || !inquiry) {
      throw new BadRequestError(inqErr?.message ?? 'Unable to store inquiry');
    }

    const automation = await handleInboundLeadPipeline({
      organizationId: property.organization_id,
      propertyId: property.id,
      name: input.name,
      email: input.email,
      phone: input.phone ?? null,
      message: input.message,
      budgetMin: input.budget_min ?? null,
      budgetMax: input.budget_max ?? null,
      preferredLocation: input.preferred_location ?? null,
      source,
    });

    return { inquiry, automation };
  }
}
