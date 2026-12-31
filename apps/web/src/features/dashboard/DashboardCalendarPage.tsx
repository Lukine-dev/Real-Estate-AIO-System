import { useState } from 'react';
import {
  APPOINTMENT_STATUSES,
  type AgentAvailabilityDto,
  type AppointmentDto,
  type AppointmentStatus,
  type ClientDto,
  type PropertyDto,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Clock, Plus, Settings, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { EmptyState, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function DashboardCalendarPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [availOpen, setAvailOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [clientId, setClientId] = useState('');
  const [dateStr, setDateStr] = useState(new Date().toISOString().slice(0, 10));
  const [startHour, setStartHour] = useState('10:00');
  const [notes, setNotes] = useState('');

  const [availSlots, setAvailSlots] = useState(() =>
    [1, 2, 3, 4, 5, 6].map((d) => ({
      day_of_week: d,
      start_time: '09:00',
      end_time: '17:00',
      is_active: true,
    })),
  );

  const canDelete = profile?.role === 'owner' || profile?.role === 'manager';

  const { data: apptsRes, isLoading } = useQuery({
    queryKey: ['org-appointments'],
    queryFn: async () => apiClient.getList<AppointmentDto>('/appointments'),
  });

  const { data: availRes } = useQuery({
    queryKey: ['org-availability'],
    queryFn: async () => apiClient.getList<AgentAvailabilityDto>('/appointments/availability'),
  });

  const { data: propsRes } = useQuery({
    queryKey: ['calendar-props'],
    enabled: createOpen,
    queryFn: async () => apiClient.getList<PropertyDto>('/properties?limit=50'),
  });

  const { data: clientsRes } = useQuery({
    queryKey: ['calendar-clients'],
    enabled: createOpen,
    queryFn: async () => apiClient.getList<ClientDto>('/clients?limit=50'),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const startAt = `${dateStr}T${startHour}:00.000Z`;
      const endHourNum = Math.min(23, Number(startHour.slice(0, 2)) + 1);
      const endAt = `${dateStr}T${String(endHourNum).padStart(2, '0')}:00:00.000Z`;
      return apiClient.post('/appointments', {
        title: title.trim() || 'Property Viewing',
        property_id: propertyId || null,
        client_id: clientId || null,
        start_at: startAt,
        end_at: endAt,
        status: 'confirmed',
        notes: notes || null,
      });
    },
    onSuccess: async () => {
      setCreateOpen(false);
      setTitle('');
      setNotes('');
      await queryClient.invalidateQueries({ queryKey: ['org-appointments'] });
      toast({ title: 'Appointment scheduled', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Booking failed', description: err.message, variant: 'error' });
    },
  });

  const statusMutation = useMutation({
    mutationFn: (p: { id: string; status: AppointmentStatus }) =>
      apiClient.patch(`/appointments/${p.id}`, { status: p.status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-appointments'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/appointments/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-appointments'] });
      toast({ title: 'Appointment deleted', variant: 'success' });
    },
  });

  const saveAvailabilityMutation = useMutation({
    mutationFn: () => apiClient.put('/appointments/availability', { slots: availSlots }),
    onSuccess: async () => {
      setAvailOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['org-availability'] });
      toast({ title: 'Agent viewing hours updated', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: err.message, variant: 'error' });
    },
  });

  const appointments = apptsRes?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0A0A0A]/10 pb-5">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B8933F]">
            In-App Viewing Scheduler
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Calendar &amp; Agent Availability
          </h1>
          <p className="mt-1 text-sm text-[#525252]">
            Configure open viewing hours and manage self-booked tours directly inside the dashboard.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (availRes?.data && availRes.data.length > 0) {
                setAvailSlots(
                  availRes.data.map((row) => ({
                    day_of_week: row.day_of_week,
                    start_time: String(row.start_time).slice(0, 5),
                    end_time: String(row.end_time).slice(0, 5),
                    is_active: row.is_active,
                  })),
                );
              }
              setAvailOpen(true);
            }}
          >
            <Settings className="h-3.5 w-3.5 text-[#C6A255]" />
            <span>Agent Hours</span>
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            <span>Book Viewing</span>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton />
      ) : appointments.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title="No appointments scheduled"
          description="Prospect bookings made on /properties/:slug?book=true and staff viewings appear here."
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>Schedule Viewing</span>
            </Button>
          }
        />
      ) : (
        <div className="divide-y divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10 bg-white">
          {appointments.map((appt) => (
            <div
              key={appt.id}
              className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 hover:bg-[#FAF9F6]/60"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-[#C6A255]" />
                  <p className="font-display text-sm font-semibold text-[#0A0A0A]">
                    {appt.title}
                  </p>
                  <Badge
                    variant={
                      appt.status === 'confirmed'
                        ? 'success'
                        : appt.status === 'cancelled'
                          ? 'destructive'
                          : 'secondary'
                    }
                    className="capitalize"
                  >
                    {appt.status}
                  </Badge>
                </div>
                <p className="text-xs text-[#525252]">
                  {new Date(appt.start_at).toLocaleString()}
                  {appt.properties ? ` · ${appt.properties.title}` : ''}
                  {appt.clients ? ` · Client: ${appt.clients.full_name}` : ''}
                </p>
                {appt.notes && <p className="text-xs text-[#737373]">{appt.notes}</p>}
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={appt.status}
                  onChange={(e) =>
                    statusMutation.mutate({
                      id: appt.id,
                      status: e.target.value as AppointmentStatus,
                    })
                  }
                  className="h-8 rounded-full border border-[#0A0A0A]/15 bg-white px-3 text-xs capitalize"
                >
                  {APPOINTMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                {canDelete && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => deleteMutation.mutate(appt.id)}
                  >
                    <Trash2 className="h-4 w-4 text-[#DC2626]" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Book Viewing Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule Viewing Appointment"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Private Ocular — Solstice Residences"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Property</Label>
              <select
                value={propertyId}
                onChange={(e) => setPropertyId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
              >
                <option value="">Optional</option>
                {(propsRes?.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Client</Label>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
              >
                <option value="">Optional</option>
                {(clientsRes?.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Start Time (UTC)</Label>
              <Input type="time" value={startHour} onChange={(e) => setStartHour(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button disabled={createMutation.isPending} onClick={() => createMutation.mutate()}>
              {createMutation.isPending ? 'Saving...' : 'Confirm Booking'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Agent Availability Modal */}
      <Modal
        open={availOpen}
        onClose={() => setAvailOpen(false)}
        title="Agent Viewing Availability"
        description="Controls which open slots prospects can self-book on public property pages."
      >
        <div className="space-y-3">
          {availSlots.map((slot, idx) => (
            <div
              key={slot.day_of_week}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0A0A0A]/10 pb-2.5 text-sm"
            >
              <label className="flex items-center gap-2 font-medium text-[#0A0A0A]">
                <input
                  type="checkbox"
                  checked={slot.is_active}
                  onChange={(e) =>
                    setAvailSlots((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, is_active: e.target.checked } : s)),
                    )
                  }
                />
                <span>{DAY_NAMES[slot.day_of_week]}</span>
              </label>

              <div className="flex items-center gap-2">
                <Input
                  type="time"
                  value={slot.start_time}
                  onChange={(e) =>
                    setAvailSlots((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, start_time: e.target.value } : s)),
                    )
                  }
                  className="h-8 w-28"
                />
                <span className="text-xs text-[#6B7280]">to</span>
                <Input
                  type="time"
                  value={slot.end_time}
                  onChange={(e) =>
                    setAvailSlots((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, end_time: e.target.value } : s)),
                    )
                  }
                  className="h-8 w-28"
                />
              </div>
            </div>
          ))}

          <div className="flex justify-end gap-2 pt-3">
            <Button variant="outline" onClick={() => setAvailOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={saveAvailabilityMutation.isPending}
              onClick={() => saveAvailabilityMutation.mutate()}
            >
              Save Hours
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
