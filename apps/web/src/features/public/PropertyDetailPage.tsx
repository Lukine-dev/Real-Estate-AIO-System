import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  createViewingInquirySchema,
  type CreateViewingInquiryInput,
  type PropertyDto,
  type UnitDto,
} from '@real-estate/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Bath,
  BedDouble,
  Building2,
  CalendarDays,
  CheckCircle2,
  Expand,
  MapPin,
  Maximize2,
  X,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ImageAperture } from '@/components/motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { FloatingChatWidget } from '@/features/chat/FloatingChatWidget';
import { apiClient } from '@/lib/api';
import { DURATION_UI, EASE_EDITORIAL } from '@/lib/motion';
import { portfolioKeys } from '@/lib/queryKeys';
import { formatCurrency } from '@/lib/utils';

interface PublicPropertyDetail extends PropertyDto {
  organizations?: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    contact_email: string | null;
    contact_phone: string | null;
  } | null;
  units?: UnitDto[];
  total_units?: number;
  vacant_units?: number;
  occupied_units?: number;
}

export function PropertyDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const [submitted, setSubmitted] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [cardMode, setCardMode] = useState<'inquiry' | 'book'>(
    searchParams.get('book') === 'true' ? 'book' : 'inquiry',
  );
  const [bookDate, setBookDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [selectedSlot, setSelectedSlot] = useState('');
  const [bookName, setBookName] = useState('');
  const [bookEmail, setBookEmail] = useState('');
  const [bookPhone, setBookPhone] = useState('');
  const [bookedDone, setBookedDone] = useState(false);

  const { data: property, isLoading, error } = useQuery({
    queryKey: portfolioKeys.publicProperty(slug),
    enabled: Boolean(slug),
    queryFn: async () => {
      const res = await apiClient.get<PublicPropertyDetail>(`/properties/public/${slug}`);
      return res.data;
    },
  });

  const lightboxCount = property
    ? (property.cover_image_url ? 1 : 0) + (property.gallery_urls?.length ?? 0)
    : 0;

  useEffect(() => {
    if (lightboxIdx === null || lightboxCount === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % lightboxCount));
      } else if (e.key === 'ArrowLeft') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + lightboxCount) % lightboxCount,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, lightboxCount]);

  const form = useForm<Omit<CreateViewingInquiryInput, 'property_id'>>({
    resolver: zodResolver(createViewingInquirySchema.omit({ property_id: true })),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      message: '',
    },
  });

  const inquiryMutation = useMutation({
    mutationFn: (values: Omit<CreateViewingInquiryInput, 'property_id'>) =>
      apiClient.post('/properties/inquiries', {
        ...values,
        property_id: property!.id,
      }),
    onSuccess: () => {
      setSubmitted(true);
      form.reset();
      toast({ title: 'Viewing inquiry sent', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Inquiry failed', description: err.message, variant: 'error' });
    },
  });

  const { data: slotsRes, isFetching: slotsLoading } = useQuery({
    queryKey: ['public-slots', property?.id, bookDate],
    enabled: Boolean(property?.id && cardMode === 'book' && bookDate),
    queryFn: async () =>
      apiClient.getList<{ start_at: string; end_at: string; label: string }>(
        `/appointments/slots?propertyId=${property!.id}&date=${bookDate}`,
      ),
  });

  const bookSlotMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/appointments/public', {
        property_id: property!.id,
        start_at: selectedSlot,
        name: bookName,
        email: bookEmail,
        phone: bookPhone || null,
      }),
    onSuccess: () => {
      setBookedDone(true);
      toast({ title: 'Viewing appointment confirmed!', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Booking failed', description: err.message, variant: 'error' });
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl p-10 text-sm text-[#6B7280]">
        Loading property details...
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-10">
        <p className="text-sm text-[#DC2626]">Listing not found or unavailable.</p>
        <Link to="/properties">
          <Button variant="outline">Back to Properties</Button>
        </Link>
      </div>
    );
  }

  const currency = property.organizations?.currency ?? 'USD';
  const gallery = property.gallery_urls ?? [];
  const lightboxImages = [
    ...(property.cover_image_url ? [property.cover_image_url] : []),
    ...gallery,
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <Link
        to="/properties"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#6B7280] transition-colors hover:text-[#0A0A0A]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Catalogue</span>
      </Link>

      {/* Editorial Photo Grid with ImageAperture & Lightbox Trigger */}
      <div className="grid gap-4 lg:grid-cols-4">
        <div className="group relative overflow-hidden rounded-3xl border border-[#E8EAEE] bg-white lg:col-span-3">
          {property.cover_image_url ? (
            <ImageAperture className="h-[340px] w-full sm:h-[400px]">
              <button
                type="button"
                onClick={() => setLightboxIdx(0)}
                className="relative block h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255]"
                aria-label="Open full photo gallery"
              >
                <img
                  src={property.cover_image_url}
                  alt={property.title}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
                <span className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-medium text-[#0A0A0A] shadow-sm backdrop-blur-md transition-colors group-hover:bg-[#0A0A0A] group-hover:text-white">
                  <Expand className="h-3.5 w-3.5 text-[#C6A255]" />
                  <span>View Gallery ({lightboxImages.length})</span>
                </span>
              </button>
            </ImageAperture>
          ) : (
            <div className="architectural-grid-light flex h-[340px] items-center justify-center text-sm text-[#6B7280]">
              No cover photo uploaded
            </div>
          )}
        </div>
        <div className="grid grid-cols-3 gap-3 lg:grid-cols-1">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-24 overflow-hidden rounded-2xl border border-[#E8EAEE] bg-white lg:h-[125px]"
            >
              {gallery[idx] ? (
                <ImageAperture delay={0.08 * (idx + 1)} className="h-full w-full">
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((property.cover_image_url ? 1 : 0) + idx)}
                    className="group/thumb block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255]"
                    aria-label={`Inspect gallery photo ${idx + 1}`}
                  >
                    <img
                      src={gallery[idx]}
                      alt={`${property.title} view ${idx + 1}`}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover/thumb:scale-105"
                    />
                  </button>
                </ImageAperture>
              ) : (
                <div className="architectural-grid-light flex h-full items-center justify-center text-[11px] text-[#9AA1AE]">
                  Gallery {idx + 1}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{property.listing_type === 'rent' ? 'For Rent' : 'For Sale'}</Badge>
                  <Badge variant="secondary">{property.property_type}</Badge>
                  {property.organizations && (
                    <span className="text-xs text-[#6B7280]">
                      Listed by {property.organizations.name}
                      {property.organizations.contact_phone
                        ? ` • ${property.organizations.contact_phone}`
                        : ''}
                    </span>
                  )}
                </div>
                <h1 className="mt-2 font-display text-3xl font-bold text-[#111318]">
                  {property.title}
                </h1>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-[#6B7280]">
                  <MapPin className="h-4 w-4 text-[#D99B66]" />
                  <span>
                    {property.address_line1}, {property.city}
                    {property.state ? `, ${property.state}` : ''} {property.postal_code ?? ''}
                  </span>
                </p>
              </div>
              <a href="#book-tour">
                <Button variant="outline" size="sm">
                  Book a tour
                </Button>
              </a>
            </div>

            {/* 4 Metric Tiles (Photo 1 Homely) */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { icon: BedDouble, label: 'Bedroom', value: property.bedrooms ?? '—' },
                { icon: Bath, label: 'Bathroom', value: property.bathrooms ?? '—' },
                {
                  icon: Maximize2,
                  label: 'Area',
                  value: property.area_sqft ? `${property.area_sqft} sqft` : '—',
                },
                { icon: Building2, label: 'Type', value: property.property_type.replace('_', ' ') },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="flex items-center gap-3 rounded-2xl border border-[#ECEEF2] bg-[#FAFAFB] p-3"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#111318] shadow-sm">
                    <stat.icon className="h-4 w-4 text-[#D99B66]" />
                  </span>
                  <div>
                    <p className="text-[11px] text-[#6B7280]">{stat.label}</p>
                    <p className="text-sm font-semibold capitalize text-[#111318]">{stat.value}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 space-y-3 border-t border-[#F1F2F5] pt-5">
              <h2 className="font-display text-base font-semibold text-[#111318]">
                Property details
              </h2>
              <p className="text-sm leading-relaxed text-[#525866]">
                {property.description || 'No description provided for this listing.'}
              </p>
              {property.amenities.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {property.amenities.map((amenity) => (
                    <Badge key={amenity} variant="secondary">
                      {amenity}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* Warm Sand Price Highlight Card (Photo 1 Homely) */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#F5EDE4] p-5">
              <div>
                <p className="text-xs font-medium text-[#7C5332]">
                  {property.listing_type === 'rent' ? 'Monthly Lease Rate' : 'Asking Price'}
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-[#111318]">
                  {formatCurrency(Number(property.price), currency)}
                  {property.listing_type === 'rent' ? ' / mo' : ''}
                </p>
              </div>
              <a href="#book-tour">
                <Button>Request Private Tour</Button>
              </a>
            </div>
          </Card>

          {property.units && property.units.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Units & Availability</CardTitle>
                <Badge variant="secondary">
                  {property.vacant_units ??
                    property.units.filter((u) => u.status === 'vacant').length}{' '}
                  of {property.total_units ?? property.units.length} available
                </Badge>
              </CardHeader>
              <CardContent className="divide-y divide-[#F1F2F5]">
                {property.units.map((unit) => (
                  <div key={unit.id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <p className="font-semibold text-[#111318]">Unit {unit.unit_number}</p>
                      <p className="text-xs text-[#6B7280]">
                        {unit.bedrooms ?? '-'} bd • {unit.bathrooms ?? '-'} ba •{' '}
                        {unit.area_sqft ?? '-'} sqft
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-[#111318]">
                        {formatCurrency(Number(unit.monthly_rent), currency)}/mo
                      </span>
                      <Badge variant={unit.status === 'vacant' ? 'success' : 'secondary'}>
                        {unit.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <div id="book-tour">
          <Card>
            <CardHeader className="pb-3">
              <div className="mb-3 grid grid-cols-2 gap-1 rounded-full border border-[#0A0A0A]/15 bg-[#FAF9F6] p-1 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setCardMode('inquiry')}
                  className={`rounded-full py-1.5 transition-colors ${
                    cardMode === 'inquiry' ? 'bg-[#0A0A0A] text-white' : 'text-[#6B7280]'
                  }`}
                >
                  Request Info
                </button>
                <button
                  type="button"
                  onClick={() => setCardMode('book')}
                  className={`rounded-full py-1.5 transition-colors ${
                    cardMode === 'book' ? 'bg-[#0A0A0A] text-white' : 'text-[#6B7280]'
                  }`}
                >
                  Book Slot In-App
                </button>
              </div>
              <CardTitle>
                {cardMode === 'book' ? 'Schedule a Viewing' : 'Request a Viewing'}
              </CardTitle>
              <CardDescription>
                {cardMode === 'book'
                  ? 'Pick a live agent availability slot directly inside this page.'
                  : `Encrypted inquiry submitted directly to ${property.organizations?.name ?? 'the leasing team'}.`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {cardMode === 'book' ? (
                bookedDone ? (
                  <div className="space-y-3 rounded-2xl border border-[#BBF7D0] bg-[#E6F9ED] p-4 text-sm text-[#15803D]">
                    <div className="flex items-center gap-2 font-semibold">
                      <CalendarDays className="h-4 w-4" />
                      <span>Viewing Confirmed</span>
                    </div>
                    <p>Your confirmation email &amp; calendar slot have been logged for {property.title}.</p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setBookedDone(false);
                        setSelectedSlot('');
                      }}
                    >
                      Book Another Time
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    <div className="space-y-1.5">
                      <Label htmlFor="book-date">Select Date</Label>
                      <Input
                        id="book-date"
                        type="date"
                        value={bookDate}
                        onChange={(e) => {
                          setBookDate(e.target.value);
                          setSelectedSlot('');
                        }}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Available Viewing Slots (UTC)</Label>
                      {slotsLoading ? (
                        <p className="text-xs text-[#6B7280]">Checking open times...</p>
                      ) : (slotsRes?.data ?? []).length === 0 ? (
                        <p className="text-xs text-[#6B7280]">No open slots on this date. Try another day.</p>
                      ) : (
                        <div className="grid grid-cols-2 gap-1.5">
                          {(slotsRes?.data ?? []).map((s) => (
                            <button
                              key={s.start_at}
                              type="button"
                              onClick={() => setSelectedSlot(s.start_at)}
                              className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                                selectedSlot === s.start_at
                                  ? 'border-[#C6A255] bg-[#0A0A0A] text-white'
                                  : 'border-[#0A0A0A]/15 bg-white text-[#0A0A0A] hover:border-[#C6A255]'
                              }`}
                            >
                              {s.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <Input
                      placeholder="Your full name"
                      value={bookName}
                      onChange={(e) => setBookName(e.target.value)}
                    />
                    <Input
                      type="email"
                      placeholder="Your email"
                      value={bookEmail}
                      onChange={(e) => setBookEmail(e.target.value)}
                    />
                    <Input
                      placeholder="Phone (optional)"
                      value={bookPhone}
                      onChange={(e) => setBookPhone(e.target.value)}
                    />

                    <Button
                      className="w-full"
                      disabled={
                        bookSlotMutation.isPending ||
                        !selectedSlot ||
                        !bookName.trim() ||
                        !bookEmail.trim()
                      }
                      onClick={() => bookSlotMutation.mutate()}
                    >
                      {bookSlotMutation.isPending ? 'Booking...' : 'Confirm In-App Slot'}
                    </Button>
                  </div>
                )
              ) : (
                <AnimatePresence mode="wait">
                {submitted ? (
                  <motion.div
                    key="submitted"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: DURATION_UI, ease: EASE_EDITORIAL }}
                    className="space-y-3 rounded-2xl border border-[#BBF7D0] bg-[#E6F9ED] p-4 text-sm text-[#15803D]"
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Inquiry Submitted</span>
                    </div>
                    <p>The property team has received your viewing request and will follow up.</p>
                    <Button size="sm" variant="outline" onClick={() => setSubmitted(false)}>
                      Send Another Inquiry
                    </Button>
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: DURATION_UI, ease: EASE_EDITORIAL }}
                    onSubmit={form.handleSubmit((values) => inquiryMutation.mutate(values))}
                    className="space-y-4"
                  >
                  <div className="space-y-1.5">
                    <Label htmlFor="name">Full Name</Label>
                    <Input id="name" {...form.register('name')} placeholder="Jane Doe" />
                    {form.formState.errors.name && (
                      <p className="text-xs text-[#DC2626]">
                        {form.formState.errors.name.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      {...form.register('email')}
                      placeholder="jane@example.com"
                    />
                    {form.formState.errors.email && (
                      <p className="text-xs text-[#DC2626]">
                        {form.formState.errors.email.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="phone">Phone (optional)</Label>
                    <Input id="phone" {...form.register('phone')} placeholder="+1 555 0100" />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="message">Message</Label>
                    <Textarea
                      id="message"
                      {...form.register('message')}
                      placeholder="I would like to schedule a tour this week..."
                    />
                    {form.formState.errors.message && (
                      <p className="text-xs text-[#DC2626]">
                        {form.formState.errors.message.message}
                      </p>
                    )}
                  </div>

                  <Button type="submit" className="w-full" disabled={inquiryMutation.isPending}>
                    {inquiryMutation.isPending ? 'Submitting...' : 'Submit Viewing Request'}
                  </Button>
                  </motion.form>
                )}
              </AnimatePresence>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Editorial Gallery Lightbox */}
      <AnimatePresence>
        {lightboxIdx !== null && lightboxImages[lightboxIdx] && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Property gallery lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DURATION_UI, ease: EASE_EDITORIAL }}
            onClick={() => setLightboxIdx(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/90 p-4 backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label="Close gallery"
              className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white transition hover:border-[#C6A255] hover:text-[#C6A255]"
            >
              <X className="h-5 w-5" />
            </button>

            <motion.div
              key={lightboxIdx}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: DURATION_UI, ease: EASE_EDITORIAL }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[82vh] max-w-5xl overflow-hidden rounded-2xl border border-[#C6A255]/30 bg-black"
            >
              <img
                src={lightboxImages[lightboxIdx]}
                alt={`${property.title} image ${lightboxIdx + 1}`}
                className="max-h-[82vh] w-auto object-contain"
              />
            </motion.div>

            {lightboxImages.length > 1 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-6 flex items-center gap-4 rounded-full border border-white/20 bg-[#0A0A0A]/80 px-4 py-2 text-xs text-white"
              >
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx(
                      (lightboxIdx - 1 + lightboxImages.length) % lightboxImages.length,
                    )
                  }
                  aria-label="Previous image"
                  className="p-1 hover:text-[#C6A255]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <span className="font-mono text-[#C6A255]">
                  {lightboxIdx + 1} / {lightboxImages.length}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxIdx((lightboxIdx + 1) % lightboxImages.length)}
                  aria-label="Next image"
                  className="p-1 hover:text-[#C6A255]"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <FloatingChatWidget
        organizationId={property.organization_id}
        propertyId={property.id}
        propertyTitle={property.title}
      />
    </div>
  );
}
