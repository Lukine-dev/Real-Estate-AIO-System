import { useState } from 'react';
import {
  PAYMENT_STATUSES,
  type PaymentDto,
  type PaymentReceiptDto,
} from '@real-estate/shared';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, Receipt, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { EmptyState, PaginationBar, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { apiClient } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';

export function DashboardPaymentsPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [receipt, setReceipt] = useState<PaymentReceiptDto | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['org-payments', search, statusFilter, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      return apiClient.getList<PaymentDto>(`/payments?${params.toString()}`);
    },
  });

  const openReceipt = async (paymentId: string) => {
    try {
      const res = await apiClient.get<PaymentReceiptDto>(`/payments/${paymentId}/receipt`);
      setReceipt(res.data);
    } catch (err) {
      toast({
        title: 'Receipt unavailable',
        description: err instanceof Error ? err.message : 'Unable to load receipt',
        variant: 'error',
      });
    }
  };

  const payments = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#111318]">Transactions Ledger</h1>
        <p className="text-sm text-[#6B7280]">
          Track settled prototype payments, provider references, and downloadable receipts.
        </p>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#9AA1AE]" />
            <Input
              className="pl-10"
              placeholder="Search reference or receipt #..."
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
            {PAYMENT_STATUSES.map((s) => (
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
        ) : payments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CreditCard className="h-6 w-6" />}
              title="No payments recorded"
              description="Payments settled via PrototypePaymentProvider in the Tenant Portal appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEEF2] bg-[#FAFAFB] text-xs uppercase text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Provider Ref</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F5]">
                {payments.map((pmt) => (
                  <tr key={pmt.id} className="hover:bg-[#FAFAFB]">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-[#111318]">
                      {pmt.provider_reference}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-[#525866]">
                      {pmt.payment_method.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#111318]">
                      {formatCurrency(Number(pmt.amount), pmt.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          pmt.status === 'succeeded'
                            ? 'success'
                            : pmt.status === 'failed'
                              ? 'destructive'
                              : 'secondary'
                        }
                      >
                        {pmt.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#6B7280]">
                      {formatDate(pmt.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {pmt.status === 'succeeded' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void openReceipt(pmt.id)}
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          <span>Receipt</span>
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar page={page} limit={10} total={total} onPageChange={setPage} />
      </Card>

      <Modal
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title={`Payment Receipt — ${receipt?.receipt_number ?? ''}`}
      >
        {receipt && (
          <div className="grid gap-4 rounded-2xl border border-[#BBF7D0] bg-[#E6F9ED] p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-[#15803D]">Invoice</p>
              <p className="font-semibold text-[#111318]">{receipt.invoice_number}</p>
            </div>
            <div>
              <p className="text-xs text-[#15803D]">Amount Paid</p>
              <p className="font-semibold text-[#111318]">
                {formatCurrency(receipt.amount, receipt.currency)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#15803D]">Provider Reference</p>
              <p className="font-mono text-xs text-[#111318]">{receipt.provider_reference}</p>
            </div>
            <div>
              <p className="text-xs text-[#15803D]">Settled At</p>
              <p className="text-[#111318]">{formatDate(receipt.paid_at)}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
