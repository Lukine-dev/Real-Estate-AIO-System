import { useState } from 'react';
import type { PropertyDto } from '@real-estate/shared';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  BedDouble,
  Building,
  Building2,
  Factory,
  Home,
  Layers,
  MapPin,
  Maximize2,
  Search,
  Trees,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState, PaginationBar, Skeleton } from '@/components/ui/skeleton';
import { apiClient } from '@/lib/api';
import { EASE_EDITORIAL } from '@/lib/motion';
import { cn, formatCurrency } from '@/lib/utils';

interface PublicPropertyItem extends PropertyDto {
  organizations?: {
    id: string;
    name: string;
    slug: string;
    currency: string;
  } | null;
}

const CATEGORY_TABS = [
  { value: '', label: 'All Spaces', icon: Layers },
  { value: 'residential', label: 'Residential', icon: Home },
  { value: 'commercial', label: 'Commercial', icon: Building },
  { value: 'mixed_use', label: 'Mixed Use', icon: Building2 },
  { value: 'industrial', label: 'Industrial', icon: Factory },
  { value: 'land', label: 'Land', icon: Trees },
];

export function PropertiesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [listingType, setListingType] = useState(searchParams.get('listing_type') ?? '');
  const [propertyType, setPropertyType] = useState(searchParams.get('property_type') ?? '');
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useQuery({
    queryKey: ['public-properties', search, listingType, propertyType, page],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '12');
      if (search.trim()) params.set('search', search.trim());
      if (listingType) params.set('listing_type', listingType);
      if (propertyType) params.set('property_type', propertyType);
      return apiClient.getList<PublicPropertyItem>(`/properties/public?${params.toString()}`);
    },
  });

  const items = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  const updateFilter = (next: { search?: string; listing_type?: string; property_type?: string }) => {
    setPage(1);
    const merged = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(next)) {
      if (v) merged.set(k, v);
      else merged.delete(k);
    }
    setSearchParams(merged, { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      {/* Top Centered Pill Search + Category Icon Strip (Photo 4 Hide) */}
      <div className="rounded-3xl border border-[#E8EAEE] bg-white p-5 shadow-[0_6px_24px_rgba(17,19,24,0.03)]">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#111318]">
              Property Catalogue
            </h1>
            <p className="text-xs text-[#6B7280]">
              More than {total} verified listing{total === 1 ? '' : 's'} available
            </p>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#9AA1AE]" />
            <input
              type="text"
              placeholder="Search city, title, or address..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                updateFilter({ search: e.target.value });
              }}
              className="h-10 w-full rounded-full border border-[#E5E7EB] bg-[#F6F7F9] pl-10 pr-4 text-sm text-[#111318] placeholder:text-[#9AA1AE] focus:border-[#111318]/40 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Category Icon Tabs with Shared layoutId Gold Underline */}
        <div className="mt-5 flex items-center gap-6 overflow-x-auto border-t border-[#F1F2F5] pt-4">
          {CATEGORY_TABS.map((tab) => {
            const active = propertyType === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  setPropertyType(tab.value);
                  updateFilter({ property_type: tab.value });
                }}
                className={cn(
                  'relative flex shrink-0 flex-col items-center gap-1.5 pb-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255]',
                  active
                    ? 'text-[#0A0A0A]'
                    : 'text-[#6B7280] hover:text-[#0A0A0A]',
                )}
              >
                <tab.icon className={cn('h-4 w-4 transition-colors', active ? 'text-[#C6A255]' : 'text-[#9AA1AE]')} />
                <span>{tab.label}</span>
                {active && (
                  <motion.span
                    layoutId="catalogue-category-underline"
                    transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                    className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#C6A255]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter Pill Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { value: '', label: 'All' },
            { value: 'rent', label: 'For Rent' },
            { value: 'sale', label: 'For Sale' },
          ].map((chip) => {
            const active = listingType === chip.value;
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  setListingType(chip.value);
                  updateFilter({ listing_type: chip.value });
                }}
                className={cn(
                  'rounded-full border px-4 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'border-[#111318] bg-[#111318] text-white'
                    : 'border-[#E4E6EB] bg-white text-[#525866] hover:border-[#111318]/40 hover:text-[#111318]',
                )}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <Skeleton key={idx} className="h-72 w-full" />
          ))}
        </div>
      )}

      {error && (
        <Card className="border-[#FECACA] bg-[#FEECEC] p-6 text-sm text-[#991B1B]">
          Unable to load public listings. Make sure the API server and Supabase connection are running.
        </Card>
      )}

      {!isLoading && !error && items.length === 0 && (
        <EmptyState
          title="No published listings found"
          description="Try clearing your search filters or check back once an organization publishes new properties."
        />
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((property, idx) => (
          <motion.div
            key={property.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.36,
              delay: Math.min(idx * 0.035, 0.24),
              ease: EASE_EDITORIAL,
            }}
          >
            <Link
              to={`/properties/${property.slug}`}
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#E8EAEE] bg-white p-3 shadow-[0_4px_20px_rgba(17,19,24,0.03)] transition-all duration-200 hover:-translate-y-1 hover:border-[#C6A255]/60 hover:shadow-[0_14px_32px_rgba(17,19,24,0.08)]"
            >
              <div className="relative h-44 w-full overflow-hidden rounded-xl bg-[#F1F2F5]">
                {property.cover_image_url ? (
                  <img
                    src={property.cover_image_url}
                    alt={property.title}
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                ) : (
                  <div className="architectural-grid-light flex h-full items-center justify-center text-xs text-[#6B7280]">
                    No cover image
                  </div>
                )}
                <div className="absolute left-2.5 top-2.5">
                  <Badge>{property.listing_type === 'rent' ? 'For Rent' : 'For Sale'}</Badge>
                </div>
                <span className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#0A0A0A] shadow-sm transition-transform duration-200 group-hover:scale-105 group-hover:text-[#B8933F]">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between pt-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="secondary" className="text-[10px]">
                      {property.property_type.replace('_', ' ')}
                    </Badge>
                  </div>
                  <h3 className="mt-2 truncate font-display text-base font-bold text-[#0A0A0A] transition-colors group-hover:text-[#B8933F]">
                    {property.title}
                  </h3>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[#6B7280]">
                    <MapPin className="h-3 w-3 shrink-0 text-[#C6A255]" />
                    <span className="truncate">
                      {property.address_line1}, {property.city}
                    </span>
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#F1F2F5] pt-2.5 text-xs text-[#6B7280]">
                  <div className="flex items-center gap-2.5">
                    {property.bedrooms !== null && (
                      <span className="inline-flex items-center gap-1">
                        <BedDouble className="h-3.5 w-3.5" />
                        {property.bedrooms}
                      </span>
                    )}
                    {property.area_sqft !== null && (
                      <span className="inline-flex items-center gap-1">
                        <Maximize2 className="h-3.5 w-3.5" />
                        {property.area_sqft}
                      </span>
                    )}
                  </div>
                  <span className="font-display text-sm font-bold text-[#0A0A0A]">
                    {formatCurrency(
                      Number(property.price),
                      property.organizations?.currency ?? 'USD',
                    )}
                    {property.listing_type === 'rent' ? '/mo' : ''}
                  </span>
                </div>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>

      <PaginationBar page={page} limit={12} total={total} onPageChange={setPage} />
    </div>
  );
}
