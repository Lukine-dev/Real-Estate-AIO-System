import type { SequenceStepInput } from '@real-estate/shared';
import { supabaseAdmin } from '../../config/supabase.js';
import { encryptField } from '../../lib/crypto.js';
import { renderMergeTokens, sendMail } from '../../lib/mailer.js';
import { createInAppNotification } from '../notifications/notifications.routes.js';
import { computeOrganizationKpiSummary } from '../reports/reports.routes.js';

export interface InboundLeadPayload {
  organizationId: string;
  propertyId: string;
  name: string;
  email: string;
  phone?: string | null;
  message: string;
  budgetMin?: number | null;
  budgetMax?: number | null;
  preferredLocation?: string | null;
  source?: string;
}

/**
 * Automated Lead Capture Pipeline:
 * 1. Matches or creates a CRM client record with auto-tags, budget, score & round-robin agent.
 * 2. Logs & sends an instant listing reply + in-app booking link (/properties/:slug?book=true).
 * 3. Enrolls the lead in active 'inquiry_created' automation sequences.
 * 4. Notifies the assigned agent in-app.
 */
export async function handleInboundLeadPipeline(payload: InboundLeadPayload): Promise<{
  clientId: string;
  assignedAgentId: string | null;
  enrolledSequenceCount: number;
}> {
  const { data: prop } = await supabaseAdmin
    .from('properties')
    .select('id, title, slug, city, listing_type, property_type, price')
    .eq('id', payload.propertyId)
    .eq('organization_id', payload.organizationId)
    .maybeSingle();

  const { data: org } = await supabaseAdmin
    .from('organizations')
    .select('name, currency')
    .eq('id', payload.organizationId)
    .maybeSingle();

  // Round-robin agent assignment: pick active agent/manager with fewest assigned clients
  const { data: staff } = await supabaseAdmin
    .from('profiles')
    .select('id, full_name, email, role')
    .eq('organization_id', payload.organizationId)
    .eq('is_active', true)
    .in('role', ['agent', 'manager', 'owner'])
    .order('created_at', { ascending: true });

  let assignedAgentId: string | null = staff?.[0]?.id ?? null;
  let assignedAgentName = staff?.[0]?.full_name || 'Portfolio Specialist';

  if (staff && staff.length > 1) {
    const agentsOnly = staff.filter((s) => s.role === 'agent');
    const pool = agentsOnly.length > 0 ? agentsOnly : staff;
    const counts = await Promise.all(
      pool.map(async (member) => {
        const { count } = await supabaseAdmin
          .from('clients')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', payload.organizationId)
          .eq('assigned_agent_id', member.id);
        return { member, count: count ?? 0 };
      }),
    );
    counts.sort((a, b) => a.count - b.count);
    if (counts[0]) {
      assignedAgentId = counts[0].member.id;
      assignedAgentName = counts[0].member.full_name || 'Portfolio Specialist';
    }
  }

  const tags = Array.from(
    new Set(
      [
        prop?.listing_type,
        prop?.property_type?.replace('_', '-'),
        (payload.preferredLocation || prop?.city || '').toLowerCase().trim(),
        payload.budgetMax && Number(payload.budgetMax) >= 100_000 ? 'high-budget' : undefined,
        payload.source && payload.source !== 'website' ? payload.source : undefined,
      ].filter((t): t is string => Boolean(t && t.length > 0)),
    ),
  );

  let leadScore = 25;
  if (payload.phone) leadScore += 20;
  if (payload.budgetMax || payload.budgetMin) leadScore += 20;
  if (payload.message.length > 40) leadScore += 15;
  if (prop) leadScore += 20;
  leadScore = Math.min(100, leadScore);

  const { data: existingClient } = await supabaseAdmin
    .from('clients')
    .select('id, assigned_agent_id, tags')
    .eq('organization_id', payload.organizationId)
    .ilike('email', payload.email)
    .maybeSingle();

  let clientId: string;
  if (existingClient) {
    clientId = existingClient.id as string;
    const mergedTags = Array.from(new Set([...(existingClient.tags ?? []), ...tags]));
    await supabaseAdmin
      .from('clients')
      .update({
        tags: mergedTags,
        ...(payload.budgetMin !== undefined ? { budget_min: payload.budgetMin } : {}),
        ...(payload.budgetMax !== undefined ? { budget_max: payload.budgetMax } : {}),
        ...(payload.preferredLocation ? { preferred_location: payload.preferredLocation } : {}),
        lead_score: leadScore,
      })
      .eq('id', clientId);
    if (existingClient.assigned_agent_id) {
      assignedAgentId = existingClient.assigned_agent_id as string;
    }
  } else {
    const { data: created, error: createErr } = await supabaseAdmin
      .from('clients')
      .insert({
        organization_id: payload.organizationId,
        assigned_agent_id: assignedAgentId,
        full_name: payload.name,
        email: payload.email,
        phone: payload.phone ? encryptField(payload.phone) : null,
        client_type: 'lead',
        tags,
        budget_min: payload.budgetMin ?? null,
        budget_max: payload.budgetMax ?? null,
        preferred_location: payload.preferredLocation ?? prop?.city ?? null,
        source: payload.source ?? 'website',
        lead_score: leadScore,
        notes: encryptField(`Auto-captured lead (${prop?.title ?? 'Inquiry'}): ${payload.message}`),
      })
      .select('id')
      .single();

    if (createErr || !created) {
      throw new Error(createErr?.message ?? 'Failed to capture CRM lead');
    }
    clientId = created.id as string;
  }

  // Log instant automated reply + in-app booking link
  const bookingLink = prop?.slug ? `/properties/${prop.slug}?book=true` : '/properties';
  const currency = org?.currency ?? 'PHP';
  const instantSubject = prop
    ? `Your Inquiry for ${prop.title} — ${org?.name ?? 'EstateOS'}`
    : `Thank you for contacting ${org?.name ?? 'EstateOS'}`;
  const instantBody = [
    `Hi ${payload.name},`,
    '',
    prop
      ? `Thank you for inquiring about ${prop.title} (${prop.city}) listed at ${currency} ${Number(prop.price).toLocaleString()}.`
      : `Thank you for reaching out to ${org?.name ?? 'our team'}.`,
    `${assignedAgentName} has been assigned to assist you.`,
    '',
    `You can schedule an in-person or private walkthrough directly inside our portal here: ${bookingLink}`,
  ].join('\n');

  await supabaseAdmin.from('message_logs').insert({
    organization_id: payload.organizationId,
    client_id: clientId,
    channel: 'email',
    direction: 'outbound',
    subject: instantSubject,
    body: instantBody,
    status: 'sent',
  });

  await sendMail({
    to: payload.email,
    subject: instantSubject,
    text: instantBody,
  });

  // Enroll lead into active sequences for inquiry_created
  const { data: activeSeqs } = await supabaseAdmin
    .from('automation_sequences')
    .select('id, steps')
    .eq('organization_id', payload.organizationId)
    .eq('trigger_event', 'inquiry_created')
    .eq('is_active', true);

  let enrolledCount = 0;
  for (const seq of activeSeqs ?? []) {
    const steps = (seq.steps as SequenceStepInput[]) ?? [];
    if (steps.length === 0) continue;
    const firstDelayHours = Number(steps[0]?.delay_hours ?? 0);
    const nextRun = new Date(Date.now() + firstDelayHours * 3600 * 1000).toISOString();

    const { data: existingEnroll } = await supabaseAdmin
      .from('sequence_enrollments')
      .select('id')
      .eq('sequence_id', seq.id)
      .eq('client_id', clientId)
      .eq('status', 'active')
      .maybeSingle();

    if (!existingEnroll) {
      await supabaseAdmin.from('sequence_enrollments').insert({
        organization_id: payload.organizationId,
        sequence_id: seq.id,
        client_id: clientId,
        property_id: payload.propertyId,
        current_step: 0,
        next_run_at: nextRun,
        status: 'active',
      });
      enrolledCount++;
    }
  }

  await createInAppNotification({
    organizationId: payload.organizationId,
    userId: assignedAgentId,
    title: `New Lead Assigned: ${payload.name}`,
    message: prop
      ? `${payload.name} inquired about ${prop.title} (Score ${leadScore}/100).`
      : `${payload.name} submitted a new inquiry.`,
    linkPath: '/dashboard/clients',
  });

  return {
    clientId,
    assignedAgentId,
    enrolledSequenceCount: enrolledCount,
  };
}

