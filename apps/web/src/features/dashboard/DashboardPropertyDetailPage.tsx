import { useState } from 'react';
import type { PropertyWithUnitsDto, UnitStatus } from '@real-estate/shared';
import { UNIT_STATUSES } from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  Layers,
  MapPin,
  Pencil,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, Skeleton, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { Tip } from '@/components/ui/tooltip';
import {
  isStandaloneProperty,
  PropertyDrawer,
  type PropertyDrawerMode,
  type PropertyDrawerTab,
} from '@/features/dashboard/PropertyDrawer';
import { QuickAssignModal } from '@/features/dashboard/QuickAssignModal';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { invalidatePortfolioQueries, portfolioKeys } from '@/lib/queryKeys';
import {
  CLIENT_ROLE_TIPS,
  LEASE_STATUS_TIPS,
  PROPERTY_STATUS_TIPS,
  UNIT_STATUS_TIPS,
} from '@/lib/tooltips';
import { cn, formatCurrency, formatDate } from '@/lib/utils';

type DetailTab = 'overview' | 'units' | 'clients';

export function DashboardPropertyDetailPage() {
  const { id: propertyId } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { organization } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const initialTab = (searchParams.get('tab') as DetailTab) || 'overview';
  const [activeTab, setActiveTab] = useState<DetailTab>(
    initialTab === 'units' || initialTab === 'clients' ? initialTab : 'overview',
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<PropertyDrawerMode>('edit');
  const [drawerTab, setDrawerTab] = useState<PropertyDrawerTab>('overview');
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignUnitId, setAssignUnitId] = useState<string | null>(null);

  const {
    data: property,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: portfolioKeys.propertyDetail(propertyId),
    enabled: Boolean(propertyId),
    queryFn: async () =>
      (await apiClient.get<PropertyWithUnitsDto>(`/properties/${propertyId}`)).data,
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

  const unitStatusMutation = useMutation({
    mutationFn: ({ unitId, status }: { unitId: string; status: UnitStatus }) =>
      apiClient.patch(`/properties/${propertyId}/units/${unitId}`, { status }),
    onSuccess: async () => {
      await invalidatePortfolioQueries(queryClient, { propertyId });
      toast({ title: 'Unit status updated', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Update failed', description: err.message, variant: 'error' });
    },
  });

  const endLeaseMutation = useMutation({
    mutationFn: (leaseId: string) =>
      apiClient.patch(`/leases/${leaseId}`, { status: 'terminated' }),
    onSuccess: async () => {
      await invalidatePortfolioQueries(queryClient, { propertyId });
      toast({
        title: 'Lease terminated',
        description: 'Unit status reverted to vacant.',
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({ title: 'Failed to end lease', description: err.message, variant: 'error' });
    },
  });

  const switchTab = (tab: DetailTab) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-44 w-full" />
        <TableSkeleton rows={4} />
      </div>
    );
  }

  if (error || !property) {
    return (
      <Card className="mx-auto max-w-lg space-y-4 p-8 text-center">
        <Building2 className="mx-auto h-10 w-10 text-[#9AA1AE]" />
        <h2 className="font-display text-lg font-bold text-[#111318]">
          Unable to load property details
        </h2>
        <p className="text-sm text-[#6B7280]">
          {error instanceof Error ? error.message : 'This property could not be found.'}
        </p>
        <div className="flex justify-center gap-2">
          <Link to="/dashboard/properties">
            <Button variant="outline">Back to Properties</Button>
          </Link>
          <Button onClick={() => void refetch()}>Retry</Button>
        </div>
      </Card>
    );
  }

  const currency = organization?.currency ?? 'USD';
  const units = property.units ?? [];
  const linkedClients = property.linked_clients ?? [];
  const totalUnits = property.total_units ?? units.length;
  const occupiedUnits =
    property.occupied_units ?? units.filter((u) => u.status === 'occupied').length;
  const vacantUnits =
    property.vacant_units ?? units.filter((u) => u.status === 'vacant').length;
  const reservedUnits =
    property.reserved_units ?? units.filter((u) => u.status === 'reserved').length;
  const maintenanceUnits =
    property.maintenance_units ??
    units.filter((u) => u.status === 'maintenance').length;
  const standalone = isStandaloneProperty(property);
  const allOccupiedPrompt =
    totalUnits > 0 &&
    occupiedUnits === totalUnits &&
    property.status !== 'leased' &&
    property.status !== 'sold' &&
    property.status !== 'archived';

  return (
    <div className="space-y-6">
      <Link
        to="/dashboard/properties"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#6B7280] hover:text-[#111318]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Properties</span>
      </Link>

      {/* Soft Prompt when all units are occupied */}
      {allOccupiedPrompt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#BBF7D0] bg-[#E6F9ED] px-5 py-3.5 text-sm text-[#15803D]">
          <div className="flex items-center gap-2.5 font-medium">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>
              All {totalUnits} units are currently occupied — would you like to mark this
              property as <strong>Leased</strong>?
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

      {/* Property Header Card */}
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="h-20 w-28 shrink-0 overflow-hidden rounded-2xl border border-[#ECEEF2] bg-[#F1F2F5]">
              {property.cover_image_url ? (
                <img
                  src={property.cover_image_url}
                  alt={property.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-[#9AA1AE]">
                  No photo
                </div>
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Tip label={PROPERTY_STATUS_TIPS[property.status]}>
                  <Badge
                    variant={property.status === 'published' ? 'success' : 'secondary'}
                    className="capitalize"
                  >
                    {property.status}
                  </Badge>
                </Tip>
                <Badge variant="secondary" className="capitalize">
                  {property.property_type.replace('_', ' ')} · For {property.listing_type}
                </Badge>
                {!standalone && (
                  <Badge variant="secondary">
                    {occupiedUnits} / {totalUnits} Occupied
                  </Badge>
                )}
              </div>
              <h1 className="mt-2 font-display text-2xl font-bold text-[#111318]">
                {property.title}
              </h1>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-[#6B7280]">
                <MapPin className="h-4 w-4 text-[#D99B66]" />
                <span>
                  {property.address_line1}, {property.city}
                  {property.state ? `, ${property.state}` : ''}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {property.status === 'published' && (
              <Link to={`/properties/${property.slug}`}>
                <Button size="sm" variant="outline">
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Public Page</span>
                </Button>
              </Link>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setDrawerMode('edit');
                setDrawerTab('overview');
                setDrawerOpen(true);
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit Property</span>
            </Button>
            {!standalone && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setDrawerMode('view');
                  setDrawerTab('units');
                  setDrawerOpen(true);
                }}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Manage Units</span>
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => {
                setAssignUnitId(null);
                setAssignOpen(true);
              }}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{standalone ? 'Assign Client / Lease' : 'Assign Client'}</span>
            </Button>
          </div>
        </div>

        {/* Occupancy Breakdown Strip (Multi-unit) or Direct Lease Callout (Standalone) */}
        {standalone ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ECEEF2] bg-[#FAFAFB] px-4 py-3 text-sm">
            <p className="text-[#525866]">
              Standalone asset ({property.property_type.replace('_', ' ')}) — assign a tenant
              or buyer directly without subdividing into multiple units.
            </p>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setDrawerMode('view');
                  setDrawerTab('units');
                  setDrawerOpen(true);
                }}
                className="text-xs"
              >
                Subdivide into Units
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setAssignUnitId(null);
                  setAssignOpen(true);
                }}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Assign Client / Lease</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: 'Total Units', value: totalUnits },
              { label: 'Occupied', value: occupiedUnits },
              { label: 'Vacant', value: vacantUnits },
              { label: 'Reserved', value: reservedUnits },
              { label: 'Maintenance', value: maintenanceUnits },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-[#ECEEF2] bg-[#FAFAFB] px-4 py-3"
              >
                <p className="text-xs text-[#6B7280]">{stat.label}</p>
                <p className="mt-0.5 font-display text-xl font-bold text-[#111318]">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Unified Tab Switcher */}
      <div className="inline-flex rounded-2xl border border-[#E8EAEE] bg-white p-1">
        {(
          [
            { id: 'overview', label: 'Overview' },
            ...(!standalone ? [{ id: 'units', label: `Units (${totalUnits})` }] : []),
            { id: 'clients', label: `Clients & Occupants (${linkedClients.length})` },
          ] as Array<{ id: DetailTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => switchTab(t.id)}
            className={cn(
              'rounded-xl px-4 py-2 text-xs font-semibold transition-colors',
              activeTab === t.id
                ? 'bg-[#111318] text-white'
                : 'text-[#6B7280] hover:text-[#111318]',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Property Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-[#525866]">
              <p className="leading-relaxed">
                {property.description || 'No description provided for this property.'}
              </p>
              {property.amenities.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {property.amenities.map((amenity) => (
                    <Badge key={amenity} variant="secondary">
                      {amenity}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Key Metrics</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Base Price</span>
                <span className="font-semibold text-[#111318]">
                  {formatCurrency(Number(property.price), currency)}
                  {property.listing_type === 'rent' ? '/mo' : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Open Inquiries</span>
                <Link
                  to="/dashboard/inquiries"
                  className="font-semibold text-[#111318] hover:underline"
                >
                  {property.open_inquiries ?? 0}
                </Link>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Linked Clients</span>
                <span className="font-semibold text-[#111318]">{linkedClients.length}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'units' && !standalone && (
        <Card className="overflow-hidden">
          {units.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Layers className="h-6 w-6" />}
                title="No units configured yet"
                description="Add apartments, suites, or rooms under this building to assign tenants per unit."
                action={
                  <Button
                    onClick={() => {
                      setDrawerMode('view');
                      setDrawerTab('units');
                      setDrawerOpen(true);
                    }}
                  >
                    Add / Manage Units
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#ECEEF2] bg-[#FAFAFB] text-xs uppercase text-[#6B7280]">
                  <tr>
                    <th className="px-4 py-3">Unit</th>
                    <th className="px-4 py-3">Specs</th>
                    <th className="px-4 py-3">Monthly Rent</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Current Occupant / Lease</th>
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
                        {formatCurrency(Number(unit.monthly_rent), currency)}
                      </td>
                      <td className="px-4 py-3">
                        <Tip label={UNIT_STATUS_TIPS[unit.status]}>
                          <select
                            aria-label={`Change status for Unit ${unit.unit_number}`}
                            value={unit.status}
                            disabled={unitStatusMutation.isPending}
                            onChange={(e) =>
                              unitStatusMutation.mutate({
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
                          <span className="text-[#6B7280]">Vacant / Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {unit.active_lease ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-xs text-[#DC2626] hover:bg-[#FEECEC]"
                            disabled={endLeaseMutation.isPending}
                            onClick={() => endLeaseMutation.mutate(unit.active_lease!.lease_id)}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>End Lease</span>
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setAssignUnitId(unit.id);
                              setAssignOpen(true);
                            }}
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            <span>Assign Client</span>
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {activeTab === 'clients' && (
        <div className="space-y-3">
          {linkedClients.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                icon={<Users className="h-6 w-6" />}
                title="No clients linked yet"
                description="Assign a tenant, buyer, or prospect to link a lease to this property."
                action={
                  <Button
                    onClick={() => {
                      setAssignUnitId(null);
                      setAssignOpen(true);
                    }}
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>{standalone ? 'Assign Client / Lease' : 'Assign Client'}</span>
                  </Button>
                }
              />
            </Card>
          ) : (
            linkedClients.map((lc) => (
              <Card key={lc.lease_id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-[#111318]">{lc.full_name}</p>
                      <Tip label={CLIENT_ROLE_TIPS[lc.client_type]}>
                        <Badge variant="secondary" className="capitalize">
                          {lc.client_type}
                        </Badge>
                      </Tip>
                      <Tip label={LEASE_STATUS_TIPS[lc.lease_status]}>
                        <Badge
                          variant={lc.lease_status === 'active' ? 'success' : 'warning'}
                          className="capitalize"
                        >
                          {lc.lease_status}
                        </Badge>
                      </Tip>
                      {lc.is_expiring_soon && (
                        <Badge variant="warning" className="gap-1">
                          <AlertCircle className="h-3 w-3" />
                          Expiring ≤ 30d
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#6B7280]">
                      {lc.email} • {lc.unit_number ? `Unit ${lc.unit_number}` : 'Whole Property'} •{' '}
                      {formatDate(lc.start_date)} – {formatDate(lc.end_date)} •{' '}
                      {formatCurrency(lc.monthly_rent, currency)}/mo
                    </p>
                  </div>

                  <Link
                    to={`/dashboard/clients?clientId=${lc.client_id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#111318] hover:underline"
                  >
                    <span>View Client</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      <PropertyDrawer
        open={drawerOpen}
        mode={drawerMode}
        propertyId={property.id}
        initialProperty={property}
        initialTab={drawerTab}
        onClose={() => setDrawerOpen(false)}
        onModeChange={setDrawerMode}
      />

      <QuickAssignModal
        open={assignOpen}
        onClose={() => {
          setAssignOpen(false);
          setAssignUnitId(null);
        }}
        defaultPropertyId={property.id}
        defaultUnitId={assignUnitId}
      />
    </div>
  );
}
