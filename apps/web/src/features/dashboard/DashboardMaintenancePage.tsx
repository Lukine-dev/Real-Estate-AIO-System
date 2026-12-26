import { useState } from 'react';
import {
  MAINTENANCE_PRIORITIES,
  MAINTENANCE_STATUSES,
  type MaintenancePriority,
  type MaintenanceStatus,
  type MaintenanceTicketDto,
  type UserProfileDto,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Paperclip, Search, Trash2, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, PaginationBar, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { formatDate } from '@/lib/utils';

interface TicketRow extends MaintenanceTicketDto {
  properties?: { id: string; title: string } | null;
  units?: { id: string; unit_number: string } | null;
}

export function DashboardMaintenancePage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [page, setPage] = useState(1);

  const canDelete = profile?.role === 'owner' || profile?.role === 'manager';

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

  const staff = (teamRes?.data ?? []).filter((m) => m.role !== 'tenant');

  const updateMutation = useMutation({
    mutationFn: (params: {
      id: string;
      status?: MaintenanceStatus;
      priority?: MaintenancePriority;
      assigned_to?: string | null;
    }) => {
      const { id, ...body } = params;
      return apiClient.patch(`/maintenance/${id}`, body);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-maintenance'] });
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

  const openAttachment = async (path: string) => {
    try {
      const res = await apiClient.post<{ signedUrl: string }>('/storage/signed-read-url', {
        bucket: 'maintenance-attachments',
        path,
      });
      window.open(res.data.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast({
        title: 'Unable to open attachment',
        description: err instanceof Error ? err.message : 'Signed URL generation failed',
        variant: 'error',
      });
    }
  };

  const tickets = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#111318]">Maintenance Triage</h1>
        <p className="text-sm text-[#6B7280]">
          Assign staff, prioritize repairs, inspect private tenant attachments, and resolve tickets.
        </p>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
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
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F5]">
                {tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-[#FAFAFB]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#111318]">{t.title}</p>
                      <p className="line-clamp-1 text-xs text-[#6B7280]">{t.description}</p>
                      <p className="text-[11px] text-[#9AA1AE]">{formatDate(t.created_at)}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#525866]">
                      {t.properties?.title ?? 'Property'}
                      {t.units ? ` • Unit ${t.units.unit_number}` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          t.priority === 'urgent' || t.priority === 'high'
                            ? 'destructive'
                            : 'secondary'
                        }
                      >
                        {t.priority}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={t.assigned_to ?? ''}
                        onChange={(e) =>
                          updateMutation.mutate({
                            id: t.id,
                            assigned_to: e.target.value || null,
                          })
                        }
                        className="h-8 rounded-full border border-[#E2E5EB] bg-white px-3 text-xs text-[#111318]"
                      >
                        <option value="">Unassigned</option>
                        {staff.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.full_name || m.email}
                          </option>
                        ))}
                      </select>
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
                            onClick={() => void openAttachment(t.attachment_paths[0]!)}
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            <span>File ({t.attachment_paths.length})</span>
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
    </div>
  );
}
