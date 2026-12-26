import type {
  CreateMaintenanceTicketInput,
  MaintenanceListQuery,
  UpdateMaintenanceTicketInput,
} from '@real-estate/shared';
import { assertOrgScopedStoragePath } from '../../common/storage.js';
import { createSupabaseUserClient, supabaseAdmin } from '../../config/supabase.js';
import type { AuthContext } from '../../types/express.d.ts';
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

  update(auth: AuthContext, ticketId: string, input: UpdateMaintenanceTicketInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    if (input.attachment_paths) {
      for (const attachmentPath of input.attachment_paths) {
        assertOrgScopedStoragePath(attachmentPath, auth.organizationId);
      }
    }
    return this.repo.update(client, auth.organizationId, ticketId, input);
  }

  async remove(auth: AuthContext, ticketId: string) {
    const client = createSupabaseUserClient(auth.accessToken);
    await this.repo.findById(client, auth.organizationId, ticketId);
    return this.repo.remove(supabaseAdmin, auth.organizationId, ticketId);
  }
}
