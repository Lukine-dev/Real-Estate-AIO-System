import type {
  CreatePropertyInput,
  CreateUnitInput,
  CreateViewingInquiryInput,
  LinkedClientSummary,
  PropertyDto,
  PropertyListQuery,
  PropertyUnitWithLeaseDto,
  PropertyWithUnitsDto,
  UnitActiveLeaseSummary,
  UnitDto,
  UnitListQuery,
  UpdatePropertyInput,
  UpdateUnitInput,
  ViewingInquiryDto,
} from '@real-estate/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors.js';
import { supabaseAdmin } from '../../config/supabase.js';

function isExpiringWithin30Days(status: string, endDate: string): boolean {
  if (status !== 'active') return false;
  const endMs = new Date(`${endDate}T23:59:59Z`).getTime();
  const nowMs = Date.now();
  const diffDays = (endMs - nowMs) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= 30;
}

interface RawPropertyRelations {
  units?: UnitDto[];
  viewing_inquiries?: Array<{ id: string; status: ViewingInquiryDto['status'] }>;
  leases?: Array<{
    id: string;
    status: 'draft' | 'pending_signature' | 'active' | 'expired' | 'terminated';
    start_date: string;
    end_date: string;
    monthly_rent: number;
    unit_id: string | null;
    clients?: {
      id: string;
      full_name: string;
      email: string;
      client_type: 'lead' | 'prospect' | 'tenant' | 'buyer';
    } | null;
    units?: {
      id: string;
      unit_number: string;
    } | null;
  }>;
}

function computeUnitCounts(units: Array<{ status: UnitDto['status'] }>) {
  return {
    total_units: units.length,
    occupied_units: units.filter((u) => u.status === 'occupied').length,
    vacant_units: units.filter((u) => u.status === 'vacant').length,
    reserved_units: units.filter((u) => u.status === 'reserved').length,
    maintenance_units: units.filter((u) => u.status === 'maintenance').length,
  };
}

function mapPropertyWithRelations(raw: Record<string, unknown>): PropertyWithUnitsDto {
  const { units = [], viewing_inquiries = [], leases = [], ...base } = raw as Record<
    string,
    unknown
  > &
    RawPropertyRelations;

  const linked_clients: LinkedClientSummary[] = [];
  const activeLeaseByUnitId = new Map<string, UnitActiveLeaseSummary>();

  for (const lease of leases) {
    const expiring = isExpiringWithin30Days(lease.status, lease.end_date);

    if (
      lease.unit_id &&
      (lease.status === 'active' ||
        lease.status === 'draft' ||
        lease.status === 'pending_signature')
    ) {
      const existing = activeLeaseByUnitId.get(lease.unit_id);
      if (
        !existing ||
        ((existing.status === 'draft' || existing.status === 'pending_signature') &&
          lease.status === 'active')
      ) {
        activeLeaseByUnitId.set(lease.unit_id, {
          lease_id: lease.id,
          status: lease.status,
          start_date: lease.start_date,
          end_date: lease.end_date,
          monthly_rent: Number(lease.monthly_rent),
          is_expiring_soon: expiring,
          client: lease.clients
            ? {
                client_id: lease.clients.id,
                full_name: lease.clients.full_name,
                email: lease.clients.email,
                client_type: lease.clients.client_type,
              }
            : null,
        });
      }
    }

    if (!lease.clients) continue;
    linked_clients.push({
      lease_id: lease.id,
      client_id: lease.clients.id,
      full_name: lease.clients.full_name,
      email: lease.clients.email,
      client_type: lease.clients.client_type,
      unit_id: lease.unit_id,
      unit_number: lease.units?.unit_number ?? null,
      lease_status: lease.status,
      start_date: lease.start_date,
      end_date: lease.end_date,
      monthly_rent: Number(lease.monthly_rent),
      is_expiring_soon: expiring,
    });
  }

  const mappedUnits: PropertyUnitWithLeaseDto[] = [...units]
    .sort((a, b) =>
      String(a.unit_number ?? '').localeCompare(String(b.unit_number ?? ''), undefined, {
        numeric: true,
        sensitivity: 'base',
      }),
    )
    .map((u) => ({
      ...u,
      monthly_rent: Number(u.monthly_rent),
      active_lease: activeLeaseByUnitId.get(u.id) ?? null,
    }));

  const counts = computeUnitCounts(mappedUnits);
  const open_inquiries = viewing_inquiries.filter((inq) =>
    ['new', 'contacted', 'scheduled'].includes(inq.status),
  ).length;

  return {
    ...(base as unknown as PropertyDto),
    units: mappedUnits,
    linked_clients,
    ...counts,
    open_inquiries,
  };
}

