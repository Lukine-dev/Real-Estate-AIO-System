import type {
  CreatePropertyInput,
  CreateUnitInput,
  CreateViewingInquiryInput,
  PropertyListQuery,
  UnitListQuery,
  UpdatePropertyInput,
  UpdateUnitInput,
} from '@real-estate/shared';
import { createSupabaseUserClient } from '../../config/supabase.js';
import { decryptField, encryptField } from '../../lib/crypto.js';
import type { AuthContext } from '../../types/express.d.ts';
import { handleInboundLeadPipeline } from '../automations/automations.service.js';
import { PropertiesRepository } from './properties.repository.js';

function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || 'property'}-${suffix}`;
}

export class PropertiesService {
  constructor(private readonly repo = new PropertiesRepository()) {}

  listPublic(query: PropertyListQuery) {
    return this.repo.listPublic(query);
  }

  async getPublicBySlug(slug: string) {
    const property = await this.repo.findPublicBySlug(slug);
    if (property.organizations?.contact_phone) {
      property.organizations = {
        ...property.organizations,
        contact_phone: decryptField(property.organizations.contact_phone),
      };
    }
    return property;
  }

  listForOrg(auth: AuthContext, query: PropertyListQuery) {
    const client = createSupabaseUserClient(auth.accessToken);
    return this.repo.listByOrganization(client, auth.organizationId, query);
  }

  getById(auth: AuthContext, propertyId: string) {
    const client = createSupabaseUserClient(auth.accessToken);
    return this.repo.findById(client, auth.organizationId, propertyId);
  }

  createForOrg(auth: AuthContext, input: CreatePropertyInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    const slug = input.slug ?? slugifyTitle(input.title);
    return this.repo.create(client, auth.organizationId, auth.userId, {
      ...input,
      slug,
    });
  }

  updateForOrg(auth: AuthContext, propertyId: string, input: UpdatePropertyInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    return this.repo.update(client, auth.organizationId, propertyId, input);
  }

  deleteForOrg(auth: AuthContext, propertyId: string) {
    const client = createSupabaseUserClient(auth.accessToken);
    return this.repo.remove(client, auth.organizationId, propertyId);
  }

  async listUnits(auth: AuthContext, propertyId: string, query: UnitListQuery) {
    const client = createSupabaseUserClient(auth.accessToken);
    await this.repo.findById(client, auth.organizationId, propertyId);
    return this.repo.listUnits(client, auth.organizationId, propertyId, query);
  }

  async createUnit(auth: AuthContext, propertyId: string, input: CreateUnitInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    await this.repo.findById(client, auth.organizationId, propertyId);
    return this.repo.createUnit(client, auth.organizationId, propertyId, input);
  }

  async updateUnit(
    auth: AuthContext,
    propertyId: string,
    unitId: string,
    input: UpdateUnitInput,
  ) {
    const client = createSupabaseUserClient(auth.accessToken);
    await this.repo.findById(client, auth.organizationId, propertyId);
    return this.repo.updateUnit(client, auth.organizationId, propertyId, unitId, input);
  }

  async deleteUnit(auth: AuthContext, propertyId: string, unitId: string) {
    const client = createSupabaseUserClient(auth.accessToken);
    await this.repo.findById(client, auth.organizationId, propertyId);
    return this.repo.deleteUnit(client, auth.organizationId, propertyId, unitId);
  }

  async submitViewingInquiry(input: CreateViewingInquiryInput) {
    const property = await this.repo.findPublishedPropertyOrg(input.property_id);
    const encryptedInput: CreateViewingInquiryInput = {
      ...input,
      phone: input.phone ? (encryptField(input.phone) ?? undefined) : undefined,
      message: encryptField(input.message) ?? input.message,
    };

    const created = await this.repo.createViewingInquiry(
      property.organization_id,
      encryptedInput,
    );

    try {
      await handleInboundLeadPipeline({
        organizationId: property.organization_id,
        propertyId: input.property_id,
        name: input.name,
        email: input.email,
        phone: input.phone ?? null,
        message: input.message,
        source: 'website',
      });
    } catch (pipelineErr) {
      console.warn('[PropertiesService] Inbound lead automation skipped:', pipelineErr);
    }

    return {
      ...created,
      phone: decryptField(created.phone),
      message: decryptField(created.message) ?? created.message,
    };
  }
}
