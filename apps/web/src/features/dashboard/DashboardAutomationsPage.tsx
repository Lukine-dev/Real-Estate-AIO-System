import { useState } from 'react';
import {
  MESSAGE_CHANNELS,
  SEQUENCE_TRIGGER_EVENTS,
  type AutomationSequenceDto,
  type MessageChannel,
  type MessageLogDto,
  type SequenceEnrollmentDto,
  type SequenceStepInput,
  type SequenceTriggerEvent,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, Pause, Pencil, Play, Plus, RefreshCw, Trash2, Zap } from 'lucide-react';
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

export function DashboardAutomationsPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'sequences' | 'enrollments' | 'messages'>('sequences');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSeq, setEditingSeq] = useState<AutomationSequenceDto | null>(null);

  const [name, setName] = useState('New Inquiry Instant Follow-Up');
  const [triggerEvent, setTriggerEvent] = useState<SequenceTriggerEvent>('inquiry_created');
  const [steps, setSteps] = useState<SequenceStepInput[]>([
    {
      delay_hours: 24,
      channel: 'email',
      subject: 'Still interested in {{property_title}}?',
      body_template:
        'Hi {{client_name}}, just checking in from {{organization_name}}! You can pick a viewing time directly here: {{booking_link}}',
    },
  ]);

  const isAdmin = profile?.role === 'owner' || profile?.role === 'manager';

  const { data: seqRes, isLoading: seqLoading } = useQuery({
    queryKey: ['automation-sequences'],
    queryFn: async () => apiClient.getList<AutomationSequenceDto>('/sequences'),
  });

  const { data: enrollRes } = useQuery({
    queryKey: ['automation-enrollments'],
    queryFn: async () => apiClient.getList<SequenceEnrollmentDto>('/sequences/enrollments'),
  });

  const { data: msgRes } = useQuery({
    queryKey: ['automation-messages'],
    queryFn: async () => apiClient.getList<MessageLogDto>('/sequences/messages'),
  });

  const openCreateSeq = () => {
    setEditingSeq(null);
    setName('New Inquiry Instant Follow-Up');
    setTriggerEvent('inquiry_created');
    setSteps([
      {
        delay_hours: 24,
        channel: 'email',
        subject: 'Still interested in {{property_title}}?',
        body_template:
          'Hi {{client_name}}, just checking in from {{organization_name}}! You can pick a viewing time directly here: {{booking_link}}',
      },
    ]);
    setModalOpen(true);
  };

  const openEditSeq = (seq: AutomationSequenceDto) => {
    setEditingSeq(seq);
    setName(seq.name);
    setTriggerEvent(seq.trigger_event);
    setSteps(seq.steps.length > 0 ? seq.steps : []);
    setModalOpen(true);
  };

  const saveSeqMutation = useMutation({
    mutationFn: () =>
      editingSeq
        ? apiClient.patch(`/sequences/${editingSeq.id}`, {
            name,
            trigger_event: triggerEvent,
            steps,
          })
        : apiClient.post('/sequences', {
            name,
            trigger_event: triggerEvent,
            is_active: true,
            steps,
          }),
    onSuccess: async () => {
      setModalOpen(false);
      setEditingSeq(null);
      await queryClient.invalidateQueries({ queryKey: ['automation-sequences'] });
      toast({
        title: editingSeq ? 'Automation sequence updated' : 'Automation sequence created',
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: err.message, variant: 'error' });
    },
  });

  const toggleSeqMutation = useMutation({
    mutationFn: (seq: AutomationSequenceDto) =>
      apiClient.patch(`/sequences/${seq.id}`, { is_active: !seq.is_active }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['automation-sequences'] });
    },
    onError: (err) => {
      toast({ title: 'Update failed', description: err.message, variant: 'error' });
    },
  });

  const deleteSeqMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/sequences/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['automation-sequences'] });
      toast({ title: 'Sequence deleted', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: err.message, variant: 'error' });
    },
  });

  const enrollmentMutation = useMutation({
    mutationFn: (p: { id: string; status: 'active' | 'paused' | 'completed' | 'replied' }) =>
      apiClient.patch(`/sequences/enrollments/${p.id}`, { status: p.status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['automation-enrollments'] });
      toast({ title: 'Enrollment updated', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Update failed', description: err.message, variant: 'error' });
    },
  });

  const runJobsMutation = useMutation({
    mutationFn: () =>
      apiClient.post<{
        processedEnrollments: number;
        taskAlerts: number;
        appointmentReminders: number;
        leaseRenewalAlerts: number;
      }>('/jobs/run-automations'),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['automation-enrollments'] });
      await queryClient.invalidateQueries({ queryKey: ['automation-messages'] });
      await queryClient.invalidateQueries({ queryKey: ['in-app-notifications'] });
      toast({
        title: 'Automations executed',
        description: `${res.data.processedEnrollments} messages sent, ${res.data.taskAlerts + res.data.leaseRenewalAlerts} alerts created.`,
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({ title: 'Runner failed', description: err.message, variant: 'error' });
    },
  });

  const sequences = seqRes?.data ?? [];
  const enrollments = enrollRes?.data ?? [];
  const messages = msgRes?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0A0A0A]/10 pb-5">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B8933F]">
            Lead Capture &amp; Drip Follow-Ups
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Automations &amp; Message Logs
          </h1>
          <p className="mt-1 text-sm text-[#525252]">
            Automate multi-step prospect follow-ups, booking links, and lease renewal alerts completely in-app.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {isAdmin && (
            <>
              <Button
                size="sm"
                variant="outline"
                disabled={runJobsMutation.isPending}
                onClick={() => runJobsMutation.mutate()}
              >
                <RefreshCw
                  className={cn('h-3.5 w-3.5 text-[#C6A255]', runJobsMutation.isPending && 'animate-spin')}
                />
                <span>{runJobsMutation.isPending ? 'Running...' : 'Run Automations Now'}</span>
              </Button>
              <Button size="sm" onClick={openCreateSeq}>
                <Plus className="h-3.5 w-3.5" />
                <span>New Sequence</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex gap-6 border-b border-[#0A0A0A]/10 text-xs font-medium uppercase tracking-[0.16em]">
        {[
          { id: 'sequences', label: `Sequences (${sequences.length})` },
          { id: 'enrollments', label: `Active Enrollments (${enrollments.length})` },
          { id: 'messages', label: `Message Logs (${messages.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={cn(
              'border-b-2 pb-3 transition-colors',
              tab === item.id
                ? 'border-[#C6A255] text-[#0A0A0A]'
                : 'border-transparent text-[#6B7280] hover:text-[#0A0A0A]',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'sequences' && (
        <div className="divide-y divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10 bg-white">
          {seqLoading ? (
            <div className="p-6">
              <TableSkeleton />
            </div>
          ) : sequences.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={<Zap className="h-6 w-6" />}
                title="No follow-up sequences yet"
                description="Create an automated sequence to nurture new viewing inquiries automatically."
                action={
                  isAdmin ? (
                    <Button size="sm" onClick={openCreateSeq}>
                      <Plus className="h-3.5 w-3.5" />
                      <span>Create Sequence</span>
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            sequences.map((seq) => (
              <div key={seq.id} className="flex flex-wrap items-start justify-between gap-4 p-5">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <span className="font-display text-base font-semibold text-[#0A0A0A]">
                      {seq.name}
                    </span>
                    <Badge variant={seq.is_active ? 'success' : 'secondary'}>
                      {seq.is_active ? 'Active' : 'Paused'}
                    </Badge>
                    <span className="text-[11px] uppercase tracking-wider text-[#B8933F]">
                      Trigger: {seq.trigger_event.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs text-[#525252]">
                    {seq.steps.map((s, idx) => (
                      <span
                        key={idx}
                        className="rounded-full border border-[#0A0A0A]/10 bg-[#FAF9F6] px-2.5 py-0.5"
                      >
                        Step {idx + 1}: +{s.delay_hours}h · {s.channel}
                      </span>
                    ))}
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEditSeq(seq)}
                      aria-label="Edit sequence"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleSeqMutation.mutate(seq)}
                    >
                      {seq.is_active ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          <span>Activate</span>
                        </>
                      )}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteSeqMutation.mutate(seq.id)}
                    >
                      <Trash2 className="h-4 w-4 text-[#DC2626]" />
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'enrollments' && (
        <div className="divide-y divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10 bg-white">
          {enrollments.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#6B7280]">
              No clients currently enrolled in sequences. New public inquiries auto-enroll when an active sequence exists.
            </div>
          ) : (
            enrollments.map((enr) => (
              <div key={enr.id} className="flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
                <div>
                  <p className="font-semibold text-[#0A0A0A]">
                    {enr.clients?.full_name ?? 'Client'} ·{' '}
                    <span className="font-normal text-[#6B7280]">{enr.clients?.email}</span>
                  </p>
                  <p className="text-xs text-[#525252]">
                    Sequence: {enr.automation_sequences?.name ?? 'Sequence'} · Step {enr.current_step + 1} · Next run:{' '}
                    {formatDate(enr.next_run_at)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant={enr.status === 'active' ? 'success' : 'secondary'}>
                    {enr.status}
                  </Badge>
                  {enr.status === 'active' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => enrollmentMutation.mutate({ id: enr.id, status: 'paused' })}
                    >
                      Pause
                    </Button>
                  )}
                  {enr.status === 'paused' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => enrollmentMutation.mutate({ id: enr.id, status: 'active' })}
                    >
                      Resume
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'messages' && (
        <div className="divide-y divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10 bg-white">
          {messages.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={<Mail className="h-5 w-5" />}
                title="No automated messages sent yet"
                description="Instant inquiry confirmations, booking reminders, and follow-up drips are logged here."
              />
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="space-y-1 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="uppercase text-[10px]">
                      {m.channel}
                    </Badge>
                    <span className="font-semibold text-[#0A0A0A]">
                      {m.subject || 'Automated Message'}
                    </span>
                  </div>
                  <span className="text-xs text-[#6B7280]">{formatDate(m.created_at)}</span>
                </div>
                <p className="text-xs text-[#525252]">
                  {m.clients ? `To: ${m.clients.full_name} (${m.clients.email}) — ` : ''}
                  {m.body}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {/* Create / Edit Sequence Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSeq ? 'Edit Follow-Up Sequence' : 'Create Follow-Up Sequence'}
        description="Available tokens: {{client_name}}, {{property_title}}, {{booking_link}}, {{organization_name}}"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Sequence Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Trigger Event</Label>
              <select
                value={triggerEvent}
                onChange={(e) => setTriggerEvent(e.target.value as SequenceTriggerEvent)}
                className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
              >
                {SEQUENCE_TRIGGER_EVENTS.map((ev) => (
                  <option key={ev} value={ev}>
                    {ev.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3 border-t border-[#0A0A0A]/10 pt-3">
            <div className="flex items-center justify-between">
              <Label>Steps</Label>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setSteps((prev) => [
                    ...prev,
                    {
                      delay_hours: 48,
                      channel: 'email',
                      subject: 'Schedule your tour for {{property_title}}',
                      body_template: 'Book anytime in-app: {{booking_link}}',
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Step</span>
              </Button>
            </div>

            {steps.map((step, idx) => (
              <div
                key={idx}
                className="space-y-2.5 rounded-xl border border-[#0A0A0A]/10 bg-[#FAF9F6] p-3.5"
              >
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <Label className="text-[11px]">Delay (hours)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={step.delay_hours}
                      onChange={(e) =>
                        setSteps((prev) =>
                          prev.map((s, i) =>
                            i === idx ? { ...s, delay_hours: Number(e.target.value) } : s,
                          ),
                        )
                      }
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Channel</Label>
                    <select
                      value={step.channel}
                      onChange={(e) =>
                        setSteps((prev) =>
                          prev.map((s, i) =>
                            i === idx ? { ...s, channel: e.target.value as MessageChannel } : s,
                          ),
                        )
                      }
                      className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
                    >
                      {MESSAGE_CHANNELS.map((ch) => (
                        <option key={ch} value={ch}>
                          {ch}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <Input
                  placeholder="Subject"
                  value={step.subject}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, subject: e.target.value } : s)),
                    )
                  }
                />
                <Textarea
                  rows={2}
                  placeholder="Body template"
                  value={step.body_template}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, body_template: e.target.value } : s,
                      ),
                    )
                  }
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={saveSeqMutation.isPending || steps.length === 0 || !name.trim()}
              onClick={() => saveSeqMutation.mutate()}
            >
              {saveSeqMutation.isPending ? 'Saving...' : 'Save Sequence'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
