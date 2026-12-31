import { useState } from 'react';
import {
  MAINTENANCE_PRIORITIES,
  MAINTENANCE_STATUSES,
  type MaintenancePriority,
  type MaintenanceStatus,
  type MaintenanceTicketDto,
  type UserProfileDto,
  type VendorDto,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Paperclip, Plus, Search, Trash2, Users, Wrench } from 'lucide-react';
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
import { cn, formatCurrency, formatDate } from '@/lib/utils';

interface TicketRow extends MaintenanceTicketDto {
  properties?: { id: string; title: string } | null;
  units?: { id: string; unit_number: string } | null;
}

export function DashboardMaintenancePage() {
  const { profile, organization } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'tickets' | 'vendors'>('tickets');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [page, setPage] = useState(1);

  // In-app attachment preview modal (zero external redirect)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewPath, setPreviewPath] = useState<string>('');

  // Cost edit modal
  const [costTicket, setCostTicket] = useState<TicketRow | null>(null);
  const [estCost, setEstCost] = useState('');
  const [actCost, setActCost] = useState('');
  const [schedDate, setSchedDate] = useState('');

  // Vendor create modal
  const [vendorOpen, setVendorOpen] = useState(false);
  const [vendorName, setVendorName] = useState('');
  const [vendorSpecialty, setVendorSpecialty] = useState('plumbing');
  const [vendorEmail, setVendorEmail] = useState('');
  const [vendorPhone, setVendorPhone] = useState('');

  const canDelete = profile?.role === 'owner' || profile?.role === 'manager';
  const currency = organization?.currency ?? 'PHP';

  const { data, isLoading } = useQuery({
    queryKey: ['org-maintenance', search, statusFilter, priorityFilter, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (priorityFilter) params.set('priority', priorityFilter);
      return apiClient.getList<TicketRow>(`/maintenance?${params.toString()}`);
    },
  });

  const { data: teamRes } = useQuery({
    queryKey: ['org-team-maintenance'],
    queryFn: async () => apiClient.getList<UserProfileDto>('/profiles/team?limit=50'),
  });

  const { data: vendorsRes } = useQuery({
    queryKey: ['org-vendors'],
    queryFn: async () => apiClient.getList<VendorDto>('/vendors'),
  });

  const staff = (teamRes?.data ?? []).filter((m) => m.role !== 'tenant');
  const vendors = vendorsRes?.data ?? [];

  const updateMutation = useMutation({
    mutationFn: (params: {
      id: string;
      status?: MaintenanceStatus;
      priority?: MaintenancePriority;
      assigned_to?: string | null;
      assigned_vendor_id?: string | null;
      scheduled_date?: string | null;
      estimated_cost?: number | null;
      actual_cost?: number | null;
    }) => {
      const { id, ...body } = params;
      return apiClient.patch(`/maintenance/${id}`, body);
    },
    onSuccess: async () => {
      setCostTicket(null);
      await queryClient.invalidateQueries({ queryKey: ['org-maintenance'] });
      await queryClient.invalidateQueries({ queryKey: ['reports-summary'] });
      await queryClient.invalidateQueries({ queryKey: ['org-expenses'] });
      await queryClient.invalidateQueries({ queryKey: ['in-app-notifications'] });
      toast({ title: 'Ticket updated', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Update failed', description: err.message, variant: 'error' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/maintenance/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-maintenance'] });
      toast({ title: 'Ticket deleted', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: err.message, variant: 'error' });
    },
  });

  const createVendorMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/vendors', {
        name: vendorName,
        specialty: vendorSpecialty,
        email: vendorEmail || null,
        phone: vendorPhone || null,
      }),
    onSuccess: async () => {
      setVendorOpen(false);
      setVendorName('');
      setVendorEmail('');
      setVendorPhone('');
      await queryClient.invalidateQueries({ queryKey: ['org-vendors'] });
      toast({ title: 'Vendor added (contact encrypted)', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Create failed', description: err.message, variant: 'error' });
    },
  });

  const deleteVendorMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/vendors/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-vendors'] });
      toast({ title: 'Vendor removed', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Remove failed', description: err.message, variant: 'error' });
    },
  });

  const openAttachmentInApp = async (path: string) => {
    try {
      const res = await apiClient.post<{ signedUrl: string }>('/storage/signed-read-url', {
        bucket: 'maintenance-attachments',
        path,
      });
      setPreviewPath(path);
      setPreviewUrl(res.data.signedUrl);
    } catch (err) {
      toast({
        title: 'Unable to preview attachment',
        description: err instanceof Error ? err.message : 'Signed URL failed',
        variant: 'error',
      });
    }
  };

  const tickets = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0A0A0A]/10 pb-5">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B8933F]">
            Property Care &amp; Cost Tracking
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A]">
            Maintenance &amp; Vendors
          </h1>
          <p className="mt-1 text-sm text-[#525252]">
            Dispatch trusted vendors, preview tenant attachments in-app, and auto-log repair costs into Reports.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-full border border-[#0A0A0A]/15 bg-[#FAF9F6] p-1">
            <button
              type="button"
              onClick={() => setTab('tickets')}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-medium',
                tab === 'tickets' ? 'bg-[#0A0A0A] text-white' : 'text-[#525252]',
              )}
            >
              Tickets ({total})
            </button>
            <button
              type="button"
              onClick={() => setTab('vendors')}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-medium',
                tab === 'vendors' ? 'bg-[#0A0A0A] text-white' : 'text-[#525252]',
              )}
            >
              Vendors ({vendors.length})
            </button>
          </div>

          {tab === 'vendors' && (
            <Button size="sm" onClick={() => setVendorOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>Add Vendor</span>
            </Button>
          )}
        </div>
      </div>

      {tab === 'tickets' ? (
        <>
          <Card className="p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#9AA1AE]" />
                <Input
                  className="pl-10"
                  placeholder="Search ticket title or description..."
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
                {MAINTENANCE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                className="h-10 rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Priorities</option>
                {MAINTENANCE_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </Card>

          <Card className="overflow-hidden">
            {isLoading ? (
              <TableSkeleton />
            ) : tickets.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Wrench className="h-6 w-6" />}
                  title="No maintenance tickets"
                  description="Tickets reported by tenants or staff will appear here for triage."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#ECEEF2] bg-[#FAFAFB] text-xs uppercase text-[#6B7280]">
                    <tr>
                      <th className="px-4 py-3">Ticket</th>
                      <th className="px-4 py-3">Property</th>
                      <th className="px-4 py-3">Staff / Vendor</th>
                      <th className="px-4 py-3">Cost</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F2F5]">
                    {tickets.map((t) => (
                      <tr key={t.id} className="hover:bg-[#FAFAFB]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-[#111318]">{t.title}</p>
                            <Badge
                              variant={
                                t.priority === 'urgent' || t.priority === 'high'
                                  ? 'destructive'
                                  : 'secondary'
                              }
                            >
                              {t.priority}
                            </Badge>
                          </div>
                          <p className="line-clamp-1 text-xs text-[#6B7280]">{t.description}</p>
                          <p className="text-[11px] text-[#9AA1AE]">{formatDate(t.created_at)}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#525866]">
                          {t.properties?.title ?? 'Property'}
                          {t.units ? ` • Unit ${t.units.unit_number}` : ''}
                        </td>
                        <td className="space-y-1.5 px-4 py-3">
                          <select
                            value={t.assigned_to ?? ''}
                            onChange={(e) =>
                              updateMutation.mutate({
                                id: t.id,
                                assigned_to: e.target.value || null,
                              })
                            }
                            className="block h-7 rounded-full border border-[#E2E5EB] bg-white px-2.5 text-xs text-[#111318]"
                          >
                            <option value="">Staff: Unassigned</option>
                            {staff.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.full_name || m.email}
                              </option>
                            ))}
                          </select>
                          <select
                            value={t.assigned_vendor_id ?? ''}
                            onChange={(e) =>
                              updateMutation.mutate({
                                id: t.id,
                                assigned_vendor_id: e.target.value || null,
                              })
                            }
                            className="block h-7 rounded-full border border-[#C6A255]/50 bg-[#FAF9F6] px-2.5 text-xs text-[#111318]"
                          >
                            <option value="">Vendor: None</option>
                            {vendors.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.name} ({v.specialty})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setCostTicket(t);
                              setEstCost(t.estimated_cost ? String(t.estimated_cost) : '');
                              setActCost(t.actual_cost ? String(t.actual_cost) : '');
                              setSchedDate(t.scheduled_date ?? '');
                            }}
                            className="rounded-lg border border-[#0A0A0A]/15 px-2.5 py-1 text-left hover:border-[#C6A255]"
                          >
                            <p className="font-medium text-[#0A0A0A]">
                              Act:{' '}
                              {t.actual_cost
                                ? formatCurrency(Number(t.actual_cost), currency)
                                : '—'}
                            </p>
                            <p className="text-[10px] text-[#6B7280]">
                              Est:{' '}
                              {t.estimated_cost
                                ? formatCurrency(Number(t.estimated_cost), currency)
                                : 'Set'}
                            </p>
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={t.status}
                            onChange={(e) =>
                              updateMutation.mutate({
                                id: t.id,
                                status: e.target.value as MaintenanceStatus,
                              })
                            }
                            className="h-8 rounded-full border border-[#E2E5EB] bg-white px-3 text-xs font-medium capitalize text-[#111318]"
                          >
                            {MAINTENANCE_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-2">
                            {t.attachment_paths?.length > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void openAttachmentInApp(t.attachment_paths[0]!)}
                              >
                                <Paperclip className="h-3.5 w-3.5" />
                                <span>Preview ({t.attachment_paths.length})</span>
                              </Button>
                            )}
                            {canDelete && (
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => deleteMutation.mutate(t.id)}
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
        </>
      ) : (
        <div className="divide-y divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10 bg-white">
          {vendors.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={<Users className="h-6 w-6" />}
                title="No contractors or vendors yet"
                description="Store plumbing, electrical, and general contractors cleanly with encrypted contact info."
                action={
                  <Button size="sm" onClick={() => setVendorOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add First Vendor</span>
                  </Button>
                }
              />
            </div>
          ) : (
            vendors.map((v) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 text-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-[#0A0A0A]">{v.name}</p>
                    <Badge variant="secondary" className="capitalize">
                      {v.specialty}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#6B7280]">
                    {v.email || 'No email'} · {v.phone || 'No phone'}
                  </p>
                </div>
                {canDelete && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => deleteVendorMutation.mutate(v.id)}
                  >
                    <Trash2 className="h-4 w-4 text-[#DC2626]" />
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Schedule & Cost Modal */}
      <Modal
        open={Boolean(costTicket)}
        onClose={() => setCostTicket(null)}
        title={`Schedule & Costs — ${costTicket?.title ?? ''}`}
        description="Marking a ticket resolved with an actual cost creates an Expense record automatically."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Scheduled Repair Date</Label>
            <Input
              type="date"
              value={schedDate}
              onChange={(e) => setSchedDate(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Estimated Cost ({currency})</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={estCost}
                onChange={(e) => setEstCost(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Actual Cost ({currency})</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={actCost}
                onChange={(e) => setActCost(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCostTicket(null)}>
              Cancel
            </Button>
            <Button
              disabled={updateMutation.isPending}
              onClick={() =>
                updateMutation.mutate({
                  id: costTicket!.id,
                  scheduled_date: schedDate || null,
                  estimated_cost: estCost ? Number(estCost) : null,
                  actual_cost: actCost ? Number(actCost) : null,
                })
              }
            >
              Save Schedule &amp; Cost
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add Vendor Modal */}
      <Modal
        open={vendorOpen}
        onClose={() => setVendorOpen(false)}
        title="Add Contractor / Vendor"
        description="Email and phone numbers are encrypted at rest with AES-256-GCM."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Vendor / Company Name</Label>
            <Input
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              placeholder="e.g. Metro Plumbing & HVAC"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Specialty</Label>
            <Input
              value={vendorSpecialty}
              onChange={(e) => setVendorSpecialty(e.target.value)}
              placeholder="plumbing, electrical, general, carpentry..."
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Email (optional)</Label>
              <Input
                type="email"
                value={vendorEmail}
                onChange={(e) => setVendorEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Phone (optional)</Label>
              <Input value={vendorPhone} onChange={(e) => setVendorPhone(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setVendorOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={createVendorMutation.isPending || !vendorName.trim()}
              onClick={() => createVendorMutation.mutate()}
            >
              Save Vendor
            </Button>
          </div>
        </div>
      </Modal>

      {/* 100% In-App Attachment Preview Modal */}
      <Modal
        open={Boolean(previewUrl)}
        onClose={() => setPreviewUrl(null)}
        title="Maintenance Attachment Preview"
        description={previewPath}
      >
        {previewUrl &&
          (previewPath.toLowerCase().endsWith('.pdf') ? (
            <iframe
              src={previewUrl}
              title="Maintenance PDF preview"
              className="h-[65vh] w-full rounded-xl border border-[#0A0A0A]/10"
            />
          ) : (
            <img
              src={previewUrl}
              alt="Maintenance attachment"
              className="max-h-[65vh] w-full rounded-xl object-contain"
            />
          ))}
      </Modal>
    </div>
  );
}
