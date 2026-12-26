import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  createViewingInquirySchema,
  type CreateViewingInquiryInput,
  type PropertyDto,
  type UnitDto,
} from '@real-estate/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  CheckCircle2,
  MapPin,
  Maximize2,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { FloatingChatWidget } from '@/features/chat/FloatingChatWidget';
import { apiClient } from '@/lib/api';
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
  const { toast } = useToast();
  const [submitted, setSubmitted] = useState(false);

  const { data: property, isLoading, error } = useQuery({
    queryKey: portfolioKeys.publicProperty(slug),
    enabled: Boolean(slug),
    queryFn: async () => {
      const res = await apiClient.get<PublicPropertyDetail>(`/properties/public/${slug}`);
      return res.data;
    },
  });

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

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <Link
        to="/properties"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#6B7280] hover:text-[#111318]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Catalogue</span>
      </Link>

      {/* Homely-inspired Asymmetric Photo Grid (Photo 1) */}
      <div className="grid gap-4 lg:grid-cols-4">
        <div className="overflow-hidden rounded-3xl border border-[#E8EAEE] bg-white lg:col-span-3">
          {property.cover_image_url ? (
            <img
              src={property.cover_image_url}
              alt={property.title}
              className="h-[340px] w-full object-cover sm:h-[400px]"
            />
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
                <img
                  src={gallery[idx]}
                  alt={`${property.title} view ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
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
            <CardHeader>
              <CardTitle>Request a Viewing</CardTitle>
              <CardDescription>
                Encrypted inquiry submitted directly to {property.organizations?.name ?? 'the leasing team'}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {submitted ? (
                <div className="space-y-3 rounded-2xl border border-[#BBF7D0] bg-[#E6F9ED] p-4 text-sm text-[#15803D]">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Inquiry Submitted</span>
                  </div>
                  <p>The property team has received your viewing request and will follow up.</p>
                  <Button size="sm" variant="outline" onClick={() => setSubmitted(false)}>
                    Send Another Inquiry
                  </Button>
                </div>
              ) : (
                <form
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
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <FloatingChatWidget
        organizationId={property.organization_id}
        propertyId={property.id}
        propertyTitle={property.title}
      />
    </div>
  );
}
