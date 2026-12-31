import { Router } from 'express';
import {
  createExpenseSchema,
  updateExpenseSchema,
  uuidSchema,
  type KpiSummaryDto,
} from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { BadRequestError, NotFoundError } from '../../common/errors.js';
import { createSupabaseUserClient, supabaseAdmin } from '../../config/supabase.js';
import { authenticate } from '../../middleware/auth.js';
import { requireAuthContext, requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';

export async function computeOrganizationKpiSummary(
  organizationId: string,
): Promise<KpiSummaryDto> {
  const [
    orgRes,
    clientsRes,
    unitsRes,
    invoicesRes,
    paymentsRes,
    expensesRes,
    tasksRes,
    apptsRes,
  ] = await Promise.all([
    supabaseAdmin.from('organizations').select('currency').eq('id', organizationId).single(),
    supabaseAdmin.from('clients').select('client_type').eq('organization_id', organizationId),
    supabaseAdmin.from('units').select('status').eq('organization_id', organizationId),
    supabaseAdmin.from('invoices').select('amount, status').eq('organization_id', organizationId),
    supabaseAdmin
      .from('payments')
      .select('amount, status')
      .eq('organization_id', organizationId)
      .eq('status', 'succeeded'),
    supabaseAdmin
      .from('expenses')
      .select('amount, category')
      .eq('organization_id', organizationId),
    supabaseAdmin
      .from('tasks')
      .select('status')
      .eq('organization_id', organizationId)
      .neq('status', 'done'),
    supabaseAdmin
      .from('appointments')
      .select('status, start_at')
      .eq('organization_id', organizationId)
      .in('status', ['scheduled', 'confirmed'])
      .gte('start_at', new Date().toISOString()),
  ]);

  const clients = clientsRes.data ?? [];
  const totalClients = clients.length;
  const activeLeads = clients.filter(
    (c) => c.client_type === 'lead' || c.client_type === 'prospect',
  ).length;
  const converted = clients.filter(
    (c) => c.client_type === 'tenant' || c.client_type === 'buyer',
  ).length;
  const conversionRate =
    totalClients > 0 ? Math.round((converted / totalClients) * 1000) / 10 : 0;

  const units = unitsRes.data ?? [];
  const totalUnits = units.length;
  const occupiedUnits = units.filter((u) => u.status === 'occupied').length;
  const occupancyRate =
    totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 1000) / 10 : 0;

  const invoices = invoicesRes.data ?? [];
  const overdueAmount = invoices
    .filter((i) => i.status === 'overdue')
    .reduce((sum, i) => sum + Number(i.amount), 0);
  const openAmount = invoices
    .filter((i) => i.status === 'open' || i.status === 'overdue')
    .reduce((sum, i) => sum + Number(i.amount), 0);

  const rentCollected = (paymentsRes.data ?? []).reduce(
    (sum, p) => sum + Number(p.amount),
    0,
  );

  const expenses = expensesRes.data ?? [];
  const maintenanceSpend = expenses
    .filter((e) => e.category === 'maintenance')
    .reduce((sum, e) => sum + Number(e.amount), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);

  return {
    currency: orgRes.data?.currency ?? 'PHP',
    active_leads: activeLeads,
    total_clients: totalClients,
    conversion_rate_percent: conversionRate,
    total_units: totalUnits,
    occupied_units: occupiedUnits,
    occupancy_rate_percent: occupancyRate,
    rent_collected: rentCollected,
    overdue_amount: overdueAmount,
    open_invoices_amount: openAmount,
    maintenance_spend: maintenanceSpend,
    total_expenses: totalExpenses,
    net_operating_income: rentCollected - totalExpenses,
    open_tasks_count: tasksRes.data?.length ?? 0,
    upcoming_appointments_count: apptsRes.data?.length ?? 0,
  };
}

export const expensesRouter = Router();
expensesRouter.use(authenticate);

expensesRouter.get(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const { data, error } = await client
      .from('expenses')
      .select('*, properties:property_id(id, title)')
      .eq('organization_id', auth.organizationId)
      .order('incurred_at', { ascending: false });

    if (error) throw new BadRequestError(error.message);
    res.json({ success: true, data: data ?? [], meta: { total: data?.length ?? 0 } });
  }),
);

