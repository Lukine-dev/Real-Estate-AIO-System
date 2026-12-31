import { useState } from 'react';
import {
  LEASE_STATUSES,
  TASK_LINKED_TYPES,
  TASK_STATUSES,
  type LeaseDto,
  type LeaseStatus,
  type PropertyDto,
  type TaskDto,
  type TaskLinkedType,
  type TaskStatus,
  type UserProfileDto,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Circle, Clock, ListChecks, Plus, Settings2, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { EmptyState, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { cn, formatDate } from '@/lib/utils';

export function DashboardTasksPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [tplOpen, setTplOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [linkedType, setLinkedType] = useState<TaskLinkedType>('lease');
  const [linkedId, setLinkedId] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [dueDate, setDueDate] = useState('');

  // Stage template editor state
  const [tplStage, setTplStage] = useState<LeaseStatus>('pending_signature');
  const [tplTitle, setTplTitle] = useState('Collect digital signature in Document Studio');
  const [tplOffsetDays, setTplOffsetDays] = useState(2);

  const isAdmin = profile?.role === 'owner' || profile?.role === 'manager';

  const { data: tasksRes, isLoading } = useQuery({
    queryKey: ['org-tasks', statusFilter],
    queryFn: async () => {
      const qs = statusFilter ? `?status=${statusFilter}` : '';
      return apiClient.getList<TaskDto>(`/tasks${qs}`);
    },
  });

  const { data: teamRes } = useQuery({
    queryKey: ['org-team-tasks'],
    queryFn: async () => apiClient.getList<UserProfileDto>('/profiles/team?limit=50'),
  });

  const { data: propsRes } = useQuery({
    queryKey: ['tasks-picker-props'],
    enabled: modalOpen,
    queryFn: async () => apiClient.getList<PropertyDto>('/properties?limit=50'),
  });

  const { data: leasesRes } = useQuery({
    queryKey: ['tasks-picker-leases'],
    enabled: modalOpen,
    queryFn: async () => apiClient.getList<LeaseDto>('/leases?limit=50'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/tasks', {
        title,
        description: description || null,
        linked_type: linkedType,
        linked_id: linkedId,
        assigned_to: assignedTo || null,
        due_date: dueDate || null,
        status: 'todo',
      }),
    onSuccess: async () => {
      setModalOpen(false);
      setTitle('');
      setDescription('');
      await queryClient.invalidateQueries({ queryKey: ['org-tasks'] });
      toast({ title: 'Task added', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Create failed', description: err.message, variant: 'error' });
    },
  });

  const statusMutation = useMutation({
    mutationFn: (p: { id: string; status: TaskStatus }) =>
      apiClient.patch(`/tasks/${p.id}`, { status: p.status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-tasks'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/tasks/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-tasks'] });
      toast({ title: 'Task deleted', variant: 'success' });
    },
  });

  const saveTemplateMutation = useMutation({
    mutationFn: () =>
      apiClient.put('/tasks/templates', {
        trigger_stage: tplStage,
        tasks: [
          {
            title: tplTitle,
            offset_days: tplOffsetDays,
            default_assignee_role: 'manager',
          },
        ],
      }),
    onSuccess: () => {
      setTplOpen(false);
      toast({ title: 'Deal stage template updated', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: err.message, variant: 'error' });
    },
  });

  const tasks = tasksRes?.data ?? [];
  const staff = (teamRes?.data ?? []).filter((m) => m.role !== 'tenant');

  const pickerOptions =
    linkedType === 'lease'
      ? (leasesRes?.data ?? []).map((l) => ({
          id: l.id,
          label: `Lease (${l.start_date} → ${l.end_date})`,
        }))
      : (propsRes?.data ?? []).map((p) => ({
          id: p.id,
          label: p.title,
        }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0A0A0A]/10 pb-5">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B8933F]">
            Transaction Coordination
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Tasks &amp; Deal Checklists
          </h1>
          <p className="mt-1 text-sm text-[#525252]">
            Milestones auto-generate when leases change stage, or create manual operational tasks below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-full border border-[#0A0A0A]/15 bg-[#FAF9F6] p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={cn(
                'rounded-full px-3.5 py-1 text-xs font-medium',
                viewMode === 'list' ? 'bg-[#0A0A0A] text-white' : 'text-[#525252]',
              )}
            >
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={cn(
                'rounded-full px-3.5 py-1 text-xs font-medium',
                viewMode === 'board' ? 'bg-[#0A0A0A] text-white' : 'text-[#525252]',
              )}
            >
              Board
            </button>
          </div>

          {isAdmin && (
            <Button size="sm" variant="outline" onClick={() => setTplOpen(true)}>
              <Settings2 className="h-3.5 w-3.5 text-[#C6A255]" />
              <span>Stage Templates</span>
            </Button>
          )}
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            <span>Add Task</span>
          </Button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {['', ...TASK_STATUSES].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={cn(
              'rounded-full border px-4 py-1 text-xs font-medium capitalize transition-colors',
              statusFilter === s
                ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                : 'border-[#0A0A0A]/15 bg-white text-[#525252] hover:border-[#C6A255]',
            )}
          >
            {s ? s.replace('_', ' ') : 'All'}
          </button>
        ))}
      </div>

      {isLoading ? (
        <TableSkeleton />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-6 w-6" />}
          title="No transaction tasks yet"
          description="Tasks auto-create when leases move stages, or click Add Task to coordinate deliverables."
          action={
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>Create First Task</span>
            </Button>
          }
        />
      ) : viewMode === 'list' ? (
        <div className="divide-y divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10 bg-white">
          {tasks.map((task) => {
            const assignee = staff.find((s) => s.id === task.assigned_to);
            return (
              <div
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 hover:bg-[#FAF9F6]/60"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      statusMutation.mutate({
                        id: task.id,
                        status: task.status === 'done' ? 'todo' : 'done',
                      })
                    }
                    className="mt-0.5 text-[#0A0A0A] hover:text-[#B8933F]"
                    aria-label="Toggle task complete"
                  >
                    {task.status === 'done' ? (
                      <CheckCircle2 className="h-5 w-5 text-[#15803D]" />
                    ) : task.status === 'in_progress' ? (
                      <Clock className="h-5 w-5 text-[#C6A255]" />
                    ) : (
                      <Circle className="h-5 w-5 text-[#9AA1AE]" />
                    )}
                  </button>
                  <div>
                    <p
                      className={cn(
                        'font-display text-sm font-semibold text-[#0A0A0A]',
                        task.status === 'done' && 'line-through text-[#8C8C8C]',
                      )}
                    >
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="mt-0.5 text-xs text-[#6B7280]">{task.description}</p>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#737373]">
                      <span className="uppercase tracking-wider text-[#B8933F]">
                        {task.linked_type}
                      </span>
                      {task.due_date && <span>· Due {formatDate(task.due_date)}</span>}
                      {assignee && <span>· {assignee.full_name || assignee.email}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={task.status}
                    onChange={(e) =>
                      statusMutation.mutate({
                        id: task.id,
                        status: e.target.value as TaskStatus,
                      })
                    }
                    className="h-8 rounded-full border border-[#0A0A0A]/15 bg-white px-3 text-xs capitalize"
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                  {isAdmin && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteMutation.mutate(task.id)}
                    >
                      <Trash2 className="h-4 w-4 text-[#DC2626]" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-3">
          {TASK_STATUSES.map((colStatus) => {
            const colTasks = tasks.filter((t) => t.status === colStatus);
            return (
              <div key={colStatus} className="space-y-3 border-t-2 border-[#C6A255] pt-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em] text-[#0A0A0A]">
                    {colStatus.replace('_', ' ')}
                  </h2>
                  <Badge variant="secondary">{colTasks.length}</Badge>
                </div>

                <div className="divide-y divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10 bg-white">
                  {colTasks.length === 0 ? (
                    <p className="p-4 text-xs text-[#8C8C8C]">No tasks in this stage.</p>
                  ) : (
                    colTasks.map((t) => (
                      <div key={t.id} className="space-y-2 p-3.5">
                        <p className="text-sm font-semibold text-[#0A0A0A]">{t.title}</p>
                        <div className="flex items-center justify-between text-[11px] text-[#6B7280]">
                          <span className="uppercase text-[#B8933F]">{t.linked_type}</span>
                          <span>{t.due_date ? formatDate(t.due_date) : 'No due date'}</span>
                        </div>
                        <div className="flex gap-1.5 pt-1">
                          {TASK_STATUSES.filter((s) => s !== colStatus).map((nextS) => (
                            <button
                              key={nextS}
                              type="button"
                              onClick={() => statusMutation.mutate({ id: t.id, status: nextS })}
                              className="rounded-full border border-[#0A0A0A]/15 px-2.5 py-0.5 text-[10px] capitalize hover:border-[#C6A255]"
                            >
                              Move to {nextS.replace('_', ' ')}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Transaction Task"
        description="Coordinate lease handovers, inspections, or client deliverables."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Inspect unit keys prior to move-in"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Linked Record Type</Label>
              <select
                value={linkedType}
                onChange={(e) => {
                  setLinkedType(e.target.value as TaskLinkedType);
                  setLinkedId('');
                }}
                className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
              >
                {TASK_LINKED_TYPES.map((lt) => (
                  <option key={lt} value={lt}>
                    {lt}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Target Record</Label>
              <select
                value={linkedId}
                onChange={(e) => setLinkedId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
              >
                <option value="">Select record...</option>
                {pickerOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Assignee</Label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
              >
                <option value="">Unassigned</option>
                {staff.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name || m.email}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Due Date</Label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional checklist notes..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={createMutation.isPending || !title.trim() || !linkedId}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? 'Saving...' : 'Create Task'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Deal Stage Template Config Modal */}
      <Modal
        open={tplOpen}
        onClose={() => setTplOpen(false)}
        title="Configure Deal Stage Checklist"
        description="Automatically create milestone tasks whenever a lease transitions into a selected stage."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Trigger Lease Stage</Label>
            <select
              value={tplStage}
              onChange={(e) => setTplStage(e.target.value as LeaseStatus)}
              className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
            >
              {LEASE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Auto-Generated Task Title</Label>
            <Input value={tplTitle} onChange={(e) => setTplTitle(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Due Offset (Days from stage change)</Label>
            <Input
              type="number"
              min={0}
              value={tplOffsetDays}
              onChange={(e) => setTplOffsetDays(Number(e.target.value))}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setTplOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={saveTemplateMutation.isPending}
              onClick={() => saveTemplateMutation.mutate()}
            >
              Save Template
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
