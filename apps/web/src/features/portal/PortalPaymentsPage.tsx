import { useState } from 'react';
import type {
  InvoiceDto,
  PaymentDto,
  PaymentMethod,
  PaymentReceiptDto,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CreditCard, Receipt, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { apiClient } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';

export function PortalPaymentsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('prototype_card');
  const [pendingPayment, setPendingPayment] = useState<PaymentDto | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<PaymentReceiptDto | null>(null);

  const { data: invoices = [] } = useQuery({
    queryKey: ['portal-invoices'],
    queryFn: async () => (await apiClient.getList<InvoiceDto>('/payments/invoices?limit=50')).data,
  });

  const { data: payments = [] } = useQuery({
    queryKey: ['portal-payments'],
    queryFn: async () => (await apiClient.getList<PaymentDto>('/payments?limit=50')).data,
  });

  const checkoutMutation = useMutation({
    mutationFn: (invoiceId: string) =>
      apiClient.post<{ payment: PaymentDto }>('/payments/checkout', {
        invoice_id: invoiceId,
        payment_method: selectedMethod,
      }),
    onSuccess: (res) => {
      setPendingPayment(res.data.payment);
      setActiveReceipt(null);
      toast({ title: 'Prototype checkout session ready', variant: 'info' });
    },
    onError: (err) => {
      toast({ title: 'Checkout failed', description: err.message, variant: 'error' });
    },
  });

  const confirmMutation = useMutation({
    mutationFn: (params: { paymentId: string; outcome: 'succeed' | 'fail' }) =>
      apiClient.post<{
        payment: PaymentDto;
        invoice: InvoiceDto;
        receipt: PaymentReceiptDto | null;
      }>('/payments/confirm', {
        payment_id: params.paymentId,
        simulate_outcome: params.outcome,
      }),
    onSuccess: async (res) => {
      setPendingPayment(null);
      if (res.data.receipt) {
        setActiveReceipt(res.data.receipt);
        toast({ title: 'Payment settled & receipt issued', variant: 'success' });
      } else {
        toast({ title: 'Payment simulated as declined', variant: 'error' });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['portal-invoices'] }),
        queryClient.invalidateQueries({ queryKey: ['portal-payments'] }),
      ]);
    },
    onError: (err) => {
      toast({ title: 'Confirmation error', description: err.message, variant: 'error' });
    },
  });

  const viewReceipt = async (paymentId: string) => {
    try {
      const res = await apiClient.get<PaymentReceiptDto>(`/payments/${paymentId}/receipt`);
      setActiveReceipt(res.data);
    } catch (err) {
      toast({
        title: 'Unable to load receipt',
        description: err instanceof Error ? err.message : 'Receipt unavailable',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111318]">
            Invoices & Prototype Payments
          </h1>
          <p className="text-sm text-[#6B7280]">
            Simulated checkout powered by <code className="text-xs">PrototypePaymentProvider</code>.
          </p>
        </div>

        <div className="flex items-center gap-2 text-sm">
          <span className="text-[#6B7280]">Method:</span>
          <select
            className="h-9 rounded-full border border-[#E2E5EB] bg-white px-3.5 text-sm text-[#111318]"
            value={selectedMethod}
            onChange={(e) => setSelectedMethod(e.target.value as PaymentMethod)}
          >
            <option value="prototype_card">Prototype Card</option>
            <option value="prototype_bank_transfer">Prototype Bank Transfer</option>
            <option value="prototype_wallet">Prototype Wallet</option>
          </select>
        </div>
      </div>

      {pendingPayment && (
        <Card className="border-[#E5D5C3] bg-[#F5EDE4]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="h-5 w-5 text-[#111318]" />
              <span>Prototype Checkout Simulator</span>
            </CardTitle>
            <CardDescription className="text-[#525866]">
              Reference: {pendingPayment.provider_reference} • Amount:{' '}
              {formatCurrency(Number(pendingPayment.amount), pendingPayment.currency)}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button
              onClick={() =>
                confirmMutation.mutate({
                  paymentId: pendingPayment.id,
                  outcome: 'succeed',
                })
              }
              disabled={confirmMutation.isPending}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Simulate Successful Payment</span>
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                confirmMutation.mutate({
                  paymentId: pendingPayment.id,
                  outcome: 'fail',
                })
              }
              disabled={confirmMutation.isPending}
            >
              <XCircle className="h-4 w-4" />
              <span>Simulate Decline</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {activeReceipt && (
        <Card className="border-[#BBF7D0] bg-[#E6F9ED]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-[#15803D]">
              <Receipt className="h-5 w-5" />
              <span>Payment Receipt — {activeReceipt.receipt_number}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm text-[#111318] sm:grid-cols-4">
            <div>
              <p className="text-xs text-[#15803D]">Invoice</p>
              <p className="font-semibold">{activeReceipt.invoice_number}</p>
            </div>
            <div>
              <p className="text-xs text-[#15803D]">Amount Paid</p>
              <p className="font-semibold">
                {formatCurrency(activeReceipt.amount, activeReceipt.currency)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#15803D]">Provider Ref</p>
              <p className="font-mono text-xs">{activeReceipt.provider_reference}</p>
            </div>
            <div>
              <p className="text-xs text-[#15803D]">Paid At</p>
              <p className="font-semibold">{formatDate(activeReceipt.paid_at)}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Invoices</CardTitle>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No invoices found.</p>
          ) : (
            <div className="divide-y divide-[#F1F2F5]">
              {invoices.map((inv) => {
                const payable = inv.status === 'open' || inv.status === 'overdue';
                return (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div>
                      <p className="font-semibold text-[#111318]">
                        {inv.invoice_number} — {inv.description}
                      </p>
                      <p className="text-xs text-[#6B7280]">Due {formatDate(inv.due_date)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-[#111318]">
                        {formatCurrency(Number(inv.amount), inv.currency)}
                      </span>
                      <Badge
                        variant={
                          inv.status === 'paid'
                            ? 'success'
                            : inv.status === 'overdue'
                              ? 'destructive'
                              : 'warning'
                        }
                      >
                        {inv.status}
                      </Badge>
                      {payable && (
                        <Button
                          size="sm"
                          onClick={() => checkoutMutation.mutate(inv.id)}
                          disabled={checkoutMutation.isPending}
                        >
                          Pay Now
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payment History</CardTitle>
        </CardHeader>
        <CardContent>
          {payments.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No payment attempts recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#F1F2F5]">
              {payments.map((pmt) => (
                <div key={pmt.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#111318]">
                      {pmt.provider_reference}
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      {pmt.payment_method.replace(/_/g, ' ')} • {formatDate(pmt.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-[#111318]">
                      {formatCurrency(Number(pmt.amount), pmt.currency)}
                    </span>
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
                    {pmt.status === 'succeeded' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void viewReceipt(pmt.id)}
                      >
                        Receipt
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
