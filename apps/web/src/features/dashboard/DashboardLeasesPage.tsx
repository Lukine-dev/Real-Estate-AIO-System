import { useState, type ChangeEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  createLeaseSchema,
  LEASE_STATUSES,
  type ClientDto,
  type CreateLeaseInput,
  type LeaseDto,
  type PropertyDto,
  type UnitDto,
  type UserProfileDto,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FileSignature,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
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
import { invalidatePortfolioQueries, portfolioKeys } from '@/lib/queryKeys';
import { supabase } from '@/lib/supabase';
import { formatCurrency, formatDate } from '@/lib/utils';

interface LeaseRow extends LeaseDto {
  properties?: { id: string; title: string; city: string } | null;
  units?: { id: string; unit_number: string } | null;
  clients?: { id: string; full_name: string; email: string } | null;
}

export function DashboardLeasesPage() {
  const { organization, profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LeaseRow | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);

  const canDelete = profile?.role === 'owner' || profile?.role === 'manager';

  const { data, isLoading } = useQuery({
    queryKey: portfolioKeys.leasesList({ search, statusFilter, page }),
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      return apiClient.getList<LeaseRow>(`/leases?${params.toString()}`);
    },
  });

  const { data: propertiesRes } = useQuery({
    queryKey: portfolioKeys.propertiesList({ selector: 'leases', limit: 100 }),
    queryFn: async () => apiClient.getList<PropertyDto>('/properties?limit=100'),
  });

  const { data: clientsRes } = useQuery({
    queryKey: portfolioKeys.clientsList({ selector: 'leases', limit: 100 }),
    queryFn: async () => apiClient.getList<ClientDto>('/clients?limit=100'),
  });

  const { data: teamRes } = useQuery({
    queryKey: ['org-tenants-select'],
    queryFn: async () => apiClient.getList<UserProfileDto>('/profiles/team?limit=100'),
  });

  const form = useForm<CreateLeaseInput>({
    resolver: zodResolver(createLeaseSchema),
    defaultValues: {
      property_id: '',
      unit_id: null,
      client_id: null,
      tenant_user_id: null,
      start_date: new Date().toISOString().slice(0, 10),
      end_date: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
      monthly_rent: 2400,
      security_deposit: 2400,
      status: 'active',
      document_path: null,
    },
  });

  const selectedPropertyId = form.watch('property_id');

  const { data: unitsRes } = useQuery({
    queryKey: portfolioKeys.units(selectedPropertyId),
    enabled: Boolean(selectedPropertyId),
    queryFn: async () =>
      apiClient.getList<UnitDto>(`/properties/${selectedPropertyId}/units?limit=100`),
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      property_id: propertiesRes?.data[0]?.id ?? '',
      unit_id: null,
      client_id: null,
      tenant_user_id: null,
      start_date: new Date().toISOString().slice(0, 10),
      end_date: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
      monthly_rent: 2400,
      security_deposit: 2400,
      status: 'active',
      document_path: null,
    });
    setModalOpen(true);
  };

  const openEdit = (lease: LeaseRow) => {
    setEditing(lease);
    form.reset({
      property_id: lease.property_id,
      unit_id: lease.unit_id,
      client_id: lease.client_id,
      tenant_user_id: lease.tenant_user_id,
      start_date: lease.start_date,
      end_date: lease.end_date,
      monthly_rent: Number(lease.monthly_rent),
      security_deposit: Number(lease.security_deposit),
      status: lease.status,
      document_path: lease.document_path,
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (values: CreateLeaseInput) => {
      const payload = {
        ...values,
        unit_id: values.unit_id || null,
        client_id: values.client_id || null,
        tenant_user_id: values.tenant_user_id || null,
        document_path: values.document_path || null,
      };
      return editing
        ? apiClient.patch<LeaseRow>(`/leases/${editing.id}`, payload)
        : apiClient.post<LeaseRow>('/leases', payload);
    },
    onSuccess: async (_res, values) => {
      setModalOpen(false);
      await invalidatePortfolioQueries(queryClient, {
        propertyId: values.property_id,
        clientId: values.client_id,
      });
      await queryClient.invalidateQueries({ queryKey: ['org-tasks'] });
      await queryClient.invalidateQueries({ queryKey: ['in-app-notifications'] });
      toast({
        title: editing ? 'Lease updated' : 'Lease created & unit synced',
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: err.message, variant: 'error' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/leases/${id}`),
    onSuccess: async () => {
      await invalidatePortfolioQueries(queryClient);
      toast({ title: 'Lease removed & unit synced', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: err.message, variant: 'error' });
    },
  });

  const handleLeaseDocUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !organization) return;
    setUploadingPdf(true);
    try {
      const leaseFolder = editing?.id ?? `draft-${Date.now()}`;
      const path = `${organization.id}/${leaseFolder}/${Date.now()}-${file.name.replace(/\s+/g, '_')}`;
      const signed = await apiClient.post<{ token: string; path: string }>(
        '/storage/signed-upload-url',
        { bucket: 'lease-docs', path },
      );

      const { error } = await supabase.storage
        .from('lease-docs')
        .uploadToSignedUrl(signed.data.path, signed.data.token, file);

      if (error) throw error;
      form.setValue('document_path', signed.data.path, { shouldDirty: true });
      toast({ title: 'Lease PDF uploaded to private bucket', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Private upload failed',
        description: err instanceof Error ? err.message : 'Unable to upload lease document',
        variant: 'error',
      });
    } finally {
      setUploadingPdf(false);
    }
  };

  const openSignedLeaseDoc = async (docPath: string) => {
    try {
      const res = await apiClient.post<{ signedUrl: string }>('/storage/signed-read-url', {
        bucket: 'lease-docs',
        path: docPath,
      });
      setPreviewPdfUrl(res.data.signedUrl);
    } catch (err) {
      toast({
        title: 'Signed URL failed',
        description: err instanceof Error ? err.message : 'Unable to generate read URL',
        variant: 'error',
      });
    }
  };

  const leases = data?.data ?? [];
  const total = data?.meta?.total ?? 0;
  const tenantUsers = (teamRes?.data ?? []).filter((u) => u.role === 'tenant');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#111318]">Leases</h1>
          <p className="text-sm text-[#6B7280]">
            Link properties, units, and clients with private signed lease PDFs and automated unit
            occupancy syncing.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/dashboard/documents">
            <Button variant="outline">
              <FileText className="h-4 w-4 text-[#C6A255]" />
              <span>Document Studio</span>
            </Button>
          </Link>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            <span>New Lease</span>
          </Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#9AA1AE]" />
            <Input
              className="pl-10"
              placeholder="Search property, unit, or client..."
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
            {LEASE_STATUSES.map((s) => (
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
        ) : leases.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<FileSignature className="h-6 w-6" />}
              title="No leases yet"
              description="Create a lease agreement to track rent schedules and unit occupancy."
              action={<Button onClick={openCreate}>Create First Lease</Button>}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEEF2] bg-[#FAFAFB] text-xs uppercase text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Property / Unit</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Term</th>
                  <th className="px-4 py-3">Rent</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F5]">
                {leases.map((lease) => (
                  <tr key={lease.id} className="hover:bg-[#FAFAFB]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#111318]">
                        {lease.properties?.title ?? 'Property'}
                      </p>
                      <p className="text-xs text-[#6B7280]">
                        {lease.units ? `Unit ${lease.units.unit_number}` : 'Whole property'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#525866]">
                      {lease.clients?.full_name ?? 'Portal Tenant'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#6B7280]">
                      {formatDate(lease.start_date)} – {formatDate(lease.end_date)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#111318]">
                      {formatCurrency(Number(lease.monthly_rent), organization?.currency ?? 'USD')}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={lease.status === 'active' ? 'success' : 'secondary'}>
                        {lease.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {lease.document_path && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void openSignedLeaseDoc(lease.document_path!)}
                          >
                            <FileText className="h-3.5 w-3.5 text-[#C6A255]" />
                            <span>Preview PDF</span>
                          </Button>
                        )}
                        <Button size="icon" variant="ghost" onClick={() => openEdit(lease)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {canDelete && (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => deleteMutation.mutate(lease.id)}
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Lease Agreement' : 'Create Lease Agreement'}
      >
        <form
          onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Property</Label>
              <select
                className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
                {...form.register('property_id')}
              >
                <option value="">Select property...</option>
                {propertiesRes?.data.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label>Unit (optional)</Label>
              <select
                className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
                value={form.watch('unit_id') ?? ''}
                onChange={(e) => form.setValue('unit_id', e.target.value || null)}
              >
                <option value="">Whole Property</option>
                {unitsRes?.data.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.unit_number} ({u.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label>CRM Client</Label>
              <select
                className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
                value={form.watch('client_id') ?? ''}
                onChange={(e) => form.setValue('client_id', e.target.value || null)}
              >
                <option value="">Select client...</option>
                {clientsRes?.data.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label>Portal Tenant Account</Label>
              <select
                className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
                value={form.watch('tenant_user_id') ?? ''}
                onChange={(e) => form.setValue('tenant_user_id', e.target.value || null)}
              >
                <option value="">None linked</option>
                {tenantUsers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name || t.email}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label>Start Date</Label>
              <Input type="date" {...form.register('start_date')} />
            </div>

            <div className="space-y-1">
              <Label>End Date</Label>
              <Input type="date" {...form.register('end_date')} />
            </div>

            <div className="space-y-1">
              <Label>Monthly Rent</Label>
              <Input type="number" step="0.01" {...form.register('monthly_rent')} />
            </div>

            <div className="space-y-1">
              <Label>Security Deposit</Label>
              <Input type="number" step="0.01" {...form.register('security_deposit')} />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label>Lease Status (auto-syncs unit)</Label>
              <select
                className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
                {...form.register('status')}
              >
                {LEASE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label>Private Lease PDF (lease-docs)</Label>
              <div className="flex items-center gap-3">
                <label className="cursor-pointer">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#E4E6EB] bg-white px-3.5 py-2 text-xs font-medium text-[#111318] hover:bg-[#F6F7F9]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingPdf ? 'Uploading...' : 'Upload Private PDF'}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,image/png,image/jpeg"
                    className="hidden"
                    onChange={handleLeaseDocUpload}
                    disabled={uploadingPdf}
                  />
                </label>
                <span className="truncate text-xs text-[#6B7280]">
                  {form.watch('document_path') || 'No document attached'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Lease'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(previewPdfUrl)}
        onClose={() => setPreviewPdfUrl(null)}
        title="Lease Document Preview"
      >
        {previewPdfUrl && (
          <iframe
            src={previewPdfUrl}
            title="Lease PDF preview"
            className="h-[70vh] w-full rounded-xl border border-[#0A0A0A]/10"
          />
        )}
      </Modal>
    </div>
  );
}
