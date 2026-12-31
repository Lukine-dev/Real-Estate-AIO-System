import type { LeaseStatus, TemplateTaskItem } from '@real-estate/shared';
import { supabaseAdmin } from '../../config/supabase.js';
import { createInAppNotification } from '../notifications/notifications.routes.js';

const DEFAULT_STAGE_TEMPLATES: Partial<Record<LeaseStatus, TemplateTaskItem[]>> = {
  draft: [
    {
      title: 'Prepare and verify draft lease terms',
      description: 'Confirm monthly rent, deposit, and move-in dates before sending for signature.',
      offset_days: 1,
      default_assignee_role: 'agent',
    },
    {
      title: 'Generate Lease Agreement in Document Studio',
      description: 'Create merged lease contract from template and review clauses.',
      offset_days: 2,
      default_assignee_role: 'manager',
    },
  ],
  pending_signature: [
    {
      title: 'Collect in-app tenant signature',
      description: 'Open Document Studio and capture signature from resident or representative.',
      offset_days: 2,
      default_assignee_role: 'agent',
    },
    {
      title: 'Verify security deposit invoice',
      description: 'Confirm opening deposit invoice is issued in Invoices & Payments.',
      offset_days: 3,
      default_assignee_role: 'manager',
    },
  ],
  active: [
    {
      title: 'Complete Move-In Checklist & key handover',
      description: 'Fill move-in inspection checklist in Document Studio and record utility meter reads.',
      offset_days: 0,
      default_assignee_role: 'agent',
    },
    {
      title: 'Send Tenant Welcome Packet',
      description: 'Deliver house rules, emergency contacts, and Portal login instructions.',
      offset_days: 1,
      default_assignee_role: 'manager',
    },
  ],
};

function addDaysIsoDate(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

/**
 * Generates milestone transaction tasks whenever a lease enters a deal stage,
 * avoiding duplicates for the same lease + task title.
 */
export async function generateDealStageTasksForLease(params: {
  organizationId: string;
  leaseId: string;
  stage: LeaseStatus;
  fallbackAssigneeId?: string | null;
}): Promise<number> {
  const { data: tplRow } = await supabaseAdmin
    .from('deal_stage_templates')
    .select('tasks')
    .eq('organization_id', params.organizationId)
    .eq('trigger_stage', params.stage)
    .maybeSingle();

  const templateTasks: TemplateTaskItem[] =
    (tplRow?.tasks as TemplateTaskItem[] | undefined) ??
    DEFAULT_STAGE_TEMPLATES[params.stage] ??
    [];

  if (templateTasks.length === 0) return 0;

  const { data: existingTasks } = await supabaseAdmin
    .from('tasks')
    .select('title')
    .eq('organization_id', params.organizationId)
    .eq('linked_type', 'lease')
    .eq('linked_id', params.leaseId);

  const existingTitles = new Set((existingTasks ?? []).map((t) => t.title));

  const { data: staffMembers } = await supabaseAdmin
    .from('profiles')
    .select('id, role')
    .eq('organization_id', params.organizationId)
    .eq('is_active', true)
    .in('role', ['owner', 'manager', 'agent']);

  const toInsert = templateTasks
    .filter((item) => !existingTitles.has(item.title))
    .map((item) => {
      const matchedRoleUser =
        staffMembers?.find((m) => m.role === item.default_assignee_role)?.id ??
        staffMembers?.[0]?.id ??
        params.fallbackAssigneeId ??
        null;

      return {
        organization_id: params.organizationId,
        linked_type: 'lease',
        linked_id: params.leaseId,
        title: item.title,
        description: item.description ?? null,
        assigned_to: matchedRoleUser,
        due_date: addDaysIsoDate(item.offset_days),
        status: 'todo',
      };
    });

  if (toInsert.length === 0) return 0;

  const { error } = await supabaseAdmin.from('tasks').insert(toInsert);
  if (error) {
    console.warn('[generateDealStageTasksForLease] Failed:', error.message);
    return 0;
  }

  await createInAppNotification({
    organizationId: params.organizationId,
    title: `Deal stage updated to ${params.stage.replace('_', ' ')}`,
    message: `${toInsert.length} transaction task${toInsert.length === 1 ? '' : 's'} generated automatically.`,
    linkPath: '/dashboard/tasks',
  });

  return toInsert.length;
}
