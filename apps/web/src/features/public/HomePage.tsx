import { useState, type FormEvent } from 'react';
import type { PropertyDto } from '@real-estate/shared';
import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Bot,
  Building2,
  CheckCircle2,
  ChevronRight,
  Eye,
  KeyRound,
  MapPin,
  Maximize2,
  Quote,
  ShieldCheck,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollParallaxTour } from '@/components/home/ScrollParallaxTour';
import { FloatingChatWidget } from '@/features/chat/FloatingChatWidget';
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
  const prefersReduced = useReducedMotion();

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

  const revealProps = prefersReduced
    ? {}
    : {
        initial: { opacity: 0, y: 20 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: '-60px' },
        transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <div className="bg-[#F6F7F9] text-[#111318]">
      {/* 1. Apple-Style Scroll-Linked Parallax Architectural Walkthrough */}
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

      {/* 2. Light-Toned Company & System Architectural Showcase (Uploaded Photography) */}
      <section
        id="platform-showcase"
        className="relative overflow-hidden bg-[#F6F7F9] pb-16 pt-10 text-[#111318]"
      >
        <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6">
          {/* 4-Column Metric Strip — White Cards with Gold Accents & Dark Text */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { value: totalPublished > 0 ? `${totalPublished}+` : 'Live', label: 'Active Listings' },
              { value: '< 2 min', label: 'AI Concierge Response' },
              { value: 'AES-256', label: 'Encrypted PII Fields' },
              { value: '100% RLS', label: 'Tenant Isolation' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-[#E6D5B8] bg-white p-5 shadow-[0_6px_24px_rgba(17,19,24,0.04)]"
              >
                <p className="font-display text-2xl font-extrabold text-[#111318] sm:text-3xl">
                  {stat.value}
                </p>
                <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-[#9A6B26]">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#E4CEAA] bg-[#FBF5EA] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-[#9A6B26]">
                EstateOS Portfolio Platform
              </span>
              <h2 className="font-display text-3xl font-bold leading-tight text-[#111318] sm:text-4xl">
                Built for Modern Real Estate Teams &amp; Discerning Residents
              </h2>
            </div>
            <Link to="/properties">
              <Button>
                <span>Browse All Published Listings</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          {/* Two Editorial Showcase Cards Featuring Uploaded Architectural Photography */}
          <div className="grid gap-8 lg:grid-cols-2">
            {/* Showcase 1: Twin Limestone Towers -> Portfolio & Team Operations */}
            <div className="flex flex-col overflow-hidden rounded-[28px] border border-[#E6D5B8] bg-white shadow-[0_14px_40px_rgba(17,19,24,0.06)]">
              <div className="relative h-72 overflow-hidden bg-[#EFECE6] sm:h-80">
                <img
                  src="/images/showcase-towers.jpg"
                  alt="Twin architectural residential towers surrounded by landscaped courtyards"
                  className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
                />
                <span className="absolute left-4 top-4 rounded-full border border-[#E4CEAA] bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#9A6B26] shadow-sm backdrop-blur-md">
                  Multi-Unit Portfolio Engine
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between space-y-5 p-7">
                <div className="space-y-3">
                  <h3 className="font-display text-2xl font-bold text-[#111318]">
                    Centralized Tower, Unit &amp; Lease Intelligence
                  </h3>
                  <p className="text-sm leading-relaxed text-[#525866]">
                    Oversee entire residential towers or mixed-use buildings from one workspace.
                    Track unit availability (`vacant`, `occupied`, `reserved`), prevent active-lease
                    conflicts automatically, and keep client records strictly isolated per
                    organization.
                  </p>
                  <ul className="space-y-2 pt-1 text-xs font-medium text-[#111318]">
                    {[
                      'Instant bidirectional sync across Properties, Units, Leases & CRM Clients',
                      'AES-256-GCM encryption on sensitive client phone numbers and CRM notes',
                      'Private Supabase Storage signed URLs for lease PDFs & inspection photos',
                    ].map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C88A3B]" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-center justify-between border-t border-[#F1F2F5] pt-4">
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111318] hover:text-[#9A6B26]"
                  >
                    <span>Open Team Dashboard</span>
                    <ArrowRight className="h-4 w-4 text-[#C88A3B]" />
                  </Link>
                  <Link to="/properties">
                    <Button size="sm" variant="outline" className="border-[#E6D5B8]">
                      View Units
                    </Button>
                  </Link>
                </div>
              </div>
            </div>

            {/* Showcase 2: Modern Cantilevered Estate -> Client Portal & AI Concierge */}
            <div className="flex flex-col overflow-hidden rounded-[28px] border border-[#E6D5B8] bg-white shadow-[0_14px_40px_rgba(17,19,24,0.06)]">
              <div className="relative h-72 overflow-hidden bg-[#EFECE6] sm:h-80">
                <img
                  src="/images/showcase-villa.jpg"
                  alt="Modern cantilevered luxury residence at golden hour"
                  className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
                />
                <span className="absolute left-4 top-4 rounded-full border border-[#E4CEAA] bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#9A6B26] shadow-sm backdrop-blur-md">
                  Resident Portal &amp; AI Concierge
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between space-y-5 p-7">
                <div className="space-y-3">
                  <h3 className="font-display text-2xl font-bold text-[#111318]">
                    Seamless Client Journeys from Inquiry to Renewal
                  </h3>
                  <p className="text-sm leading-relaxed text-[#525866]">
                    Deliver a refined experience for every buyer and tenant. Prospects ask live
                    questions via the AI concierge grounded in real property specs, schedule
                    viewings, and move effortlessly into their self-service Tenant Portal.
                  </p>
                  <ul className="space-y-2 pt-1 text-xs font-medium text-[#111318]">
                    {[
                      '24/7 Realtime WebSockets + Gemini AI chat with instant human agent takeover',
                      'One-click conversion from viewing inquiry into a pre-filled lease assignment',
                      'Self-service invoice settlement, receipt history & maintenance tracking',
                    ].map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C88A3B]" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-center justify-between border-t border-[#F1F2F5] pt-4">
                  <Link
                    to="/portal"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111318] hover:text-[#9A6B26]"
                  >
                    <span>Explore Tenant Portal</span>
                    <ArrowRight className="h-4 w-4 text-[#C88A3B]" />
                  </Link>
                  <Link to="/properties">
                    <Button size="sm" variant="outline" className="border-[#E6D5B8]">
                      Browse Homes
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Paired Live Portfolio Preview Mini-Cards */}
          {featured.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featured.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E6D5B8] bg-white p-5 shadow-sm transition hover:border-[#C88A3B]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge className="border border-[#E4CEAA] bg-[#FBF5EA] text-[#9A6B26] hover:bg-[#FBF5EA]">
                        For {item.listing_type}
                      </Badge>
                      <span className="font-display text-sm font-bold text-[#111318]">
                        {formatCurrency(
                          Number(item.price),
                          item.organizations?.currency ?? 'USD',
                        )}
                      </span>
                    </div>
                    <h3 className="mt-2.5 truncate font-display text-base font-bold text-[#111318]">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-[#6B7280]">{item.city}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#F1F2F5] pt-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setQuickViewProperty(item)}
                      className="font-semibold text-[#9A6B26] hover:underline"
                    >
                      Quick View
                    </button>
                    <Link
                      to={`/properties/${item.slug}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#111318] hover:text-[#9A6B26]"
                    >
                      <span>Details</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. Editorial Momentum & Arrow Chevron Band (Video 2 FIND) */}
      <motion.section {...revealProps} className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid items-center gap-10 rounded-[28px] border border-[#E8EAEE] bg-white p-8 shadow-[0_8px_30px_rgba(17,19,24,0.03)] lg:grid-cols-12 lg:p-12">
          <div className="space-y-4 lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#D99B66]">
              This isn&apos;t just about real estate
            </p>
            <h2 className="font-display text-3xl font-bold leading-tight text-[#111318] sm:text-4xl">
              Your life is moving forward. Don&apos;t just find a place — find what&apos;s next.
            </h2>
            <p className="text-sm leading-relaxed text-[#6B7280]">
              From discovering verified architecture to signing digital leases and settling rent
              with one click, every step runs on one cohesive operating system.
            </p>
            <div className="flex items-center gap-2 pt-2">
              {[0, 1, 2, 3].map((step) => (
                <motion.span
                  key={step}
                  animate={
                    prefersReduced
                      ? undefined
                      : { x: [0, 4, 0], opacity: [0.35, 1, 0.35] }
                  }
                  transition={{
                    duration: 1.8,
                    repeat: Infinity,
                    delay: step * 0.2,
                  }}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#111318]"
                >
                  <ChevronRight className="h-5 w-5" />
                </motion.span>
              ))}
            </div>
          </div>

          <div className="space-y-5 lg:col-span-6">
            <div className="rounded-2xl border border-[#ECEEF2] bg-[#FAFAFB] p-5">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-bold text-[#D99B66]">01</span>
                <h3 className="font-display text-base font-semibold text-[#111318]">
                  Get Clarity Instantly
                </h3>
              </div>
              <p className="mt-1.5 text-sm text-[#6B7280]">
                Inspect transparent pricing, available units, and neighborhood specs with AI
                answers grounded directly in live property records.
              </p>
            </div>
            <div className="rounded-2xl border border-[#ECEEF2] bg-[#FAFAFB] p-5">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-bold text-[#D99B66]">02</span>
                <h3 className="font-display text-base font-semibold text-[#111318]">
                  Move Forward Seamlessly
                </h3>
              </div>
              <p className="mt-1.5 text-sm text-[#6B7280]">
                Schedule viewings, sign private lease PDFs, and manage maintenance requests inside
                one unified tenant & owner workspace.
              </p>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 4. Live Featured Properties Bento + Quick View (Photo 1 & 4 + Video 2) */}
      <motion.section
        id="live-portfolio"
        {...revealProps}
        className="mx-auto max-w-7xl px-4 py-14 sm:px-6"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#D99B66]">
              Live Portfolio
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#111318]">
              Featured Properties
            </h2>
          </div>
          <Link to="/properties">
            <Button variant="outline">
              <span>View Full Catalogue</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <Skeleton key={idx} className="h-80 w-full" />
            ))}
          </div>
        ) : featured.length === 0 ? (
          <div className="surface-card rounded-2xl p-10 text-center">
            <p className="text-sm text-[#6B7280]">
              No published listings yet. Sign in to the dashboard to publish your first property.
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <Link to="/login">
                <Button size="sm">Sign In</Button>
              </Link>
              <Link to="/properties">
                <Button size="sm" variant="outline">
                  Browse Catalogue
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-6">
            {featured.map((property, index) => {
              const isWide = index === 0 || index === 3;
              return (
                <motion.div
                  key={property.id}
                  whileHover={prefersReduced ? undefined : { y: -4 }}
                  transition={{ duration: 0.2 }}
                  className={`group flex flex-col overflow-hidden rounded-2xl border border-[#E8EAEE] bg-white shadow-[0_6px_24px_rgba(17,19,24,0.035)] transition-shadow hover:shadow-[0_18px_40px_rgba(17,19,24,0.09)] ${
                    isWide ? 'md:col-span-4' : 'md:col-span-2'
                  }`}
                >
                  <div className="relative h-56 overflow-hidden bg-[#F1F2F5]">
                    {property.cover_image_url ? (
                      <img
                        src={property.cover_image_url}
                        alt={property.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="architectural-grid-light flex h-full items-center justify-center text-xs text-[#6B7280]">
                        <Building2 className="mr-2 h-5 w-5 text-[#9AA1AE]" />
                        Architectural Preview
                      </div>
                    )}
                    <div className="absolute left-3.5 top-3.5 flex gap-2">
                      <Badge>{property.listing_type === 'rent' ? 'For Rent' : 'For Sale'}</Badge>
                      <Badge variant="secondary">{property.property_type.replace('_', ' ')}</Badge>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuickViewProperty(property)}
                      className="absolute right-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full border border-white/60 bg-white/90 px-3 py-1 text-xs font-medium text-[#111318] shadow-sm backdrop-blur-md transition hover:bg-white"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Quick View</span>
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-lg font-bold text-[#111318]">
                          {property.title}
                        </h3>
                        <span className="font-display text-base font-bold text-[#111318]">
                          {formatCurrency(
                            Number(property.price),
                            property.organizations?.currency ?? 'USD',
                          )}
                          {property.listing_type === 'rent' ? '/mo' : ''}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-xs text-[#6B7280]">
                        <MapPin className="h-3.5 w-3.5 text-[#D99B66]" />
                        <span>
                          {property.address_line1}, {property.city}
                        </span>
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[#F1F2F5] pt-3">
                      <div className="flex items-center gap-3 text-xs text-[#6B7280]">
                        {property.bedrooms !== null && (
                          <span className="inline-flex items-center gap-1">
                            <BedDouble className="h-3.5 w-3.5" />
                            {property.bedrooms} bd
                          </span>
                        )}
                        {property.area_sqft !== null && (
                          <span className="inline-flex items-center gap-1">
                            <Maximize2 className="h-3.5 w-3.5" />
                            {property.area_sqft} sqft
                          </span>
                        )}
                      </div>
                      <Link
                        to={`/properties/${property.slug}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#111318] text-white transition-transform group-hover:scale-105"
                        aria-label={`Inspect ${property.title}`}
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.section>

      {/* 5. Warm Ivory & Gold Services Section: "How EstateOS Can Help You" */}
      <section className="my-8 border-y border-[#E6DFD3] bg-[#FAF7F2] py-20 text-[#111318]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6B26]">
                Services
              </p>
              <h2 className="font-display text-3xl font-bold leading-tight text-[#111318] sm:text-4xl">
                How EstateOS Can Help You
              </h2>
              <div className="space-y-4 pt-2 text-sm text-[#525866]">
                <div className="flex gap-4 border-b border-[#E6DFD3] pb-4">
                  <span className="font-mono text-xs font-bold text-[#B98338]">01</span>
                  <p>
                    Explore vetted residences and commercial units with real-time availability and
                    instant viewing scheduling.
                  </p>
                </div>
                <div className="flex gap-4 border-b border-[#E6DFD3] pb-4">
                  <span className="font-mono text-xs font-bold text-[#B98338]">02</span>
                  <p>
                    Automate leases, rent invoices, and prototype settlements with private signed
                    document storage.
                  </p>
                </div>
                <div className="flex gap-4">
                  <span className="font-mono text-xs font-bold text-[#B98338]">03</span>
                  <p>
                    Engage tenants and prospects 24/7 via Supabase Realtime AI concierge with
                    instant human takeover.
                  </p>
                </div>
              </div>
            </div>

            <div className="divide-y divide-[#E6DFD3] lg:col-span-7">
              {[
                { label: 'Buy', sub: 'Explore acquisitions & commercial assets', to: '/properties?listing_type=sale' },
                { label: 'Rent', sub: 'Browse leased residences & suites', to: '/properties?listing_type=rent' },
                { label: 'Manage', sub: 'Open multi-tenant portfolio console', to: '/dashboard' },
              ].map((action) => (
                <Link
                  key={action.label}
                  to={action.to}
                  className="group flex items-center justify-between py-7 transition-colors hover:text-[#9A6B26]"
                >
                  <div>
                    <span className="font-display text-5xl font-bold tracking-tight text-[#111318] transition-colors group-hover:text-[#9A6B26] sm:text-6xl">
                      {action.label}
                    </span>
                    <p className="mt-1 text-xs text-[#6B7280] group-hover:text-[#111318]">
                      {action.sub}
                    </p>
                  </div>
                  <ArrowRight className="h-8 w-8 text-[#B98338] transition-transform duration-200 group-hover:translate-x-2" />
                </Link>
              ))}
            </div>
          </div>

          {/* 3-Column Platform Value Cards — White with Gold Accents & Dark Text */}
          <div className="mt-16 grid gap-6 md:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: 'Smart Property Management',
                body: 'Unit inventory, lease occupancy automation, AES-256-GCM PII encryption, and private signed document storage.',
              },
              {
                icon: KeyRound,
                title: 'Unified Tenant Portal',
                body: 'Self-service lease documents, invoice settlements, payment receipts, and photo-attached maintenance requests.',
              },
              {
                icon: Bot,
                title: 'AI Concierge (Live Chat)',
                body: 'Supabase Realtime messaging with typing presence and Gemini answers grounded in live property & lease data.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[#E6D5B8] bg-white p-6 shadow-sm transition-all hover:border-[#C88A3B] hover:shadow-[0_12px_30px_rgba(17,19,24,0.06)]"
              >
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E4CEAA] bg-[#FBF5EA] text-[#B98338]">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-semibold text-[#111318]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#525866]">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Editorial Testimonial / Quote Band (Video 2 FIND) */}
      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="rounded-[28px] border border-[#E8EAEE] bg-[#F5EDE4]/70 p-8 sm:p-12">
          <Quote className="h-8 w-8 text-[#D99B66]" />
          <blockquote className="mt-4 font-serif text-2xl font-medium leading-snug text-[#111318] sm:text-3xl">
            &ldquo;Unifying our property catalogue, private lease storage, and AI concierge cut
            inquiry response times in half while giving every tenant a self-service portal.&rdquo;
          </blockquote>
          <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-[#6B7280]">
            Portfolio Operations Benchmark • EstateOS Multi-Tenant Platform
          </p>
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
            <div className="h-52 overflow-hidden rounded-2xl border border-[#E8EAEE] bg-[#F1F2F5]">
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

            <div className="flex items-center justify-between">
              <div className="flex gap-2">
                <Badge>{quickViewProperty.listing_type === 'rent' ? 'For Rent' : 'For Sale'}</Badge>
                <Badge variant="secondary">{quickViewProperty.property_type}</Badge>
              </div>
              <span className="font-display text-xl font-bold text-[#111318]">
                {formatCurrency(
                  Number(quickViewProperty.price),
                  quickViewProperty.organizations?.currency ?? 'USD',
                )}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[#525866]">
              {quickViewProperty.description || 'No description provided for this property.'}
            </p>

            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-[#ECEEF2] bg-[#FAFAFB] p-3 text-center text-xs">
              <div>
                <p className="text-[#6B7280]">Bedrooms</p>
                <p className="mt-1 font-semibold text-[#111318]">
                  {quickViewProperty.bedrooms ?? 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-[#6B7280]">Bathrooms</p>
                <p className="mt-1 font-semibold text-[#111318]">
                  {quickViewProperty.bathrooms ?? 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-[#6B7280]">Area</p>
                <p className="mt-1 font-semibold text-[#111318]">
                  {quickViewProperty.area_sqft ? `${quickViewProperty.area_sqft} sqft` : 'N/A'}
                </p>
              </div>
            </div>

            <Link to={`/properties/${quickViewProperty.slug}`} className="block pt-2">
              <Button className="w-full">
                <span>Open Full Listing & Inquire</span>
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
