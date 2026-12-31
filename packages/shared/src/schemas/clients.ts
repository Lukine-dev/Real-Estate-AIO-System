import { z } from 'zod';
import {
  CLIENT_TYPES,
  LEASE_STATUSES,
  MAINTENANCE_PRIORITIES,
  MAINTENANCE_STATUSES,
} from '../enums.js';
import { paginationQuerySchema, uuidSchema } from './common.js';

export const clientSchema = z.object({
  id: uuidSchema,
  organization_id: uuidSchema,
  user_id: uuidSchema.nullable(),
  assigned_agent_id: uuidSchema.nullable(),
  full_name: z.string().min(2).max(140),
  email: z.string().email(),
  phone: z.string().max(40).nullable(),
  client_type: z.enum(CLIENT_TYPES),
  notes: z.string().max(4000).nullable(),
  tags: z.array(z.string()).default([]),
  budget_min: z.coerce.number().nullable().optional(),
  budget_max: z.coerce.number().nullable().optional(),
  preferred_location: z.string().nullable().optional(),
  source: z.string().default('website'),
  lead_score: z.coerce.number().int().default(0),
  created_at: z.string(),
  updated_at: z.string(),
});

export type ClientDto = z.infer<typeof clientSchema>;

export interface LinkedPropertySummary {
  lease_id: string;
  property_id: string;
  property_title: string;
  property_slug: string;
  unit_id: string | null;
  unit_number: string | null;
  address_line1: string;
  city: string;
  lease_status: 'draft' | 'pending_signature' | 'active' | 'expired' | 'terminated';
  start_date: string;
  end_date: string;
  monthly_rent: number;
  is_expiring_soon: boolean;
}

export interface ClientWithPropertiesDto extends ClientDto {
  linked_properties: LinkedPropertySummary[];
}

export const quickAssignClientSchema = z
  .object({
    client_id: uuidSchema,
    property_id: uuidSchema,
    unit_id: uuidSchema.nullable().optional(),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
    monthly_rent: z.coerce.number().nonnegative(),
    security_deposit: z.coerce.number().nonnegative().default(0),
    status: z.enum(['draft', 'pending_signature', 'active']).default('active'),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: 'end_date must be on or after start_date',
    path: ['end_date'],
  });

export type QuickAssignClientInput = z.infer<typeof quickAssignClientSchema>;

export const createClientSchema = z.object({
  full_name: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(40).nullable().optional(),
  client_type: z.enum(CLIENT_TYPES).default('lead'),
  assigned_agent_id: uuidSchema.nullable().optional(),
  user_id: uuidSchema.nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
  tags: z.array(z.string().trim().max(40)).max(20).optional(),
  budget_min: z.coerce.number().nonnegative().nullable().optional(),
  budget_max: z.coerce.number().nonnegative().nullable().optional(),
  preferred_location: z.string().trim().max(140).nullable().optional(),
  source: z.string().trim().max(60).optional(),
  lead_score: z.coerce.number().int().min(0).max(100).optional(),
});

export type CreateClientInput = z.infer<typeof createClientSchema>;

export const updateClientSchema = createClientSchema.partial();
export type UpdateClientInput = z.infer<typeof updateClientSchema>;

export const clientListQuerySchema = paginationQuerySchema.extend({
  client_type: z.enum(CLIENT_TYPES).optional(),
  assigned_agent_id: uuidSchema.optional(),
});

export type ClientListQuery = z.infer<typeof clientListQuerySchema>;

