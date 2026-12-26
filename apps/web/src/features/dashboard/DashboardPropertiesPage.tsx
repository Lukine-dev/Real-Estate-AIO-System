import { useEffect, useState } from 'react';
import {
  LISTING_TYPES,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
  type ApiSuccessResponse,
  type PropertyStatus,
  type PropertyWithUnitsDto,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Building2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Inbox,
  KeyRound,
  Layers,
  LayoutGrid,
  List,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, PaginationBar, Skeleton, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { HelpTip, Tip } from '@/components/ui/tooltip';
import {
  isStandaloneProperty,
  PropertyDrawer,
  type PropertyDestructiveAction,
  type PropertyDrawerMode,
  type PropertyDrawerTab,
} from '@/features/dashboard/PropertyDrawer';
import { QuickAssignModal } from '@/features/dashboard/QuickAssignModal';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { invalidatePortfolioQueries, portfolioKeys } from '@/lib/queryKeys';
import { PROPERTY_STATUS_TIPS } from '@/lib/tooltips';
import { cn, formatCurrency } from '@/lib/utils';

function statusBadgeVariant(status: PropertyStatus) {
  switch (status) {
    case 'published':
      return 'success';
    case 'draft':
      return 'warning';
    case 'leased':
    case 'sold':
      return 'default';
    case 'archived':
    default:
      return 'secondary';
  }
}

function getUnitSummary(prop: PropertyWithUnitsDto) {
  const units = prop.units ?? [];
  const total = prop.total_units ?? units.length;
  const occupied =
    prop.occupied_units ?? units.filter((u) => u.status === 'occupied').length;
  return { total, occupied };
}

export function DashboardPropertiesPage() {
  const { organization, profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [statusFilter, setStatusFilter] = useState('');
  const [listingTypeFilter, setListingTypeFilter] = useState('');
  const [propertyTypeFilter, setPropertyTypeFilter] = useState('');
  const [page, setPage] = useState(1);

  const [drawerState, setDrawerState] = useState<{
    open: boolean;
    mode: PropertyDrawerMode;
    propertyId: string | null;
    initialProperty: PropertyWithUnitsDto | null;
    tab: PropertyDrawerTab;
    confirmAction: PropertyDestructiveAction;
  }>({
    open: false,
    mode: 'view',
    propertyId: null,
    initialProperty: null,
    tab: 'overview',
    confirmAction: null,
  });
  const [assignPropertyId, setAssignPropertyId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const propertyIdParam = searchParams.get('propertyId');
  const canDelete = profile?.role === 'owner' || profile?.role === 'manager';
  const currency = organization?.currency ?? 'USD';

  const queryKey = portfolioKeys.propertiesList({
    search,
    statusFilter,
    listingTypeFilter,
    propertyTypeFilter,
    page,
  });

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '12' });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (listingTypeFilter) params.set('listing_type', listingTypeFilter);
      if (propertyTypeFilter) params.set('property_type', propertyTypeFilter);
      return apiClient.getList<PropertyWithUnitsDto>(`/properties?${params.toString()}`);
    },
  });

  const hasActiveFilters = Boolean(
    search.trim() || statusFilter || listingTypeFilter || propertyTypeFilter,
  );

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setListingTypeFilter('');
    setPropertyTypeFilter('');
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  // Optimistic status toggle / update
  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: PropertyStatus }) =>
      apiClient.patch<PropertyWithUnitsDto>(`/properties/${id}`, { status }),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: portfolioKeys.properties });
      const previous =
        queryClient.getQueryData<ApiSuccessResponse<PropertyWithUnitsDto[]>>(queryKey);

      if (previous) {
        queryClient.setQueryData<ApiSuccessResponse<PropertyWithUnitsDto[]>>(queryKey, {
          ...previous,
          data: previous.data.map((item) =>
            item.id === id ? { ...item, status } : item,
          ),
        });
      }
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(queryKey, ctx.previous);
      }
      toast({ title: 'Status update failed', description: err.message, variant: 'error' });
    },
    onSuccess: (_res, vars) => {
      toast({
        title: `Marked as ${vars.status}`,
        variant: 'success',
      });
    },
    onSettled: async (_res, _err, vars) => {
      await invalidatePortfolioQueries(queryClient, { propertyId: vars.id });
    },
  });

  const openCreate = () => {
    setOpenMenuId(null);
    setDrawerState({
      open: true,
      mode: 'create',
      propertyId: null,
      initialProperty: null,
      tab: 'overview',
      confirmAction: null,
    });
  };

  const openDrawer = (
    prop: PropertyWithUnitsDto,
    opts: {
      mode?: PropertyDrawerMode;
      tab?: PropertyDrawerTab;
      confirmAction?: PropertyDestructiveAction;
    } = {},
  ) => {
    setOpenMenuId(null);
    setDrawerState({
      open: true,
      mode: opts.mode ?? 'view',
      propertyId: prop.id,
      initialProperty: prop,
      tab: opts.tab ?? 'overview',
      confirmAction: opts.confirmAction ?? null,
    });
  };

  const properties = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  useEffect(() => {
    if (!propertyIdParam) return;
    const matched = properties.find((p) => p.id === propertyIdParam) ?? null;
    setDrawerState({
      open: true,
      mode: 'view',
      propertyId: propertyIdParam,
      initialProperty: matched,
      tab: 'overview',
      confirmAction: null,
    });
  }, [propertyIdParam, properties]);

  const closeDrawer = () => {
    setDrawerState((prev) => ({
      ...prev,
      open: false,
      confirmAction: null,
    }));
    if (searchParams.has('propertyId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('propertyId');
      setSearchParams(next, { replace: true });
    }
  };

  return (
    <div className="space-y-5" onClick={() => openMenuId && setOpenMenuId(null)}>
      {/* Clean Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-[#111318]">Properties</h1>
            <Badge variant="secondary">{total}</Badge>
          </div>
          <p className="text-sm text-[#6B7280]">
            Manage listings, publication states, media, and unit occupancy in one place.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* View Toggle */}
          <div className="inline-flex rounded-full border border-[#E2E5EB] bg-white p-1">
            <Tip label="Show properties as visual photo cards">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors',
                  viewMode === 'grid'
                    ? 'bg-[#111318] text-white'
                    : 'text-[#6B7280] hover:text-[#111318]',
                )}
                aria-label="Grid view"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Grid</span>
              </button>
            </Tip>
            <Tip label="Show properties in a compact spreadsheet-style table">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors',
                  viewMode === 'table'
                    ? 'bg-[#111318] text-white'
                    : 'text-[#6B7280] hover:text-[#111318]',
                )}
                aria-label="Table view"
              >
                <List className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Table</span>
              </button>
            </Tip>
          </div>

          <Tip label="Create a new property listing in your portfolio">
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              <span>Add Property</span>
            </Button>
          </Tip>
        </div>
      </div>

      {/* Search + Compact Filter Chips */}
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#9AA1AE]" />
            <Input
              className="pl-10"
              placeholder="Search title, city, or address..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            aria-label="Filter by listing type"
            className="h-10 rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm capitalize text-[#111318]"
            value={listingTypeFilter}
            onChange={(e) => {
              setListingTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Rent & Sale</option>
            {LISTING_TYPES.map((lt) => (
              <option key={lt} value={lt}>
                For {lt}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by asset type"
            className="h-10 rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm capitalize text-[#111318]"
            value={propertyTypeFilter}
            onChange={(e) => {
              setPropertyTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Types</option>
            {PROPERTY_TYPES.map((pt) => (
              <option key={pt} value={pt}>
                {pt.replace('_', ' ')}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <Button size="sm" variant="ghost" onClick={resetFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#F1F2F5] pt-3">
          {[{ value: '', label: 'All' }, ...PROPERTY_STATUSES.map((s) => ({ value: s, label: s }))].map(
            (chip) => {
              const active = statusFilter === chip.value;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    setStatusFilter(chip.value);
                    setPage(1);
                  }}
                  className={cn(
                    'rounded-full border px-3.5 py-1 text-xs font-medium capitalize transition-colors',
                    active
                      ? 'border-[#111318] bg-[#111318] text-white'
                      : 'border-[#E2E5EB] bg-white text-[#525866] hover:border-[#111318]/40 hover:text-[#111318]',
                  )}
                >
                  {chip.label}
                </button>
              );
            },
          )}
        </div>
      </Card>

      {/* Loading / Empty / Content */}
      {isLoading ? (
        viewMode === 'grid' ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-80 w-full" />
            ))}
          </div>
        ) : (
          <Card>
            <TableSkeleton />
          </Card>
        )
      ) : properties.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title={
            hasActiveFilters
              ? 'No properties match your filters'
              : 'Your portfolio has no properties yet'
          }
          description={
            hasActiveFilters
              ? 'Try clearing your search query or switching status filters.'
              : 'Add your first property listing to configure units, leases, and public showcase media.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" onClick={resetFilters}>
                <RotateCcw className="h-4 w-4" />
                <span>Reset Filters</span>
              </Button>
            ) : (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                <span>Add First Property</span>
              </Button>
            )
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="space-y-4">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {properties.map((prop) => {
              const unitStats = getUnitSummary(prop);
              const isPublished = prop.status === 'published';
              const linkedClients = prop.linked_clients ?? [];
              const hasExpiring = linkedClients.some((c) => c.is_expiring_soon);
              const openInquiries = prop.open_inquiries ?? 0;

              return (
                <Card
                  key={prop.id}
                  onClick={() => openDrawer(prop, { mode: 'view', tab: 'overview' })}
                  className="group flex cursor-pointer flex-col overflow-hidden transition-shadow hover:shadow-[0_14px_34px_rgba(17,19,24,0.08)]"
                >
                  <div className="relative h-44 w-full overflow-hidden bg-[#F1F2F5]">
                    {prop.cover_image_url ? (
                      <img
                        src={prop.cover_image_url}
                        alt={prop.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="architectural-grid-light flex h-full items-center justify-center text-xs text-[#6B7280]">
                        No cover photo
                      </div>
                    )}
                    <div
                      className="absolute left-3 top-3 flex flex-wrap gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Tip label={PROPERTY_STATUS_TIPS[prop.status]}>
                        <Badge variant={statusBadgeVariant(prop.status)} className="capitalize">
                          {prop.status}
                        </Badge>
                      </Tip>
                      <Tip
                        label={
                          prop.listing_type === 'rent'
                            ? 'Offered for recurring monthly rental or leasing'
                            : 'Offered for outright property purchase'
                        }
                      >
                        <Badge variant="secondary" className="bg-white/90 capitalize">
                          For {prop.listing_type}
                        </Badge>
                      </Tip>
                      {hasExpiring && (
                        <Tip label="At least one lease on this property expires within 30 days.">
                          <Badge variant="warning" className="gap-1">
                            <Clock className="h-3 w-3" />
                            Expiring ≤ 30d
                          </Badge>
                        </Tip>
                      )}
                    </div>

                    {/* Quick Action Menu Trigger */}
                    <div
                      className="absolute right-3 top-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Tip label="More property actions">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuId((prev) => (prev === prop.id ? null : prop.id))
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#111318] shadow-sm transition hover:bg-white"
                          aria-label="Property actions"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </Tip>

                      {openMenuId === prop.id && (
                        <div className="absolute right-0 z-20 mt-1.5 w-52 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white p-1.5 text-xs shadow-xl">
                          <button
                            type="button"
                            onClick={() => openDrawer(prop, { mode: 'view', tab: 'clients' })}
                            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[#111318] hover:bg-[#F6F7F9]"
                          >
                            <Users className="h-3.5 w-3.5" />
                            <span>Clients &amp; Occupants</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setAssignPropertyId(prop.id);
                            }}
                            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[#111318] hover:bg-[#F6F7F9]"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            <span>Assign Client</span>
                          </button>
                          {isPublished && (
                            <Link
                              to={`/properties/${prop.slug}`}
                              className="flex items-center gap-2 rounded-xl px-3 py-2 text-[#111318] hover:bg-[#F6F7F9]"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>View Public Listing</span>
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => openDrawer(prop, { mode: 'edit', tab: 'overview' })}
                            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[#111318] hover:bg-[#F6F7F9]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit Property</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openDrawer(prop, { mode: 'view', tab: 'units' })}
                            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[#111318] hover:bg-[#F6F7F9]"
                          >
                            <Layers className="h-3.5 w-3.5" />
                            <span>Manage Units</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              statusMutation.mutate({
                                id: prop.id,
                                status: isPublished ? 'draft' : 'published',
                              });
                            }}
                            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[#111318] hover:bg-[#F6F7F9]"
                          >
                            {isPublished ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" />
                                <span>Unpublish to Draft</span>
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" />
                                <span>Publish Listing</span>
                              </>
                            )}
                          </button>
                          {prop.status !== 'archived' && (
                            <button
                              type="button"
                              onClick={() =>
                                openDrawer(prop, {
                                  mode: 'view',
                                  tab: 'overview',
                                  confirmAction: 'archive',
                                })
                              }
                              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[#525866] hover:bg-[#F6F7F9]"
                            >
                              <Archive className="h-3.5 w-3.5" />
                              <span>Archive</span>
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() =>
                                openDrawer(prop, {
                                  mode: 'view',
                                  tab: 'overview',
                                  confirmAction: 'delete',
                                })
                              }
                              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[#DC2626] hover:bg-[#FEECEC]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-base font-bold text-[#111318]">
                          {prop.title}
                        </h3>
                        <span className="shrink-0 font-display text-sm font-bold text-[#111318]">
                          {formatCurrency(Number(prop.price), currency)}
                          {prop.listing_type === 'rent' ? '/mo' : ''}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-xs text-[#6B7280]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D99B66]" />
                        <span className="truncate">
                          {prop.address_line1}, {prop.city}
                        </span>
                      </p>

                      {/* Occupants / Linked Clients Chip Row */}
                      <div
                        className="mt-3 space-y-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wide text-[#6B7280]">
                          <span className="inline-flex items-center gap-1">
                            Occupants / Linked Clients
                            <HelpTip text="People tied to this property via active, draft, or past leases. Click a person to open their CRM record." />
                          </span>
                          {openInquiries > 0 && (
                            <Tip label={`${openInquiries} open viewing inquiries waiting for follow-up`}>
                              <Link
                                to="/dashboard/inquiries"
                                className="inline-flex items-center gap-1 rounded-full bg-[#FAF6F1] px-2 py-0.5 text-[10px] font-semibold text-[#9A5B25] hover:bg-[#F5EDE4]"
                              >
                                <Inbox className="h-2.5 w-2.5" />
                                {openInquiries} open
                              </Link>
                            </Tip>
                          )}
                        </div>
                        {linkedClients.length === 0 ? (
                          <div className="flex items-center justify-between rounded-xl border border-dashed border-[#E4E6EB] bg-[#FAFAFB] px-2.5 py-1.5 text-xs text-[#6B7280]">
                            <span>No occupants linked</span>
                            <Tip label="Create a lease to assign a tenant or buyer to this property">
                              <button
                                type="button"
                                onClick={() => setAssignPropertyId(prop.id)}
                                className="inline-flex items-center gap-1 font-medium text-[#111318] hover:underline"
                              >
                                <UserPlus className="h-3 w-3" />
                                Assign Client
                              </button>
                            </Tip>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {linkedClients.slice(0, 2).map((lc) => (
                              <Tip
                                key={lc.lease_id}
                                label={`Open ${lc.full_name}'s client record (${lc.client_type}, ${lc.lease_status} lease)`}
                              >
                                <Link
                                  to={`/dashboard/clients?clientId=${lc.client_id}`}
                                  className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#E5E8EE] bg-[#FAFAFB] px-2.5 py-0.5 text-[11px] font-medium text-[#111318] transition-colors hover:border-[#D99B66] hover:bg-[#FAF6F1]"
                                >
                                  <span className="truncate">{lc.full_name}</span>
                                  <span className="capitalize text-[#6B7280]">
                                    · {lc.client_type}
                                  </span>
                                  {lc.unit_number && (
                                    <span className="text-[#6B7280]">
                                      · Unit {lc.unit_number}
                                    </span>
                                  )}
                                </Link>
                              </Tip>
                            ))}
                            {linkedClients.length > 2 && (
                              <button
                                type="button"
                                onClick={() => openDrawer(prop, { mode: 'view', tab: 'clients' })}
                                className="rounded-full bg-[#F1F2F5] px-2 py-0.5 text-[11px] font-medium text-[#525866] hover:text-[#111318]"
                              >
                                +{linkedClients.length - 2} more
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div
                      className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F2F5] pt-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isStandaloneProperty(prop) ? (
                        <Tip label="Standalone property — assign a tenant or buyer directly without adding units">
                          <Link
                            to={`/dashboard/properties/${prop.id}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EB] bg-[#FAFAFB] px-3 py-1 text-xs font-medium text-[#111318] transition hover:border-[#111318]/40 hover:bg-white"
                          >
                            <Building2 className="h-3.5 w-3.5 text-[#D99B66]" />
                            <span>Standalone Asset</span>
                          </Link>
                        </Tip>
                      ) : unitStats.total > 0 &&
                        unitStats.occupied === unitStats.total &&
                        prop.status !== 'leased' &&
                        prop.status !== 'sold' &&
                        prop.status !== 'archived' ? (
                        <Tip label="All units are occupied — click to mark property as Leased">
                          <button
                            type="button"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ id: prop.id, status: 'leased' })
                            }
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#BBF7D0] bg-[#E6F9ED] px-3 py-1 text-xs font-semibold text-[#15803D] transition hover:bg-[#D1F5DF]"
                          >
                            <span>{unitStats.occupied}/{unitStats.total} Full · Mark Leased?</span>
                          </button>
                        </Tip>
                      ) : (
                        <Tip label="View and update units inside this property">
                          <button
                            type="button"
                            onClick={() => openDrawer(prop, { mode: 'view', tab: 'units' })}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EB] bg-[#FAFAFB] px-3 py-1 text-xs font-medium text-[#111318] transition hover:border-[#111318]/40 hover:bg-white"
                          >
                            <Layers className="h-3.5 w-3.5 text-[#D99B66]" />
                            <span>
                              {unitStats.total === 0
                                ? '0 units'
                                : `${unitStats.occupied}/${unitStats.total} occupied`}
                            </span>
                          </button>
                        </Tip>
                      )}

                      <div className="flex items-center gap-1.5">
                        <Tip
                          label={
                            isPublished
                              ? 'Unpublish: Moves this property back to Draft so visitors cannot see it.'
                              : 'Publish: Makes this property visible on your public website.'
                          }
                        >
                          <Button
                            size="sm"
                            variant={isPublished ? 'outline' : 'default'}
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({
                                id: prop.id,
                                status: isPublished ? 'draft' : 'published',
                              })
                            }
                          >
                            {isPublished ? 'Unpublish' : 'Publish'}
                          </Button>
                        </Tip>
                        <Tip label="Assign a client to this property">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setAssignPropertyId(prop.id)}
                            aria-label={`Assign client to ${prop.title}`}
                          >
                            <KeyRound className="h-4 w-4" />
                          </Button>
                        </Tip>
                        <Tip label="Edit property details, pricing, and photos">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openDrawer(prop, { mode: 'edit', tab: 'overview' })}
                            aria-label={`Edit ${prop.title}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </Tip>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
          <Card className="overflow-hidden">
            <PaginationBar page={page} limit={12} total={total} onPageChange={setPage} />
          </Card>
        </div>
      ) : (
        /* Compact Table View */
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEEF2] bg-[#FAFAFB] text-xs uppercase text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Units</th>
                  <th className="px-4 py-3">Occupants / Linked Clients</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">
                    <span className="inline-flex items-center gap-1">
                      Status
                      <HelpTip text="Controls whether visitors can see this listing on your public website." />
                    </span>
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F5]">
                {properties.map((prop) => {
                  const unitStats = getUnitSummary(prop);
                  const isPublished = prop.status === 'published';
                  const linkedClients = prop.linked_clients ?? [];
                  return (
                    <tr
                      key={prop.id}
                      onClick={() => openDrawer(prop, { mode: 'view', tab: 'overview' })}
                      className="cursor-pointer hover:bg-[#FAFAFB]"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-14 shrink-0 overflow-hidden rounded-xl border border-[#ECEEF2] bg-[#F1F2F5]">
                            {prop.cover_image_url && (
                              <img
                                src={prop.cover_image_url}
                                alt={prop.title}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-[#111318]">{prop.title}</p>
                            <p className="text-xs text-[#6B7280]">
                              {prop.address_line1}, {prop.city}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Badge variant="secondary" className="capitalize">
                            {prop.property_type.replace('_', ' ')}
                          </Badge>
                          <span className="text-xs capitalize text-[#6B7280]">
                            ({prop.listing_type})
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <Tip label="Manage units and occupancy status">
                          <button
                            type="button"
                            onClick={() => openDrawer(prop, { mode: 'view', tab: 'units' })}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EB] bg-white px-2.5 py-1 text-xs font-medium text-[#111318] hover:border-[#111318]/40"
                          >
                            <Layers className="h-3 w-3 text-[#D99B66]" />
                            <span>
                              {unitStats.total === 0
                                ? '0 units'
                                : `${unitStats.occupied}/${unitStats.total} occupied`}
                            </span>
                          </button>
                        </Tip>
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        {linkedClients.length === 0 ? (
                          <Tip label="Assign a client or tenant to this property">
                            <button
                              type="button"
                              onClick={() => setAssignPropertyId(prop.id)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#111318]"
                            >
                              <UserPlus className="h-3 w-3" />
                              Assign Client
                            </button>
                          </Tip>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1">
                            {linkedClients.slice(0, 2).map((lc) => (
                              <Tip
                                key={lc.lease_id}
                                label={`Open ${lc.full_name} (${lc.client_type}, ${lc.lease_status})`}
                              >
                                <Link
                                  to={`/dashboard/clients?clientId=${lc.client_id}`}
                                  className="inline-flex items-center gap-1 rounded-full border border-[#E5E8EE] bg-white px-2 py-0.5 text-[11px] font-medium text-[#111318] hover:border-[#D99B66]"
                                >
                                  <span className="max-w-[95px] truncate">{lc.full_name}</span>
                                  {lc.unit_number && (
                                    <span className="text-[#6B7280]">· {lc.unit_number}</span>
                                  )}
                                </Link>
                              </Tip>
                            ))}
                            {linkedClients.length > 2 && (
                              <button
                                type="button"
                                onClick={() => openDrawer(prop, { mode: 'view', tab: 'clients' })}
                                className="text-[11px] font-medium text-[#6B7280] hover:text-[#111318]"
                              >
                                +{linkedClients.length - 2}
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#111318]">
                        {formatCurrency(Number(prop.price), currency)}
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <Tip label={PROPERTY_STATUS_TIPS[prop.status]}>
                          <select
                            aria-label={`Change status for ${prop.title}`}
                            value={prop.status}
                            disabled={statusMutation.isPending}
                            onChange={(e) =>
                              statusMutation.mutate({
                                id: prop.id,
                                status: e.target.value as PropertyStatus,
                              })
                            }
                            className="h-8 rounded-full border border-[#E2E5EB] bg-white px-3 text-xs font-medium capitalize text-[#111318]"
                          >
                            {PROPERTY_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </Tip>
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <Tip label="View linked clients and property details">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => openDrawer(prop, { mode: 'view', tab: 'clients' })}
                              aria-label="Clients & property details"
                            >
                              <Users className="h-4 w-4" />
                            </Button>
                          </Tip>
                          <Tip label="Assign a client to this property">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => setAssignPropertyId(prop.id)}
                              aria-label="Assign client"
                            >
                              <KeyRound className="h-4 w-4" />
                            </Button>
                          </Tip>
                          {isPublished && (
                            <Tip label="Open public website listing">
                              <Link to={`/properties/${prop.slug}`}>
                                <Button size="icon" variant="ghost" aria-label="View public listing">
                                  <ExternalLink className="h-4 w-4" />
                                </Button>
                              </Link>
                            </Tip>
                          )}
                          <Tip label="Edit property details and media">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => openDrawer(prop, { mode: 'edit', tab: 'overview' })}
                              aria-label="Edit property"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </Tip>
                          {canDelete && (
                            <Tip label="Delete or archive this property">
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() =>
                                  openDrawer(prop, {
                                    mode: 'view',
                                    tab: 'overview',
                                    confirmAction: 'delete',
                                  })
                                }
                                aria-label="Delete property"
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
          <PaginationBar page={page} limit={12} total={total} onPageChange={setPage} />
        </Card>
      )}

      {/* Single Unified Slide-Over Property Drawer (Create / View / Edit / Units / Clients / Delete) */}
      <PropertyDrawer
        open={drawerState.open}
        mode={drawerState.mode}
        propertyId={drawerState.propertyId}
        initialProperty={drawerState.initialProperty}
        initialTab={drawerState.tab}
        initialConfirmAction={drawerState.confirmAction}
        onClose={closeDrawer}
        onModeChange={(nextMode) =>
          setDrawerState((prev) => ({
            ...prev,
            mode: nextMode,
            confirmAction: null,
          }))
        }
        onCreated={(created) =>
          setDrawerState({
            open: true,
            mode: 'view',
            propertyId: created.id,
            initialProperty: created as PropertyWithUnitsDto,
            tab: 'overview',
            confirmAction: null,
          })
        }
        onDeleted={() => closeDrawer()}
      />

      <QuickAssignModal
        open={Boolean(assignPropertyId)}
        onClose={() => setAssignPropertyId(null)}
        defaultPropertyId={assignPropertyId}
      />
    </div>
  );
}
