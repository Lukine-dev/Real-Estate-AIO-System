import type {
  ClientDto,
  ClientListQuery,
  ClientWithPropertiesDto,
  CreateClientInput,
  InquiryListQuery,
  LeaseDto,
  LinkedPropertySummary,
  QuickAssignClientInput,
  UnitDto,
  UpdateClientInput,
  ViewingInquiryDto,
} from '@real-estate/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors.js';

export interface ViewingInquiryWithProperty extends ViewingInquiryDto {
  properties?: { id: string; title: string; slug: string } | null;
}

function isExpiringWithin30Days(status: string, endDate: string): boolean {
  if (status !== 'active') return false;
  const endMs = new Date(`${endDate}T23:59:59Z`).getTime();
  const nowMs = Date.now();
  const diffDays = (endMs - nowMs) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= 30;
}

interface RawClientWithLeases {
  leases?: Array<{
    id: string;
    status: 'draft' | 'pending_signature' | 'active' | 'expired' | 'terminated';
    start_date: string;
    end_date: string;
    monthly_rent: number;
    property_id: string;
    unit_id: string | null;
    properties?: {
      id: string;
      title: string;
      slug: string;
      address_line1: string;
      city: string;
    } | null;
    units?: {
      id: string;
      unit_number: string;
    } | null;
  }>;
}

function mapClientWithProperties(raw: Record<string, unknown>): ClientWithPropertiesDto {
  const { leases = [], ...base } = raw as Record<string, unknown> & RawClientWithLeases;

  const linked_properties: LinkedPropertySummary[] = [];
  for (const lease of leases) {
    if (!lease.properties) continue;
    linked_properties.push({
      lease_id: lease.id,
      property_id: lease.properties.id,
      property_title: lease.properties.title,
      property_slug: lease.properties.slug,
      unit_id: lease.unit_id,
      unit_number: lease.units?.unit_number ?? null,
      address_line1: lease.properties.address_line1,
      city: lease.properties.city,
      lease_status: lease.status,
      start_date: lease.start_date,
      end_date: lease.end_date,
      monthly_rent: Number(lease.monthly_rent),
      is_expiring_soon: isExpiringWithin30Days(lease.status, lease.end_date),
    });
  }

  return {
    ...(base as unknown as ClientDto),
    linked_properties,
  };
}

export class ClientsRepository {
  async listClients(
    client: SupabaseClient,
    organizationId: string,
    query: ClientListQuery,
  ): Promise<{ items: ClientWithPropertiesDto[]; total: number }> {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 20);
    const offset = (page - 1) * limit;

    let req = client
      .from('clients')
      .select(
        '*, leases(id, status, start_date, end_date, monthly_rent, property_id, unit_id, properties:property_id(id, title, slug, address_line1, city), units:unit_id(id, unit_number))',
        { count: 'exact' },
      )
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (query.client_type) req = req.eq('client_type', query.client_type);
    if (query.assigned_agent_id) req = req.eq('assigned_agent_id', query.assigned_agent_id);
    if (query.search) {
      req = req.or(`full_name.ilike.%${query.search}%,email.ilike.%${query.search}%`);
    }

