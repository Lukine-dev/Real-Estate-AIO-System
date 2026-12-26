import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  createInvoiceSchema,
  INVOICE_STATUSES,
  type CreateInvoiceInput,
  type InvoiceDto,
  type LeaseDto,
  type UserProfileDto,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { EmptyState, PaginationBar, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';

export function DashboardInvoicesPage() {
  const { organization, profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);

  const canManage = profile?.role === 'owner' || profile?.role === 'manager';

  const { data, isLoading } = useQuery({
    queryKey: ['org-invoices', search, statusFilter, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      return apiClient.getList<InvoiceDto>(`/payments/invoices?${params.toString()}`);
    },
  });

  const { data: leasesRes } = useQuery({
    queryKey: ['org-leases-select'],
    queryFn: async () => apiClient.getList<LeaseDto>('/leases?limit=100'),
  });

  const { data: teamRes } = useQuery({
    queryKey: ['org-tenants-invoices'],
    queryFn: async () => apiClient.getList<UserProfileDto>('/profiles/team?limit=100'),
  });

  const form = useForm<CreateInvoiceInput>({
    resolver: zodResolver(createInvoiceSchema),
    defaultValues: {
      description: 'Monthly Rent',
      amount: 2400,
      due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      status: 'open',
      lease_id: null,
      tenant_user_id: null,
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateInvoiceInput) =>
      apiClient.post('/payments/invoices', {
        ...values,
        lease_id: values.lease_id || null,
        tenant_user_id: values.tenant_user_id || null,
      }),
    onSuccess: async () => {
      setModalOpen(false);
      form.reset();
      await queryClient.invalidateQueries({ queryKey: ['org-invoices'] });
      toast({ title: 'Invoice created', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Create failed', description: err.message, variant: 'error' });
    },
  });

  const voidMutation = useMutation({
    mutationFn: (id: string) => apiClient.patch(`/payments/invoices/${id}`, { status: 'void' }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-invoices'] });
      toast({ title: 'Invoice voided', variant: 'info' });
    },
    onError: (err) => {
      toast({ title: 'Void failed', description: err.message, variant: 'error' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/payments/invoices/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-invoices'] });
      toast({ title: 'Invoice deleted', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: err.message, variant: 'error' });
    },
  });

  const invoices = data?.data ?? [];
  const total = data?.meta?.total ?? 0;
  const tenants = (teamRes?.data ?? []).filter((u) => u.role === 'tenant');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#111318]">Invoices</h1>
          <p className="text-sm text-[#6B7280]">
            Issue rent & service invoices using organization billing prefixes, or void unpaid items.
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>Create Invoice</span>
          </Button>
        )}
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#9AA1AE]" />
            <Input
              className="pl-10"
              placeholder="Search invoice # or description..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            className="h-10 rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {INVOICE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <TableSkeleton />
        ) : invoices.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Receipt className="h-6 w-6" />}
              title="No invoices found"
              description="Create an invoice linked to an active lease or tenant account."
              action={canManage ? <Button onClick={() => setModalOpen(true)}>New Invoice</Button> : undefined}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEEF2] bg-[#FAFAFB] text-xs uppercase text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F5]">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#FAFAFB]">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#111318]">
                      {inv.invoice_number}
                    </td>
                    <td className="px-4 py-3 text-[#525866]">{inv.description}</td>
                    <td className="px-4 py-3 text-xs text-[#6B7280]">
                      {formatDate(inv.due_date)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#111318]">
                      {formatCurrency(Number(inv.amount), inv.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          inv.status === 'paid'
                            ? 'success'
                            : inv.status === 'overdue'
                              ? 'destructive'
                              : inv.status === 'void'
                                ? 'secondary'
                                : 'warning'
                        }
                      >
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {canManage && inv.status !== 'paid' && inv.status !== 'void' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => voidMutation.mutate(inv.id)}
                          >
                            <Ban className="h-3.5 w-3.5" />
                            <span>Void</span>
                          </Button>
                        )}
                        {canManage && inv.status !== 'paid' && (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => deleteMutation.mutate(inv.id)}
                          >
                            <Trash2 className="h-4 w-4 text-[#DC2626]" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar page={page} limit={10} total={total} onPageChange={setPage} />
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Invoice">
        <form
          onSubmit={form.handleSubmit((values) => createMutation.mutate(values))}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label>Description</Label>
              <Input {...form.register('description')} />
            </div>
            <div className="space-y-1">
              <Label>Amount ({organization?.currency ?? 'USD'})</Label>
              <Input type="number" step="0.01" {...form.register('amount')} />
            </div>
            <div className="space-y-1">
              <Label>Due Date</Label>
              <Input type="date" {...form.register('due_date')} />
            </div>
            <div className="space-y-1">
              <Label>Linked Lease (optional)</Label>
              <select
                className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
                value={form.watch('lease_id') ?? ''}
                onChange={(e) => form.setValue('lease_id', e.target.value || null)}
              >
                <option value="">None</option>
                {leasesRes?.data.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.start_date} – {l.end_date} ({formatCurrency(Number(l.monthly_rent))})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Tenant Account (optional)</Label>
              <select
                className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
                value={form.watch('tenant_user_id') ?? ''}
                onChange={(e) => form.setValue('tenant_user_id', e.target.value || null)}
              >
                <option value="">None</option>
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name || t.email}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Create Invoice'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
