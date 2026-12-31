import { z } from 'zod';
import {
  INQUIRY_STATUSES,
  LISTING_TYPES,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
  UNIT_STATUSES,
} from '../enums.js';
import { paginationQuerySchema, slugSchema, uuidSchema } from './common.js';

export const propertySchema = z.object({
  id: uuidSchema,
  organization_id: uuidSchema,
  title: z.string().min(3).max(160),
  slug: slugSchema,
  description: z.string().max(5000).nullable(),
  property_type: z.enum(PROPERTY_TYPES),
  status: z.enum(PROPERTY_STATUSES),
  address_line1: z.string().min(3).max(200),
  city: z.string().min(2).max(100),
  state: z.string().max(100).nullable(),
  postal_code: z.string().max(30).nullable(),
  country: z.string().min(2).max(60),
  price: z.coerce.number().nonnegative(),
  listing_type: z.enum(LISTING_TYPES),
  bedrooms: z.coerce.number().int().nonnegative().nullable(),
  bathrooms: z.coerce.number().nonnegative().nullable(),
  area_sqft: z.coerce.number().nonnegative().nullable(),
  amenities: z.array(z.string()).default([]),
  cover_image_url: z.string().url().nullable(),
  gallery_urls: z.array(z.string().url()).default([]),
  created_by: uuidSchema.nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type PropertyDto = z.infer<typeof propertySchema>;

export interface LinkedClientSummary {
  lease_id: string;
  client_id: string;
  full_name: string;
  email: string;
  client_type: 'lead' | 'prospect' | 'tenant' | 'buyer';
  unit_id: string | null;
  unit_number: string | null;
  lease_status: 'draft' | 'pending_signature' | 'active' | 'expired' | 'terminated';
  start_date: string;
  end_date: string;
  monthly_rent: number;
  is_expiring_soon: boolean;
}

export interface UnitActiveLeaseSummary {
  lease_id: string;
  status: 'draft' | 'pending_signature' | 'active';
  start_date: string;
  end_date: string;
  monthly_rent: number;
  is_expiring_soon: boolean;
  client: {
    client_id: string;
    full_name: string;
    email: string;
    client_type: 'lead' | 'prospect' | 'tenant' | 'buyer';
  } | null;
}

export interface PropertyUnitWithLeaseDto {
  id: string;
  organization_id: string;
  property_id: string;
  unit_number: string;
  floor: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  area_sqft: number | null;
  monthly_rent: number;
  status: (typeof UNIT_STATUSES)[number];
  created_at: string;
  updated_at: string;
  active_lease?: UnitActiveLeaseSummary | null;
}

export interface PropertyWithUnitsDto extends PropertyDto {
  units?: PropertyUnitWithLeaseDto[];
  linked_clients?: LinkedClientSummary[];
  occupied_units?: number;
  vacant_units?: number;
  reserved_units?: number;
  maintenance_units?: number;
  total_units?: number;
  open_inquiries?: number;
}

export const createPropertySchema = z.object({
  title: z.string().trim().min(3).max(160),
  slug: slugSchema.optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  property_type: z.enum(PROPERTY_TYPES),
  status: z.enum(PROPERTY_STATUSES).default('draft'),
  address_line1: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().max(100).nullable().optional(),
  postal_code: z.string().trim().max(30).nullable().optional(),
  country: z.string().trim().min(2).max(60).default('US'),
  price: z.coerce.number().nonnegative(),
  listing_type: z.enum(LISTING_TYPES).default('rent'),
  bedrooms: z.coerce.number().int().nonnegative().nullable().optional(),
  bathrooms: z.coerce.number().nonnegative().nullable().optional(),
  area_sqft: z.coerce.number().nonnegative().nullable().optional(),
  amenities: z.array(z.string().trim().min(1)).default([]),
  cover_image_url: z.string().url().nullable().optional(),
  gallery_urls: z.array(z.string().url()).default([]),
});

export type CreatePropertyInput = z.infer<typeof createPropertySchema>;

export const updatePropertySchema = createPropertySchema.partial();
export type UpdatePropertyInput = z.infer<typeof updatePropertySchema>;

export const propertyListQuerySchema = paginationQuerySchema.extend({
  property_type: z.enum(PROPERTY_TYPES).optional(),
  listing_type: z.enum(LISTING_TYPES).optional(),
  status: z.enum(PROPERTY_STATUSES).optional(),
  city: z.string().trim().max(100).optional(),
  min_price: z.coerce.number().nonnegative().optional(),
  max_price: z.coerce.number().nonnegative().optional(),
  org_slug: z.string().trim().max(120).optional(),
});

export type PropertyListQuery = z.infer<typeof propertyListQuerySchema>;

export const unitSchema = z.object({
  id: uuidSchema,
  organization_id: uuidSchema,
  property_id: uuidSchema,
  unit_number: z.string().min(1).max(40),
  floor: z.coerce.number().int().nullable(),
  bedrooms: z.coerce.number().int().nonnegative().nullable(),
  bathrooms: z.coerce.number().nonnegative().nullable(),
  area_sqft: z.coerce.number().nonnegative().nullable(),
  monthly_rent: z.coerce.number().nonnegative(),
  status: z.enum(UNIT_STATUSES),
  created_at: z.string(),
  updated_at: z.string(),
});

export type UnitDto = z.infer<typeof unitSchema>;

export const createUnitSchema = z.object({
  unit_number: z.string().trim().min(1).max(40),
  floor: z.coerce.number().int().nullable().optional(),
  bedrooms: z.coerce.number().int().nonnegative().nullable().optional(),
  bathrooms: z.coerce.number().nonnegative().nullable().optional(),
  area_sqft: z.coerce.number().nonnegative().nullable().optional(),
  monthly_rent: z.coerce.number().nonnegative(),
  status: z.enum(UNIT_STATUSES).default('vacant'),
});

export type CreateUnitInput = z.infer<typeof createUnitSchema>;

export const updateUnitSchema = createUnitSchema.partial();
export type UpdateUnitInput = z.infer<typeof updateUnitSchema>;

export const unitListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(UNIT_STATUSES).optional(),
});

export type UnitListQuery = z.infer<typeof unitListQuerySchema>;

export const createViewingInquirySchema = z.object({
  property_id: uuidSchema,
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(40).optional(),
  preferred_date: z.string().datetime().optional(),
  message: z.string().trim().min(5).max(2000),
});

export type CreateViewingInquiryInput = z.infer<typeof createViewingInquirySchema>;

export const viewingInquirySchema = z.object({
  id: uuidSchema,
  organization_id: uuidSchema,
  property_id: uuidSchema,
  name: z.string(),
  email: z.string().email(),
  phone: z.string().nullable(),
  preferred_date: z.string().nullable(),
  message: z.string(),
  status: z.enum(INQUIRY_STATUSES),
  created_at: z.string(),
});

export type ViewingInquiryDto = z.infer<typeof viewingInquirySchema>;

export const inquiryListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(INQUIRY_STATUSES).optional(),
  property_id: uuidSchema.optional(),
});

export type InquiryListQuery = z.infer<typeof inquiryListQuerySchema>;

export const updateViewingInquirySchema = z.object({
  status: z.enum(INQUIRY_STATUSES),
});

export type UpdateViewingInquiryInput = z.infer<typeof updateViewingInquirySchema>;

export const convertInquirySchema = z.object({
  client_type: z.enum(['lead', 'prospect', 'tenant', 'buyer']).default('prospect'),
  assigned_agent_id: uuidSchema.nullable().optional(),
});

export type ConvertInquiryInput = z.infer<typeof convertInquirySchema>;
