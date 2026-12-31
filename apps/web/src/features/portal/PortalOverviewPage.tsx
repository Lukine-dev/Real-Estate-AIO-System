import { useState } from 'react';
import type { InvoiceDto, LeaseDto } from '@real-estate/shared';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, FileText, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';

export function PortalOverviewPage() {
  const { profile, organization } = useAuth();
  const { toast } = useToast();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const { data: leasesRes } = useQuery({
    queryKey: ['portal-leases', profile?.id],
    enabled: Boolean(profile?.id),
    queryFn: async () => apiClient.getList<LeaseDto>('/leases?limit=20'),
  });

  const { data: invoicesRes } = useQuery({
    queryKey: ['portal-invoices'],
    queryFn: async () => apiClient.getList<InvoiceDto>('/payments/invoices?limit=50'),
  });

  const leases = leasesRes?.data ?? [];
  const invoices = invoicesRes?.data ?? [];
  const openInvoices = invoices.filter((i) => i.status === 'open' || i.status === 'overdue');

  const handleOpenLeaseDoc = async (documentPath: string) => {
    try {
      const res = await apiClient.post<{ signedUrl: string }>('/storage/signed-read-url', {
        bucket: 'lease-docs',
        path: documentPath,
      });
      setPreviewUrl(res.data.signedUrl);
    } catch (err) {
      toast({
        title: 'Unable to open document',
        description: err instanceof Error ? err.message : 'Signed URL failed',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111318]">
            Welcome, {profile?.full_name || 'Tenant'}
          </h1>
          <p className="text-sm text-[#6B7280]">
            Manage your active lease, invoices, and maintenance requests with {organization?.name}.
          </p>
        </div>
        <Link to="/portal/maintenance">
          <Button variant="outline" size="sm">
            <Wrench className="h-4 w-4" />
            <span>Report Maintenance</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#D99B66]" />
              <span>Active Leases</span>
            </CardTitle>
            <CardDescription>Your current residential or commercial agreements</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {leases.length === 0 ? (
              <p className="text-sm text-[#6B7280]">No leases linked to your account yet.</p>
            ) : (
              leases.map((lease) => (
                <div
                  key={lease.id}
                  className="flex items-center justify-between rounded-2xl border border-[#ECEEF2] bg-[#FAFAFB] p-3.5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-[#111318]">
                      {formatCurrency(Number(lease.monthly_rent), organization?.currency ?? 'USD')}
                      /mo
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      {formatDate(lease.start_date)} – {formatDate(lease.end_date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={lease.status === 'active' ? 'success' : 'secondary'}>
                      {lease.status}
                    </Badge>
                    {lease.document_path && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleOpenLeaseDoc(lease.document_path!)}
                      >
                        Signed PDF
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-[#D99B66]" />
              <span>Open Invoices</span>
            </CardTitle>
            <CardDescription>Pay rent and utility invoices securely</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {openInvoices.length === 0 ? (
              <p className="text-sm text-[#6B7280]">All invoices are settled.</p>
            ) : (
              openInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between rounded-2xl border border-[#ECEEF2] bg-[#FAFAFB] p-3.5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-[#111318]">{inv.invoice_number}</p>
                    <p className="text-xs text-[#6B7280]">
                      {inv.description} • Due {formatDate(inv.due_date)}
                    </p>
                  </div>
                  <span className="font-semibold text-[#111318]">
                    {formatCurrency(Number(inv.amount), inv.currency)}
                  </span>
                </div>
              ))
            )}
            <Link to="/portal/payments" className="block">
              <Button className="w-full" variant="outline">
                Go to Payments &amp; Receipts
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      <Modal
        open={Boolean(previewUrl)}
        onClose={() => setPreviewUrl(null)}
        title="Lease Document Preview"
      >
        {previewUrl && (
          <iframe
            src={previewUrl}
            title="Signed lease preview"
            className="h-[70vh] w-full rounded-xl border border-[#0A0A0A]/10"
          />
        )}
      </Modal>
    </div>
  );
}