/**
 * Shared scheduled job runner invoked by POST /api/jobs/run-automations.
 */
export async function runScheduledAutomationsJob(filterOrgId?: string): Promise<{
  processedEnrollments: number;
  taskAlerts: number;
  appointmentReminders: number;
  leaseRenewalAlerts: number;
  snapshotsCreated: number;
}> {
  const now = new Date();
  const nowIso = now.toISOString();

  // 1. Due sequence enrollments
  let enrollQuery = supabaseAdmin
    .from('sequence_enrollments')
    .select('*, automation_sequences(*), clients(id, full_name, email, assigned_agent_id), properties(title, slug, price)')
    .eq('status', 'active')
    .lte('next_run_at', nowIso)
    .limit(50);

  if (filterOrgId) enrollQuery = enrollQuery.eq('organization_id', filterOrgId);
  const { data: dueEnrollments } = await enrollQuery;

  let processedEnrollments = 0;
  for (const row of dueEnrollments ?? []) {
    const seq = row.automation_sequences as { id: string; name: string; steps: SequenceStepInput[]; is_active: boolean } | null;
    const client = row.clients as { id: string; full_name: string; email: string } | null;
    const prop = row.properties as { title?: string; slug?: string; price?: number } | null;

    if (!seq || !seq.is_active || !client) continue;
    const step = seq.steps?.[row.current_step];
    if (!step) {
      await supabaseAdmin
        .from('sequence_enrollments')
        .update({ status: 'completed' })
        .eq('id', row.id);
      continue;
    }

    const { data: org } = await supabaseAdmin
      .from('organizations')
      .select('name')
      .eq('id', row.organization_id)
      .maybeSingle();

    const tokens = {
      client_name: client.full_name,
      property_title: prop?.title ?? 'our featured residences',
      booking_link: prop?.slug ? `/properties/${prop.slug}?book=true` : '/properties',
      organization_name: org?.name ?? 'EstateOS',
    };

    const subject = renderMergeTokens(step.subject, tokens);
    const body = renderMergeTokens(step.body_template, tokens);

    await supabaseAdmin.from('message_logs').insert({
      organization_id: row.organization_id,
      client_id: client.id,
      channel: step.channel,
      direction: 'outbound',
      subject,
      body,
      status: 'sent',
    });

    if (step.channel === 'email') {
      await sendMail({ to: client.email, subject, text: body });
    }

    const nextIdx = row.current_step + 1;
    const nextStep = seq.steps?.[nextIdx];
    if (nextStep) {
      const nextRunAt = new Date(
        now.getTime() + Number(nextStep.delay_hours ?? 24) * 3600 * 1000,
      ).toISOString();
      await supabaseAdmin
        .from('sequence_enrollments')
        .update({ current_step: nextIdx, next_run_at: nextRunAt })
        .eq('id', row.id);
    } else {
      await supabaseAdmin
        .from('sequence_enrollments')
        .update({ current_step: nextIdx, status: 'completed' })
        .eq('id', row.id);
    }
    processedEnrollments++;
  }

  // Scope organization list for checks
  let orgsQuery = supabaseAdmin.from('organizations').select('id');
  if (filterOrgId) orgsQuery = orgsQuery.eq('id', filterOrgId);
  const { data: orgs } = await orgsQuery;

  const todayDate = nowIso.slice(0, 10);
  const tomorrowDate = new Date(now.getTime() + 24 * 3600 * 1000).toISOString().slice(0, 10);

  let taskAlerts = 0;
  let appointmentReminders = 0;
  let leaseRenewalAlerts = 0;
  let snapshotsCreated = 0;

  for (const org of orgs ?? []) {
    // 2. Tasks due within 24 hours
    const { data: dueTasks } = await supabaseAdmin
      .from('tasks')
      .select('id, title, assigned_to, due_date')
      .eq('organization_id', org.id)
      .neq('status', 'done')
      .gte('due_date', todayDate)
      .lte('due_date', tomorrowDate);

    for (const task of dueTasks ?? []) {
      const title = `Task Due Soon: ${task.title}`;
      const { count } = await supabaseAdmin
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', org.id)
        .eq('title', title)
        .gte('created_at', `${todayDate}T00:00:00.000Z`);
      if (!count) {
        await createInAppNotification({
          organizationId: org.id,
          userId: task.assigned_to,
          title,
          message: `Due on ${task.due_date}. Open Tasks to mark complete.`,
          linkPath: '/dashboard/tasks',
        });
        taskAlerts++;
      }
    }

    // 3. Appointments within next 24h
    const in24h = new Date(now.getTime() + 24 * 3600 * 1000).toISOString();
    const { data: upcomingAppts } = await supabaseAdmin
      .from('appointments')
      .select('id, title, agent_id, start_at')
      .eq('organization_id', org.id)
      .in('status', ['scheduled', 'confirmed'])
      .gte('start_at', nowIso)
      .lte('start_at', in24h);

    for (const appt of upcomingAppts ?? []) {
      const title = `Upcoming Viewing: ${appt.title}`;
      const { count } = await supabaseAdmin
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', org.id)
        .eq('title', title)
        .gte('created_at', `${todayDate}T00:00:00.000Z`);
      if (!count) {
        await createInAppNotification({
          organizationId: org.id,
          userId: appt.agent_id,
          title,
          message: `Scheduled within 24 hours (${new Date(appt.start_at).toLocaleString()}).`,
          linkPath: '/dashboard/calendar',
        });
        appointmentReminders++;
      }
    }

    // 4. Expiring leases at 60/30/14 days
    const in60d = new Date(now.getTime() + 60 * 86400000).toISOString().slice(0, 10);
    const { data: expiringLeases } = await supabaseAdmin
      .from('leases')
      .select('id, end_date, properties(title), clients(full_name)')
      .eq('organization_id', org.id)
      .eq('status', 'active')
      .gte('end_date', todayDate)
      .lte('end_date', in60d);

    for (const lease of expiringLeases ?? []) {
      const daysLeft = Math.ceil(
        (new Date(lease.end_date).getTime() - now.getTime()) / 86400000,
      );
      if ([60, 30, 14, 7].includes(daysLeft) || daysLeft <= 14) {
        const propName = (lease.properties as { title?: string } | null)?.title ?? 'Lease';
        const clientName = (lease.clients as { full_name?: string } | null)?.full_name ?? 'Resident';
        const title = `Lease Renewal Window: ${propName} (${daysLeft}d)`;
        const { count } = await supabaseAdmin
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', org.id)
          .eq('title', title)
          .gte('created_at', `${todayDate}T00:00:00.000Z`);
        if (!count) {
          await createInAppNotification({
            organizationId: org.id,
            title,
            message: `${clientName}'s lease ends on ${lease.end_date}. Prepare renewal in Document Studio.`,
            linkPath: '/dashboard/leases',
          });
          leaseRenewalAlerts++;
        }
      }
    }

    // 5. Periodic KPI snapshot (once per week per org)
    const weekAgo = new Date(now.getTime() - 7 * 86400000).toISOString();
    const { count: recentSnapshots } = await supabaseAdmin
      .from('kpi_snapshots')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', org.id)
      .gte('created_at', weekAgo);

    if (!recentSnapshots) {
      const summary = await computeOrganizationKpiSummary(org.id);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
      await supabaseAdmin.from('kpi_snapshots').insert({
        organization_id: org.id,
        period_start: monthStart,
        period_end: todayDate,
        metrics: summary,
      });
      snapshotsCreated++;
    }
  }

  return {
    processedEnrollments,
    taskAlerts,
    appointmentReminders,
    leaseRenewalAlerts,
    snapshotsCreated,
  };
}
