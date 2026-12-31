import type {
  ClientType,
  CreateLeaseInput,
  LeaseDto,
  LeaseListQuery,
  ListingType,
  UnitDto,
  UpdateLeaseInput,
} from '@real-estate/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors.js';

export interface LeaseWithRelations extends LeaseDto {
  properties?: { id: string; title: string; city: string } | null;
  units?: { id: string; unit_number: string } | null;
  clients?: { id: string; full_name: string; email: string } | null;
}

export class LeasesRepository {
  async listLeases(
    client: SupabaseClient,
    organizationId: string,
    query: LeaseListQuery,
    tenantUserId?: string,
  ): Promise<{ items: LeaseWithRelations[]; total: number }> {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 20);
    const offset = (page - 1) * limit;

    let req = client
      .from('leases')
      .select(
        '*, properties:property_id(id, title, city), units:unit_id(id, unit_number), clients:client_id(id, full_name, email)',
        { count: 'exact' },
      )
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (tenantUserId) req = req.eq('tenant_user_id', tenantUserId);
    if (query.status) req = req.eq('status', query.status);
    if (query.property_id) req = req.eq('property_id', query.property_id);

    const { data, error, count } = await req;
    if (error) throw new BadRequestError(error.message);
    return { items: (data ?? []) as LeaseWithRelations[], total: count ?? 0 };
  }

  async findById(
    client: SupabaseClient,
    organizationId: string,
    leaseId: string,
  ): Promise<LeaseWithRelations> {
    const { data, error } = await client
      .from('leases')
      .select(
        '*, properties:property_id(id, title, city), units:unit_id(id, unit_number), clients:client_id(id, full_name, email)',
      )
      .eq('id', leaseId)
      .eq('organization_id', organizationId)
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Lease not found');
    return data as LeaseWithRelations;
  }

  async create(
    client: SupabaseClient,
    organizationId: string,
    input: CreateLeaseInput,
  ): Promise<LeaseWithRelations> {
    const { data, error } = await client
      .from('leases')
      .insert({
        ...input,
        organization_id: organizationId,
      })
      .select(
        '*, properties:property_id(id, title, city), units:unit_id(id, unit_number), clients:client_id(id, full_name, email)',
      )
      .single();

    if (error) throw new BadRequestError(error.message);
    return data as LeaseWithRelations;
  }

  async update(
    client: SupabaseClient,
    organizationId: string,
    leaseId: string,
    input: UpdateLeaseInput,
  ): Promise<LeaseWithRelations> {
    const { data, error } = await client
      .from('leases')
      .update(input)
      .eq('id', leaseId)
      .eq('organization_id', organizationId)
      .select(
        '*, properties:property_id(id, title, city), units:unit_id(id, unit_number), clients:client_id(id, full_name, email)',
      )
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Lease not found');
    return data as LeaseWithRelations;
  }

  async remove(
    client: SupabaseClient,
    organizationId: string,
    leaseId: string,
  ): Promise<void> {
    const { error, count } = await client
      .from('leases')
      .delete({ count: 'exact' })
      .eq('id', leaseId)
      .eq('organization_id', organizationId);

    if (error) throw new BadRequestError(error.message);
    if (!count) throw new NotFoundError('Lease not found');
  }

  async findPropertyInOrg(
    client: SupabaseClient,
    organizationId: string,
    propertyId: string,
  ): Promise<{ id: string; listing_type: ListingType; status: string }> {
    const { data, error } = await client
      .from('properties')
      .select('id, listing_type, status')
      .eq('id', propertyId)
      .eq('organization_id', organizationId)
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Property not found in this organization');
    return data as { id: string; listing_type: ListingType; status: string };
  }

  async findUnitOnProperty(
    client: SupabaseClient,
    organizationId: string,
    propertyId: string,
    unitId: string,
  ): Promise<UnitDto> {
    const { data, error } = await client
      .from('units')
      .select('*')
      .eq('id', unitId)
      .eq('property_id', propertyId)
      .eq('organization_id', organizationId)
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) {
      throw new BadRequestError('Unit does not belong to the specified property or organization');
    }
    return data as UnitDto;
  }

  async findClientInOrg(
    client: SupabaseClient,
    organizationId: string,
    clientId: string,
  ): Promise<{ id: string; client_type: ClientType; user_id: string | null }> {
    const { data, error } = await client
      .from('clients')
      .select('id, client_type, user_id')
      .eq('id', clientId)
      .eq('organization_id', organizationId)
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Client not found in this organization');
    return data as { id: string; client_type: ClientType; user_id: string | null };
  }

  async assertNoConflictingActiveLease(
    client: SupabaseClient,
    organizationId: string,
    unitId: string,
    unitNumber: string,
    unitStatus: UnitDto['status'],
    excludeLeaseId?: string,
  ): Promise<void> {
    let req = client
      .from('leases')
      .select('id')
      .eq('unit_id', unitId)
      .eq('organization_id', organizationId)
      .eq('status', 'active')
      .limit(1);

    if (excludeLeaseId) {
      req = req.neq('id', excludeLeaseId);
    }

    const { data: activeLeases, error } = await req;
    if (error) throw new BadRequestError(error.message);

    if (
      (activeLeases && activeLeases.length > 0) ||
      (!excludeLeaseId && unitStatus === 'occupied')
    ) {
      throw new ConflictError(
        `Unit ${unitNumber} already has an active lease or is occupied. Terminate the existing lease first or save this lease as a draft.`,
      );
    }
  }

  async recomputeUnitStatusFromLeases(
    client: SupabaseClient,
    organizationId: string,
    unitId: string,
  ): Promise<void> {
    const { data: leases, error } = await client
      .from('leases')
      .select('status')
      .eq('unit_id', unitId)
      .eq('organization_id', organizationId)
      .in('status', ['active', 'draft', 'pending_signature']);

    if (error) throw new BadRequestError(error.message);

    const hasActive = (leases ?? []).some((l) => l.status === 'active');
    const hasReserved = (leases ?? []).some(
      (l) => l.status === 'draft' || l.status === 'pending_signature',
    );
    const nextStatus: UnitDto['status'] = hasActive
      ? 'occupied'
      : hasReserved
        ? 'reserved'
        : 'vacant';

    await this.updateUnitStatus(client, organizationId, unitId, nextStatus);
  }

  async syncClientTypeForLease(
    client: SupabaseClient,
    organizationId: string,
    clientId: string,
    listingType: ListingType,
  ): Promise<void> {
    const current = await this.findClientInOrg(client, organizationId, clientId);
    const targetType: ClientType | null =
      listingType === 'sale'
        ? 'buyer'
        : current.client_type === 'lead' || current.client_type === 'prospect'
          ? 'tenant'
          : null;

    if (targetType && targetType !== current.client_type) {
      const { error } = await client
        .from('clients')
        .update({ client_type: targetType })
        .eq('id', clientId)
        .eq('organization_id', organizationId);
      if (error) throw new BadRequestError(error.message);
    }
  }

  async updateUnitStatus(
    client: SupabaseClient,
    organizationId: string,
    unitId: string,
    status: UnitDto['status'],
  ): Promise<void> {
    const { error } = await client
      .from('units')
      .update({ status })
      .eq('id', unitId)
      .eq('organization_id', organizationId);

    if (error) throw new BadRequestError(error.message);
  }
}
