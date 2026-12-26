import { useState } from 'react';
import {
  INQUIRY_STATUSES,
  type ClientWithPropertiesDto,
  type InquiryStatus,
  type ViewingInquiryDto,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Inbox, KeyRound, Search, Trash2, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, PaginationBar, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { HelpTip, Tip } from '@/components/ui/tooltip';
import { QuickAssignModal } from '@/features/dashboard/QuickAssignModal';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { invalidatePortfolioQueries, portfolioKeys } from '@/lib/queryKeys';
import { formatDate } from '@/lib/utils';

interface InquiryRow extends ViewingInquiryDto {
  properties?: { id: string; title: string; slug: string } | null;
}

interface ConvertInquiryResult {
  client: ClientWithPropertiesDto;
  inquiry: ViewingInquiryDto;
  property_id: string;
}

export function DashboardInquiriesPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [assignPrefill, setAssignPrefill] = useState<{
    clientId: string;
    propertyId: string;
  } | null>(null);

  const canDelete = profile?.role === 'owner' || profile?.role === 'manager';

  const { data, isLoading } = useQuery({
    queryKey: portfolioKeys.inquiriesList({ search, statusFilter, page }),
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      return apiClient.getList<InquiryRow>(`/inquiries?${params.toString()}`);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: InquiryStatus }) =>
      apiClient.patch(`/inquiries/${id}`, { status }),
    onSuccess: async () => {
      await invalidatePortfolioQueries(queryClient);
      toast({ title: 'Inquiry status updated', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Update failed', description: err.message, variant: 'error' });
    },
  });

  const convertMutation = useMutation({
    mutationFn: async ({
      id,
      openAssign,
    }: {
      id: string;
      openAssign?: boolean;
    }): Promise<{ result: ConvertInquiryResult; openAssign?: boolean }> => {
      const res = await apiClient.post<ConvertInquiryResult>(`/inquiries/${id}/convert`, {
        client_type: 'prospect',
      });
      return { result: res.data, openAssign };
    },
    onSuccess: async ({ result, openAssign }) => {
      await invalidatePortfolioQueries(queryClient, {
        propertyId: result.property_id,
        clientId: result.client?.id,
      });
      if (openAssign && result.client?.id) {
        setAssignPrefill({
          clientId: result.client.id,
          propertyId: result.property_id,
        });
        toast({
          title: 'Converted to CRM Client',
          description: 'Now choose a unit and dates to assign a lease.',
          variant: 'success',
        });
      } else {
        toast({
          title: 'Converted to CRM Client',
          description: 'Prospect added to your CRM pipeline.',
          variant: 'success',
        });
      }
    },
    onError: (err) => {
      toast({ title: 'Conversion failed', description: err.message, variant: 'error' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/inquiries/${id}`),
    onSuccess: async () => {
      await invalidatePortfolioQueries(queryClient);
      toast({ title: 'Inquiry removed', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: err.message, variant: 'error' });
    },
  });

  const inquiries = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#111318]">Viewing Inquiries</h1>
        <p className="text-sm text-[#6B7280]">
          Review encrypted public inquiries, advance lead stages, and convert prospects to CRM clients.
        </p>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#9AA1AE]" />
            <Input
              className="pl-10"
              placeholder="Search name or email..."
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
            <option value="">All Stages</option>
            {INQUIRY_STATUSES.map((s) => (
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
        ) : inquiries.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Inbox className="h-6 w-6" />}
              title="No viewing inquiries yet"
              description="Requests submitted from your public property pages will appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEEF2] bg-[#FAFAFB] text-xs uppercase text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Lead</th>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">Message (Decrypted)</th>
                  <th className="px-4 py-3">
                    <span className="inline-flex items-center gap-1">
                      Stage
                      <HelpTip text="Track follow-up progress: New -> Contacted -> Scheduled -> Closed." />
                    </span>
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F5]">
                {inquiries.map((inq) => (
                  <tr key={inq.id} className="hover:bg-[#FAFAFB]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#111318]">{inq.name}</p>
                      <p className="text-xs text-[#6B7280]">
                        {inq.email} {inq.phone ? `• ${inq.phone}` : ''}
                      </p>
                      <p className="text-[11px] text-[#9AA1AE]">{formatDate(inq.created_at)}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {inq.properties?.id ? (
                        <Tip label="Open this property in Dashboard">
                          <Link
                            to={`/dashboard/properties/${inq.properties.id}`}
                            className="inline-flex items-center gap-1 rounded-full border border-[#E5E8EE] bg-white px-2.5 py-0.5 text-xs font-medium text-[#111318] transition-colors hover:border-[#D99B66] hover:bg-[#FAF6F1]"
                          >
                            <Building2 className="h-3 w-3 text-[#B57B48]" />
                            <span>{inq.properties.title}</span>
                          </Link>
                        </Tip>
                      ) : (
                        <Badge variant="secondary">Listing</Badge>
                      )}
                    </td>
                    <td className="max-w-xs px-4 py-3 text-xs text-[#525866]">
                      <p className="line-clamp-2">{inq.message}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Tip label="Update where this inquiry sits in your follow-up pipeline">
                        <select
                          value={inq.status}
                          onChange={(e) =>
                            statusMutation.mutate({
                              id: inq.id,
                              status: e.target.value as InquiryStatus,
                            })
                          }
                          className="h-8 rounded-full border border-[#E2E5EB] bg-white px-3 text-xs font-medium capitalize text-[#111318]"
                        >
                          {INQUIRY_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </Tip>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Tip label="Create a CRM client record from this inquiry without creating a lease yet">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => convertMutation.mutate({ id: inq.id })}
                            disabled={convertMutation.isPending}
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            <span>Convert</span>
                          </Button>
                        </Tip>
                        <Tip label="Convert this lead to a client and immediately pre-fill a lease for this property">
                          <Button
                            size="sm"
                            onClick={() =>
                              convertMutation.mutate({ id: inq.id, openAssign: true })
                            }
                            disabled={convertMutation.isPending}
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span>Convert &amp; Assign</span>
                          </Button>
                        </Tip>
                        {canDelete && (
                          <Tip label="Delete this viewing inquiry">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => deleteMutation.mutate(inq.id)}
                              aria-label="Delete inquiry"
                            >
                              <Trash2 className="h-4 w-4 text-[#DC2626]" />
                            </Button>
                          </Tip>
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

      <QuickAssignModal
        open={Boolean(assignPrefill)}
        onClose={() => setAssignPrefill(null)}
        defaultClientId={assignPrefill?.clientId ?? null}
        defaultPropertyId={assignPrefill?.propertyId ?? null}
      />
    </div>
  );
}
