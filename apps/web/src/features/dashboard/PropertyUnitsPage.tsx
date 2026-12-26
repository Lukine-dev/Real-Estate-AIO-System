import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  createUnitSchema,
  UNIT_STATUSES,
  type CreateUnitInput,
  type PropertyUnitWithLeaseDto,
  type PropertyWithUnitsDto,
  type UnitDto,
  type UnitStatus,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { EmptyState, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { HelpTip, Tip } from '@/components/ui/tooltip';
import { QuickAssignModal } from '@/features/dashboard/QuickAssignModal';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { invalidatePortfolioQueries, portfolioKeys } from '@/lib/queryKeys';
import { UNIT_STATUS_TIPS } from '@/lib/tooltips';
import { cn, formatCurrency } from '@/lib/utils';

export function PropertyUnitsPage() {
  const { id: propertyId } = useParams<{ id: string }>();
  const { organization, profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PropertyUnitWithLeaseDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PropertyUnitWithLeaseDto | null>(null);
  const [assignUnitId, setAssignUnitId] = useState<string | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);

  const canDelete = profile?.role === 'owner' || profile?.role === 'manager';

  // Unified property + units + active_lease payload from GET /api/properties/:id
  const { data: property, isLoading } = useQuery({
    queryKey: portfolioKeys.propertyDetail(propertyId),
    enabled: Boolean(propertyId),
    queryFn: async () =>
      (await apiClient.get<PropertyWithUnitsDto>(`/properties/${propertyId}`)).data,
  });

  const form = useForm<CreateUnitInput>({
    resolver: zodResolver(createUnitSchema),
    defaultValues: {
      unit_number: '',
      floor: 1,
      bedrooms: 1,
      bathrooms: 1,
      area_sqft: 800,
      monthly_rent: 18000,
      status: 'vacant',
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      unit_number: '',
      floor: 1,
      bedrooms: property?.bedrooms ?? 1,
      bathrooms: property?.bathrooms ?? 1,
      area_sqft: property?.area_sqft ?? 800,
      monthly_rent: Number(property?.price ?? 18000),
      status: 'vacant',
    });
    setModalOpen(true);
  };

  const openEdit = (unit: PropertyUnitWithLeaseDto) => {
    setEditing(unit);
    form.reset({
      unit_number: unit.unit_number,
      floor: unit.floor ?? undefined,
      bedrooms: unit.bedrooms ?? undefined,
      bathrooms: unit.bathrooms ?? undefined,
      area_sqft: unit.area_sqft ?? undefined,
      monthly_rent: Number(unit.monthly_rent),
      status: unit.status,
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (values: CreateUnitInput) => {
      const payload = {
        ...values,
        floor:
          values.floor === undefined || values.floor === null || Number.isNaN(values.floor)
            ? null
            : Number(values.floor),
        bedrooms:
          values.bedrooms === undefined || values.bedrooms === null || Number.isNaN(values.bedrooms)
            ? null
            : Number(values.bedrooms),
        bathrooms:
          values.bathrooms === undefined || values.bathrooms === null || Number.isNaN(values.bathrooms)
            ? null
            : Number(values.bathrooms),
        area_sqft:
          values.area_sqft === undefined || values.area_sqft === null || Number.isNaN(values.area_sqft)
            ? null
            : Number(values.area_sqft),
      };
      return editing
        ? apiClient.patch<UnitDto>(`/properties/${propertyId}/units/${editing.id}`, payload)
        : apiClient.post<UnitDto>(`/properties/${propertyId}/units`, payload);
    },
    onSuccess: async () => {
      setModalOpen(false);
      await invalidatePortfolioQueries(queryClient, { propertyId });
      toast({ title: editing ? 'Unit updated' : 'Unit added', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: err.message, variant: 'error' });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ unitId, status }: { unitId: string; status: UnitStatus }) =>
      apiClient.patch<UnitDto>(`/properties/${propertyId}/units/${unitId}`, { status }),
    onMutate: async ({ unitId, status }) => {
      const key = portfolioKeys.propertyDetail(propertyId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<PropertyWithUnitsDto>(key);
      if (previous?.units) {
        const nextUnits = previous.units.map((u) =>
          u.id === unitId ? { ...u, status } : u,
        );
        queryClient.setQueryData<PropertyWithUnitsDto>(key, {
          ...previous,
          units: nextUnits,
          occupied_units: nextUnits.filter((u) => u.status === 'occupied').length,
          vacant_units: nextUnits.filter((u) => u.status === 'vacant').length,
          reserved_units: nextUnits.filter((u) => u.status === 'reserved').length,
          maintenance_units: nextUnits.filter((u) => u.status === 'maintenance').length,
        });
      }
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(portfolioKeys.propertyDetail(propertyId), ctx.previous);
      }
      toast({ title: 'Status update failed', description: err.message, variant: 'error' });
    },
    onSuccess: (_res, vars) => {
      toast({ title: `Unit marked ${vars.status}`, variant: 'success' });
    },
    onSettled: async () => {
      await invalidatePortfolioQueries(queryClient, { propertyId });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (unitId: string) =>
      apiClient.delete(`/properties/${propertyId}/units/${unitId}`),
    onSuccess: async () => {
      setDeleteTarget(null);
      await invalidatePortfolioQueries(queryClient, { propertyId });
      toast({ title: 'Unit deleted', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Cannot delete unit', description: err.message, variant: 'error' });
    },
  });

  const markLeasedMutation = useMutation({
    mutationFn: () =>
      apiClient.patch(`/properties/${propertyId}`, { status: 'leased' }),
    onSuccess: async () => {
      await invalidatePortfolioQueries(queryClient, { propertyId });
      toast({ title: 'Property marked as Leased', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Update failed', description: err.message, variant: 'error' });
    },
  });

  const allUnits = property?.units ?? [];
  const units = allUnits.filter((u) => {
    if (statusFilter && u.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const occupant = u.active_lease?.client?.full_name.toLowerCase() ?? '';
      return u.unit_number.toLowerCase().includes(q) || occupant.includes(q);
    }
    return true;
  });

  const counts = {
    total: property?.total_units ?? allUnits.length,
    vacant: property?.vacant_units ?? allUnits.filter((u) => u.status === 'vacant').length,
    occupied:
      property?.occupied_units ?? allUnits.filter((u) => u.status === 'occupied').length,
    maintenance:
      property?.maintenance_units ??
      allUnits.filter((u) => u.status === 'maintenance').length,
  };
  const allOccupiedPrompt =
    Boolean(property) &&
    counts.total > 0 &&
    counts.occupied === counts.total &&
    property?.status !== 'leased' &&
    property?.status !== 'sold' &&
    property?.status !== 'archived';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-[#6B7280]">
        <Link to="/dashboard/properties" className="inline-flex items-center gap-2 hover:text-[#111318]">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Properties</span>
        </Link>
        {propertyId && (
          <Link
            to={`/dashboard/properties/${propertyId}`}
            className="inline-flex items-center gap-1 text-[#111318] hover:underline"
          >
            <span>Property Detail Overview</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {allOccupiedPrompt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#BBF7D0] bg-[#E6F9ED] px-5 py-3.5 text-sm text-[#15803D]">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>
              All {counts.total} units are occupied — mark {property?.title} as Leased?
            </span>
          </div>
          <Button
            size="sm"
            disabled={markLeasedMutation.isPending}
            onClick={() => markLeasedMutation.mutate()}
          >
            {markLeasedMutation.isPending ? 'Updating...' : 'Mark as Leased'}
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#111318]">
            Units — {property?.title ?? 'Property'}
          </h1>
          <p className="text-sm text-[#6B7280]">
            Manage rentable units, active occupant links, and occupancy status.
          </p>
        </div>
        <Tip label="Add a new rentable unit, apartment, or suite inside this property">
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            <span>Add Unit</span>
          </Button>
        </Tip>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Total Units', value: counts.total },
          { label: 'Vacant', value: counts.vacant },
          { label: 'Occupied', value: counts.occupied },
          { label: 'Maintenance', value: counts.maintenance },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs font-medium text-[#6B7280]">{stat.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-display text-2xl font-bold text-[#111318]">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Search & Status Chips */}
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#9AA1AE]" />
            <Input
              className="pl-10"
              placeholder="Search unit number or occupant..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {(search || statusFilter) && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearch('');
                setStatusFilter('');
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[{ value: '', label: 'All' }, ...UNIT_STATUSES.map((s) => ({ value: s, label: s }))].map(
            (chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => setStatusFilter(chip.value)}
                className={cn(
                  'rounded-full border px-3.5 py-1 text-xs font-medium capitalize transition-colors',
                  statusFilter === chip.value
                    ? 'border-[#111318] bg-[#111318] text-white'
                    : 'border-[#E2E5EB] bg-white text-[#525866] hover:text-[#111318]',
                )}
              >
                {chip.label}
              </button>
            ),
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <TableSkeleton />
        ) : units.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Layers className="h-6 w-6" />}
              title={search || statusFilter ? 'No units match your filters' : 'No units configured'}
              description="Add suites or apartment units under this property to link leases."
              action={
                search || statusFilter ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('');
                    }}
                  >
                    Reset Filters
                  </Button>
                ) : (
                  <Button onClick={openCreate}>Add Unit</Button>
                )
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEEF2] bg-[#FAFAFB] text-xs uppercase text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Unit #</th>
                  <th className="px-4 py-3">Specs</th>
                  <th className="px-4 py-3">Monthly Rent</th>
                  <th className="px-4 py-3">Occupant / Lease</th>
                  <th className="px-4 py-3">
                    <span className="inline-flex items-center gap-1">
                      Status
                      <HelpTip text="Vacant: open for leases · Occupied: active tenant · Reserved: draft lease hold · Maintenance: offline for repairs." />
                    </span>
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F5]">
                {units.map((unit) => (
                  <tr key={unit.id} className="hover:bg-[#FAFAFB]">
                    <td className="px-4 py-3 font-semibold text-[#111318]">
                      Unit {unit.unit_number}
                      {unit.floor !== null && (
                        <span className="ml-2 text-xs font-normal text-[#6B7280]">
                          Floor {unit.floor}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#6B7280]">
                      {unit.bedrooms ?? '-'} bd • {unit.bathrooms ?? '-'} ba •{' '}
                      {unit.area_sqft ?? '-'} sqft
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#111318]">
                      {formatCurrency(Number(unit.monthly_rent), organization?.currency ?? 'USD')}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {unit.active_lease?.client ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <UserCheck className="h-3.5 w-3.5 text-[#15803D]" />
                          <Link
                            to={`/dashboard/clients?clientId=${unit.active_lease.client.client_id}`}
                            className="font-semibold text-[#111318] hover:underline"
                          >
                            {unit.active_lease.client.full_name}
                          </Link>
                          <Badge variant="secondary" className="capitalize">
                            {unit.active_lease.status}
                          </Badge>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            setAssignUnitId(unit.id);
                            setAssignOpen(true);
                          }}
                        >
                          <UserPlus className="h-3 w-3" />
                          <span>Assign Client</span>
                        </Button>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Tip label={UNIT_STATUS_TIPS[unit.status]}>
                        <select
                          aria-label={`Change status for Unit ${unit.unit_number}`}
                          value={unit.status}
                          disabled={statusMutation.isPending}
                          onChange={(e) =>
                            statusMutation.mutate({
                              unitId: unit.id,
                              status: e.target.value as UnitStatus,
                            })
                          }
                          className="h-8 rounded-full border border-[#E2E5EB] bg-white px-3 text-xs font-medium capitalize text-[#111318]"
                        >
                          {UNIT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </Tip>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Tip label="Edit unit number, floor, rent, or specs">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEdit(unit)}
                            aria-label={`Edit Unit ${unit.unit_number}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </Tip>
                        {canDelete && (
                          <Tip label="Delete this unit record">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => setDeleteTarget(unit)}
                              aria-label={`Delete Unit ${unit.unit_number}`}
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
      </Card>

      {/* Add / Edit Unit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Unit ${editing.unit_number}` : 'Add Unit'}
      >
        <form
          onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}
          className="grid gap-4 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <Label>Unit Number *</Label>
            <Input {...form.register('unit_number')} placeholder="12A" />
            {form.formState.errors.unit_number && (
              <p className="text-xs text-[#DC2626]">
                {form.formState.errors.unit_number.message}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <Label>Floor</Label>
            <Input type="number" {...form.register('floor')} />
          </div>
          <div className="space-y-1">
            <Label>Bedrooms</Label>
            <Input type="number" {...form.register('bedrooms')} />
          </div>
          <div className="space-y-1">
            <Label>Bathrooms</Label>
            <Input type="number" step="0.5" {...form.register('bathrooms')} />
          </div>
          <div className="space-y-1">
            <Label>Area (sqft)</Label>
            <Input type="number" {...form.register('area_sqft')} />
          </div>
          <div className="space-y-1">
            <Label>Monthly Rent *</Label>
            <Input type="number" step="0.01" {...form.register('monthly_rent')} />
            {form.formState.errors.monthly_rent && (
              <p className="text-xs text-[#DC2626]">
                {form.formState.errors.monthly_rent.message}
              </p>
            )}
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="inline-flex items-center gap-1">
              <span>Status</span>
              <HelpTip text="Vacant: ready to lease · Occupied: tenant living here · Reserved: held by a draft lease · Maintenance: temporarily offline." />
            </Label>
            <select
              className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm capitalize text-[#111318]"
              {...form.register('status')}
            >
              {UNIT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Unit'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Unit Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete Unit ${deleteTarget?.unit_number ?? ''}`}
      >
        {deleteTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-[#525866]">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-[#111318]">
                Unit {deleteTarget.unit_number}
              </span>
              ? Units with active or draft leases cannot be deleted until their lease is ended.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete Unit'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <QuickAssignModal
        open={assignOpen}
        onClose={() => {
          setAssignOpen(false);
          setAssignUnitId(null);
        }}
        defaultPropertyId={propertyId ?? null}
        defaultUnitId={assignUnitId}
      />
    </div>
  );
}
