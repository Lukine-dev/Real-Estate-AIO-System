import { useEffect, useState, type ChangeEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  selfUpdateProfileSchema,
  type SelfUpdateProfileInput,
} from '@real-estate/shared';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Upload } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { supabase } from '@/lib/supabase';

export function ProfileSettingsPage() {
  const { profile, organization, refreshProfile } = useAuth();
  const [savedNotice, setSavedNotice] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const form = useForm<SelfUpdateProfileInput>({
    resolver: zodResolver(selfUpdateProfileSchema),
    defaultValues: {
      full_name: '',
      phone: '',
      avatar_url: null,
      notification_preferences: {
        email_invoices: true,
        email_maintenance: true,
        email_chat: true,
        in_app_alerts: true,
      },
    },
  });

  useEffect(() => {
    if (profile) {
      form.reset({
        full_name: profile.full_name,
        phone: profile.phone ?? '',
        avatar_url: profile.avatar_url,
        notification_preferences: profile.notification_preferences,
      });
    }
  }, [profile, form]);

  const mutation = useMutation({
    mutationFn: (values: SelfUpdateProfileInput) =>
      apiClient.patch('/profiles/me', {
        ...values,
        phone: values.phone ? values.phone : null,
      }),
    onSuccess: async () => {
      setSavedNotice(true);
      await refreshProfile();
      setTimeout(() => setSavedNotice(false), 3000);
    },
  });

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploadError(null);
    setUploadingAvatar(true);

    try {
      const ext = file.name.split('.').pop() ?? 'png';
      const path = `${profile.id}/avatar-${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from('avatars')
        .upload(path, file, { upsert: true });

      if (error) throw error;

      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      form.setValue('avatar_url', data.publicUrl, { shouldDirty: true });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload avatar');
    } finally {
      setUploadingAvatar(false);
    }
  };

  if (!profile) return null;

  const avatarUrl = form.watch('avatar_url');

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Profile</h1>
        <p className="text-sm text-muted-foreground">
          Update your personal contact details and notification preferences. System role and
          organization membership are read-only.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account Identity (Read-Only)</CardTitle>
          <CardDescription>Managed by your organization administrator</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">Email</p>
            <p className="text-sm font-medium">{profile.email}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Organization</p>
            <p className="text-sm font-medium">{organization?.name ?? profile.organization_id}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Assigned Role</p>
            <Badge className="mt-1">{profile.role}</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Personal Details & Preferences</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
            className="space-y-5"
          >
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 overflow-hidden rounded-full border border-[#E5E7EB] bg-[#F6F7F9]">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-[#6B7280]">
                    No photo
                  </div>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="avatar-upload" className="cursor-pointer">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#E4E6EB] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111318] hover:bg-[#F6F7F9]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingAvatar ? 'Uploading...' : 'Upload Avatar'}
                  </span>
                </Label>
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleAvatarUpload}
                  disabled={uploadingAvatar}
                />
                {uploadError && <p className="text-xs text-destructive">{uploadError}</p>}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="full_name">Full Name</Label>
                <Input id="full_name" {...form.register('full_name')} />
                {form.formState.errors.full_name && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.full_name.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" {...form.register('phone')} placeholder="+1 555 0100" />
              </div>
            </div>

            <div className="space-y-3 rounded-lg border p-4">
              <p className="text-sm font-medium">Notification Preferences</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {(
                  [
                    ['email_invoices', 'Invoice & receipt emails'],
                    ['email_maintenance', 'Maintenance status emails'],
                    ['email_chat', 'New chat message alerts'],
                    ['in_app_alerts', 'In-app toast alerts'],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-input"
                      {...form.register(`notification_preferences.${field}`)}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>

            {mutation.error && (
              <p className="text-sm text-destructive">{mutation.error.message}</p>
            )}

            <div className="flex items-center gap-3">
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? 'Saving...' : 'Save Profile'}
              </Button>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-sm text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" />
                  Saved
                </span>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
