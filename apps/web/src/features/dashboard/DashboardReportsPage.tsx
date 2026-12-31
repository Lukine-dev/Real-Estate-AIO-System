import { useState } from 'react';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  type ExpenseDto,
  type InvoiceDto,
  type KpiSnapshotDto,
  type KpiSummaryDto,
  type PaymentMethod,
  type PropertyDto,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Download, Plus, Receipt, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';

interface ReportsResponse {
  summary: KpiSummaryDto;
  snapshots: KpiSnapshotDto[];
}

export function DashboardReportsPage() {
  const { profile, organization } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [expenseModal, setExpenseModal] = useState(false);
  const [paymentModal, setPaymentModal] = useState(false);

  const [expCategory, setExpCategory] = useState<string>('maintenance');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expPropId, setExpPropId] = useState('');

  const [payInvoiceId, setPayInvoiceId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('bank_transfer');
  const [payRef, setPayRef] = useState('');

  const isAdmin = profile?.role === 'owner' || profile?.role === 'manager';

  const { data: reportsRes, isLoading } = useQuery({
    queryKey: ['reports-summary'],
    queryFn: async () => (await apiClient.get<ReportsResponse>('/reports/summary')).data,
  });

  const { data: expensesRes } = useQuery({
    queryKey: ['org-expenses'],
    queryFn: async () => apiClient.getList<ExpenseDto>('/expenses'),
  });

  const { data: propsRes } = useQuery({
    queryKey: ['reports-props'],
    enabled: expenseModal,
    queryFn: async () => apiClient.getList<PropertyDto>('/properties?limit=50'),
  });

  const { data: invoicesRes } = useQuery({
    queryKey: ['reports-open-invoices'],
    enabled: paymentModal,
    queryFn: async () => apiClient.getList<InvoiceDto>('/payments/invoices?limit=50'),
  });

  const createExpenseMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/expenses', {
        category: expCategory,
        description: expDesc,
        amount: Number(expAmount),
        property_id: expPropId || null,
        currency: organization?.currency ?? 'PHP',
      }),
    onSuccess: async () => {
      setExpenseModal(false);
      setExpDesc('');
      setExpAmount('');
      await queryClient.invalidateQueries({ queryKey: ['reports-summary'] });
      await queryClient.invalidateQueries({ queryKey: ['org-expenses'] });
      toast({ title: 'Expense recorded', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: err.message, variant: 'error' });
    },
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/expenses/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reports-summary'] });
      await queryClient.invalidateQueries({ queryKey: ['org-expenses'] });
      toast({ title: 'Expense deleted', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: err.message, variant: 'error' });
    },
  });

  const recordPaymentMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/payments/record', {
        invoice_id: payInvoiceId,
        amount_paid: Number(payAmount),
        payment_method: payMethod,
        reference_no: payRef || null,
      }),
    onSuccess: async () => {
      setPaymentModal(false);
      setPayAmount('');
      setPayRef('');
      await queryClient.invalidateQueries({ queryKey: ['reports-summary'] });
      await queryClient.invalidateQueries({ queryKey: ['org-invoices'] });
      await queryClient.invalidateQueries({ queryKey: ['org-payments'] });
      toast({ title: 'Payment recorded & invoice settled', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Record failed', description: err.message, variant: 'error' });
    },
  });

  const snapshotMutation = useMutation({
    mutationFn: () => apiClient.post('/reports/snapshots'),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reports-summary'] });
      toast({ title: 'KPI snapshot saved', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Snapshot failed', description: err.message, variant: 'error' });
    },
  });

  const handleExportCsv = async () => {
    try {
      const csv = await apiClient.downloadText('/reports/export?type=ledger');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `estateos-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({ title: 'CSV ledger downloaded', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Export failed',
        description: err instanceof Error ? err.message : 'Unable to export CSV',
        variant: 'error',
      });
    }
  };

  const summary = reportsRes?.summary;
  const snapshots = reportsRes?.snapshots ?? [];
  const expenses = expensesRes?.data ?? [];
  const currency = summary?.currency ?? organization?.currency ?? 'PHP';

  const maxFinancialBar = Math.max(
    1,
    summary?.rent_collected ?? 0,
    summary?.overdue_amount ?? 0,
    summary?.total_expenses ?? 0,
    Math.abs(summary?.net_operating_income ?? 0),
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0A0A0A]/10 pb-5">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B8933F]">
            Financial &amp; Portfolio Analytics
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            KPI Reports &amp; Ledger
          </h1>
          <p className="mt-1 text-sm text-[#525252]">
            Real-time NOI, occupancy, lead conversion, maintenance expenses, and audit-ready CSV exports.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button size="sm" variant="outline" onClick={() => void handleExportCsv()}>
            <Download className="h-3.5 w-3.5 text-[#C6A255]" />
            <span>Export CSV Ledger</span>
          </Button>
          {isAdmin && (
            <>
              <Button size="sm" variant="outline" onClick={() => snapshotMutation.mutate()}>
                <Camera className="h-3.5 w-3.5 text-[#C6A255]" />
                <span>Save Snapshot</span>
              </Button>
              <Button size="sm" variant="outline" onClick={() => setPaymentModal(true)}>
                <Receipt className="h-3.5 w-3.5" />
                <span>Record Payment</span>
              </Button>
            </>
          )}
          <Button size="sm" onClick={() => setExpenseModal(true)}>
            <Plus className="h-3.5 w-3.5" />
            <span>Log Expense</span>
          </Button>
        </div>
      </div>

      {isLoading || !summary ? (
        <TableSkeleton />
      ) : (
        <>
          {/* Editorial Hairline KPI Strip */}
          <div className="grid grid-cols-2 divide-y divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10 bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            {[
              {
                label: 'Net Operating Income',
                value: formatCurrency(summary.net_operating_income, currency),
                sub: 'Rent Collected − Expenses',
              },
              {
                label: 'Unit Occupancy',
                value: `${summary.occupancy_rate_percent}%`,
                sub: `${summary.occupied_units} of ${summary.total_units} occupied`,
              },
              {
                label: 'Active Leads & Conversion',
                value: `${summary.active_leads}`,
                sub: `${summary.conversion_rate_percent}% converted (${summary.total_clients} total)`,
              },
              {
                label: 'Overdue Invoices',
                value: formatCurrency(summary.overdue_amount, currency),
                sub: `${formatCurrency(summary.open_invoices_amount, currency)} total open`,
              },
            ].map((kpi) => (
              <div key={kpi.label} className="px-5 py-6">
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#B8933F]">
                  {kpi.label}
                </p>
                <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#0A0A0A]">
                  {kpi.value}
                </p>
                <p className="mt-1 text-xs text-[#6B7280]">{kpi.sub}</p>
              </div>
            ))}
          </div>

          {/* Minimalist Horizontal Revenue vs Expense Chart + Snapshot History */}
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="space-y-4 border-t border-[#C6A255]/50 bg-[#FAF9F6] p-6 lg:col-span-7">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#B8933F]">
                Cashflow Breakdown
              </p>
              <div className="space-y-4 pt-2">
                {[
                  {
                    label: 'Rent Collected',
                    amount: summary.rent_collected,
                    color: 'bg-[#0A0A0A]',
                  },
                  {
                    label: 'Overdue Receivables',
                    amount: summary.overdue_amount,
                    color: 'bg-[#C6A255]',
                  },
                  {
                    label: 'Maintenance Spend',
                    amount: summary.maintenance_spend,
                    color: 'bg-[#6B7280]',
                  },
                  {
                    label: 'Total Operating Expenses',
                    amount: summary.total_expenses,
                    color: 'bg-[#9AA1AE]',
                  },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium text-[#0A0A0A]">
                      <span>{bar.label}</span>
                      <span>{formatCurrency(bar.amount, currency)}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0A0A0A]/10">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${bar.color}`}
                        style={{
                          width: `${Math.max(3, Math.round((bar.amount / maxFinancialBar) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4 border-t border-[#0A0A0A]/15 bg-white p-6 lg:col-span-5">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#B8933F]">
                Saved KPI Snapshots ({snapshots.length})
              </p>
              {snapshots.length === 0 ? (
                <p className="text-xs text-[#6B7280]">
                  No snapshots saved yet. Click Save Snapshot or wait for the scheduled job runner.
                </p>
              ) : (
                <div className="divide-y divide-[#0A0A0A]/10">
                  {snapshots.slice(0, 5).map((snap) => (
                    <div key={snap.id} className="flex items-center justify-between py-2.5 text-xs">
                      <div>
                        <p className="font-semibold text-[#0A0A0A]">
                          {snap.period_start} → {snap.period_end}
                        </p>
                        <p className="text-[#6B7280]">
                          Occ {snap.metrics.occupancy_rate_percent}% · Conv{' '}
                          {snap.metrics.conversion_rate_percent}%
                        </p>
                      </div>
                      <span className="font-display font-semibold text-[#0A0A0A]">
                        {formatCurrency(snap.metrics.net_operating_income, snap.metrics.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Expenses Ledger */}
          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">
              Property Expenses ({expenses.length})
            </h2>
            <div className="divide-y divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10 bg-white">
              {expenses.length === 0 ? (
                <p className="p-6 text-sm text-[#6B7280]">
                  No expenses logged yet. Resolving maintenance tickets with an actual cost creates expenses automatically.
                </p>
              ) : (
                expenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-[#0A0A0A]">{exp.description}</p>
                      <p className="text-xs text-[#6B7280]">
                        <span className="uppercase tracking-wider text-[#B8933F]">
                          {exp.category}
                        </span>{' '}
                        · {formatDate(exp.incurred_at)}
                        {exp.properties ? ` · ${exp.properties.title}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-display font-semibold text-[#0A0A0A]">
                        {formatCurrency(Number(exp.amount), exp.currency)}
                      </span>
                      {isAdmin && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteExpenseMutation.mutate(exp.id)}
                        >
                          <Trash2 className="h-4 w-4 text-[#DC2626]" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {/* Log Expense Modal */}
      <Modal
        open={expenseModal}
        onClose={() => setExpenseModal(false)}
        title="Log Operating Expense"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Property (optional)</Label>
              <select
                value={expPropId}
                onChange={(e) => setExpPropId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
              >
                <option value="">Portfolio-wide</option>
                {(propsRes?.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Input
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="e.g. Lobby HVAC preventive servicing"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Amount ({currency})</Label>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setExpenseModal(false)}>
              Cancel
            </Button>
            <Button
              disabled={createExpenseMutation.isPending || !expDesc.trim() || !expAmount}
              onClick={() => createExpenseMutation.mutate()}
            >
              Save Expense
            </Button>
          </div>
        </div>
      </Modal>

      {/* Record Manual Invoice Payment Modal */}
      <Modal
        open={paymentModal}
        onClose={() => setPaymentModal(false)}
        title="Record Invoice Payment"
        description="Log bank transfer, cash, or check settlements directly inside the ledger."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Invoice</Label>
            <select
              value={payInvoiceId}
              onChange={(e) => {
                const id = e.target.value;
                setPayInvoiceId(id);
                const found = (invoicesRes?.data ?? []).find((i) => i.id === id);
                if (found) setPayAmount(String(found.amount));
              }}
              className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
            >
              <option value="">Select open invoice...</option>
              {(invoicesRes?.data ?? [])
                .filter((i) => i.status !== 'paid' && i.status !== 'void')
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.invoice_number} — {i.description} ({i.amount} {i.currency})
                  </option>
                ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Amount Paid</Label>
              <Input
                type="number"
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Method</Label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Reference Number (optional)</Label>
            <Input
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="e.g. BPI-2026-99182"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setPaymentModal(false)}>
              Cancel
            </Button>
            <Button
              disabled={recordPaymentMutation.isPending || !payInvoiceId || !payAmount}
              onClick={() => recordPaymentMutation.mutate()}
            >
              Confirm Settlement
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
