import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CLIENT_TYPES,
  createClientSchema,
  type ClientWithPropertiesDto,
  type CreateClientInput,
  type UserProfileDto,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  Clock,
  Eye,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { EmptyState, PaginationBar, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { HelpTip, Tip } from '@/components/ui/tooltip';
import { ClientDetailDrawer } from '@/features/dashboard/ClientDetailDrawer';
import { QuickAssignModal } from '@/features/dashboard/QuickAssignModal';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { invalidatePortfolioQueries, portfolioKeys } from '@/lib/queryKeys';
import { CLIENT_ROLE_TIPS, LEASE_STATUS_TIPS } from '@/lib/tooltips';

const CLIENT_BADGE_VARIANT: Record<string, 'default' | 'secondary' | 'success' | 'warning'> = {
  tenant: 'success',
  buyer: 'default',
  prospect: 'warning',
  lead: 'secondary',
};

export function DashboardClientsPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClientWithPropertiesDto | null>(null);
  const [detailClient, setDetailClient] = useState<ClientWithPropertiesDto | null>(null);
  const [assignClientId, setAssignClientId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClientWithPropertiesDto | null>(null);

  const clientIdParam = searchParams.get('clientId');
  const canDelete = profile?.role === 'owner' || profile?.role === 'manager';

  const { data, isLoading } = useQuery({
    queryKey: portfolioKeys.clientsList({ search, typeFilter, page }),
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (search.trim()) params.set('search', search.trim());
      if (typeFilter) params.set('client_type', typeFilter);
      return apiClient.getList<ClientWithPropertiesDto>(`/clients?${params.toString()}`);
    },
  });

  const { data: deepLinkedClient } = useQuery({
    queryKey: portfolioKeys.clientDetail(clientIdParam),
    queryFn: async () =>
      (await apiClient.get<ClientWithPropertiesDto>(`/clients/${clientIdParam}`)).data,
    enabled: Boolean(clientIdParam),
  });

  useEffect(() => {
    if (clientIdParam && deepLinkedClient) {
      setDetailClient(deepLinkedClient);
    }
  }, [clientIdParam, deepLinkedClient]);

  useEffect(() => {
    if (!detailClient) return;
    const latest = data?.data.find((c) => c.id === detailClient.id);
    if (latest && latest !== detailClient) {
      setDetailClient(latest);
    }
  }, [data, detailClient]);

  const closeDetailDrawer = () => {
    setDetailClient(null);
    if (searchParams.has('clientId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('clientId');
      setSearchParams(next, { replace: true });
    }
  };

  const { data: teamRes } = useQuery({
    queryKey: ['org-team-agents'],
    queryFn: async () => apiClient.getList<UserProfileDto>('/profiles/team?limit=50'),
  });

  const teamMembers = (teamRes?.data ?? []).filter((m) => m.role !== 'tenant');

  const form = useForm<CreateClientInput>({
    resolver: zodResolver(createClientSchema),
    defaultValues: {
      full_name: '',
      email: '',
      phone: '',
      client_type: 'lead',
      assigned_agent_id: null,
      preferred_location: '',
      budget_max: null,
      notes: '',
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      full_name: '',
      email: '',
      phone: '',
      client_type: 'lead',
      assigned_agent_id: null,
      preferred_location: '',
      budget_max: null,
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (client: ClientWithPropertiesDto) => {
    setEditing(client);
    form.reset({
      full_name: client.full_name,
      email: client.email,
      phone: client.phone ?? '',
      client_type: client.client_type,
      assigned_agent_id: client.assigned_agent_id,
      preferred_location: client.preferred_location ?? '',
      budget_max: client.budget_max ?? null,
      notes: client.notes ?? '',
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (values: CreateClientInput) => {
      const payload = {
        ...values,
        phone: values.phone || null,
        notes: values.notes || null,
        assigned_agent_id: values.assigned_agent_id || null,
        preferred_location: values.preferred_location || null,
        budget_max: values.budget_max ? Number(values.budget_max) : null,
      };
      return editing
        ? apiClient.patch<ClientWithPropertiesDto>(`/clients/${editing.id}`, payload)
        : apiClient.post<ClientWithPropertiesDto>('/clients', payload);
    },
    onSuccess: async (res) => {
      setModalOpen(false);
      await invalidatePortfolioQueries(queryClient, {
        clientId: res.data?.id ?? editing?.id,
      });
      if (detailClient && res.data && detailClient.id === res.data.id) {
        setDetailClient(res.data);
      }
      toast({
        title: editing ? 'Client updated' : 'Client added',
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: err.message, variant: 'error' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/clients/${id}`),
    onSuccess: async (_, deletedId) => {
      setDeleteTarget(null);
      if (detailClient?.id === deletedId) closeDetailDrawer();
      await invalidatePortfolioQueries(queryClient, { clientId: deletedId });
      toast({ title: 'Client deleted', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: err.message, variant: 'error' });
    },
  });

  const clients = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#111318]">CRM Clients</h1>
          <p className="flex items-center gap-1.5 text-sm text-[#6B7280]">
            <Shield className="h-3.5 w-3.5 text-[#15803D]" />
            <span>Phone and notes are AES-256-GCM encrypted at rest via Express.</span>
          </p>
        </div>
        <Tip label="Add a new lead, prospect, buyer, or tenant to your organization CRM.">
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            <span>Add Client</span>
          </Button>
        </Tip>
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
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Client Types</option>
            {CLIENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <TableSkeleton />
        ) : clients.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No CRM clients yet"
              description="Add prospective buyers, leads, or convert incoming viewing inquiries."
              action={<Button onClick={openCreate}>Add First Client</Button>}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEEF2] bg-[#FAFAFB] text-xs uppercase text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">
                    <span className="inline-flex items-center gap-1">
                      Stage
                      <HelpTip text="Shows where this person is in your relationship: Lead, Prospect, Buyer, or active Tenant." />
                    </span>
                  </th>
                  <th className="px-4 py-3">Property / Residence</th>
                  <th className="px-4 py-3">Assigned Agent</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F5]">
                {clients.map((client) => {
                  const agent = teamMembers.find((m) => m.id === client.assigned_agent_id);
                  const linkedProps = client.linked_properties ?? [];
                  const primaryLease =
                    linkedProps.find((lp) => lp.lease_status === 'active') ?? linkedProps[0];
                  const hasExpiring = linkedProps.some((lp) => lp.is_expiring_soon);

                  return (
                    <tr
                      key={client.id}
                      onClick={() => setDetailClient(client)}
                      className="cursor-pointer transition-colors hover:bg-[#FAFAFB]"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#111318]">{client.full_name}</p>
                        <p className="text-xs text-[#6B7280]">{client.email}</p>
                      </td>
                      <td className="px-4 py-3 text-[#525866]">{client.phone || '—'}</td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <Tip label={CLIENT_ROLE_TIPS[client.client_type]}>
                          <Badge
                            variant={CLIENT_BADGE_VARIANT[client.client_type] ?? 'secondary'}
                            className="capitalize"
                          >
                            {client.client_type}
                          </Badge>
                        </Tip>
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        {primaryLease ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Tip label="Open this property's detail view">
                              <Link
                                to={`/dashboard/properties/${primaryLease.property_id}`}
                                className="inline-flex items-center gap-1 rounded-full border border-[#E5E8EE] bg-white px-2.5 py-0.5 text-xs font-medium text-[#111318] transition-colors hover:border-[#D99B66] hover:bg-[#FAF6F1]"
                              >
                                <Building2 className="h-3 w-3 text-[#B57B48]" />
                                <span className="max-w-[140px] truncate">
                                  {primaryLease.property_title}
                                </span>
                                {primaryLease.unit_number && (
                                  <span className="text-[#6B7280]">
                                    · Unit {primaryLease.unit_number}
                                  </span>
                                )}
                              </Link>
                            </Tip>
                            <Tip label={LEASE_STATUS_TIPS[primaryLease.lease_status]}>
                              <Badge
                                variant={
                                  primaryLease.lease_status === 'active'
                                    ? 'success'
                                    : primaryLease.lease_status === 'draft'
                                      ? 'warning'
                                      : 'secondary'
                                }
                                className="capitalize"
                              >
                                {primaryLease.lease_status}
                              </Badge>
                            </Tip>
                            {hasExpiring && (
                              <Tip label="This client's lease expires within 30 days. Follow up to renew or mark the unit vacant.">
                                <Badge variant="warning" className="gap-1">
                                  <Clock className="h-3 w-3" />
                                  Expiring ≤ 30d
                                </Badge>
                              </Tip>
                            )}
                            {linkedProps.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setDetailClient(client)}
                                className="text-xs font-medium text-[#6B7280] hover:text-[#111318]"
                              >
                                +{linkedProps.length - 1} more
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Tip label="Not yet linked to a property or unit. Click Assign Property to create a lease.">
                              <Badge variant="secondary">Unassigned</Badge>
                            </Tip>
                            <Tip label="Assign this client to a property or unit with a new lease">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs text-[#111318]"
                                onClick={() => setAssignClientId(client.id)}
                              >
                                <KeyRound className="h-3 w-3" />
                                <span>Assign Property</span>
                              </Button>
                            </Tip>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#525866]">
                        {agent?.full_name || agent?.email || 'Unassigned'}
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          <Tip label="View client profile and linked properties">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => setDetailClient(client)}
                              aria-label="View client"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </Tip>
                          <Tip label="Assign client to a property or unit">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => setAssignClientId(client.id)}
                              aria-label="Assign property"
                            >
                              <KeyRound className="h-4 w-4" />
                            </Button>
                          </Tip>
                          <Tip label="Edit client details and stage">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => openEdit(client)}
                              aria-label="Edit client"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </Tip>
                          {canDelete && (
                            <Tip label="Permanently delete this client record">
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => setDeleteTarget(client)}
                                aria-label="Delete client"
                              >
                                <Trash2 className="h-4 w-4 text-[#DC2626]" />
                              </Button>
                            </Tip>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar page={page} limit={10} total={total} onPageChange={setPage} />
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Client' : 'Create Client'}
      >
        <form
          onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Full Name</Label>
              <Input {...form.register('full_name')} />
            </div>
            <div className="space-y-1">
              <Label>Email</Label>
              <Input type="email" {...form.register('email')} />
            </div>
            <div className="space-y-1">
              <Label className="inline-flex items-center gap-1">
                <span>Phone</span>
                <HelpTip text="Encrypted on save with AES-256-GCM. Only authorized team members in your organization can view it." />
              </Label>
              <Input {...form.register('phone')} placeholder="+1 555 0199" />
            </div>
            <div className="space-y-1">
              <Label className="inline-flex items-center gap-1">
                <span>Stage</span>
                <HelpTip text="Lead: early interest · Prospect: qualified or viewing · Buyer: purchasing · Tenant: currently renting a unit." />
              </Label>
              <select
                className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
                {...form.register('client_type')}
              >
                {CLIENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Assigned Agent</Label>
              <select
                className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
                value={form.watch('assigned_agent_id') ?? ''}
                onChange={(e) =>
                  form.setValue('assigned_agent_id', e.target.value || null, {
                    shouldDirty: true,
                  })
                }
              >
                <option value="">Unassigned</option>
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name || m.email} ({m.role})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Preferred Location</Label>
              <Input
                {...form.register('preferred_location')}
                placeholder="e.g. Makati / BGC"
              />
            </div>
            <div className="space-y-1">
              <Label>Max Budget</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                {...form.register('budget_max')}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="inline-flex items-center gap-1">
                <span>Encrypted CRM Notes</span>
                <HelpTip text="Private internal notes about preferences, budget, or screening. Encrypted at rest." />
              </Label>
              <Textarea {...form.register('notes')} />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Client'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Client"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 text-sm text-rose-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold">
                Remove {deleteTarget?.full_name} from CRM?
              </p>
              <p className="mt-1 text-xs text-rose-800">
                Clients linked to active or historical leases cannot be deleted while lease
                records exist. Terminate or remove dependent leases first if needed.
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete Client'}
            </Button>
          </div>
        </div>
      </Modal>

      <ClientDetailDrawer
        client={detailClient}
        onClose={closeDetailDrawer}
        onEdit={(c) => openEdit(c)}
        onAssignProperty={(c) => setAssignClientId(c.id)}
      />

      <QuickAssignModal
        open={Boolean(assignClientId)}
        onClose={() => setAssignClientId(null)}
        defaultClientId={assignClientId}
      />
    </div>
  );
}
