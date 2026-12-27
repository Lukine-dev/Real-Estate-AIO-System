import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import {
  createPropertySchema,
  createUnitSchema,
  LISTING_TYPES,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
  UNIT_STATUSES,
  type CreatePropertyInput,
  type CreateUnitInput,
  type PropertyDto,
  type PropertyStatus,
  type PropertyUnitWithLeaseDto,
  type PropertyWithUnitsDto,
  type UnitDto,
  type UnitStatus,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowUpRight,
  Bath,
  BedDouble,
  Building2,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  MapPin,
  Maximize2,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Drawer } from '@/components/ui/modal';
import { EmptyState, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { HelpTip, Tip } from '@/components/ui/tooltip';
import { QuickAssignModal } from '@/features/dashboard/QuickAssignModal';
import { DURATION_UI, EASE_EDITORIAL } from '@/lib/motion';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { invalidatePortfolioQueries, portfolioKeys } from '@/lib/queryKeys';
import { supabase } from '@/lib/supabase';
import {
  CLIENT_ROLE_TIPS,
  LEASE_STATUS_TIPS,
  PROPERTY_STATUS_TIPS,
  UNIT_STATUS_TIPS,
} from '@/lib/tooltips';
import { cn, formatCurrency, formatDate } from '@/lib/utils';

export type PropertyDrawerMode = 'create' | 'view' | 'edit';
export type PropertyDrawerTab = 'overview' | 'units' | 'clients';
export type PropertyDestructiveAction = 'archive' | 'delete' | null;

export interface PropertyDrawerProps {
  open: boolean;
  mode: PropertyDrawerMode;
  propertyId?: string | null;
  initialProperty?: PropertyWithUnitsDto | null;
  initialTab?: PropertyDrawerTab;
  initialConfirmAction?: PropertyDestructiveAction;
  onClose: () => void;
  onModeChange?: (mode: PropertyDrawerMode) => void;
  onCreated?: (property: PropertyDto) => void;
  onDeleted?: (propertyId: string) => void;
}

export function isStandaloneProperty(property: PropertyWithUnitsDto): boolean {
  const totalUnits = property.total_units ?? property.units?.length ?? 0;
  if (totalUnits > 0) return false;
  return (
    property.property_type === 'land' ||
    property.property_type === 'commercial' ||
    property.property_type === 'industrial'
  );
}

const AMENITY_PRESETS = [
  '24/7 Security',
  'Parking',
  'Swimming Pool',
  'Elevator',
  'Solar Ready',
  'Garden',
  'Fiber Ready',
  'Gym / Clubhouse',
];

const DEFAULT_FORM_VALUES: CreatePropertyInput = {
  title: '',
  slug: undefined,
  description: '',
  property_type: 'residential',
  status: 'draft',
  listing_type: 'rent',
  address_line1: '',
  city: '',
  state: '',
  postal_code: '',
  country: 'PH',
  price: 25000,
  bedrooms: 2,
  bathrooms: 2,
  area_sqft: 950,
  amenities: [],
  cover_image_url: null,
  gallery_urls: [],
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

function propertyToFormValues(prop: PropertyDto): CreatePropertyInput {
  return {
    title: prop.title ?? '',
    slug: prop.slug || undefined,
    description: prop.description ?? '',
    property_type: prop.property_type ?? 'residential',
    status: prop.status ?? 'draft',
    listing_type: prop.listing_type ?? 'rent',
    address_line1: prop.address_line1 ?? '',
    city: prop.city ?? '',
    state: prop.state ?? '',
    postal_code: prop.postal_code ?? '',
    country: prop.country ?? 'PH',
    price: Number(prop.price ?? 0),
    bedrooms: prop.bedrooms ?? null,
    bathrooms: prop.bathrooms ?? null,
    area_sqft: prop.area_sqft ?? null,
    amenities: Array.isArray(prop.amenities) ? prop.amenities : [],
    cover_image_url: prop.cover_image_url ?? null,
    gallery_urls: Array.isArray(prop.gallery_urls) ? prop.gallery_urls : [],
  };
}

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

export function PropertyDrawer({
  open,
  mode,
  propertyId,
  initialProperty,
  initialTab = 'overview',
  initialConfirmAction = null,
  onClose,
  onModeChange,
  onCreated,
  onDeleted,
}: PropertyDrawerProps) {
  const { organization, profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const canDelete = profile?.role === 'owner' || profile?.role === 'manager';
  const currency = organization?.currency ?? 'USD';
  const draftKey = organization
    ? `estateos_property_draft_${organization.id}`
    : 'estateos_property_draft';

  const [tab, setTab] = useState<PropertyDrawerTab>(initialTab);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<PropertyDestructiveAction>(
    initialConfirmAction,
  );
  const [deleteBlockedReason, setDeleteBlockedReason] = useState<string | null>(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [pendingCloseAction, setPendingCloseAction] = useState<'close' | 'view' | null>(
    null,
  );

  // Form / media helpers
  const [slugLocked, setSlugLocked] = useState(false);
  const [amenityDraft, setAmenityDraft] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [hasDraftSaved, setHasDraftSaved] = useState(false);

  // Unit inline CRUD states inside Tab 2
  const [unitStatusFilter, setUnitStatusFilter] = useState('');
  const [unitFormOpen, setUnitFormOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<PropertyUnitWithLeaseDto | null>(null);
  const [confirmDeleteUnit, setConfirmDeleteUnit] =
    useState<PropertyUnitWithLeaseDto | null>(null);

  // Quick-assign modal state (whole property or specific unit)
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignUnitId, setAssignUnitId] = useState<string | null>(null);

  // Track which property+mode we initialized the form for so background refetches don't wipe active typing
  const initializedKeyRef = useRef<string | null>(null);

  const activePropertyId = mode === 'create' ? null : (propertyId ?? initialProperty?.id ?? null);

  const { data: liveProperty, isLoading: loadingProperty } = useQuery({
    queryKey: portfolioKeys.propertyDetail(activePropertyId),
    enabled: open && mode !== 'create' && Boolean(activePropertyId),
    queryFn: async () =>
      (await apiClient.get<PropertyWithUnitsDto>(`/properties/${activePropertyId}`)).data,
  });

  const resolvedProperty =
    mode === 'create' ? null : (liveProperty ?? initialProperty ?? null);

  const form = useForm<CreatePropertyInput>({
    resolver: zodResolver(createPropertySchema),
    defaultValues: DEFAULT_FORM_VALUES,
  });

  const unitForm = useForm<CreateUnitInput>({
    resolver: zodResolver(createUnitSchema),
    defaultValues: {
      unit_number: '',
      floor: 1,
      bedrooms: 1,
      bathrooms: 1,
      area_sqft: 550,
      monthly_rent: 18000,
      status: 'vacant',
    },
  });

  // Sync tab & transient UI states whenever drawer opens or target property changes
  useEffect(() => {
    if (!open) {
      initializedKeyRef.current = null;
      setMenuOpen(false);
      setConfirmAction(null);
      setDeleteBlockedReason(null);
      setConfirmDiscardOpen(false);
      setPendingCloseAction(null);
      setUnitFormOpen(false);
      setEditingUnit(null);
      setConfirmDeleteUnit(null);
      setUploadingCover(false);
      setUploadingGallery(false);
      setAmenityDraft('');
      return;
    }

    setTab(mode === 'create' ? 'overview' : initialTab);
    setConfirmAction(initialConfirmAction);
    setDeleteBlockedReason(null);
    setConfirmDiscardOpen(false);
    setMenuOpen(false);
    setUnitFormOpen(false);
    setEditingUnit(null);
    setConfirmDeleteUnit(null);
  }, [open, mode, activePropertyId, initialTab, initialConfirmAction]);

  // Reset React Hook Form whenever drawer opens, mode changes, or selected property ID changes
  useEffect(() => {
    if (!open) return;

    if (mode === 'create') {
      const key = `create:${draftKey}`;
      if (initializedKeyRef.current === key) return;
      initializedKeyRef.current = key;
      setSlugLocked(false);
      try {
        const saved = localStorage.getItem(draftKey);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<CreatePropertyInput>;
          form.reset({ ...DEFAULT_FORM_VALUES, ...parsed });
          setHasDraftSaved(Boolean(parsed.title || parsed.address_line1 || parsed.city));
          return;
        }
      } catch {
        // Ignore malformed localStorage draft
      }
      setHasDraftSaved(false);
      form.reset(DEFAULT_FORM_VALUES);
      return;
    }

    if (!resolvedProperty) return;
    const key = `${mode}:${resolvedProperty.id}`;
    if (initializedKeyRef.current === key && form.formState.isDirty) {
      return;
    }
    initializedKeyRef.current = key;
    setSlugLocked(true);
    setHasDraftSaved(false);
    form.reset(propertyToFormValues(resolvedProperty));
  }, [open, mode, resolvedProperty, draftKey, form]);

  // Auto-save draft ONLY while creating a new property
  useEffect(() => {
    if (!open || mode !== 'create') return;
    const sub = form.watch((values) => {
      try {
        localStorage.setItem(draftKey, JSON.stringify(values));
        setHasDraftSaved(Boolean(values.title || values.address_line1 || values.city));
      } catch {
        // Ignore storage quota issues
      }
    });
    return () => sub.unsubscribe();
  }, [open, mode, draftKey, form]);

  // Auto-generate URL slug from title only in create mode when unlocked
  const watchedTitle = form.watch('title');
  useEffect(() => {
    if (open && mode === 'create' && !slugLocked) {
      const generated = slugify(watchedTitle || '');
      form.setValue('slug', generated.length >= 2 ? generated : undefined, {
        shouldValidate: false,
      });
    }
  }, [open, mode, watchedTitle, slugLocked, form]);

  const clearDraft = () => {
    localStorage.removeItem(draftKey);
    setHasDraftSaved(false);
    setSlugLocked(false);
    form.reset(DEFAULT_FORM_VALUES);
    toast({ title: 'Draft cleared', variant: 'info' });
  };

  // Safe Close / Mode-switch guard when unsaved edits exist
  const requestClose = () => {
    if ((mode === 'edit' || mode === 'create') && form.formState.isDirty) {
      setPendingCloseAction('close');
      setConfirmDiscardOpen(true);
      return;
    }
    form.reset(DEFAULT_FORM_VALUES);
    onClose();
  };

  const requestSwitchToView = () => {
    if (mode === 'edit' && form.formState.isDirty) {
      setPendingCloseAction('view');
      setConfirmDiscardOpen(true);
      return;
    }
    if (resolvedProperty) {
      form.reset(propertyToFormValues(resolvedProperty));
    }
    onModeChange?.('view');
  };

  const confirmDiscard = () => {
    setConfirmDiscardOpen(false);
    if (resolvedProperty) {
      form.reset(propertyToFormValues(resolvedProperty));
    } else {
      form.reset(DEFAULT_FORM_VALUES);
    }
    const action = pendingCloseAction;
    setPendingCloseAction(null);
    if (action === 'view') {
      onModeChange?.('view');
    } else {
      onClose();
    }
  };

  // Property Create / Update Mutation
  const savePropertyMutation = useMutation({
    mutationFn: async (values: CreatePropertyInput) => {
      const payload: CreatePropertyInput = {
        ...values,
        slug: values.slug?.trim() ? values.slug.trim() : undefined,
        description: values.description?.trim() ? values.description.trim() : null,
        state: values.state?.trim() ? values.state.trim() : null,
        postal_code: values.postal_code?.trim() ? values.postal_code.trim() : null,
        bedrooms:
          values.bedrooms === undefined || values.bedrooms === null || Number.isNaN(values.bedrooms)
            ? null
            : Number(values.bedrooms),
        bathrooms:
          values.bathrooms === undefined ||
          values.bathrooms === null ||
          Number.isNaN(values.bathrooms)
            ? null
            : Number(values.bathrooms),
        area_sqft:
          values.area_sqft === undefined ||
          values.area_sqft === null ||
          Number.isNaN(values.area_sqft)
            ? null
            : Number(values.area_sqft),
        cover_image_url: values.cover_image_url?.trim() || null,
        gallery_urls: (values.gallery_urls ?? []).filter(Boolean),
      };

      if (mode === 'edit' && activePropertyId) {
        return apiClient.patch<PropertyDto>(`/properties/${activePropertyId}`, payload);
      }
      return apiClient.post<PropertyDto>('/properties', payload);
    },
    onSuccess: async (res) => {
      const saved = res.data;
      if (mode === 'create') {
        localStorage.removeItem(draftKey);
        setHasDraftSaved(false);
      }
      initializedKeyRef.current = `view:${saved.id}`;
      form.reset(propertyToFormValues(saved));
      await invalidatePortfolioQueries(queryClient, { propertyId: saved.id });
      toast({
        title: mode === 'edit' ? 'Property updated' : 'Property created',
        description:
          mode === 'edit'
            ? 'Changes are saved and synced across your portfolio.'
            : 'Added to your portfolio — you can now add units or assign a client.',
        variant: 'success',
      });
      if (mode === 'create') {
        onCreated?.(saved);
      } else {
        onModeChange?.('view');
      }
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: err.message, variant: 'error' });
    },
  });

  // Quick Status Mutation (Publish / Unpublish / Archive / Mark Leased)
  const statusMutation = useMutation({
    mutationFn: (status: PropertyStatus) =>
      apiClient.patch<PropertyDto>(`/properties/${activePropertyId}`, { status }),
    onSuccess: async (res, status) => {
      setConfirmAction(null);
      setDeleteBlockedReason(null);
      if (res.data) {
        form.setValue('status', res.data.status, { shouldDirty: false });
      }
      await invalidatePortfolioQueries(queryClient, { propertyId: activePropertyId });
      toast({ title: `Property marked as ${status}`, variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Status update failed', description: err.message, variant: 'error' });
    },
  });

  // Delete Property Mutation (with lease-block fallback to Archive)
  const deletePropertyMutation = useMutation({
    mutationFn: () => apiClient.delete(`/properties/${activePropertyId}`),
    onSuccess: async () => {
      const deletedId = activePropertyId!;
      setConfirmAction(null);
      setDeleteBlockedReason(null);
      await invalidatePortfolioQueries(queryClient, { propertyId: deletedId });
      toast({ title: 'Property deleted permanently', variant: 'success' });
      onDeleted?.(deletedId);
      onClose();
    },
    onError: (err) => {
      if (
        err.message.toLowerCase().includes('lease') ||
        err.message.toLowerCase().includes('archive')
      ) {
        setDeleteBlockedReason(err.message);
      } else {
        toast({ title: 'Delete failed', description: err.message, variant: 'error' });
      }
    },
  });

  // Unit CRUD Mutations
  const saveUnitMutation = useMutation({
    mutationFn: (values: CreateUnitInput) => {
      const payload = {
        ...values,
        floor:
          values.floor === undefined || values.floor === null || Number.isNaN(values.floor)
            ? null
            : Number(values.floor),
        bedrooms:
          values.bedrooms === undefined || values.bedrooms === null || Number.isNaN(values.bedrooms)
            ? null
            : Number(values.bedrooms),
        bathrooms:
          values.bathrooms === undefined ||
          values.bathrooms === null ||
          Number.isNaN(values.bathrooms)
            ? null
            : Number(values.bathrooms),
        area_sqft:
          values.area_sqft === undefined ||
          values.area_sqft === null ||
          Number.isNaN(values.area_sqft)
            ? null
            : Number(values.area_sqft),
      };
      return editingUnit
        ? apiClient.patch<UnitDto>(
            `/properties/${activePropertyId}/units/${editingUnit.id}`,
            payload,
          )
        : apiClient.post<UnitDto>(`/properties/${activePropertyId}/units`, payload);
    },
    onSuccess: async () => {
      setUnitFormOpen(false);
      setEditingUnit(null);
      await invalidatePortfolioQueries(queryClient, { propertyId: activePropertyId });
      toast({
        title: editingUnit ? 'Unit updated' : 'Unit added',
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({ title: 'Unit save failed', description: err.message, variant: 'error' });
    },
  });

  const unitStatusMutation = useMutation({
    mutationFn: ({ unitId, status }: { unitId: string; status: UnitStatus }) =>
      apiClient.patch<UnitDto>(`/properties/${activePropertyId}/units/${unitId}`, { status }),
    onSuccess: async () => {
      await invalidatePortfolioQueries(queryClient, { propertyId: activePropertyId });
      toast({ title: 'Unit status updated', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Unit status failed', description: err.message, variant: 'error' });
    },
  });

  const deleteUnitMutation = useMutation({
    mutationFn: (unitId: string) =>
      apiClient.delete(`/properties/${activePropertyId}/units/${unitId}`),
    onSuccess: async () => {
      setConfirmDeleteUnit(null);
      await invalidatePortfolioQueries(queryClient, { propertyId: activePropertyId });
      toast({ title: 'Unit deleted', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Cannot delete unit', description: err.message, variant: 'error' });
    },
  });

  const endLeaseMutation = useMutation({
    mutationFn: (leaseId: string) =>
      apiClient.patch(`/leases/${leaseId}`, { status: 'terminated' }),
    onSuccess: async () => {
      await invalidatePortfolioQueries(queryClient, { propertyId: activePropertyId });
      toast({
        title: 'Lease terminated',
        description: 'Unit status reverted to vacant.',
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({ title: 'Could not end lease', description: err.message, variant: 'error' });
    },
  });

  // Image Uploads (keeps existing cover & gallery intact unless replaced/removed)
  const uploadPropertyImage = async (file: File): Promise<string> => {
    if (!organization) throw new Error('Organization not loaded');
    const ext = file.name.split('.').pop() ?? 'jpg';
    const folder = activePropertyId ?? 'drafts';
    const path = `${organization.id}/${folder}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 6)}.${ext}`;

    const signed = await apiClient.post<{
      token: string;
      path: string;
      publicUrl: string;
    }>('/storage/property-image-upload-url', { path });

    const { error } = await supabase.storage
      .from('property-images')
      .uploadToSignedUrl(signed.data.path, signed.data.token, file);

    if (error) throw error;
    return signed.data.publicUrl;
  };

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingCover(true);
    try {
      const publicUrl = await uploadPropertyImage(file);
      form.setValue('cover_image_url', publicUrl, {
        shouldDirty: true,
        shouldValidate: true,
      });
      toast({ title: 'Cover image uploaded', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Cover upload failed',
        description: err instanceof Error ? err.message : 'Unable to upload cover photo',
        variant: 'error',
      });
    } finally {
      setUploadingCover(false);
    }
  };

  const handleGalleryUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploadingGallery(true);
    try {
      const uploaded: string[] = [];
      for (const f of files) {
        uploaded.push(await uploadPropertyImage(f));
      }
      const existing = form.getValues('gallery_urls') ?? [];
      form.setValue('gallery_urls', [...existing, ...uploaded], {
        shouldDirty: true,
        shouldValidate: true,
      });
      toast({
        title: `Added ${uploaded.length} gallery photo${uploaded.length > 1 ? 's' : ''}`,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Gallery upload failed',
        description: err instanceof Error ? err.message : 'Unable to upload gallery photos',
        variant: 'error',
      });
    } finally {
      setUploadingGallery(false);
    }
  };

  const toggleAmenity = (item: string) => {
    const current = form.getValues('amenities') ?? [];
    if (current.includes(item)) {
      form.setValue(
        'amenities',
        current.filter((a) => a !== item),
        { shouldDirty: true },
      );
    } else {
      form.setValue('amenities', [...current, item], { shouldDirty: true });
    }
  };

  const addCustomAmenity = () => {
    const trimmed = amenityDraft.trim();
    if (!trimmed) return;
    const current = form.getValues('amenities') ?? [];
    if (!current.includes(trimmed)) {
      form.setValue('amenities', [...current, trimmed], { shouldDirty: true });
    }
    setAmenityDraft('');
  };

  const openAddUnit = () => {
    setEditingUnit(null);
    unitForm.reset({
      unit_number: '',
      floor: 1,
      bedrooms: resolvedProperty?.bedrooms ?? 1,
      bathrooms: resolvedProperty?.bathrooms ?? 1,
      area_sqft: resolvedProperty?.area_sqft ?? 550,
      monthly_rent: Number(resolvedProperty?.price ?? 18000),
      status: 'vacant',
    });
    setUnitFormOpen(true);
  };

  const openEditUnit = (unit: PropertyUnitWithLeaseDto) => {
    setEditingUnit(unit);
    unitForm.reset({
      unit_number: unit.unit_number,
      floor: unit.floor ?? undefined,
      bedrooms: unit.bedrooms ?? undefined,
      bathrooms: unit.bathrooms ?? undefined,
      area_sqft: unit.area_sqft ?? undefined,
      monthly_rent: Number(unit.monthly_rent),
      status: unit.status,
    });
    setUnitFormOpen(true);
  };

  const isFormMode = mode === 'create' || mode === 'edit';
  const isUploading = uploadingCover || uploadingGallery;
  const formErrors = form.formState.errors;
  const amenities = form.watch('amenities') ?? [];
  const coverUrl = form.watch('cover_image_url');
  const galleryUrls = form.watch('gallery_urls') ?? [];

  const allUnits = resolvedProperty?.units ?? [];
  const filteredUnits = unitStatusFilter
    ? allUnits.filter((u) => u.status === unitStatusFilter)
    : allUnits;
  const linkedClients = resolvedProperty?.linked_clients ?? [];
  const totalUnits = resolvedProperty?.total_units ?? allUnits.length;
  const occupiedUnits =
    resolvedProperty?.occupied_units ??
    allUnits.filter((u) => u.status === 'occupied').length;
  const vacantUnits =
    resolvedProperty?.vacant_units ?? allUnits.filter((u) => u.status === 'vacant').length;
  const standalone = resolvedProperty ? isStandaloneProperty(resolvedProperty) : false;
  const isPublished = resolvedProperty?.status === 'published';
  const allOccupiedPrompt =
    Boolean(resolvedProperty) &&
    totalUnits > 0 &&
    occupiedUnits === totalUnits &&
    resolvedProperty?.status !== 'leased' &&
    resolvedProperty?.status !== 'sold' &&
    resolvedProperty?.status !== 'archived';

  return (
    <>
      <Drawer
        open={open}
        onClose={requestClose}
        hideHeader
        className="max-w-2xl"
      >
        {/* Sticky Drawer Header */}
        <div
          className="border-b border-[#EFEFEF] bg-white px-6 py-4"
          onClick={() => menuOpen && setMenuOpen(false)}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-display text-lg font-bold text-[#111318]">
                  {mode === 'create'
                    ? 'Add New Property'
                    : (resolvedProperty?.title ?? 'Property')}
                </h2>
                {resolvedProperty && (
                  <Tip label={PROPERTY_STATUS_TIPS[resolvedProperty.status]}>
                    <Badge
                      variant={statusBadgeVariant(resolvedProperty.status)}
                      className="capitalize"
                    >
                      {resolvedProperty.status}
                    </Badge>
                  </Tip>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-[#6B7280]">
                {mode === 'create'
                  ? 'Complete property details below — draft auto-saves locally.'
                  : resolvedProperty
                    ? `${resolvedProperty.address_line1}, ${resolvedProperty.city}${
                        totalUnits > 0 ? ` · ${occupiedUnits}/${totalUnits} units occupied` : ''
                      }`
                    : 'Loading details...'}
              </p>
            </div>

            <div
              className="flex shrink-0 items-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              {mode !== 'create' && resolvedProperty && (
                <>
                  <Tip
                    label={
                      isPublished
                        ? 'Unpublish: Moves listing back to Draft so visitors cannot see it.'
                        : 'Publish: Makes this property visible on your public website.'
                    }
                  >
                    <Button
                      size="sm"
                      variant={isPublished ? 'outline' : 'default'}
                      disabled={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate(isPublished ? 'draft' : 'published')
                      }
                    >
                      {isPublished ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Unpublish</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Publish</span>
                        </>
                      )}
                    </Button>
                  </Tip>

                  {mode === 'view' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setTab('overview');
                        onModeChange?.('edit');
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={savePropertyMutation.isPending || isUploading}
                      onClick={form.handleSubmit(
                        (vals) => savePropertyMutation.mutate(vals),
                        () => {
                          setTab('overview');
                          toast({
                            title: 'Check highlighted fields',
                            description: 'Please fix the validation errors in Overview & Details.',
                            variant: 'error',
                          });
                        },
                      )}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{savePropertyMutation.isPending ? 'Saving...' : 'Save'}</span>
                    </Button>
                  )}

                  {/* Overflow Menu */}
                  <div className="relative">
                    <Tip label="Archive, delete, or open public listing">
                      <button
                        type="button"
                        onClick={() => setMenuOpen((v) => !v)}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#111318] hover:bg-[#F6F7F9]"
                        aria-label="Property actions menu"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </Tip>

                    {menuOpen && (
                      <div className="absolute right-0 z-30 mt-1.5 w-52 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white p-1.5 text-xs shadow-xl">
                        {isPublished && (
                          <Link
                            to={`/properties/${resolvedProperty.slug}`}
                            className="flex items-center gap-2 rounded-xl px-3 py-2 text-[#111318] hover:bg-[#F6F7F9]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>View Public Listing</span>
                          </Link>
                        )}
                        <Link
                          to={`/dashboard/properties/${resolvedProperty.id}`}
                          onClick={onClose}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-[#111318] hover:bg-[#F6F7F9]"
                        >
                          <Building2 className="h-3.5 w-3.5" />
                          <span>Open Full Page</span>
                        </Link>
                        {resolvedProperty.status !== 'archived' && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              setConfirmAction('archive');
                              setDeleteBlockedReason(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[#525866] hover:bg-[#F6F7F9]"
                          >
                            <Archive className="h-3.5 w-3.5" />
                            <span>Archive Property</span>
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              setDeleteBlockedReason(null);
                              setConfirmAction('delete');
                            }}
                            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[#DC2626] hover:bg-[#FEECEC]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete Property</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={requestClose}
                className="rounded-full p-1.5 text-[#6B7280] hover:bg-[#F1F2F5] hover:text-[#111318]"
                aria-label="Close drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Drawer Tabs with Snappy layoutId Active Pill */}
          {mode !== 'create' && (
            <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl border border-[#E8EAEE] bg-[#F6F7F9] p-1">
              {(
                [
                  { id: 'overview', label: 'Overview & Details' },
                  { id: 'units', label: `Units (${totalUnits})` },
                  { id: 'clients', label: `Clients (${linkedClients.length})` },
                ] as const
              ).map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={cn(
                      'relative rounded-xl py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255]',
                      active ? 'text-white' : 'text-[#6B7280] hover:text-[#0A0A0A]',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="property-drawer-tab"
                        transition={{ duration: DURATION_UI, ease: EASE_EDITORIAL }}
                        className="absolute inset-0 rounded-xl bg-[#0A0A0A] shadow-sm"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div
          className="flex-1 overflow-y-auto px-6 py-5"
          onClick={() => menuOpen && setMenuOpen(false)}
        >
          {/* Soft Prompt when all units become occupied */}
          {allOccupiedPrompt && mode !== 'create' && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#BBF7D0] bg-[#E6F9ED] px-4 py-3 text-xs text-[#15803D]">
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>All {totalUnits} units are occupied — mark property as Leased?</span>
              </div>
              <Button
                size="sm"
                disabled={statusMutation.isPending}
                onClick={() => statusMutation.mutate('leased')}
              >
                {statusMutation.isPending ? 'Updating...' : 'Mark as Leased'}
              </Button>
            </div>
          )}

          {/* Tab 1: Overview & Details (View OR Create/Edit Form) */}
          {(mode === 'create' || tab === 'overview') &&
            (isFormMode ? (
              <form
                id="unified-property-form"
                onSubmit={form.handleSubmit(
                  (v) => savePropertyMutation.mutate(v),
                  () =>
                    toast({
                      title: 'Check highlighted fields',
                      description: 'Please fix the validation errors before saving.',
                      variant: 'error',
                    }),
                )}
                className="space-y-6"
              >
                {mode === 'create' && hasDraftSaved && (
                  <div className="flex items-center justify-between rounded-xl border border-[#E5D5C3] bg-[#F5EDE4]/70 px-3.5 py-2 text-xs text-[#7C5332]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Sparkles className="h-3.5 w-3.5" />
                      Draft auto-saved locally
                    </span>
                    <button
                      type="button"
                      onClick={clearDraft}
                      className="inline-flex items-center gap-1 font-semibold hover:underline"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Clear draft
                    </button>
                  </div>
                )}

                {/* Group 1: Basic Info */}
                <section className="space-y-3.5">
                  <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                    Basic Information
                  </h3>
                  <div className="space-y-1.5">
                    <Label htmlFor="drawer-prop-title">Property Title *</Label>
                    <Input
                      id="drawer-prop-title"
                      {...form.register('title')}
                      placeholder="e.g., Solstice Residences Tower A"
                    />
                    {formErrors.title && (
                      <p className="text-xs text-[#DC2626]">{formErrors.title.message}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label
                        htmlFor="drawer-prop-slug"
                        className="inline-flex items-center gap-1"
                      >
                        <span>Public URL Slug</span>
                        <HelpTip text="Web link name for this listing (e.g., solstice-residences). Auto-generated from title on creation." />
                      </Label>
                      {slugLocked && (
                        <button
                          type="button"
                          onClick={() => {
                            setSlugLocked(false);
                            const generated = slugify(form.getValues('title') || '');
                            form.setValue(
                              'slug',
                              generated.length >= 2 ? generated : undefined,
                              { shouldDirty: true, shouldValidate: true },
                            );
                          }}
                          className="text-[11px] font-medium text-[#D99B66] hover:underline"
                        >
                          Sync from title
                        </button>
                      )}
                    </div>
                    <Input
                      id="drawer-prop-slug"
                      value={form.watch('slug') ?? ''}
                      onChange={(e) => {
                        setSlugLocked(true);
                        const cleaned = e.target.value;
                        form.setValue('slug', cleaned.trim() ? cleaned : undefined, {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                      }}
                      placeholder="solstice-residences-tower-a"
                    />
                    {formErrors.slug && (
                      <p className="text-xs text-[#DC2626]">{formErrors.slug.message}</p>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Property Type</Label>
                      <select
                        className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm capitalize text-[#111318]"
                        {...form.register('property_type')}
                      >
                        {PROPERTY_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t.replace('_', ' ')}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="inline-flex items-center gap-1">
                        <span>Publication Status</span>
                        <HelpTip text="Draft stays hidden while editing. Published appears on your public site. Archived hides old listings safely." />
                      </Label>
                      <select
                        className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm capitalize text-[#111318]"
                        {...form.register('status')}
                      >
                        {PROPERTY_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="drawer-prop-desc">Description</Label>
                    <Textarea
                      id="drawer-prop-desc"
                      value={form.watch('description') ?? ''}
                      onChange={(e) =>
                        form.setValue('description', e.target.value, {
                          shouldDirty: true,
                        })
                      }
                      placeholder="Highlight architectural features, neighborhood perks, and building amenities..."
                    />
                    {formErrors.description && (
                      <p className="text-xs text-[#DC2626]">
                        {formErrors.description.message}
                      </p>
                    )}
                  </div>
                </section>

                {/* Group 2: Pricing & Location */}
                <section className="space-y-3.5 border-t border-[#F1F2F5] pt-5">
                  <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                    Pricing &amp; Location
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="inline-flex items-center gap-1">
                        <span>Listing Type</span>
                        <HelpTip text="Rent shows a monthly rate for leasing; Sale shows the full purchase price for buyers." />
                      </Label>
                      <select
                        className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm capitalize text-[#111318]"
                        {...form.register('listing_type')}
                      >
                        {LISTING_TYPES.map((lt) => (
                          <option key={lt} value={lt}>
                            For {lt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="drawer-prop-price">Price ({currency}) *</Label>
                      <Input
                        id="drawer-prop-price"
                        type="number"
                        step="0.01"
                        min={0}
                        value={
                          Number.isNaN(form.watch('price')) ? '' : (form.watch('price') ?? '')
                        }
                        onChange={(e) =>
                          form.setValue(
                            'price',
                            e.target.value === ''
                              ? (Number.NaN as unknown as number)
                              : Number(e.target.value),
                            { shouldDirty: true, shouldValidate: true },
                          )
                        }
                      />
                      {formErrors.price && (
                        <p className="text-xs text-[#DC2626]">{formErrors.price.message}</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="drawer-prop-address">Street Address *</Label>
                    <Input
                      id="drawer-prop-address"
                      {...form.register('address_line1')}
                      placeholder="42 Vinzons Avenue"
                    />
                    {formErrors.address_line1 && (
                      <p className="text-xs text-[#DC2626]">
                        {formErrors.address_line1.message}
                      </p>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="drawer-prop-city">City *</Label>
                      <Input id="drawer-prop-city" {...form.register('city')} placeholder="Daet" />
                      {formErrors.city && (
                        <p className="text-xs text-[#DC2626]">{formErrors.city.message}</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="drawer-prop-state">State / Province</Label>
                      <Input
                        id="drawer-prop-state"
                        value={form.watch('state') ?? ''}
                        onChange={(e) =>
                          form.setValue('state', e.target.value, { shouldDirty: true })
                        }
                        placeholder="Camarines Norte"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="drawer-prop-postal">Postal Code</Label>
                      <Input
                        id="drawer-prop-postal"
                        value={form.watch('postal_code') ?? ''}
                        onChange={(e) =>
                          form.setValue('postal_code', e.target.value, { shouldDirty: true })
                        }
                        placeholder="4600"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="drawer-prop-country">Country *</Label>
                      <Input
                        id="drawer-prop-country"
                        {...form.register('country')}
                        placeholder="PH"
                      />
                      {formErrors.country && (
                        <p className="text-xs text-[#DC2626]">{formErrors.country.message}</p>
                      )}
                    </div>
                  </div>
                </section>

                {/* Group 3: Specs & Amenities */}
                <section className="space-y-3.5 border-t border-[#F1F2F5] pt-5">
                  <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                    Specs &amp; Amenities
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="drawer-prop-beds">Bedrooms</Label>
                      <Input
                        id="drawer-prop-beds"
                        type="number"
                        min={0}
                        value={form.watch('bedrooms') ?? ''}
                        onChange={(e) =>
                          form.setValue(
                            'bedrooms',
                            e.target.value === '' ? null : Number(e.target.value),
                            { shouldDirty: true },
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="drawer-prop-baths">Bathrooms</Label>
                      <Input
                        id="drawer-prop-baths"
                        type="number"
                        min={0}
                        step="0.5"
                        value={form.watch('bathrooms') ?? ''}
                        onChange={(e) =>
                          form.setValue(
                            'bathrooms',
                            e.target.value === '' ? null : Number(e.target.value),
                            { shouldDirty: true },
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="drawer-prop-area"
                        className="inline-flex items-center gap-1"
                      >
                        <span>Area (sqft)</span>
                        <HelpTip text="Total interior floor size in square feet shown on public cards." />
                      </Label>
                      <Input
                        id="drawer-prop-area"
                        type="number"
                        min={0}
                        value={form.watch('area_sqft') ?? ''}
                        onChange={(e) =>
                          form.setValue(
                            'area_sqft',
                            e.target.value === '' ? null : Number(e.target.value),
                            { shouldDirty: true },
                          )
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <Label>Amenities &amp; Features</Label>
                    <div className="flex flex-wrap gap-2">
                      {AMENITY_PRESETS.map((preset) => {
                        const active = amenities.includes(preset);
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => toggleAmenity(preset)}
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                              active
                                ? 'border-[#111318] bg-[#111318] text-white'
                                : 'border-[#E2E5EB] bg-white text-[#525866] hover:border-[#111318]/40',
                            )}
                          >
                            {active && <Check className="h-3 w-3" />}
                            <span>{preset}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex gap-2 pt-1">
                      <Input
                        value={amenityDraft}
                        onChange={(e) => setAmenityDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addCustomAmenity();
                          }
                        }}
                        placeholder="Add custom amenity (e.g., Rooftop Lounge)"
                      />
                      <Button type="button" variant="outline" onClick={addCustomAmenity}>
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>

                    {amenities.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {amenities.map((a) => (
                          <Badge key={a} variant="secondary" className="gap-1 pr-1.5">
                            <span>{a}</span>
                            <button
                              type="button"
                              onClick={() => toggleAmenity(a)}
                              className="rounded-full p-0.5 hover:bg-black/10"
                              aria-label={`Remove ${a}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </section>

                {/* Group 4: Media */}
                <section className="space-y-4 border-t border-[#F1F2F5] pt-5">
                  <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                    Photos &amp; Media
                  </h3>
                  <div className="space-y-2.5">
                    <Label>Cover Photo</Label>
                    <div className="flex items-center gap-4">
                      <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F1F2F5]">
                        {coverUrl ? (
                          <img
                            src={coverUrl}
                            alt="Cover preview"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[11px] text-[#6B7280]">
                            No cover
                          </div>
                        )}
                        {uploadingCover && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-[11px] font-medium text-white">
                            Uploading...
                          </div>
                        )}
                      </div>
                      <div className="flex-1 space-y-2">
                        <div className="flex flex-wrap gap-2">
                          <label className="cursor-pointer">
                            <span className="inline-flex items-center gap-2 rounded-full border border-[#E4E6EB] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111318] hover:bg-[#F6F7F9]">
                              <Upload className="h-3.5 w-3.5" />
                              {uploadingCover ? 'Uploading...' : 'Upload Cover'}
                            </span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={handleCoverUpload}
                              disabled={uploadingCover}
                            />
                          </label>
                          {coverUrl && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                form.setValue('cover_image_url', null, {
                                  shouldDirty: true,
                                  shouldValidate: true,
                                })
                              }
                            >
                              Remove
                            </Button>
                          )}
                        </div>
                        <Input
                          placeholder="Or paste cover image URL (https://...)"
                          value={coverUrl ?? ''}
                          onChange={(e) =>
                            form.setValue(
                              'cover_image_url',
                              e.target.value.trim() ? e.target.value.trim() : null,
                              { shouldDirty: true, shouldValidate: true },
                            )
                          }
                        />
                        {formErrors.cover_image_url && (
                          <p className="text-xs text-[#DC2626]">
                            {formErrors.cover_image_url.message}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 border-t border-[#F1F2F5] pt-4">
                    <div className="flex items-center justify-between">
                      <Label>Gallery Photos ({galleryUrls.length})</Label>
                      <label className="cursor-pointer">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E6EB] bg-white px-3 py-1 text-xs font-medium text-[#111318] hover:bg-[#F6F7F9]">
                          <ImagePlus className="h-3.5 w-3.5" />
                          {uploadingGallery ? 'Uploading...' : 'Add Photos'}
                        </span>
                        <input
                          type="file"
                          multiple
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={handleGalleryUpload}
                          disabled={uploadingGallery}
                        />
                      </label>
                    </div>

                    {galleryUrls.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-[#E2E5EB] bg-[#FAFAFB] p-4 text-center text-xs text-[#6B7280]">
                        Upload interior or exterior photos for the listing detail gallery.
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2.5">
                        {galleryUrls.map((url, idx) => (
                          <div
                            key={`${url}-${idx}`}
                            className="group relative h-20 overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F1F2F5]"
                          >
                            <img
                              src={url}
                              alt={`Gallery ${idx + 1}`}
                              className="h-full w-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                form.setValue(
                                  'gallery_urls',
                                  galleryUrls.filter((_, i) => i !== idx),
                                  { shouldDirty: true, shouldValidate: true },
                                )
                              }
                              className="absolute right-1.5 top-1.5 rounded-full bg-black/70 p-1 text-white opacity-90 transition hover:bg-[#DC2626]"
                              aria-label="Remove gallery photo"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              </form>
            ) : loadingProperty && !resolvedProperty ? (
              <TableSkeleton rows={4} />
            ) : resolvedProperty ? (
              /* VIEW MODE — Overview & Details */
              <div className="space-y-5">
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <div className="h-44 overflow-hidden rounded-2xl border border-[#E8EAEE] bg-[#F1F2F5] sm:col-span-2">
                    {resolvedProperty.cover_image_url ? (
                      <img
                        src={resolvedProperty.cover_image_url}
                        alt={resolvedProperty.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[#6B7280]">
                        No cover image
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
                    {(resolvedProperty.gallery_urls ?? []).slice(0, 2).map((url, idx) => (
                      <div
                        key={url}
                        className="h-20 overflow-hidden rounded-xl border border-[#E8EAEE] bg-[#F1F2F5] sm:h-[83px]"
                      >
                        <img
                          src={url}
                          alt={`Gallery ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ))}
                    {(resolvedProperty.gallery_urls?.length ?? 0) === 0 && (
                      <div className="flex h-20 items-center justify-center rounded-xl border border-dashed border-[#E2E5EB] bg-[#FAFAFB] text-[11px] text-[#9AA1AE] sm:h-full">
                        No gallery photos
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#ECEEF2] bg-[#FAFAFB] p-4 text-xs sm:grid-cols-4">
                  <div>
                    <p className="text-[#6B7280]">Rate / Price</p>
                    <p className="mt-1 font-display text-sm font-bold text-[#111318]">
                      {formatCurrency(Number(resolvedProperty.price), currency)}
                      {resolvedProperty.listing_type === 'rent' ? '/mo' : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#6B7280]">Type</p>
                    <p className="mt-1 font-semibold capitalize text-[#111318]">
                      {resolvedProperty.property_type.replace('_', ' ')} ·{' '}
                      {resolvedProperty.listing_type}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#6B7280]">Occupancy</p>
                    <p className="mt-1 font-semibold text-[#111318]">
                      {standalone
                        ? 'Standalone Asset'
                        : totalUnits === 0
                          ? '0 units'
                          : `${occupiedUnits} / ${totalUnits} Occupied`}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#6B7280]">Open Inquiries</p>
                    <p className="mt-1 font-semibold text-[#111318]">
                      {resolvedProperty.open_inquiries ?? 0}
                    </p>
                  </div>
                  <div className="col-span-2 flex items-center gap-1.5 text-[#525866] sm:col-span-4">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D99B66]" />
                    <span>
                      {resolvedProperty.address_line1}, {resolvedProperty.city}
                      {resolvedProperty.state ? `, ${resolvedProperty.state}` : ''}
                      {resolvedProperty.postal_code ? ` ${resolvedProperty.postal_code}` : ''}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div className="flex items-center gap-2 rounded-xl border border-[#ECEEF2] bg-white p-3">
                    <BedDouble className="h-4 w-4 text-[#D99B66]" />
                    <span>{resolvedProperty.bedrooms ?? '—'} Beds</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-[#ECEEF2] bg-white p-3">
                    <Bath className="h-4 w-4 text-[#D99B66]" />
                    <span>{resolvedProperty.bathrooms ?? '—'} Baths</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-[#ECEEF2] bg-white p-3">
                    <Maximize2 className="h-4 w-4 text-[#D99B66]" />
                    <span>
                      {resolvedProperty.area_sqft
                        ? `${resolvedProperty.area_sqft} sqft`
                        : '—'}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    Description
                  </p>
                  <p className="text-sm leading-relaxed text-[#525866]">
                    {resolvedProperty.description || 'No description added yet.'}
                  </p>
                </div>

                {resolvedProperty.amenities.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {resolvedProperty.amenities.map((a) => (
                      <Badge key={a} variant="secondary">
                        {a}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ) : null)}

          {/* Tab 2: Units (Inline CRUD + Lease/Client Inspection) */}
          {mode !== 'create' && tab === 'units' && resolvedProperty && (
            <div className="space-y-4">
              {standalone && !unitFormOpen ? (
                <EmptyState
                  icon={<Building2 className="h-5 w-5" />}
                  title="Standalone property"
                  description="This asset has no subdivided units. You can assign a client directly to the whole property or add individual rentable units."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => {
                          setAssignUnitId(null);
                          setAssignOpen(true);
                        }}
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Assign Client / Lease</span>
                      </Button>
                      <Button size="sm" variant="outline" onClick={openAddUnit}>
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Unit</span>
                      </Button>
                    </div>
                  }
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Button size="sm" onClick={openAddUnit}>
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Unit</span>
                      </Button>
                      <Badge variant="secondary">
                        {occupiedUnits}/{totalUnits} occupied · {vacantUnits} vacant
                      </Badge>
                    </div>
                    <Link
                      to={`/dashboard/properties/${resolvedProperty.id}/units`}
                      onClick={onClose}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#111318]"
                    >
                      <span>Full Units Page</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>

                  {/* Status Filter Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { value: '', label: `All (${allUnits.length})` },
                      ...UNIT_STATUSES.map((s) => ({
                        value: s,
                        label: `${s} (${allUnits.filter((u) => u.status === s).length})`,
                      })),
                    ].map((chip) => (
                      <button
                        key={chip.value || 'all'}
                        type="button"
                        onClick={() => setUnitStatusFilter(chip.value)}
                        className={cn(
                          'rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors',
                          unitStatusFilter === chip.value
                            ? 'border-[#111318] bg-[#111318] text-white'
                            : 'border-[#E2E5EB] bg-white text-[#525866] hover:text-[#111318]',
                        )}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  {/* Inline Add / Edit Unit Form */}
                  {unitFormOpen && (
                    <form
                      onSubmit={unitForm.handleSubmit((v) => saveUnitMutation.mutate(v))}
                      className="space-y-3 rounded-2xl border border-[#E4E6EB] bg-[#F8F9FB] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-display text-sm font-semibold text-[#111318]">
                          {editingUnit ? `Edit Unit ${editingUnit.unit_number}` : 'New Unit'}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setUnitFormOpen(false);
                            setEditingUnit(null);
                          }}
                          className="text-xs text-[#6B7280] hover:text-[#111318]"
                        >
                          Close
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <Label>Unit # *</Label>
                          <Input {...unitForm.register('unit_number')} placeholder="202" />
                          {unitForm.formState.errors.unit_number && (
                            <p className="text-[11px] text-[#DC2626]">
                              {unitForm.formState.errors.unit_number.message}
                            </p>
                          )}
                        </div>
                        <div className="space-y-1">
                          <Label>Monthly Rent *</Label>
                          <Input
                            type="number"
                            step="0.01"
                            {...unitForm.register('monthly_rent')}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>Floor</Label>
                          <Input type="number" {...unitForm.register('floor')} />
                        </div>
                        <div className="space-y-1">
                          <Label className="inline-flex items-center gap-1">
                            <span>Status</span>
                            <HelpTip text="Vacant: ready to lease · Occupied: active tenant · Reserved: draft lease · Maintenance: offline." />
                          </Label>
                          <select
                            className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-white px-3 text-sm capitalize text-[#111318]"
                            {...unitForm.register('status')}
                          >
                            {UNIT_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <Label>Bedrooms</Label>
                          <Input type="number" {...unitForm.register('bedrooms')} />
                        </div>
                        <div className="space-y-1">
                          <Label>Area (sqft)</Label>
                          <Input type="number" {...unitForm.register('area_sqft')} />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2 pt-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setUnitFormOpen(false);
                            setEditingUnit(null);
                          }}
                        >
                          Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={saveUnitMutation.isPending}>
                          {saveUnitMutation.isPending
                            ? 'Saving...'
                            : editingUnit
                              ? 'Update Unit'
                              : 'Add Unit'}
                        </Button>
                      </div>
                    </form>
                  )}

                  {/* Inline Unit Delete Confirmation */}
                  {confirmDeleteUnit && (
                    <div className="rounded-2xl border border-[#FECACA] bg-[#FEECEC] p-4 text-xs text-[#991B1B]">
                      <p className="font-semibold">
                        Delete Unit {confirmDeleteUnit.unit_number}?
                      </p>
                      <p className="mt-1 opacity-85">
                        Units with active or draft leases cannot be deleted until their lease is
                        terminated.
                      </p>
                      <div className="mt-3 flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmDeleteUnit(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={deleteUnitMutation.isPending}
                          onClick={() => deleteUnitMutation.mutate(confirmDeleteUnit.id)}
                        >
                          {deleteUnitMutation.isPending ? 'Deleting...' : 'Confirm Delete'}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Units List */}
                  {loadingProperty && allUnits.length === 0 ? (
                    <TableSkeleton rows={3} />
                  ) : filteredUnits.length === 0 ? (
                    <EmptyState
                      icon={<Layers className="h-5 w-5" />}
                      title="No units found"
                      description={
                        unitStatusFilter
                          ? 'No units match this status filter.'
                          : 'Add apartments, suites, or rooms under this property.'
                      }
                      action={
                        unitStatusFilter ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setUnitStatusFilter('')}
                          >
                            Reset Filter
                          </Button>
                        ) : (
                          <Button size="sm" onClick={openAddUnit}>
                            Add First Unit
                          </Button>
                        )
                      }
                    />
                  ) : (
                    <div className="space-y-2.5">
                      {filteredUnits.map((unit) => {
                        const activeLease = unit.active_lease;
                        return (
                          <div
                            key={unit.id}
                            className="space-y-2.5 rounded-2xl border border-[#E8EAEE] bg-white p-3.5 shadow-sm"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-[#111318]">
                                    Unit {unit.unit_number}
                                  </span>
                                  <Tip label={UNIT_STATUS_TIPS[unit.status]}>
                                    <Badge
                                      variant={
                                        unit.status === 'vacant'
                                          ? 'success'
                                          : unit.status === 'maintenance'
                                            ? 'warning'
                                            : 'secondary'
                                      }
                                      className="text-[10px] capitalize"
                                    >
                                      {unit.status}
                                    </Badge>
                                  </Tip>
                                </div>
                                <p className="mt-0.5 text-xs text-[#6B7280]">
                                  {formatCurrency(Number(unit.monthly_rent), currency)}/mo
                                  {unit.bedrooms !== null ? ` • ${unit.bedrooms} bd` : ''}
                                  {unit.area_sqft !== null ? ` • ${unit.area_sqft} sqft` : ''}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <Tip label={UNIT_STATUS_TIPS[unit.status]}>
                                  <select
                                    aria-label={`Change status for Unit ${unit.unit_number}`}
                                    value={unit.status}
                                    disabled={unitStatusMutation.isPending}
                                    onChange={(e) =>
                                      unitStatusMutation.mutate({
                                        unitId: unit.id,
                                        status: e.target.value as UnitStatus,
                                      })
                                    }
                                    className="h-8 rounded-full border border-[#E2E5EB] bg-[#FAFAFB] px-2.5 text-xs capitalize text-[#111318]"
                                  >
                                    {UNIT_STATUSES.map((s) => (
                                      <option key={s} value={s}>
                                        {s}
                                      </option>
                                    ))}
                                  </select>
                                </Tip>
                                <Tip label="Edit unit">
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => openEditUnit(unit)}
                                    aria-label={`Edit Unit ${unit.unit_number}`}
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                </Tip>
                                {canDelete && (
                                  <Tip label="Delete unit">
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={() => setConfirmDeleteUnit(unit)}
                                      aria-label={`Delete Unit ${unit.unit_number}`}
                                    >
                                      <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                                    </Button>
                                  </Tip>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F2F5] pt-2.5 text-xs">
                              {activeLease?.client ? (
                                <>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <UserCheck className="h-3.5 w-3.5 text-[#15803D]" />
                                    <Link
                                      to={`/dashboard/clients?clientId=${activeLease.client.client_id}`}
                                      onClick={onClose}
                                      className="inline-flex items-center gap-1 font-semibold text-[#111318] hover:underline"
                                    >
                                      <span>{activeLease.client.full_name}</span>
                                      <ArrowUpRight className="h-3 w-3" />
                                    </Link>
                                    <Tip label={LEASE_STATUS_TIPS[activeLease.status]}>
                                      <Badge
                                        variant={
                                          activeLease.status === 'active'
                                            ? 'success'
                                            : 'warning'
                                        }
                                        className="text-[10px] capitalize"
                                      >
                                        {activeLease.status}
                                      </Badge>
                                    </Tip>
                                    <span className="text-[#6B7280]">
                                      • Ends {formatDate(activeLease.end_date)}
                                    </span>
                                  </div>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-[11px] text-[#DC2626] hover:bg-[#FEECEC]"
                                    disabled={endLeaseMutation.isPending}
                                    onClick={() => endLeaseMutation.mutate(activeLease.lease_id)}
                                  >
                                    <XCircle className="h-3 w-3" />
                                    <span>End Lease</span>
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <span className="text-[#6B7280]">No active tenant</span>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 px-2.5 text-[11px]"
                                    onClick={() => {
                                      setAssignUnitId(unit.id);
                                      setAssignOpen(true);
                                    }}
                                  >
                                    <UserPlus className="h-3 w-3" />
                                    <span>Assign Client</span>
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Tab 3: Clients & Occupants */}
          {mode !== 'create' && tab === 'clients' && resolvedProperty && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#6B7280]">
                  Linked tenants, buyers, prospects, and leads tied to this property.
                </p>
                <Button
                  size="sm"
                  onClick={() => {
                    setAssignUnitId(null);
                    setAssignOpen(true);
                  }}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Assign Client</span>
                </Button>
              </div>

              {linkedClients.length === 0 ? (
                <EmptyState
                  icon={<Users className="h-5 w-5" />}
                  title="No clients linked yet"
                  description="Assign a tenant, buyer, or prospect to link a lease to this property."
                  action={
                    <Button
                      size="sm"
                      onClick={() => {
                        setAssignUnitId(null);
                        setAssignOpen(true);
                      }}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Assign Client</span>
                    </Button>
                  }
                />
              ) : (
                linkedClients.map((lc) => (
                  <div
                    key={lc.lease_id}
                    className="space-y-2.5 rounded-2xl border border-[#E8EAEE] bg-white p-4 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#111318]">{lc.full_name}</p>
                        <p className="text-xs text-[#6B7280]">{lc.email}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Tip label={CLIENT_ROLE_TIPS[lc.client_type]}>
                          <Badge variant="secondary" className="capitalize">
                            {lc.client_type}
                          </Badge>
                        </Tip>
                        <Tip label={LEASE_STATUS_TIPS[lc.lease_status]}>
                          <Badge
                            variant={lc.lease_status === 'active' ? 'success' : 'warning'}
                            className="capitalize"
                          >
                            {lc.lease_status}
                          </Badge>
                        </Tip>
                        {lc.is_expiring_soon && (
                          <Badge variant="warning" className="gap-1">
                            <AlertCircle className="h-3 w-3" />
                            Expiring ≤ 30d
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F2F5] pt-2.5 text-xs text-[#525866]">
                      <div>
                        <span>{lc.unit_number ? `Unit ${lc.unit_number}` : 'Whole Property'}</span>
                        <span className="mx-1.5">•</span>
                        <span>
                          {formatDate(lc.start_date)} – {formatDate(lc.end_date)}
                        </span>
                        <span className="mx-1.5">•</span>
                        <span className="font-semibold text-[#111318]">
                          {formatCurrency(lc.monthly_rent, currency)}/mo
                        </span>
                      </div>

                      <Link
                        to={`/dashboard/clients?clientId=${lc.client_id}`}
                        onClick={onClose}
                        className="inline-flex items-center gap-1 font-semibold text-[#111318] hover:underline"
                      >
                        <span>View Client</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer — Inline Confirmations & Context-Aware Actions */}
        <div className="border-t border-[#ECEEF2] bg-white px-6 py-4">
          {confirmDiscardOpen ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FED7AA] bg-[#FFF3E0] px-4 py-3 text-xs text-[#9A3412]">
              <div className="flex items-center gap-2 font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#C2410C]" />
                <span>You have unsaved edits. Discard changes?</span>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setConfirmDiscardOpen(false);
                    setPendingCloseAction(null);
                  }}
                >
                  Keep Editing
                </Button>
                <Button size="sm" variant="destructive" onClick={confirmDiscard}>
                  Discard Changes
                </Button>
              </div>
            </div>
          ) : confirmAction && resolvedProperty ? (
            <div className="space-y-3 rounded-2xl border border-[#FECACA] bg-[#FEECEC]/70 p-4 text-xs">
              {confirmAction === 'delete' ? (
                deleteBlockedReason ? (
                  <div className="text-[#9A3412]">
                    <p className="font-semibold">Cannot Delete Property</p>
                    <p className="mt-1 leading-relaxed">
                      {deleteBlockedReason} Archive this property instead to hide it safely
                      while preserving lease and payment records.
                    </p>
                  </div>
                ) : (
                  <div className="text-[#991B1B]">
                    <p className="font-semibold">
                      Permanently delete {resolvedProperty.title}?
                    </p>
                    <p className="mt-1">
                      Unlinked units under this property will also be deleted. This cannot be
                      undone.
                    </p>
                  </div>
                )
              ) : (
                <div className="text-[#525866]">
                  <p className="font-semibold text-[#111318]">
                    Archive {resolvedProperty.title}?
                  </p>
                  <p className="mt-1">
                    Hides this listing from your public website while preserving all lease and
                    payment history.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setConfirmAction(null);
                    setDeleteBlockedReason(null);
                  }}
                >
                  Cancel
                </Button>
                {resolvedProperty.status !== 'archived' && (
                  <Button
                    size="sm"
                    variant={
                      confirmAction === 'archive' || deleteBlockedReason
                        ? 'default'
                        : 'secondary'
                    }
                    disabled={statusMutation.isPending}
                    onClick={() => statusMutation.mutate('archived')}
                  >
                    <Archive className="h-3.5 w-3.5" />
                    <span>
                      {statusMutation.isPending
                        ? 'Archiving...'
                        : deleteBlockedReason
                          ? 'Archive Instead'
                          : 'Confirm Archive'}
                    </span>
                  </Button>
                )}
                {confirmAction === 'delete' && !deleteBlockedReason && (
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={deletePropertyMutation.isPending}
                    onClick={() => deletePropertyMutation.mutate()}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {deletePropertyMutation.isPending ? 'Deleting...' : 'Delete Permanently'}
                    </span>
                  </Button>
                )}
              </div>
            </div>
          ) : mode === 'create' ? (
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" onClick={requestClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                form="unified-property-form"
                disabled={savePropertyMutation.isPending || isUploading}
              >
                {isUploading
                  ? 'Uploading Media...'
                  : savePropertyMutation.isPending
                    ? 'Creating...'
                    : 'Create Property'}
              </Button>
            </div>
          ) : mode === 'edit' ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#6B7280]">
                {form.formState.isDirty ? 'Unsaved changes' : 'All changes saved'}
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={requestSwitchToView}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form="unified-property-form"
                  disabled={savePropertyMutation.isPending || isUploading}
                >
                  {isUploading
                    ? 'Uploading Media...'
                    : savePropertyMutation.isPending
                      ? 'Saving...'
                      : 'Save Changes'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setAssignUnitId(null);
                  setAssignOpen(true);
                }}
              >
                <UserPlus className="h-4 w-4" />
                <span>Assign Client</span>
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={requestClose}>
                  Close
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setTab('overview');
                    onModeChange?.('edit');
                  }}
                >
                  <Pencil className="h-4 w-4" />
                  <span>Edit Property</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      </Drawer>

      <QuickAssignModal
        open={assignOpen}
        onClose={() => {
          setAssignOpen(false);
          setAssignUnitId(null);
        }}
        defaultPropertyId={resolvedProperty?.id ?? null}
        defaultUnitId={assignUnitId}
      />
    </>
  );
}
