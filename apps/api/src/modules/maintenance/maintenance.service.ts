import type {
  CreateMaintenanceTicketInput,
  MaintenanceListQuery,
  UpdateMaintenanceTicketInput,
} from '@real-estate/shared';
import { assertOrgScopedStoragePath } from '../../common/storage.js';
import { createSupabaseUserClient, supabaseAdmin } from '../../config/supabase.js';
import type { AuthContext } from '../../types/express.d.ts';
import { createInAppNotification } from '../notifications/notifications.routes.js';
import { MaintenanceRepository } from './maintenance.repository.js';

export class MaintenanceService {
  constructor(private readonly repo = new MaintenanceRepository()) {}

  list(auth: AuthContext, query: MaintenanceListQuery) {
    const client = createSupabaseUserClient(auth.accessToken);
    const reporterFilter = auth.role === 'tenant' ? auth.userId : undefined;
    return this.repo.listTickets(client, auth.organizationId, query, reporterFilter);
  }

  create(auth: AuthContext, input: CreateMaintenanceTicketInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    for (const attachmentPath of input.attachment_paths) {
      assertOrgScopedStoragePath(attachmentPath, auth.organizationId);
    }
    return this.repo.create(client, auth.organizationId, auth.userId, input);
  }

  async update(auth: AuthContext, ticketId: string, input: UpdateMaintenanceTicketInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    const existing = await this.repo.findById(client, auth.organizationId, ticketId);

    if (input.attachment_paths) {
      for (const attachmentPath of input.attachment_paths) {
        assertOrgScopedStoragePath(attachmentPath, auth.organizationId);
      }
    }

    const updated = await this.repo.update(client, auth.organizationId, ticketId, input);

    try {
      // Auto-log vendor dispatch alert & resident update
      if (
        input.assigned_vendor_id &&
        input.assigned_vendor_id !== existing.assigned_vendor_id
      ) {
        const { data: vendor } = await supabaseAdmin
          .from('vendors')
          .select('name, specialty')
          .eq('id', input.assigned_vendor_id)
          .maybeSingle();

        await createInAppNotification({
          organizationId: auth.organizationId,
          userId: existing.reported_by,
          title: `Vendor Assigned: ${updated.title}`,
          message: vendor
            ? `${vendor.name} (${vendor.specialty}) has been assigned to your maintenance ticket.`
            : 'A specialist vendor has been assigned to your maintenance request.',
          linkPath: '/dashboard/maintenance',
        });

        await supabaseAdmin.from('message_logs').insert({
          organization_id: auth.organizationId,
          client_id: null,
          channel: 'in_app',
          direction: 'outbound',
          subject: `Maintenance Update: ${updated.title}`,
          body: vendor
            ? `Vendor ${vendor.name} scheduled${updated.scheduled_date ? ` for ${updated.scheduled_date}` : ''}.`
            : `Maintenance ticket updated to ${updated.status}.`,
          status: 'sent',
        });
      }

      // Auto-create linked expense when resolved with actual_cost > 0 (idempotent)
      const resolvedCost = Number(updated.actual_cost ?? 0);
      if (updated.status === 'resolved' && resolvedCost > 0) {
        const { count } = await supabaseAdmin
          .from('expenses')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', auth.organizationId)
          .eq('maintenance_ticket_id', updated.id);

        if (!count) {
          const { data: org } = await supabaseAdmin
            .from('organizations')
            .select('currency')
            .eq('id', auth.organizationId)
            .maybeSingle();

          await supabaseAdmin.from('expenses').insert({
            organization_id: auth.organizationId,
            property_id: updated.property_id,
            unit_id: updated.unit_id,
            maintenance_ticket_id: updated.id,
            category: 'maintenance',
            description: `Maintenance: ${updated.title}`,
            amount: resolvedCost,
            currency: org?.currency ?? 'PHP',
            incurred_at: new Date().toISOString().slice(0, 10),
          });
        }
      }
    } catch (sideEffectErr) {
      console.warn('[MaintenanceService] Side-effect warning:', sideEffectErr);
    }

    return updated;
  }

  async remove(auth: AuthContext, ticketId: string) {
    const client = createSupabaseUserClient(auth.accessToken);
    await this.repo.findById(client, auth.organizationId, ticketId);
    return this.repo.remove(supabaseAdmin, auth.organizationId, ticketId);
  }
}
