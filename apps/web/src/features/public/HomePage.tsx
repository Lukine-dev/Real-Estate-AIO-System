import { useState, type FormEvent } from 'react';
import type { PropertyDto } from '@real-estate/shared';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Building2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { GoldRule, ImageAperture, RevealLine } from '@/components/motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollParallaxTour } from '@/components/home/ScrollParallaxTour';
import { FloatingChatWidget } from '@/features/chat/FloatingChatWidget';
import { DURATION_EDITORIAL, EASE_EDITORIAL, VIEWPORT_ONCE } from '@/lib/motion';
import { portfolioKeys } from '@/lib/queryKeys';
import { apiClient } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

interface PublicPropertyItem extends PropertyDto {
  organizations?: {
    id: string;
    name: string;
    slug: string;
    currency: string;
  } | null;
}

export function HomePage() {
  const navigate = useNavigate();

  const [location, setLocation] = useState('');
  const [listingType, setListingType] = useState('');
  const [propertyType, setPropertyType] = useState('');
  const [quickViewProperty, setQuickViewProperty] = useState<PublicPropertyItem | null>(null);

  const { data: featuredRes, isLoading } = useQuery({
    queryKey: portfolioKeys.propertiesList({ view: 'landing-featured' }),
    queryFn: async () =>
      apiClient.getList<PublicPropertyItem>('/properties/public?limit=6'),
  });

  const featured = featuredRes?.data ?? [];
  const totalPublished = featuredRes?.meta?.total ?? featured.length;
  const firstOrgId = featured[0]?.organization_id;

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (location.trim()) params.set('search', location.trim());
    if (listingType) params.set('listing_type', listingType);
    if (propertyType) params.set('property_type', propertyType);
    navigate(`/properties?${params.toString()}`);
  };

  return (
    <div className="bg-[#FFFFFF] text-[#0A0A0A]">
      {/* 1. Preserved Scroll-Linked Parallax Architectural Walkthrough */}
      <ScrollParallaxTour
        location={location}
        onLocationChange={setLocation}
        propertyType={propertyType}
        onPropertyTypeChange={setPropertyType}
        listingType={listingType}
        onListingTypeChange={setListingType}
        onSearchSubmit={handleSearch}
        totalPublished={totalPublished}
        skipTargetId="live-portfolio"
      />

      {/* 2. Asymmetric Architectural Editorial Band ("Your Home, Your Legacy") */}
      <section id="editorial-legacy" className="bg-[#FFFFFF] py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-6 sm:px-10">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
            {/* Left Copy + Borderless Rounded Preview Thumbnails */}
            <div className="space-y-7 lg:col-span-5">
              <RevealLine>
                <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#B8933F]">
                  Architectural Portfolio Platform
                </p>
              </RevealLine>

              <RevealLine delay={0.08}>
                <h2 className="font-display text-4xl font-semibold leading-[1.1] tracking-tight text-[#0A0A0A] sm:text-5xl">
                  Your Home, Your Legacy, Designed Forever
                </h2>
              </RevealLine>

              <RevealLine delay={0.14}>
                <p className="max-w-md text-sm leading-relaxed text-[#525252] sm:text-base">
                  More than a listing catalogue, EstateOS unites residential towers, bespoke villas,
                  encrypted client relations, and private lease workflows inside one calm operating
                  system.
                </p>
              </RevealLine>

              <RevealLine delay={0.2}>
                <div className="flex flex-wrap items-center gap-6 pt-1">
                  <Link
                    to="/properties"
                    className="group relative inline-flex items-center gap-2 pb-1 text-xs font-medium uppercase tracking-[0.18em] text-[#0A0A0A] transition-colors hover:text-[#B8933F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255]"
                  >
                    <span>Browse Catalogue</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#C6A255] transition-transform duration-200 group-hover:translate-x-1" />
                    <span className="absolute inset-x-0 bottom-0 h-px bg-[#C6A255]" />
                  </Link>
                  <Link
                    to="/dashboard"
                    className="group inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-[#6B7280] transition-colors hover:text-[#0A0A0A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255]"
                  >
                    <span>Team Dashboard</span>
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#C6A255]" />
                  </Link>
                </div>
              </RevealLine>

              {/* Borderless Rounded Thumbnail Previews sitting directly on White Canvas */}
              <div className="grid grid-cols-2 gap-4 pt-4">
                <ImageAperture delay={0.12} className="aspect-[16/10] rounded-2xl">
                  <img
                    src="/images/showcase-villa.jpg"
                    alt="Cantilevered modern residence exterior"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out hover:scale-105"
                  />
                </ImageAperture>
                <ImageAperture delay={0.2} className="aspect-[16/10] rounded-2xl">
                  <img
                    src="/frames/house-tour/frame_0001.webp"
                    alt="Dusk residential courtyard approach"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out hover:scale-105"
                  />
                </ImageAperture>
              </div>
            </div>

            {/* Right Isolated Architectural Visual (Zero Card Wrapper / Zero Shadow) */}
            <div className="lg:col-span-7">
              <ImageAperture delay={0.1} className="aspect-[4/3] rounded-2xl sm:aspect-[16/12]">
                <img
                  src="/images/showcase-towers.jpg"
                  alt="Twin limestone residential towers surrounded by landscaped gardens"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out hover:scale-[1.03]"
                />
              </ImageAperture>
            </div>
          </div>
        </div>
      </section>

      {/* Drawn Gold Hairline Band Divider */}
      <div className="mx-auto max-w-7xl px-6 sm:px-10">
        <GoldRule />
      </div>

      {/* 3. Split Editorial Philosophy & Hairline Metrics */}
      <section className="bg-[#FAF9F6] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-6 sm:px-10">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="space-y-3">
              <RevealLine>
                <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#B8933F]">
                  Unified Operations
                </p>
              </RevealLine>
              <RevealLine delay={0.08}>
                <h2 className="max-w-xl font-display text-3xl font-semibold leading-tight tracking-tight text-[#0A0A0A] sm:text-4xl">
                  Experience Inspired Living in Every Detail
                </h2>
              </RevealLine>
            </div>
            <RevealLine delay={0.14}>
              <p className="max-w-sm text-sm leading-relaxed text-[#525252]">
                Browse curated residences where architectural clarity, real-time occupancy
                accuracy, and effortless resident care come together.
              </p>
            </RevealLine>
          </div>

          <div className="mt-14 grid grid-cols-2 divide-y divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            {[
              {
                value: totalPublished > 0 ? `${totalPublished}+` : 'Live',
                label: 'Published Residences',
              },
              { value: '< 2 min', label: 'Concierge Response' },
              { value: 'AES-256', label: 'Encrypted PII Layer' },
              { value: '100% RLS', label: 'Tenant Data Isolation' },
            ].map((stat, idx) => (
              <RevealLine
                key={stat.label}
                delay={0.05 * idx}
                className="px-2 py-7 sm:px-8 first:sm:pl-0"
              >
                <p className="font-display text-3xl font-semibold tracking-tight text-[#0A0A0A] sm:text-4xl">
                  {stat.value}
                </p>
                <p className="mt-2 text-[11px] font-medium uppercase tracking-[0.2em] text-[#B8933F]">
                  {stat.label}
                </p>
              </RevealLine>
            ))}
          </div>
        </div>
      </section>

      {/* Drawn Gold Hairline Band Divider */}
      <div className="mx-auto max-w-7xl px-6 sm:px-10">
        <GoldRule />
      </div>

      {/* 4. Editorial Featured Properties (Live API — Minimal Non-Generic Cards) */}
      <section id="live-portfolio" className="bg-[#FFFFFF] py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-6 sm:px-10">
          <div className="mb-14 flex flex-col justify-between gap-6 pb-8 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <RevealLine>
                <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#B8933F]">
                  Selected Portfolio
                </p>
              </RevealLine>
              <RevealLine delay={0.08}>
                <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0A0A0A] sm:text-5xl">
                  Featured Residences
                </h2>
              </RevealLine>
            </div>

            <Link
              to="/properties"
              className="group relative inline-flex items-center gap-2 pb-1 text-xs font-medium uppercase tracking-[0.2em] text-[#0A0A0A] transition-colors hover:text-[#B8933F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255]"
            >
              <span>View Full Catalogue</span>
              <ArrowRight className="h-4 w-4 text-[#C6A255] transition-transform duration-200 group-hover:translate-x-1" />
              <span className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-[#C6A255] transition-transform duration-300 group-hover:scale-x-100" />
            </Link>
          </div>

          <GoldRule className="mb-14 opacity-40" />

          {isLoading ? (
            <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="space-y-4">
                  <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-6 w-3/4" />
                </div>
              ))}
            </div>
          ) : featured.length === 0 ? (
            <div className="border-y border-[#0A0A0A]/10 py-16 text-center">
              <p className="text-sm text-[#525252]">
                No published listings yet. Sign in to publish your first architectural property.
              </p>
              <div className="mt-6 flex justify-center gap-4">
                <Link to="/login">
                  <Button>Sign In</Button>
                </Link>
                <Link to="/properties">
                  <Button variant="outline">Browse Catalogue</Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((property, idx) => (
                <motion.article
                  key={property.id}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={VIEWPORT_ONCE}
                  transition={{
                    duration: DURATION_EDITORIAL,
                    delay: Math.min(idx * 0.06, 0.25),
                    ease: EASE_EDITORIAL,
                  }}
                  className="group flex flex-col"
                >
                  {/* Large Rounded Image Without Outer Box Borders */}
                  <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#FAF9F6]">
                    <ImageAperture delay={Math.min(idx * 0.05, 0.2)} className="h-full w-full">
                      {property.cover_image_url ? (
                        <img
                          src={property.cover_image_url}
                          alt={property.title}
                          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-[#6B7280]">
                          <Building2 className="mr-2 h-5 w-5 text-[#C6A255]" />
                          <span>Architectural Preview</span>
                        </div>
                      )}
                    </ImageAperture>

                    <button
                      type="button"
                      onClick={() => setQuickViewProperty(property)}
                      className="absolute bottom-4 right-4 rounded-full bg-white/95 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#0A0A0A] opacity-95 backdrop-blur-md transition-all duration-200 hover:bg-[#0A0A0A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255] sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      Quick View
                    </button>
                  </div>

                  {/* Flush Clean Typography Directly Beneath Separated by Thin Gold Rule */}
                  <div className="mt-5 border-t border-[#C6A255]/45 pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B8933F]">
                        {property.listing_type === 'rent' ? 'For Rent' : 'For Sale'} ·{' '}
                        {property.property_type.replace('_', ' ')}
                      </span>
                      <span className="font-display text-base font-semibold text-[#0A0A0A]">
                        {formatCurrency(
                          Number(property.price),
                          property.organizations?.currency ?? 'USD',
                        )}
                        {property.listing_type === 'rent' ? '/mo' : ''}
                      </span>
                    </div>

                    <div className="mt-2 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="font-display text-xl font-semibold tracking-tight text-[#0A0A0A]">
                          <Link
                            to={`/properties/${property.slug}`}
                            className="relative inline-block transition-colors hover:text-[#B8933F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255]"
                          >
                            <span>{property.title}</span>
                            <span className="block h-px w-full origin-left scale-x-0 bg-[#C6A255] transition-transform duration-300 group-hover:scale-x-100" />
                          </Link>
                        </h3>
                        <p className="mt-1 text-sm text-[#6B7280]">{property.city}</p>
                      </div>

                      <Link
                        to={`/properties/${property.slug}`}
                        aria-label={`Inspect ${property.title}`}
                        className="mt-1 inline-flex shrink-0 items-center text-[#0A0A0A] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#C6A255]"
                      >
                        <ArrowUpRight className="h-5 w-5" />
                      </Link>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Deep Obsidian Contrast Band with Brushed-Gold Hairlines */}
      <section className="bg-[#0A0A0A] py-24 text-white sm:py-32">
        <div className="mx-auto max-w-7xl px-6 sm:px-10">
          <div className="grid gap-14 lg:grid-cols-12">
            <div className="space-y-8 lg:col-span-5">
              <div className="space-y-3">
                <RevealLine>
                  <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#C6A255]">
                    How EstateOS Works
                  </p>
                </RevealLine>
                <RevealLine delay={0.08}>
                  <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">
                    Built for Discerning Owners, Teams &amp; Residents
                  </h2>
                </RevealLine>
              </div>

              <div className="divide-y divide-white/10 border-t border-white/10 text-sm text-neutral-300">
                {[
                  {
                    num: '01',
                    title: 'Unified Portfolio Control',
                    copy: 'Manage properties, unit occupancy, and bidirectional client records in real time with conflict prevention.',
                  },
                  {
                    num: '02',
                    title: 'Encrypted Security & Private Vaults',
                    copy: 'Sensitive phone numbers and notes use AES-256-GCM encryption while lease PDFs stay behind short-lived links.',
                  },
                  {
                    num: '03',
                    title: '24/7 Realtime AI Concierge',
                    copy: 'Answer visitor and tenant questions immediately with live property context and instant human takeover.',
                  },
                ].map((pillar, idx) => (
                  <RevealLine key={pillar.num} delay={0.06 * idx} className="flex gap-5 py-5">
                    <span className="font-mono text-xs font-semibold text-[#C6A255]">
                      {pillar.num}
                    </span>
                    <div className="space-y-1">
                      <h3 className="font-display text-base font-medium text-white">
                        {pillar.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-neutral-400">{pillar.copy}</p>
                    </div>
                  </RevealLine>
                ))}
              </div>
            </div>

            <div className="divide-y divide-white/15 border-y border-white/15 lg:col-span-7">
              {[
                {
                  label: 'Buy',
                  sub: 'Explore curated acquisitions & architectural estates',
                  to: '/properties?listing_type=sale',
                },
                {
                  label: 'Rent',
                  sub: 'Browse verified residences & available suites',
                  to: '/properties?listing_type=rent',
                },
                {
                  label: 'Manage',
                  sub: 'Open multi-tenant portfolio console & CRM',
                  to: '/dashboard',
                },
              ].map((action) => (
                <Link
                  key={action.label}
                  to={action.to}
                  className="group flex items-center justify-between py-8 transition-colors hover:border-[#C6A255] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255]"
                >
                  <div>
                    <span className="font-display text-5xl font-medium tracking-tight text-white transition-colors group-hover:text-[#C6A255] sm:text-6xl">
                      {action.label}
                    </span>
                    <p className="mt-2 text-xs uppercase tracking-[0.16em] text-neutral-400 group-hover:text-neutral-200">
                      {action.sub}
                    </p>
                  </div>
                  <ArrowRight className="h-7 w-7 text-[#C6A255] transition-transform duration-200 group-hover:translate-x-2" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Soft Alabaster Editorial Quote & Portal Invitation */}
      <section className="bg-[#FAF9F6] py-24 sm:py-28">
        <div className="mx-auto max-w-7xl px-6 sm:px-10">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <GoldRule className="max-w-[4rem]" />
              <RevealLine delay={0.08}>
                <blockquote className="font-serif text-2xl font-normal leading-snug text-[#0A0A0A] sm:text-4xl">
                  &ldquo;Unifying our property catalogue, private lease storage, and AI concierge
                  turned every inquiry into an effortless architectural experience.&rdquo;
                </blockquote>
              </RevealLine>
              <RevealLine delay={0.14}>
                <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#6B7280]">
                  EstateOS Portfolio Standard · Owner Dashboard &amp; Tenant Portal
                </p>
              </RevealLine>

              <RevealLine delay={0.2}>
                <div className="flex flex-wrap items-center gap-6 pt-2">
                  <Link to="/portal">
                    <Button className="hover:bg-[#C6A255] hover:text-[#0A0A0A]">
                      <span>Explore Tenant Portal</span>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link
                    to="/dashboard"
                    className="group relative inline-flex items-center gap-2 pb-1 text-xs font-medium uppercase tracking-[0.18em] text-[#0A0A0A] transition-colors hover:text-[#B8933F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255]"
                  >
                    <span>Open Team Console</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#C6A255] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    <span className="absolute inset-x-0 bottom-0 h-px bg-[#0A0A0A]/25 transition-colors group-hover:bg-[#C6A255]" />
                  </Link>
                </div>
              </RevealLine>
            </div>

            <div className="lg:col-span-5">
              <ImageAperture delay={0.1} className="aspect-[4/3] rounded-2xl">
                <img
                  src="/images/showcase-villa.jpg"
                  alt="Sunset architectural residence"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out hover:scale-105"
                />
              </ImageAperture>
            </div>
          </div>
        </div>
      </section>

      {/* Quick-View Drawer */}
      <Drawer
        open={Boolean(quickViewProperty)}
        onClose={() => setQuickViewProperty(null)}
        title={quickViewProperty?.title ?? 'Property Preview'}
        description={
          quickViewProperty
            ? `${quickViewProperty.address_line1}, ${quickViewProperty.city}`
            : undefined
        }
      >
        {quickViewProperty && (
          <div className="space-y-5">
            <div className="h-52 overflow-hidden rounded-2xl bg-[#FAF9F6]">
              {quickViewProperty.cover_image_url ? (
                <img
                  src={quickViewProperty.cover_image_url}
                  alt={quickViewProperty.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-[#6B7280]">
                  No cover image uploaded
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-b border-[#C6A255]/35 pb-4">
              <div className="flex gap-2">
                <Badge className="bg-[#0A0A0A] text-white">
                  {quickViewProperty.listing_type === 'rent' ? 'For Rent' : 'For Sale'}
                </Badge>
                <Badge variant="secondary">{quickViewProperty.property_type}</Badge>
              </div>
              <span className="font-display text-xl font-semibold text-[#0A0A0A]">
                {formatCurrency(
                  Number(quickViewProperty.price),
                  quickViewProperty.organizations?.currency ?? 'USD',
                )}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[#525252]">
              {quickViewProperty.description || 'No description provided for this property.'}
            </p>

            <div className="grid grid-cols-3 divide-x divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10 py-3 text-center text-xs">
              <div>
                <p className="text-[#6B7280]">Bedrooms</p>
                <p className="mt-1 font-semibold text-[#0A0A0A]">
                  {quickViewProperty.bedrooms ?? 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-[#6B7280]">Bathrooms</p>
                <p className="mt-1 font-semibold text-[#0A0A0A]">
                  {quickViewProperty.bathrooms ?? 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-[#6B7280]">Area</p>
                <p className="mt-1 font-semibold text-[#0A0A0A]">
                  {quickViewProperty.area_sqft ? `${quickViewProperty.area_sqft} sqft` : 'N/A'}
                </p>
              </div>
            </div>

            <Link to={`/properties/${quickViewProperty.slug}`} className="block pt-2">
              <Button className="w-full hover:bg-[#C6A255] hover:text-[#0A0A0A]">
                <span>Open Full Listing &amp; Inquire</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        )}
      </Drawer>

      {firstOrgId && <FloatingChatWidget organizationId={firstOrgId} />}
    </div>
  );
}