export const leaseSchema = z.object({
  id: uuidSchema,
  organization_id: uuidSchema,
  property_id: uuidSchema,
  unit_id: uuidSchema.nullable(),
  tenant_user_id: uuidSchema.nullable(),
  client_id: uuidSchema.nullable(),
  start_date: z.string(),
  end_date: z.string(),
  monthly_rent: z.coerce.number().nonnegative(),
  security_deposit: z.coerce.number().nonnegative(),
  status: z.enum(LEASE_STATUSES),
  document_path: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type LeaseDto = z.infer<typeof leaseSchema>;

export const createLeaseSchema = z
  .object({
    property_id: uuidSchema,
    unit_id: uuidSchema.nullable().optional(),
    tenant_user_id: uuidSchema.nullable().optional(),
    client_id: uuidSchema.nullable().optional(),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
    monthly_rent: z.coerce.number().nonnegative(),
    security_deposit: z.coerce.number().nonnegative().default(0),
    status: z.enum(LEASE_STATUSES).default('draft'),
    document_path: z.string().trim().max(400).nullable().optional(),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: 'end_date must be on or after start_date',
    path: ['end_date'],
  });

export type CreateLeaseInput = z.infer<typeof createLeaseSchema>;

export const updateLeaseSchema = z.object({
  property_id: uuidSchema.optional(),
  unit_id: uuidSchema.nullable().optional(),
  tenant_user_id: uuidSchema.nullable().optional(),
  client_id: uuidSchema.nullable().optional(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').optional(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').optional(),
  monthly_rent: z.coerce.number().nonnegative().optional(),
  security_deposit: z.coerce.number().nonnegative().optional(),
  status: z.enum(LEASE_STATUSES).optional(),
  document_path: z.string().trim().max(400).nullable().optional(),
});

export type UpdateLeaseInput = z.infer<typeof updateLeaseSchema>;

export const leaseListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(LEASE_STATUSES).optional(),
  property_id: uuidSchema.optional(),
});

export type LeaseListQuery = z.infer<typeof leaseListQuerySchema>;

export const maintenanceTicketSchema = z.object({
  id: uuidSchema,
  organization_id: uuidSchema,
  property_id: uuidSchema,
  unit_id: uuidSchema.nullable(),
  reported_by: uuidSchema.nullable(),
  assigned_to: uuidSchema.nullable(),
  assigned_vendor_id: uuidSchema.nullable().optional(),
  scheduled_date: z.string().nullable().optional(),
  estimated_cost: z.coerce.number().nullable().optional(),
  actual_cost: z.coerce.number().nullable().optional(),
  title: z.string().min(3).max(160),
  description: z.string().min(5).max(4000),
  priority: z.enum(MAINTENANCE_PRIORITIES),
  status: z.enum(MAINTENANCE_STATUSES),
  attachment_paths: z.array(z.string()).default([]),
  created_at: z.string(),
  updated_at: z.string(),
});

export type MaintenanceTicketDto = z.infer<typeof maintenanceTicketSchema>;

export const createMaintenanceTicketSchema = z.object({
  property_id: uuidSchema,
  unit_id: uuidSchema.nullable().optional(),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(4000),
  priority: z.enum(MAINTENANCE_PRIORITIES).default('medium'),
  attachment_paths: z.array(z.string().trim().max(400)).default([]),
});

export type CreateMaintenanceTicketInput = z.infer<typeof createMaintenanceTicketSchema>;

export const updateMaintenanceTicketSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(5).max(4000).optional(),
  priority: z.enum(MAINTENANCE_PRIORITIES).optional(),
  status: z.enum(MAINTENANCE_STATUSES).optional(),
  assigned_to: uuidSchema.nullable().optional(),
  assigned_vendor_id: uuidSchema.nullable().optional(),
  scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  estimated_cost: z.coerce.number().nonnegative().nullable().optional(),
  actual_cost: z.coerce.number().nonnegative().nullable().optional(),
  attachment_paths: z.array(z.string().trim().max(400)).optional(),
});

export type UpdateMaintenanceTicketInput = z.infer<typeof updateMaintenanceTicketSchema>;

export const maintenanceListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(MAINTENANCE_STATUSES).optional(),
  priority: z.enum(MAINTENANCE_PRIORITIES).optional(),
  property_id: uuidSchema.optional(),
});

export type MaintenanceListQuery = z.infer<typeof maintenanceListQuerySchema>;
