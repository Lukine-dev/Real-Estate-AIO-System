import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  quickAssignClientSchema,
  type ClientWithPropertiesDto,
  type PropertyWithUnitsDto,
  type QuickAssignClientInput,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { HelpTip } from '@/components/ui/tooltip';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { invalidatePortfolioQueries, portfolioKeys } from '@/lib/queryKeys';

interface QuickAssignModalProps {
  open: boolean;
  onClose: () => void;
  defaultClientId?: string | null;
  defaultPropertyId?: string | null;
  defaultUnitId?: string | null;
}

export function QuickAssignModal({
  open,
  onClose,
  defaultClientId,
  defaultPropertyId,
  defaultUnitId,
}: QuickAssignModalProps) {
  const { organization } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: clientsRes } = useQuery({
    queryKey: portfolioKeys.clientsList({ selector: 'quick-assign', limit: 100 }),
    enabled: open,
    queryFn: async () => apiClient.getList<ClientWithPropertiesDto>('/clients?limit=100'),
  });

  const { data: propertiesRes } = useQuery({
    queryKey: portfolioKeys.propertiesList({ selector: 'quick-assign', limit: 100 }),
    enabled: open,
    queryFn: async () => apiClient.getList<PropertyWithUnitsDto>('/properties?limit=100'),
  });

  const form = useForm<QuickAssignClientInput>({
    resolver: zodResolver(quickAssignClientSchema),
    defaultValues: {
      client_id: defaultClientId ?? '',
      property_id: defaultPropertyId ?? '',
      unit_id: defaultUnitId ?? null,
      start_date: new Date().toISOString().slice(0, 10),
      end_date: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
      monthly_rent: 18000,
      security_deposit: 18000,
      status: 'active',
    },
  });

  const selectedPropertyId = form.watch('property_id');
  const selectedUnitId = form.watch('unit_id');
  const selectedStatus = form.watch('status');

  // Single source of truth for selected property & its units
  const { data: selectedPropertyDetail } = useQuery({
    queryKey: portfolioKeys.propertyDetail(selectedPropertyId),
    enabled: open && Boolean(selectedPropertyId),
    queryFn: async () =>
      (await apiClient.get<PropertyWithUnitsDto>(`/properties/${selectedPropertyId}`)).data,
  });

  useEffect(() => {
    if (!open) return;
    const initialPropId = defaultPropertyId ?? propertiesRes?.data[0]?.id ?? '';
    const initialProp = propertiesRes?.data.find((p) => p.id === initialPropId);
    const matchingUnit = defaultUnitId
      ? initialProp?.units?.find((u) => u.id === defaultUnitId)
      : undefined;
    const rate = Number(matchingUnit?.monthly_rent ?? initialProp?.price ?? 18000);

    form.reset({
      client_id: defaultClientId ?? clientsRes?.data[0]?.id ?? '',
      property_id: initialPropId,
      unit_id: defaultUnitId ?? null,
      start_date: new Date().toISOString().slice(0, 10),
      end_date: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
      monthly_rent: rate,
      security_deposit: rate,
      status: 'active',
    });
  }, [
    open,
    defaultClientId,
    defaultPropertyId,
    defaultUnitId,
    clientsRes?.data,
    propertiesRes?.data,
    form,
  ]);

  const units =
    selectedPropertyDetail?.units ??
    propertiesRes?.data.find((p) => p.id === selectedPropertyId)?.units ??
    [];
  const selectedUnit = units.find((u) => u.id === selectedUnitId);
  const hasOccupiedConflict =
    selectedStatus === 'active' && selectedUnit?.status === 'occupied';

  const mutation = useMutation({
    mutationFn: (values: QuickAssignClientInput) =>
      apiClient.post('/clients/quick-assign', {
        ...values,
        unit_id: values.unit_id || null,
      }),
    onSuccess: async (_res, values) => {
      await invalidatePortfolioQueries(queryClient, {
        propertyId: values.property_id,
        clientId: values.client_id,
      });
      toast({
        title: 'Client assigned to property',
        description: 'Lease created and unit occupancy synced automatically.',
        variant: 'success',
      });
      onClose();
    },
    onError: (err) => {
      toast({
        title: 'Assignment blocked',
        description: err.message,
        variant: 'error',
      });
    },
  });

  const clients = clientsRes?.data ?? [];
  const properties = propertiesRes?.data ?? [];
  const currency = organization?.currency ?? 'USD';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign Client to Property"
      description="Create an active or draft lease linking a client to a property or unit."
    >
      <form
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        className="space-y-4"
      >
        <div className="space-y-1.5">
          <Label>Client *</Label>
          <select
            className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
            {...form.register('client_id')}
          >
            <option value="">Select client...</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name} ({c.client_type})
              </option>
            ))}
          </select>
          {form.formState.errors.client_id && (
            <p className="text-xs text-[#DC2626]">{form.formState.errors.client_id.message}</p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Property *</Label>
            <select
              className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
              value={selectedPropertyId}
              onChange={(e) => {
                const nextPropId = e.target.value;
                form.setValue('property_id', nextPropId);
                form.setValue('unit_id', null);
                const found = properties.find((p) => p.id === nextPropId);
                if (found) {
                  form.setValue('monthly_rent', Number(found.price));
                  form.setValue('security_deposit', Number(found.price));
                }
              }}
            >
              <option value="">Select property...</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            {form.formState.errors.property_id && (
              <p className="text-xs text-[#DC2626]">
                {form.formState.errors.property_id.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <Label>Unit (optional)</Label>
              <HelpTip text="Pick a specific apartment or suite. Occupied units warn before creating a second active lease." />
            </div>
            <select
              className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
              value={selectedUnitId ?? ''}
              onChange={(e) => {
                const unitId = e.target.value || null;
                form.setValue('unit_id', unitId);
                const u = units.find((item) => item.id === unitId);
                if (u) {
                  form.setValue('monthly_rent', Number(u.monthly_rent));
                  form.setValue('security_deposit', Number(u.monthly_rent));
                }
              }}
            >
              <option value="">Whole Property (no specific unit)</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  Unit {u.unit_number} — {u.status}
                  {u.active_lease?.client ? ` (${u.active_lease.client.full_name})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Conflict Warning for Already-Occupied Unit */}
        {hasOccupiedConflict && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#FED7AA] bg-[#FFF3E0] p-3.5 text-xs text-[#9A3412]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C2410C]" />
            <div>
              <p className="font-semibold">
                Unit {selectedUnit?.unit_number} is already occupied!
              </p>
              <p className="mt-0.5 leading-relaxed">
                {selectedUnit?.active_lease?.client
                  ? `Currently assigned to ${selectedUnit.active_lease.client.full_name}. `
                  : ''}
                Choose a vacant unit, or switch Lease Status below to <strong>Draft</strong> to
                queue an upcoming move-in.
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Start Date</Label>
            <Input type="date" {...form.register('start_date')} />
          </div>
          <div className="space-y-1.5">
            <Label>End Date</Label>
            <Input type="date" {...form.register('end_date')} />
            {form.formState.errors.end_date && (
              <p className="text-xs text-[#DC2626]">{form.formState.errors.end_date.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Monthly Rent ({currency})</Label>
            <Input type="number" step="0.01" {...form.register('monthly_rent')} />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <Label>Security Deposit ({currency})</Label>
              <HelpTip text="Refundable upfront amount held to cover unpaid rent or property damages." />
            </div>
            <Input type="number" step="0.01" {...form.register('security_deposit')} />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <Label>Lease Status</Label>
            <HelpTip text="Active marks the unit occupied and promotes Leads/Prospects to Tenant or Buyer. Draft saves the agreement as reserved." />
          </div>
          <select
            className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
            {...form.register('status')}
          >
            <option value="active">Active (Occupies unit immediately)</option>
            <option value="pending_signature">
              Pending Signature (Reserves unit &amp; triggers checklist)
            </option>
            <option value="draft">Draft (Saved agreement, unit reserved)</option>
          </select>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending || hasOccupiedConflict}>
            {mutation.isPending ? 'Assigning...' : 'Assign Client'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