    const { data, error, count } = await req;
    if (error) throw new BadRequestError(error.message);
    return {
      items: (data ?? []).map((row) =>
        mapClientWithProperties(row as Record<string, unknown>),
      ),
      total: count ?? 0,
    };
  }

  async findClientById(
    client: SupabaseClient,
    organizationId: string,
    clientId: string,
  ): Promise<ClientWithPropertiesDto> {
    const { data, error } = await client
      .from('clients')
      .select(
        '*, leases(id, status, start_date, end_date, monthly_rent, property_id, unit_id, properties:property_id(id, title, slug, address_line1, city), units:unit_id(id, unit_number))',
      )
      .eq('id', clientId)
      .eq('organization_id', organizationId)
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Client not found');
    return mapClientWithProperties(data as Record<string, unknown>);
  }

  async createClient(
    client: SupabaseClient,
    organizationId: string,
    input: CreateClientInput,
  ): Promise<ClientWithPropertiesDto> {
    const { data, error } = await client
      .from('clients')
      .insert({
        ...input,
        organization_id: organizationId,
      })
      .select('*')
      .single();

    if (error) throw new BadRequestError(error.message);
    return { ...(data as ClientDto), linked_properties: [] };
  }

  async updateClient(
    client: SupabaseClient,
    organizationId: string,
    clientId: string,
    input: UpdateClientInput,
  ): Promise<ClientWithPropertiesDto> {
    const { data, error } = await client
      .from('clients')
      .update(input)
      .eq('id', clientId)
      .eq('organization_id', organizationId)
      .select(
        '*, leases(id, status, start_date, end_date, monthly_rent, property_id, unit_id, properties:property_id(id, title, slug, address_line1, city), units:unit_id(id, unit_number))',
      )
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Client not found');
    return mapClientWithProperties(data as Record<string, unknown>);
  }

  async deleteClient(
    client: SupabaseClient,
    organizationId: string,
    clientId: string,
  ): Promise<void> {
    const { data: blockingLeases, error: leaseCheckErr } = await client
      .from('leases')
      .select('id, status')
      .eq('client_id', clientId)
      .eq('organization_id', organizationId)
      .in('status', ['active', 'draft', 'pending_signature'])
      .limit(1);

    if (leaseCheckErr) throw new BadRequestError(leaseCheckErr.message);
    if (blockingLeases && blockingLeases.length > 0) {
      throw new ConflictError(
        'Cannot delete client while they have an active or draft lease. Terminate or reassign the lease first.',
      );
    }

    const { error, count } = await client
      .from('clients')
      .delete({ count: 'exact' })
      .eq('id', clientId)
      .eq('organization_id', organizationId);

    if (error) {
      if (error.code === '23503') {
        throw new ConflictError(
          'Client has linked lease history and cannot be deleted.',
        );
      }
      throw new BadRequestError(error.message);
    }
    if (!count) throw new NotFoundError('Client not found');
  }

  async quickAssignClient(
    client: SupabaseClient,
    organizationId: string,
    input: QuickAssignClientInput,
  ): Promise<{ lease: LeaseDto; client: ClientWithPropertiesDto }> {
    const existingClient = await this.findClientById(
      client,
      organizationId,
      input.client_id,
    );

    const { data: property, error: propErr } = await client
      .from('properties')
      .select('id, title, listing_type')
      .eq('id', input.property_id)
      .eq('organization_id', organizationId)
      .maybeSingle();

    if (propErr) throw new BadRequestError(propErr.message);
    if (!property) throw new NotFoundError('Property not found in this organization');

    if (input.unit_id) {
      const { data: unit, error: unitErr } = await client
        .from('units')
        .select('id, unit_number, status')
        .eq('id', input.unit_id)
        .eq('property_id', input.property_id)
        .eq('organization_id', organizationId)
        .maybeSingle();

      if (unitErr) throw new BadRequestError(unitErr.message);
      if (!unit) {
        throw new BadRequestError('Unit does not belong to the specified property or organization');
      }

      if (input.status === 'active') {
        const { data: activeLeases } = await client
          .from('leases')
          .select('id')
          .eq('unit_id', input.unit_id)
          .eq('organization_id', organizationId)
          .eq('status', 'active')
          .limit(1);

        if ((unit as UnitDto).status === 'occupied' || (activeLeases && activeLeases.length > 0)) {
          throw new ConflictError(
            `Unit ${(unit as UnitDto).unit_number} is already occupied by an active tenant. Choose a vacant unit or save this assignment as a Draft lease.`,
          );
        }
      }
    }

    const { data: lease, error: leaseErr } = await client
      .from('leases')
      .insert({
        organization_id: organizationId,
        property_id: input.property_id,
        unit_id: input.unit_id ?? null,
        client_id: input.client_id,
        tenant_user_id: existingClient.user_id ?? null,
        start_date: input.start_date,
        end_date: input.end_date,
        monthly_rent: input.monthly_rent,
        security_deposit: input.security_deposit,
        status: input.status,
      })
      .select('*')
      .single();

    if (leaseErr) throw new BadRequestError(leaseErr.message);

    if (input.unit_id) {
      const { data: activeOrDraft } = await client
        .from('leases')
        .select('status')
        .eq('unit_id', input.unit_id)
        .eq('organization_id', organizationId)
        .in('status', ['active', 'draft', 'pending_signature']);
      const hasActive = (activeOrDraft ?? []).some((l) => l.status === 'active');
      const hasReserved = (activeOrDraft ?? []).some(
        (l) => l.status === 'draft' || l.status === 'pending_signature',
      );
      const nextUnitStatus: UnitDto['status'] = hasActive
        ? 'occupied'
        : hasReserved
          ? 'reserved'
          : 'vacant';
      await client
        .from('units')
        .update({ status: nextUnitStatus })
        .eq('id', input.unit_id)
        .eq('organization_id', organizationId);
    }

    if (input.status === 'active') {
      const listingType = (property as { listing_type?: string }).listing_type;
      const targetType =
        listingType === 'sale'
          ? 'buyer'
          : existingClient.client_type === 'lead' || existingClient.client_type === 'prospect'
            ? 'tenant'
            : null;
      if (targetType && targetType !== existingClient.client_type) {
        await client
          .from('clients')
          .update({ client_type: targetType })
          .eq('id', input.client_id)
          .eq('organization_id', organizationId);
      }
    }

    const updatedClient = await this.findClientById(
      client,
      organizationId,
      input.client_id,
    );

    return {
      lease: lease as LeaseDto,
      client: updatedClient,
    };
  }

  async listInquiries(
    client: SupabaseClient,
    organizationId: string,
    query: InquiryListQuery,
  ): Promise<{ items: ViewingInquiryWithProperty[]; total: number }> {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 20);
    const offset = (page - 1) * limit;

    let req = client
      .from('viewing_inquiries')
      .select('*, properties:property_id(id, title, slug)', { count: 'exact' })
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (query.status) req = req.eq('status', query.status);
    if (query.property_id) req = req.eq('property_id', query.property_id);
    if (query.search) {
      req = req.or(`name.ilike.%${query.search}%,email.ilike.%${query.search}%`);
    }

    const { data, error, count } = await req;
    if (error) throw new BadRequestError(error.message);
    return { items: (data ?? []) as ViewingInquiryWithProperty[], total: count ?? 0 };
  }

  async findInquiryById(
    client: SupabaseClient,
    organizationId: string,
    inquiryId: string,
  ): Promise<ViewingInquiryWithProperty> {
    const { data, error } = await client
      .from('viewing_inquiries')
      .select('*, properties:property_id(id, title, slug)')
      .eq('id', inquiryId)
      .eq('organization_id', organizationId)
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Viewing inquiry not found');
    return data as ViewingInquiryWithProperty;
  }

  async updateInquiryStatus(
    client: SupabaseClient,
    organizationId: string,
    inquiryId: string,
    status: ViewingInquiryDto['status'],
  ): Promise<ViewingInquiryWithProperty> {
    const { data, error } = await client
      .from('viewing_inquiries')
      .update({ status })
      .eq('id', inquiryId)
      .eq('organization_id', organizationId)
      .select('*, properties:property_id(id, title, slug)')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Viewing inquiry not found');
    return data as ViewingInquiryWithProperty;
  }

  async deleteInquiry(
    client: SupabaseClient,
    organizationId: string,
    inquiryId: string,
  ): Promise<void> {
    const { error, count } = await client
      .from('viewing_inquiries')
      .delete({ count: 'exact' })
      .eq('id', inquiryId)
      .eq('organization_id', organizationId);

    if (error) throw new BadRequestError(error.message);
    if (!count) throw new NotFoundError('Viewing inquiry not found');
  }
}
