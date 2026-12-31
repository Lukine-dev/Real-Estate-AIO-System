import type {
  CreateLeaseInput,
  LeaseListQuery,
  UpdateLeaseInput,
} from '@real-estate/shared';
import { BadRequestError } from '../../common/errors.js';
import { assertOrgScopedStoragePath } from '../../common/storage.js';
import { createSupabaseUserClient } from '../../config/supabase.js';
import type { AuthContext } from '../../types/express.d.ts';
import { generateDealStageTasksForLease } from '../tasks/tasks.service.js';
import { LeasesRepository } from './leases.repository.js';

export class LeasesService {
  constructor(private readonly repo = new LeasesRepository()) {}

  async list(auth: AuthContext, query: LeaseListQuery) {
    const client = createSupabaseUserClient(auth.accessToken);
    const tenantFilter = auth.role === 'tenant' ? auth.userId : undefined;
    const result = await this.repo.listLeases(
      client,
      auth.organizationId,
      query,
      tenantFilter,
    );

    if (query.search) {
      const needle = query.search.toLowerCase();
      const filtered = result.items.filter(
        (lease) =>
          lease.properties?.title.toLowerCase().includes(needle) ||
          lease.clients?.full_name.toLowerCase().includes(needle) ||
          lease.units?.unit_number.toLowerCase().includes(needle),
      );
      return { items: filtered, total: filtered.length };
    }

    return result;
  }

  async create(auth: AuthContext, input: CreateLeaseInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    if (input.document_path) {
      assertOrgScopedStoragePath(input.document_path, auth.organizationId);
    }

    const property = await this.repo.findPropertyInOrg(
      client,
      auth.organizationId,
      input.property_id,
    );

    let tenantUserId = input.tenant_user_id ?? null;
    if (input.client_id) {
      const linkedClient = await this.repo.findClientInOrg(
        client,
        auth.organizationId,
        input.client_id,
      );
      if (!tenantUserId && linkedClient.user_id) {
        tenantUserId = linkedClient.user_id;
      }
    }

    if (input.unit_id) {
      const unit = await this.repo.findUnitOnProperty(
        client,
        auth.organizationId,
        input.property_id,
        input.unit_id,
      );
      if (input.status === 'active') {
        await this.repo.assertNoConflictingActiveLease(
          client,
          auth.organizationId,
          unit.id,
          unit.unit_number,
          unit.status,
        );
      }
    }

    const created = await this.repo.create(client, auth.organizationId, {
      ...input,
      tenant_user_id: tenantUserId,
    });

    if (created.unit_id) {
      await this.repo.recomputeUnitStatusFromLeases(
        client,
        auth.organizationId,
        created.unit_id,
      );
    }

    if (created.status === 'active' && created.client_id) {
      await this.repo.syncClientTypeForLease(
        client,
        auth.organizationId,
        created.client_id,
        property.listing_type,
      );
    }

    try {
      await generateDealStageTasksForLease({
        organizationId: auth.organizationId,
        leaseId: created.id,
        stage: created.status,
        fallbackAssigneeId: auth.userId,
      });
    } catch (taskErr) {
      console.warn('[LeasesService] Deal stage task trigger skipped:', taskErr);
    }

    return created;
  }

  async update(auth: AuthContext, leaseId: string, input: UpdateLeaseInput) {
    const client = createSupabaseUserClient(auth.accessToken);
    const existing = await this.repo.findById(client, auth.organizationId, leaseId);

    const nextPropertyId = input.property_id ?? existing.property_id;
    const nextUnitId = input.unit_id !== undefined ? input.unit_id : existing.unit_id;
    const nextClientId =
      input.client_id !== undefined ? input.client_id : existing.client_id;
    const nextStatus = input.status ?? existing.status;
    const nextStart = input.start_date ?? existing.start_date;
    const nextEnd = input.end_date ?? existing.end_date;

    if (nextEnd < nextStart) {
      throw new BadRequestError('end_date must be on or after start_date');
    }

    if (input.document_path) {
      assertOrgScopedStoragePath(input.document_path, auth.organizationId);
    }

    const property = await this.repo.findPropertyInOrg(
      client,
      auth.organizationId,
      nextPropertyId,
    );

    if (nextClientId) {
      await this.repo.findClientInOrg(client, auth.organizationId, nextClientId);
    }

    if (nextUnitId) {
      const unit = await this.repo.findUnitOnProperty(
        client,
        auth.organizationId,
        nextPropertyId,
        nextUnitId,
      );
      if (nextStatus === 'active') {
        await this.repo.assertNoConflictingActiveLease(
          client,
          auth.organizationId,
          unit.id,
          unit.unit_number,
          unit.status,
          leaseId,
        );
      }
    }

    const updated = await this.repo.update(client, auth.organizationId, leaseId, input);

    if (existing.unit_id && existing.unit_id !== updated.unit_id) {
      await this.repo.recomputeUnitStatusFromLeases(
        client,
        auth.organizationId,
        existing.unit_id,
      );
    }

    if (updated.unit_id) {
      await this.repo.recomputeUnitStatusFromLeases(
        client,
        auth.organizationId,
        updated.unit_id,
      );
    }

    if (updated.status === 'active' && updated.client_id) {
      await this.repo.syncClientTypeForLease(
        client,
        auth.organizationId,
        updated.client_id,
        property.listing_type,
      );
    }

    if (input.status && input.status !== existing.status) {
      try {
        await generateDealStageTasksForLease({
          organizationId: auth.organizationId,
          leaseId: updated.id,
          stage: updated.status,
          fallbackAssigneeId: auth.userId,
        });
      } catch (taskErr) {
        console.warn('[LeasesService] Deal stage task trigger skipped:', taskErr);
      }
    }

    return updated;
  }

  async remove(auth: AuthContext, leaseId: string) {
    const client = createSupabaseUserClient(auth.accessToken);
    const existing = await this.repo.findById(client, auth.organizationId, leaseId);
    await this.repo.remove(client, auth.organizationId, leaseId);

    if (existing.unit_id) {
      await this.repo.recomputeUnitStatusFromLeases(
        client,
        auth.organizationId,
        existing.unit_id,
      );
    }
  }
}
