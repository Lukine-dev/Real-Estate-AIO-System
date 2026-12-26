import { useEffect, useState, type ChangeEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  updateOrganizationSchema,
  type UpdateOrganizationInput,
} from '@real-estate/shared';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Upload } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { supabase } from '@/lib/supabase';

export function OrgSettingsPage() {
  const { profile, organization, refreshProfile } = useAuth();
  const [savedNotice, setSavedNotice] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const canEdit = profile?.role === 'owner' || profile?.role === 'manager';

  const form = useForm<UpdateOrganizationInput>({
    resolver: zodResolver(updateOrganizationSchema),
    defaultValues: {
      name: '',
      currency: 'USD',
      contact_email: '',
      contact_phone: '',
      address: '',
      logo_url: null,
      settings: {
        billing: {
          tax_rate_percent: 0,
          payment_terms_days: 14,
          late_fee_percent: 0,
          invoice_prefix: 'INV',
        },
        public_site: {
          tagline: '',
          hero_title: '',
          show_agent_contact: true,
          allow_public_inquiries: true,
        },
      },
    },
  });

  useEffect(() => {
    if (organization) {
      form.reset({
        name: organization.name,
        currency: organization.currency,
        contact_email: organization.contact_email ?? '',
        contact_phone: organization.contact_phone ?? '',
        address: organization.address ?? '',
        logo_url: organization.logo_url,
        settings: organization.settings,
      });
    }
  }, [organization, form]);

  const mutation = useMutation({
    mutationFn: (values: UpdateOrganizationInput) =>
      apiClient.patch('/profiles/organization', {
        ...values,
        contact_email: values.contact_email || null,
        contact_phone: values.contact_phone || null,
        address: values.address || null,
      }),
    onSuccess: async () => {
      setSavedNotice(true);
      await refreshProfile();
      setTimeout(() => setSavedNotice(false), 3000);
    },
  });

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !organization) return;
    setUploadError(null);
    setUploadingLogo(true);

    try {
      const ext = file.name.split('.').pop() ?? 'png';
      const path = `${organization.id}/logo-${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from('org-logos')
        .upload(path, file, { upsert: true });

      if (error) throw error;

      const { data } = supabase.storage.from('org-logos').getPublicUrl(path);
      form.setValue('logo_url', data.publicUrl, { shouldDirty: true });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Logo upload failed');
    } finally {
      setUploadingLogo(false);
    }
  };

  if (!organization) return null;

  const logoUrl = form.watch('logo_url');

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Organization Settings</h1>
        <p className="text-sm text-muted-foreground">
          Self-service configuration for business identity, billing defaults, and public storefront
          options.
        </p>
      </div>

      {!canEdit && (
        <Card className="border-[#FED7AA] bg-[#FFF3E0] p-4 text-sm text-[#C2410C]">
          Only organization owners and managers can modify organization settings.
        </Card>
      )}

      <form
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        className="space-y-6"
      >
        <Card>
          <CardHeader>
            <CardTitle>Business Identity & Branding</CardTitle>
            <CardDescription>Slug: {organization.slug}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9]">
                {logoUrl ? (
                  <img src={logoUrl} alt="Org logo" className="h-full w-full object-contain" />
                ) : (
                  <span className="text-xs text-[#6B7280]">Logo</span>
                )}
              </div>
              <div>
                <Label htmlFor="org-logo" className="cursor-pointer">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#E4E6EB] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111318] hover:bg-[#F6F7F9]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                  </span>
                </Label>
                <input
                  id="org-logo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={handleLogoUpload}
                  disabled={!canEdit || uploadingLogo}
                />
                {uploadError && <p className="mt-1 text-xs text-destructive">{uploadError}</p>}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="org-name">Business Name</Label>
                <Input id="org-name" disabled={!canEdit} {...form.register('name')} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="org-currency">Default Currency (ISO 4217)</Label>
                <Input
                  id="org-currency"
                  maxLength={3}
                  disabled={!canEdit}
                  {...form.register('currency')}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="contact_email">Contact Email</Label>
                <Input
                  id="contact_email"
                  type="email"
                  disabled={!canEdit}
                  {...form.register('contact_email')}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="contact_phone">Contact Phone</Label>
                <Input id="contact_phone" disabled={!canEdit} {...form.register('contact_phone')} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="address">Office Address</Label>
              <Input id="address" disabled={!canEdit} {...form.register('address')} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Billing & Invoice Defaults</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Invoice Prefix</Label>
              <Input disabled={!canEdit} {...form.register('settings.billing.invoice_prefix')} />
            </div>
            <div className="space-y-1.5">
              <Label>Payment Terms (days)</Label>
              <Input
                type="number"
                disabled={!canEdit}
                {...form.register('settings.billing.payment_terms_days')}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tax Rate (%)</Label>
              <Input
                type="number"
                step="0.1"
                disabled={!canEdit}
                {...form.register('settings.billing.tax_rate_percent')}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Late Fee (%)</Label>
              <Input
                type="number"
                step="0.1"
                disabled={!canEdit}
                {...form.register('settings.billing.late_fee_percent')}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Public Storefront Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Hero Title</Label>
                <Input disabled={!canEdit} {...form.register('settings.public_site.hero_title')} />
              </div>
              <div className="space-y-1.5">
                <Label>Tagline</Label>
                <Input disabled={!canEdit} {...form.register('settings.public_site.tagline')} />
              </div>
            </div>
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  {...form.register('settings.public_site.show_agent_contact')}
                />
                <span>Show agent contact on listings</span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  {...form.register('settings.public_site.allow_public_inquiries')}
                />
                <span>Allow public viewing inquiries</span>
              </label>
            </div>
          </CardContent>
        </Card>

        {mutation.error && <p className="text-sm text-destructive">{mutation.error.message}</p>}

        {canEdit && (
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving...' : 'Save Organization Settings'}
            </Button>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-sm text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
                Organization updated
              </span>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
