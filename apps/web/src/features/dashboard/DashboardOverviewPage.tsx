import type {
  InvoiceDto,
  LeaseDto,
  MaintenanceTicketDto,
  PropertyDto,
  ViewingInquiryDto,
} from '@real-estate/shared';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Building2,
  DollarSign,
  FileSignature,
  Inbox,
  Wrench,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { portfolioKeys } from '@/lib/queryKeys';
import { formatCurrency } from '@/lib/utils';

export function DashboardOverviewPage() {
  const { organization } = useAuth();
  const currency = organization?.currency ?? 'USD';

  const { data: properties = [], isLoading: loadingProps } = useQuery({
    queryKey: portfolioKeys.propertiesList({ view: 'overview' }),
    queryFn: async () => (await apiClient.getList<PropertyDto>('/properties?limit=50')).data,
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ['org-invoices', 'overview'],
    queryFn: async () =>
      (await apiClient.getList<InvoiceDto>('/payments/invoices?limit=50')).data,
  });

  const { data: leases = [] } = useQuery({
    queryKey: portfolioKeys.leasesList({ view: 'overview' }),
    queryFn: async () => (await apiClient.getList<LeaseDto>('/leases?limit=50')).data,
  });

  const { data: inquiries = [] } = useQuery({
    queryKey: portfolioKeys.inquiriesList({ view: 'overview' }),
    queryFn: async () =>
      (await apiClient.getList<ViewingInquiryDto>('/inquiries?limit=20')).data,
  });

  const { data: tickets = [] } = useQuery({
    queryKey: ['org-maintenance', 'overview'],
    queryFn: async () =>
      (await apiClient.getList<MaintenanceTicketDto>('/maintenance?limit=20')).data,
  });

  const openReceivables = invoices
    .filter((i) => i.status === 'open' || i.status === 'overdue')
    .reduce((sum, i) => sum + Number(i.amount), 0);

  const settledRevenue = invoices
    .filter((i) => i.status === 'paid')
    .reduce((sum, i) => sum + Number(i.amount), 0);

  const activeLeases = leases.filter((l) => l.status === 'active').length;
  const openTickets = tickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length;
  const newInquiries = inquiries.filter((i) => i.status === 'new').length;
  const publishedCount = properties.filter((p) => p.status === 'published').length;
  const publishedPct =
    properties.length > 0 ? Math.round((publishedCount / properties.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111318]">
            Portfolio Dashboard
          </h1>
          <p className="text-sm text-[#6B7280]">
            {organization?.name} — live operational telemetry across properties, leases, and CRM
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/dashboard/properties">
            <Button size="sm">Manage Properties</Button>
          </Link>
          <Link to="/dashboard/leases">
            <Button size="sm" variant="outline">
              New Lease
            </Button>
          </Link>
        </div>
      </div>

      {/* Aurex Living Dual Progress Strip (Photo 2) */}
      <Card className="p-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-[#6B7280]">Settled Revenue</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-[#111318]">
              {formatCurrency(settledRevenue, currency)}
            </p>
            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#F1F2F5]">
              <div
                className="h-full rounded-full bg-[#111318] transition-all"
                style={{ width: `${Math.min(100, Math.max(12, publishedPct))}%` }}
              />
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-[#6B7280]">Open Receivables</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-[#111318]">
              {formatCurrency(openReceivables, currency)}
            </p>
            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#F5EDE4]">
              <div
                className="h-full rounded-full bg-[#D99B66] transition-all"
                style={{ width: `${openReceivables > 0 ? 48 : 8}%` }}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* KPI Strip with Barcode Micro-Bars (Photo 2 Aurex Living) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          {
            label: 'Properties',
            value: properties.length,
            sub: `${publishedCount} published`,
            icon: Building2,
            to: '/dashboard/properties',
          },
          {
            label: 'Active Leases',
            value: activeLeases,
            sub: `${leases.length} total agreements`,
            icon: FileSignature,
            to: '/dashboard/leases',
          },
          {
            label: 'Open Invoices',
            value: invoices.filter((i) => i.status === 'open' || i.status === 'overdue').length,
            sub: `${invoices.length} total issued`,
            icon: DollarSign,
            to: '/dashboard/invoices',
          },
          {
            label: 'New Inquiries',
            value: newInquiries,
            sub: `${inquiries.length} total leads`,
            icon: Inbox,
            to: '/dashboard/inquiries',
          },
          {
            label: 'Active Tickets',
            value: openTickets,
            sub: `${tickets.length} maintenance logs`,
            icon: Wrench,
            to: '/dashboard/maintenance',
          },
        ].map((kpi) => (
          <Link key={kpi.label} to={kpi.to}>
            <Card className="h-full transition-shadow hover:shadow-[0_12px_30px_rgba(17,19,24,0.07)]">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-[#6B7280]">
                  {kpi.label}
                </CardTitle>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F6F7F9] text-[#111318]">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </CardHeader>
              <CardContent className="flex items-end justify-between">
                <div>
                  <div className="font-display text-2xl font-extrabold text-[#111318]">
                    {kpi.value}
                  </div>
                  <p className="mt-1 text-[11px] text-[#6B7280]">{kpi.sub}</p>
                </div>
                <div className="flex items-end gap-0.5 opacity-60">
                  {[3, 6, 4, 7, 5, 8, 4].map((h, i) => (
                    <span
                      key={i}
                      className="w-[2px] rounded-full bg-[#111318]"
                      style={{ height: `${h * 3}px` }}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Property Object Cards (Photo 2 Aurex Living) + Latest Inquiries */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Property Objects</CardTitle>
            <Link
              to="/dashboard/properties"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#111318] hover:underline"
            >
              Manage all <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {loadingProps ? (
              <Skeleton className="h-48 w-full" />
            ) : properties.length === 0 ? (
              <p className="text-sm text-[#6B7280]">No properties created yet.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                {properties.slice(0, 3).map((prop) => (
                  <Link
                    key={prop.id}
                    to={`/dashboard/properties/${prop.id}/units`}
                    className="group overflow-hidden rounded-2xl border border-[#ECEEF2] bg-[#FAFAFB] p-2.5 transition-all hover:bg-white hover:shadow-md"
                  >
                    <div className="relative h-28 overflow-hidden rounded-xl bg-[#E9ECF2]">
                      {prop.cover_image_url && (
                        <img
                          src={prop.cover_image_url}
                          alt={prop.title}
                          className="h-full w-full object-cover"
                        />
                      )}
                      <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#111318] text-white">
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                    <div className="pt-2.5">
                      <Badge
                        variant={prop.status === 'published' ? 'success' : 'secondary'}
                        className="text-[10px]"
                      >
                        {prop.status}
                      </Badge>
                      <p className="mt-1.5 truncate text-xs font-bold text-[#111318]">
                        {prop.title}
                      </p>
                      <p className="truncate text-[11px] text-[#6B7280]">{prop.city}</p>
                      <p className="mt-1.5 font-display text-sm font-bold text-[#111318]">
                        {formatCurrency(Number(prop.price), currency)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Latest Viewing Inquiries</CardTitle>
            <Link
              to="/dashboard/inquiries"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#111318] hover:underline"
            >
              Triage pipeline <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {inquiries.length === 0 ? (
              <p className="text-sm text-[#6B7280]">No viewing inquiries received yet.</p>
            ) : (
              <div className="divide-y divide-[#F1F2F5]">
                {inquiries.slice(0, 5).map((inq) => (
                  <div key={inq.id} className="flex items-center justify-between py-3">
                    <div className="min-w-0 pr-3">
                      <p className="truncate text-sm font-semibold text-[#111318]">{inq.name}</p>
                      <p className="truncate text-xs text-[#6B7280]">{inq.message}</p>
                    </div>
                    <Badge variant={inq.status === 'new' ? 'warning' : 'success'}>
                      {inq.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
