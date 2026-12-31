import { useState, type ChangeEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  createMaintenanceTicketSchema,
  MAINTENANCE_PRIORITIES,
  type CreateMaintenanceTicketInput,
  type LeaseDto,
  type MaintenanceTicketDto,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Paperclip, Plus, Upload, Wrench } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { EmptyState, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { formatDate } from '@/lib/utils';

interface TicketRow extends MaintenanceTicketDto {
  properties?: { id: string; title: string } | null;
}

interface LeaseRow extends LeaseDto {
  properties?: { id: string; title: string } | null;
}

export function PortalMaintenancePage() {
  const { organization } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewPath, setPreviewPath] = useState('');

  const { data: ticketsRes, isLoading } = useQuery({
    queryKey: ['portal-maintenance'],
    queryFn: async () => apiClient.getList<TicketRow>('/maintenance?limit=50'),
  });

  const { data: leasesRes } = useQuery({
    queryKey: ['portal-leases-for-maintenance'],
    queryFn: async () => apiClient.getList<LeaseRow>('/leases?limit=20'),
  });

  const leases = leasesRes?.data ?? [];

  const form = useForm<CreateMaintenanceTicketInput>({
    resolver: zodResolver(createMaintenanceTicketSchema),
    defaultValues: {
      property_id: leases[0]?.property_id ?? '',
      unit_id: leases[0]?.unit_id ?? null,
      title: '',
      description: '',
      priority: 'medium',
      attachment_paths: [],
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateMaintenanceTicketInput) =>
      apiClient.post('/maintenance', {
        ...values,
        unit_id: values.unit_id || null,
      }),
    onSuccess: async () => {
      setModalOpen(false);
      form.reset();
      await queryClient.invalidateQueries({ queryKey: ['portal-maintenance'] });
      toast({ title: 'Maintenance request submitted', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Submission failed', description: err.message, variant: 'error' });
    },
  });

  const handleAttachmentUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !organization) return;
    setUploading(true);
    try {
      const folder = `ticket-${Date.now()}`;
      const path = `${organization.id}/${folder}/${Date.now()}-${file.name.replace(/\s+/g, '_')}`;
      const signed = await apiClient.post<{ token: string; path: string }>(
        '/storage/signed-upload-url',
        { bucket: 'maintenance-attachments', path },
      );

      const { error } = await supabase.storage
        .from('maintenance-attachments')
        .uploadToSignedUrl(signed.data.path, signed.data.token, file);

      if (error) throw error;
      const current = form.getValues('attachment_paths') ?? [];
      form.setValue('attachment_paths', [...current, signed.data.path]);
      toast({ title: 'Attachment uploaded privately', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Attachment upload failed',
        description: err instanceof Error ? err.message : 'Upload error',
        variant: 'error',
      });
    } finally {
      setUploading(false);
    }
  };

  const openAttachment = async (path: string) => {
    try {
      const res = await apiClient.post<{ signedUrl: string }>('/storage/signed-read-url', {
        bucket: 'maintenance-attachments',
        path,
      });
      setPreviewPath(path);
      setPreviewUrl(res.data.signedUrl);
    } catch (err) {
      toast({
        title: 'Unable to open attachment',
        description: err instanceof Error ? err.message : 'Signed URL failed',
        variant: 'error',
      });
    }
  };

  const tickets = ticketsRes?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#111318]">Maintenance Requests</h1>
          <p className="text-sm text-[#6B7280]">
            Report issues with private photo/PDF attachments and track resolution status.
          </p>
        </div>
        <Button
          onClick={() => {
            if (leases[0]) {
              form.setValue('property_id', leases[0].property_id);
              form.setValue('unit_id', leases[0].unit_id);
            }
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          <span>New Request</span>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your Tickets</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <TableSkeleton rows={3} />
          ) : tickets.length === 0 ? (
            <EmptyState
              icon={<Wrench className="h-6 w-6" />}
              title="No maintenance tickets"
              description="Everything looks good! Submit a request if anything needs attention."
            />
          ) : (
            <div className="divide-y divide-[#F1F2F5]">
              {tickets.map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div>
                    <p className="font-semibold text-[#111318]">{t.title}</p>
                    <p className="text-xs text-[#6B7280]">
                      {t.properties?.title ?? 'Unit'} • {formatDate(t.created_at)}
                    </p>
                    <p className="mt-1 text-xs text-[#525866]">{t.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{t.priority}</Badge>
                    <Badge variant={t.status === 'resolved' ? 'success' : 'warning'}>
                      {t.status}
                    </Badge>
                    {t.attachment_paths?.length > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void openAttachment(t.attachment_paths[0]!)}
                      >
                        <Paperclip className="h-3.5 w-3.5" />
                        <span>View File</span>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Submit Maintenance Ticket">
        <form
          onSubmit={form.handleSubmit((values) => createMutation.mutate(values))}
          className="space-y-4"
        >
          <div className="space-y-1">
            <Label>Property</Label>
            <select
              className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
              {...form.register('property_id')}
            >
              <option value="">Select leased property...</option>
              {leases.map((l) => (
                <option key={l.id} value={l.property_id}>
                  {l.properties?.title ?? l.property_id}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label>Issue Title</Label>
            <Input {...form.register('title')} placeholder="HVAC thermostat unresponsive" />
          </div>
          <div className="space-y-1">
            <Label>Priority</Label>
            <select
              className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
              {...form.register('priority')}
            >
              {MAINTENANCE_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label>Description</Label>
            <Textarea {...form.register('description')} placeholder="Describe the issue..." />
          </div>
          <div className="space-y-2">
            <Label>Private Attachment (Photo / PDF)</Label>
            <div className="flex items-center gap-3">
              <label className="cursor-pointer">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#E4E6EB] bg-white px-3.5 py-2 text-xs font-medium text-[#111318] hover:bg-[#F6F7F9]">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? 'Uploading...' : 'Attach File'}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  className="hidden"
                  onChange={handleAttachmentUpload}
                  disabled={uploading}
                />
              </label>
              <span className="text-xs text-[#6B7280]">
                {(form.watch('attachment_paths') ?? []).length} attached
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Submitting...' : 'Submit Ticket'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(previewUrl)}
        onClose={() => setPreviewUrl(null)}
        title="Maintenance Attachment"
        description={previewPath}
      >
        {previewUrl &&
          (previewPath.toLowerCase().endsWith('.pdf') ? (
            <iframe
              src={previewUrl}
              title="Maintenance PDF preview"
              className="h-[65vh] w-full rounded-xl border border-[#0A0A0A]/10"
            />
          ) : (
            <img
              src={previewUrl}
              alt="Maintenance attachment"
              className="max-h-[65vh] w-full rounded-xl object-contain"
            />
          ))}
      </Modal>
    </div>
  );
}