export interface PublicPropertyWithOrg extends PropertyDto {
  organizations?: {
    id: string;
    name: string;
    slug: string;
    logo_url: string | null;
    currency: string;
    contact_email?: string | null;
    contact_phone?: string | null;
  } | null;
  units?: UnitDto[];
  total_units?: number;
  vacant_units?: number;
  occupied_units?: number;
  reserved_units?: number;
  maintenance_units?: number;
}

export class PropertiesRepository {
  async listPublic(
    query: PropertyListQuery,
  ): Promise<{ items: PublicPropertyWithOrg[]; total: number }> {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 20);
    const offset = (page - 1) * limit;

    let req = supabaseAdmin
      .from('properties')
      .select(
        '*, organizations:organization_id(id, name, slug, logo_url, currency)',
        { count: 'exact' },
      )
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (query.property_type) req = req.eq('property_type', query.property_type);
    if (query.listing_type) req = req.eq('listing_type', query.listing_type);
    if (query.city) req = req.ilike('city', `%${query.city}%`);
    if (query.min_price !== undefined) req = req.gte('price', query.min_price);
    if (query.max_price !== undefined) req = req.lte('price', query.max_price);
    if (query.search) {
      req = req.or(
        `title.ilike.%${query.search}%,city.ilike.%${query.search}%,address_line1.ilike.%${query.search}%`,
      );
    }
    if (query.org_slug) {
      const { data: org } = await supabaseAdmin
        .from('organizations')
        .select('id')
        .eq('slug', query.org_slug)
        .maybeSingle();
      if (!org) {
        return { items: [], total: 0 };
      }
      req = req.eq('organization_id', org.id);
    }

    const { data, error, count } = await req;
    if (error) throw new BadRequestError(error.message);

