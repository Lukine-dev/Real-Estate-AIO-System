import type {
  CreateMaintenanceTicketInput,
  MaintenanceListQuery,
  MaintenanceTicketDto,
  UpdateMaintenanceTicketInput,
} from '@real-estate/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { BadRequestError, NotFoundError } from '../../common/errors.js';

export interface MaintenanceTicketWithRelations extends MaintenanceTicketDto {
  properties?: { id: string; title: string } | null;
  units?: { id: string; unit_number: string } | null;
}

export class MaintenanceRepository {
  async listTickets(
    client: SupabaseClient,
    organizationId: string,
    query: MaintenanceListQuery,
    reporterUserId?: string,
  ): Promise<{ items: MaintenanceTicketWithRelations[]; total: number }> {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 20);
    const offset = (page - 1) * limit;

    let req = client
      .from('maintenance_tickets')
      .select(
        '*, properties:property_id(id, title), units:unit_id(id, unit_number)',
        { count: 'exact' },
      )
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (reporterUserId) req = req.eq('reported_by', reporterUserId);
    if (query.status) req = req.eq('status', query.status);
    if (query.priority) req = req.eq('priority', query.priority);
    if (query.property_id) req = req.eq('property_id', query.property_id);
    if (query.search) {
      req = req.or(`title.ilike.%${query.search}%,description.ilike.%${query.search}%`);
    }

    const { data, error, count } = await req;
    if (error) throw new BadRequestError(error.message);
    return {
      items: (data ?? []) as MaintenanceTicketWithRelations[],
      total: count ?? 0,
    };
  }

  async findById(
    client: SupabaseClient,
    organizationId: string,
    ticketId: string,
  ): Promise<MaintenanceTicketWithRelations> {
    const { data, error } = await client
      .from('maintenance_tickets')
      .select('*, properties:property_id(id, title), units:unit_id(id, unit_number)')
      .eq('id', ticketId)
      .eq('organization_id', organizationId)
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Maintenance ticket not found');
    return data as MaintenanceTicketWithRelations;
  }

  async create(
    client: SupabaseClient,
    organizationId: string,
    reportedBy: string,
    input: CreateMaintenanceTicketInput,
  ): Promise<MaintenanceTicketWithRelations> {
    const { data, error } = await client
      .from('maintenance_tickets')
      .insert({
        ...input,
        organization_id: organizationId,
        reported_by: reportedBy,
      })
      .select('*, properties:property_id(id, title), units:unit_id(id, unit_number)')
      .single();

    if (error) throw new BadRequestError(error.message);
    return data as MaintenanceTicketWithRelations;
  }

  async update(
    client: SupabaseClient,
    organizationId: string,
    ticketId: string,
    input: UpdateMaintenanceTicketInput,
  ): Promise<MaintenanceTicketWithRelations> {
    const { data, error } = await client
      .from('maintenance_tickets')
      .update(input)
      .eq('id', ticketId)
      .eq('organization_id', organizationId)
      .select('*, properties:property_id(id, title), units:unit_id(id, unit_number)')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Maintenance ticket not found');
    return data as MaintenanceTicketWithRelations;
  }

  async remove(
    client: SupabaseClient,
    organizationId: string,
    ticketId: string,
  ): Promise<void> {
    const { error, count } = await client
      .from('maintenance_tickets')
      .delete({ count: 'exact' })
      .eq('id', ticketId)
      .eq('organization_id', organizationId);

    if (error) throw new BadRequestError(error.message);
    if (!count) throw new NotFoundError('Maintenance ticket not found');
  }
}
