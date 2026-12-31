import { useState } from 'react';
import type {
  ClientWithPropertiesDto,
  MessageLogDto,
  SequenceEnrollmentDto,
} from '@real-estate/shared';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Mail,
  Pencil,
  Phone,
  Plus,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/modal';
import { EmptyState } from '@/components/ui/skeleton';
import { Tip } from '@/components/ui/tooltip';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { portfolioKeys } from '@/lib/queryKeys';
import { CLIENT_ROLE_TIPS, LEASE_STATUS_TIPS } from '@/lib/tooltips';
import { cn, formatCurrency, formatDate } from '@/lib/utils';

interface ClientDetailDrawerProps {
  client: ClientWithPropertiesDto | null;
  onClose: () => void;
  onEdit: (client: ClientWithPropertiesDto) => void;
  onAssignProperty: (client: ClientWithPropertiesDto) => void;
}

interface ClientTimelineResponse {
  messages: MessageLogDto[];
  enrollments: SequenceEnrollmentDto[];
}

export function ClientDetailDrawer({
  client,
  onClose,
  onEdit,
  onAssignProperty,
}: ClientDetailDrawerProps) {
  const { organization } = useAuth();
  const [tab, setTab] = useState<'overview' | 'messages'>('overview');

  const { data: liveClient } = useQuery({
    queryKey: portfolioKeys.clientDetail(client?.id),
    enabled: Boolean(client?.id),
    queryFn: async () =>
      (await apiClient.get<ClientWithPropertiesDto>(`/clients/${client!.id}`)).data,
  });

  const { data: timeline } = useQuery({
    queryKey: ['client-messages', client?.id],
    enabled: Boolean(client?.id && tab === 'messages'),
    queryFn: async () =>
      (await apiClient.get<ClientTimelineResponse>(`/clients/${client!.id}/messages`)).data,
  });

  const resolved = liveClient ?? client;

  if (!resolved) {
    return (
      <Drawer open={false} onClose={onClose} title="Client">
        <div />
      </Drawer>
    );
  }

  const currency = organization?.currency ?? 'USD';
  const linked = resolved.linked_properties ?? [];

  return (
    <Drawer
      open={Boolean(client)}
      onClose={onClose}
      title={resolved.full_name}
      description={resolved.email}
    >
      <div className="space-y-6">
        {/* Header Role & Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Tip label={CLIENT_ROLE_TIPS[resolved.client_type] ?? resolved.client_type}>
              <span className="inline-flex">
                <Badge className="capitalize">{resolved.client_type}</Badge>
              </span>
            </Tip>
            {typeof resolved.lead_score === 'number' && resolved.lead_score > 0 && (
              <Badge variant="secondary">Score {resolved.lead_score}/100</Badge>
            )}
          </div>

          <div className="flex gap-2">
            <Tip label="Update this client's name, contact phone, or CRM notes.">
              <Button size="sm" variant="outline" onClick={() => onEdit(resolved)}>
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit Client</span>
              </Button>
            </Tip>
            <Tip label="Link this client to a property or unit via an active or draft lease.">
              <Button size="sm" onClick={() => onAssignProperty(resolved)}>
                <Plus className="h-3.5 w-3.5" />
                <span>Assign Property</span>
              </Button>
            </Tip>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex gap-5 border-b border-[#0A0A0A]/10 text-xs font-medium uppercase tracking-[0.14em]">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={cn(
              'border-b-2 pb-2.5 transition-colors',
              tab === 'overview'
                ? 'border-[#C6A255] text-[#0A0A0A]'
                : 'border-transparent text-[#6B7280]',
            )}
          >
            Profile &amp; Properties
          </button>
          <button
            type="button"
            onClick={() => setTab('messages')}
            className={cn(
              'border-b-2 pb-2.5 transition-colors',
              tab === 'messages'
                ? 'border-[#C6A255] text-[#0A0A0A]'
                : 'border-transparent text-[#6B7280]',
            )}
          >
            Messages &amp; Sequences
          </button>
        </div>

        {tab === 'overview' ? (
          <>
            {/* Contact, Lead Metadata & Decrypted Notes */}
            <div className="space-y-3 rounded-2xl border border-[#ECEEF2] bg-[#FAF9F6] p-4 text-sm">
              <div className="flex items-center gap-2 text-[#111318]">
                <Mail className="h-4 w-4 text-[#C6A255]" />
                <span>{resolved.email}</span>
              </div>
              <div className="flex items-center gap-2 text-[#111318]">
                <Phone className="h-4 w-4 text-[#C6A255]" />
                <span>{resolved.phone || 'No phone recorded'}</span>
              </div>
              {(resolved.preferred_location || resolved.budget_max) && (
                <div className="flex flex-wrap gap-3 border-t border-[#E8EAEE] pt-2.5 text-xs text-[#525252]">
                  {resolved.preferred_location && (
                    <span>Location: {resolved.preferred_location}</span>
                  )}
                  {resolved.budget_max && (
                    <span>
                      Budget: up to {formatCurrency(Number(resolved.budget_max), currency)}
                    </span>
                  )}
                </div>
              )}
              {resolved.tags && resolved.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {resolved.tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="text-[10px]">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              )}
              {resolved.notes && (
                <div className="border-t border-[#E8EAEE] pt-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Notes (Decrypted)
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#525866]">{resolved.notes}</p>
                </div>
              )}
            </div>

            {/* Linked Properties & Leases */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#111318]">
                  Linked Properties ({linked.length})
                </h3>
              </div>

              {linked.length === 0 ? (
                <EmptyState
                  icon={<Building2 className="h-5 w-5" />}
                  title="Unassigned"
                  description="This client is not currently linked to any property or lease."
                  action={
                    <Button size="sm" onClick={() => onAssignProperty(resolved)}>
                      <Plus className="h-3.5 w-3.5" />
                      <span>Assign Property</span>
                    </Button>
                  }
                />
              ) : (
                linked.map((lp) => (
                  <div
                    key={lp.lease_id}
                    className="space-y-3 rounded-2xl border border-[#E8EAEE] bg-white p-4 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#111318]">{lp.property_title}</p>
                        <p className="text-xs text-[#6B7280]">
                          {lp.unit_number ? `Unit ${lp.unit_number} • ` : ''}
                          {lp.address_line1}, {lp.city}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Tip label={LEASE_STATUS_TIPS[lp.lease_status] ?? lp.lease_status}>
                          <span className="inline-flex">
                            <Badge variant={lp.lease_status === 'active' ? 'success' : 'warning'}>
                              {lp.lease_status}
                            </Badge>
                          </span>
                        </Tip>
                        {lp.is_expiring_soon && (
                          <Tip label="This lease expires within 30 days.">
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#FED7AA] bg-[#FFF3E0] px-2 py-0.5 text-[11px] font-semibold text-[#C2410C]">
                              <AlertCircle className="h-3 w-3" />
                              Expiring ≤ 30d
                            </span>
                          </Tip>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F2F5] pt-2.5 text-xs">
                      <div className="text-[#525866]">
                        <span>
                          {formatDate(lp.start_date)} – {formatDate(lp.end_date)}
                        </span>
                        <span className="mx-1.5">•</span>
                        <span className="font-semibold text-[#111318]">
                          {formatCurrency(lp.monthly_rent, currency)}/mo
                        </span>
                      </div>

                      <Link
                        to={`/dashboard/properties/${lp.property_id}`}
                        onClick={onClose}
                        className="inline-flex items-center gap-1 font-semibold text-[#111318] hover:underline"
                      >
                        <span>Open Property</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        ) : (
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#B8933F]">
                Follow-Up Sequence Enrollments
              </p>
              {(timeline?.enrollments ?? []).length === 0 ? (
                <p className="text-xs text-[#6B7280]">No sequence enrollments for this client.</p>
              ) : (
                <div className="divide-y divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10">
                  {timeline!.enrollments.map((enr) => (
                    <div key={enr.id} className="flex items-center justify-between py-2.5 text-xs">
                      <div>
                        <p className="font-semibold text-[#0A0A0A]">
                          {enr.automation_sequences?.name ?? 'Follow-Up Sequence'}
                        </p>
                        <p className="text-[#6B7280]">
                          Step {enr.current_step + 1} · Next run: {formatDate(enr.next_run_at)}
                        </p>
                      </div>
                      <Badge variant={enr.status === 'active' ? 'success' : 'secondary'}>
                        {enr.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#B8933F]">
                Automated &amp; Direct Message Log
              </p>
              {(timeline?.messages ?? []).length === 0 ? (
                <p className="text-xs text-[#6B7280]">No logged emails or SMS messages yet.</p>
              ) : (
                <div className="divide-y divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10">
                  {timeline!.messages.map((msg) => (
                    <div key={msg.id} className="space-y-1 py-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0A0A0A]">
                          {msg.subject || msg.channel}
                        </span>
                        <span className="text-[#6B7280]">{formatDate(msg.created_at)}</span>
                      </div>
                      <p className="leading-relaxed text-[#525252]">{msg.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
}