expensesRouter.post(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  validate(createExpenseSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const body = req.body as z.infer<typeof createExpenseSchema>;

    const { data, error } = await client
      .from('expenses')
      .insert({
        ...body,
        organization_id: auth.organizationId,
      })
      .select('*, properties:property_id(id, title)')
      .single();

    if (error) throw new BadRequestError(error.message);
    res.status(201).json({ success: true, data });
  }),
);

expensesRouter.patch(
  '/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(updateExpenseSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const body = req.body as z.infer<typeof updateExpenseSchema>;

    const { data, error } = await client
      .from('expenses')
      .update(body)
      .eq('id', String(req.params.id))
      .eq('organization_id', auth.organizationId)
      .select('*, properties:property_id(id, title)')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Expense not found');
    res.json({ success: true, data });
  }),
);

expensesRouter.delete(
  '/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const { error, count } = await supabaseAdmin
      .from('expenses')
      .delete({ count: 'exact' })
      .eq('id', String(req.params.id))
      .eq('organization_id', auth.organizationId);

    if (error) throw new BadRequestError(error.message);
    if (!count) throw new NotFoundError('Expense not found');
    res.json({ success: true, data: { deleted: true } });
  }),
);

export const reportsRouter = Router();
reportsRouter.use(authenticate);

reportsRouter.get(
  '/summary',
  requireRoles('owner', 'manager', 'agent'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const [summary, snapshotsRes] = await Promise.all([
      computeOrganizationKpiSummary(auth.organizationId),
      supabaseAdmin
        .from('kpi_snapshots')
        .select('*')
        .eq('organization_id', auth.organizationId)
        .order('created_at', { ascending: false })
        .limit(12),
    ]);

    res.json({
      success: true,
      data: {
        summary,
        snapshots: snapshotsRes.data ?? [],
      },
    });
  }),
);

reportsRouter.post(
  '/snapshots',
  requireRoles('owner', 'manager'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const summary = await computeOrganizationKpiSummary(auth.organizationId);
    const now = new Date();
    const periodEnd = now.toISOString().slice(0, 10);
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);

    const { data, error } = await supabaseAdmin
      .from('kpi_snapshots')
      .insert({
        organization_id: auth.organizationId,
        period_start: periodStart,
        period_end: periodEnd,
        metrics: summary,
      })
      .select('*')
      .single();

    if (error) throw new BadRequestError(error.message);
    res.status(201).json({ success: true, data });
  }),
);

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

reportsRouter.get(
  '/export',
  requireRoles('owner', 'manager', 'agent'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);

    const [paymentsRes, expensesRes, invoicesRes] = await Promise.all([
      supabaseAdmin
        .from('payments')
        .select('id, amount, currency, payment_method, status, reference_no, receipt_number, paid_at, created_at')
        .eq('organization_id', auth.organizationId)
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('expenses')
        .select('id, category, description, amount, currency, incurred_at, properties:property_id(title)')
        .eq('organization_id', auth.organizationId)
        .order('incurred_at', { ascending: false }),
      supabaseAdmin
        .from('invoices')
        .select('invoice_number, description, amount, currency, due_date, status')
        .eq('organization_id', auth.organizationId)
        .order('due_date', { ascending: false }),
    ]);

    const rows: string[][] = [
      ['Record Type', 'Date', 'Category / Method', 'Reference / Number', 'Description', 'Status', 'Currency', 'Signed Amount'],
    ];

    for (const p of paymentsRes.data ?? []) {
      rows.push([
        'Payment',
        (p.paid_at ?? p.created_at ?? '').slice(0, 10),
        p.payment_method,
        p.reference_no ?? p.receipt_number ?? p.id,
        'Rent / Invoice Settlement',
        p.status,
        p.currency,
        p.status === 'succeeded' ? String(Number(p.amount)) : '0',
      ]);
    }

    for (const e of expensesRes.data ?? []) {
      const propTitle = (e.properties as { title?: string } | null)?.title;
      rows.push([
        'Expense',
        e.incurred_at,
        e.category,
        e.id,
        propTitle ? `${e.description} (${propTitle})` : e.description,
        'recorded',
        e.currency,
        String(-Math.abs(Number(e.amount))),
      ]);
    }

    for (const inv of invoicesRes.data ?? []) {
      rows.push([
        'Invoice',
        inv.due_date,
        'receivable',
        inv.invoice_number,
        inv.description,
        inv.status,
        inv.currency,
        String(Number(inv.amount)),
      ]);
    }

    const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="estateos-ledger-${new Date().toISOString().slice(0, 10)}.csv"`,
    );
    res.status(200).send(csv);
  }),
);