    return {
      items: (data ?? []) as PublicPropertyWithOrg[],
      total: count ?? 0,
    };
  }

  async findPublicBySlug(slug: string): Promise<PublicPropertyWithOrg> {
    const { data, error } = await supabaseAdmin
      .from('properties')
      .select(
        '*, organizations:organization_id(id, name, slug, logo_url, currency, contact_email, contact_phone), units(*)',
      )
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Property listing not found');

    const raw = data as PublicPropertyWithOrg;
    const sortedUnits = [...(raw.units ?? [])].sort((a, b) =>
      String(a.unit_number ?? '').localeCompare(String(b.unit_number ?? ''), undefined, {
        numeric: true,
        sensitivity: 'base',
      }),
    );

    return {
      ...raw,
      units: sortedUnits,
      ...computeUnitCounts(sortedUnits),
    };
  }

  async listByOrganization(
    client: SupabaseClient,
    organizationId: string,
    query: PropertyListQuery,
  ): Promise<{ items: PropertyWithUnitsDto[]; total: number }> {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 20);
    const offset = (page - 1) * limit;

    let req = client
      .from('properties')
      .select(
        '*, units(*), viewing_inquiries(id, status), leases(id, status, start_date, end_date, monthly_rent, unit_id, clients:client_id(id, full_name, email, client_type), units:unit_id(id, unit_number))',
        { count: 'exact' },
      )
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (query.status) req = req.eq('status', query.status);
    if (query.property_type) req = req.eq('property_type', query.property_type);
    if (query.listing_type) req = req.eq('listing_type', query.listing_type);
    if (query.city) req = req.ilike('city', `%${query.city}%`);
    if (query.search) {
      req = req.or(
        `title.ilike.%${query.search}%,city.ilike.%${query.search}%,address_line1.ilike.%${query.search}%`,
      );
    }

    const { data, error, count } = await req;
    if (error) throw new BadRequestError(error.message);

    return {
      items: (data ?? []).map((row) =>
        mapPropertyWithRelations(row as Record<string, unknown>),
      ),
      total: count ?? 0,
    };
  }

  async findById(
    client: SupabaseClient,
    organizationId: string,
    propertyId: string,
  ): Promise<PropertyWithUnitsDto> {
    const { data, error } = await client
      .from('properties')
      .select(
        '*, units(*), viewing_inquiries(id, status), leases(id, status, start_date, end_date, monthly_rent, unit_id, clients:client_id(id, full_name, email, client_type), units:unit_id(id, unit_number))',
      )
      .eq('id', propertyId)
      .eq('organization_id', organizationId)
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Property not found');
    return mapPropertyWithRelations(data as Record<string, unknown>);
  }

  async create(
    client: SupabaseClient,
    organizationId: string,
    userId: string,
    input: CreatePropertyInput & { slug: string },
  ): Promise<PropertyDto> {
    const { data, error } = await client
      .from('properties')
      .insert({
        ...input,
        organization_id: organizationId,
        created_by: userId,
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError('A property with this URL slug already exists');
      }
      throw new BadRequestError(error.message);
    }
    return data as PropertyDto;
  }

  async update(
    client: SupabaseClient,
    organizationId: string,
    propertyId: string,
    input: UpdatePropertyInput,
  ): Promise<PropertyDto> {
    const { data, error } = await client
      .from('properties')
      .update(input)
      .eq('id', propertyId)
      .eq('organization_id', organizationId)
      .select('*')
      .maybeSingle();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError('A property with this URL slug already exists');
      }
      throw new BadRequestError(error.message);
    }
    if (!data) throw new NotFoundError('Property not found');
    return data as PropertyDto;
  }

  async remove(
    client: SupabaseClient,
    organizationId: string,
    propertyId: string,
  ): Promise<void> {
    const { error, count } = await client
      .from('properties')
      .delete({ count: 'exact' })
      .eq('id', propertyId)
      .eq('organization_id', organizationId);

    if (error) {
      if (error.code === '23503') {
        throw new ConflictError(
          'Property has linked leases and cannot be deleted; archive it instead.',
        );
      }
      throw new BadRequestError(error.message);
    }
    if (!count) throw new NotFoundError('Property not found');
  }

  async listUnits(
    client: SupabaseClient,
    organizationId: string,
    propertyId: string,
    query: UnitListQuery,
  ): Promise<{ items: UnitDto[]; total: number }> {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 50);
    const offset = (page - 1) * limit;

    let req = client
      .from('units')
      .select('*', { count: 'exact' })
      .eq('organization_id', organizationId)
      .eq('property_id', propertyId)
      .order('unit_number', { ascending: true })
      .range(offset, offset + limit - 1);

    if (query.status) req = req.eq('status', query.status);
    if (query.search) req = req.ilike('unit_number', `%${query.search}%`);

    const { data, error, count } = await req;
    if (error) throw new BadRequestError(error.message);
    return { items: (data ?? []) as UnitDto[], total: count ?? 0 };
  }

  async createUnit(
    client: SupabaseClient,
    organizationId: string,
    propertyId: string,
    input: CreateUnitInput,
  ): Promise<UnitDto> {
    const { data, error } = await client
      .from('units')
      .insert({
        ...input,
        organization_id: organizationId,
        property_id: propertyId,
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError('A unit with this unit number already exists on this property');
      }
      throw new BadRequestError(error.message);
    }
    return data as UnitDto;
  }

  async updateUnit(
    client: SupabaseClient,
    organizationId: string,
    propertyId: string,
    unitId: string,
    input: UpdateUnitInput,
  ): Promise<UnitDto> {
    const { data, error } = await client
      .from('units')
      .update(input)
      .eq('id', unitId)
      .eq('property_id', propertyId)
      .eq('organization_id', organizationId)
      .select('*')
      .maybeSingle();

    if (error) {
      if (error.code === '23505') {
        throw new ConflictError('A unit with this unit number already exists on this property');
      }
      throw new BadRequestError(error.message);
    }
    if (!data) throw new NotFoundError('Unit not found on this property');
    return data as UnitDto;
  }

  async deleteUnit(
    client: SupabaseClient,
    organizationId: string,
    propertyId: string,
    unitId: string,
  ): Promise<void> {
    const { data: blockingLeases, error: leaseCheckErr } = await client
      .from('leases')
      .select('id, status')
      .eq('unit_id', unitId)
      .eq('property_id', propertyId)
      .eq('organization_id', organizationId)
      .in('status', ['active', 'draft'])
      .limit(1);

    if (leaseCheckErr) throw new BadRequestError(leaseCheckErr.message);
    if (blockingLeases && blockingLeases.length > 0) {
      throw new ConflictError(
        'Cannot delete unit while it has an active or draft lease. Terminate or reassign the lease first.',
      );
    }

    const { error, count } = await client
      .from('units')
      .delete({ count: 'exact' })
      .eq('id', unitId)
      .eq('property_id', propertyId)
      .eq('organization_id', organizationId);

    if (error) {
      if (error.code === '23503') {
        throw new ConflictError(
          'Unit has linked lease or maintenance records and cannot be deleted; mark it as maintenance instead.',
        );
      }
      throw new BadRequestError(error.message);
    }
    if (!count) throw new NotFoundError('Unit not found on this property');
  }

  async createViewingInquiry(
    organizationId: string,
    input: CreateViewingInquiryInput,
  ): Promise<ViewingInquiryDto> {
    const { data, error } = await supabaseAdmin
      .from('viewing_inquiries')
      .insert({
        ...input,
        organization_id: organizationId,
      })
      .select('*')
      .single();

    if (error) throw new BadRequestError(error.message);
    return data as ViewingInquiryDto;
  }

  async findPublishedPropertyOrg(
    propertyId: string,
  ): Promise<{ id: string; organization_id: string }> {
    const { data, error } = await supabaseAdmin
      .from('properties')
      .select('id, organization_id')
      .eq('id', propertyId)
      .eq('status', 'published')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Published property not found');
    return data as { id: string; organization_id: string };
  }
}
