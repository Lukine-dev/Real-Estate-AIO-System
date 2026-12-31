import { z } from 'zod';
import {
  APPOINTMENT_STATUSES,
  DOCUMENT_CATEGORIES,
  DOCUMENT_LINKED_TYPES,
  DOCUMENT_STATUSES,
  ENROLLMENT_STATUSES,
  LEASE_STATUSES,
  MESSAGE_CHANNELS,
  MESSAGE_DIRECTIONS,
  SEQUENCE_TRIGGER_EVENTS,
  TASK_LINKED_TYPES,
  TASK_STATUSES,
} from '../enums.js';
import { paginationQuerySchema, uuidSchema } from './common.js';

// ----------------------------------------------------------------------------
// Automation Sequences, Enrollments & Message Logs
// ----------------------------------------------------------------------------
export const sequenceStepSchema = z.object({
  delay_hours: z.coerce.number().int().min(0).max(24 * 365).default(0),
  channel: z.enum(MESSAGE_CHANNELS).default('email'),
  subject: z.string().trim().min(1).max(200),
  body_template: z.string().trim().min(1).max(5000),
});

export type SequenceStepInput = z.infer<typeof sequenceStepSchema>;

export interface AutomationSequenceDto {
  id: string;
  organization_id: string;
  name: string;
  trigger_event: (typeof SEQUENCE_TRIGGER_EVENTS)[number];
  is_active: boolean;
  steps: SequenceStepInput[];
  created_at: string;
  updated_at: string;
}

export const createSequenceSchema = z.object({
  name: z.string().trim().min(2).max(140),
  trigger_event: z.enum(SEQUENCE_TRIGGER_EVENTS).default('inquiry_created'),
  is_active: z.boolean().default(true),
  steps: z.array(sequenceStepSchema).min(1).max(20),
});

export type CreateSequenceInput = z.infer<typeof createSequenceSchema>;

export const updateSequenceSchema = createSequenceSchema.partial();
export type UpdateSequenceInput = z.infer<typeof updateSequenceSchema>;

export interface SequenceEnrollmentDto {
  id: string;
  organization_id: string;
  sequence_id: string;
  client_id: string;
  property_id: string | null;
  current_step: number;
  next_run_at: string;
  status: (typeof ENROLLMENT_STATUSES)[number];
  created_at: string;
  updated_at: string;
  automation_sequences?: { id: string; name: string } | null;
  clients?: { id: string; full_name: string; email: string } | null;
}

export const updateEnrollmentSchema = z.object({
  status: z.enum(ENROLLMENT_STATUSES),
});
export type UpdateEnrollmentInput = z.infer<typeof updateEnrollmentSchema>;

export const enrollClientSchema = z.object({
  sequence_id: uuidSchema,
  client_id: uuidSchema,
  property_id: uuidSchema.nullable().optional(),
});
export type EnrollClientInput = z.infer<typeof enrollClientSchema>;

export interface MessageLogDto {
  id: string;
  organization_id: string;
  client_id: string | null;
  channel: (typeof MESSAGE_CHANNELS)[number];
  direction: (typeof MESSAGE_DIRECTIONS)[number];
  subject: string | null;
  body: string;
  status: string;
  created_at: string;
  clients?: { id: string; full_name: string; email: string } | null;
}

// ----------------------------------------------------------------------------
// Deal Stage Templates & Transaction Tasks
// ----------------------------------------------------------------------------
export const templateTaskItemSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1000).optional(),
  offset_days: z.coerce.number().int().min(0).max(365).default(0),
  default_assignee_role: z.enum(['owner', 'manager', 'agent']).default('manager'),
});

export type TemplateTaskItem = z.infer<typeof templateTaskItemSchema>;

export interface DealStageTemplateDto {
  id: string;
  organization_id: string;
  trigger_stage: (typeof LEASE_STATUSES)[number];
  tasks: TemplateTaskItem[];
  created_at: string;
  updated_at: string;
}

export const upsertDealStageTemplateSchema = z.object({
  trigger_stage: z.enum(LEASE_STATUSES),
  tasks: z.array(templateTaskItemSchema).max(30),
});
export type UpsertDealStageTemplateInput = z.infer<typeof upsertDealStageTemplateSchema>;

export interface TaskDto {
  id: string;
  organization_id: string;
  linked_type: (typeof TASK_LINKED_TYPES)[number];
  linked_id: string;
  title: string;
  description: string | null;
  assigned_to: string | null;
  due_date: string | null;
  status: (typeof TASK_STATUSES)[number];
  created_at: string;
  updated_at: string;
}

export const createTaskSchema = z.object({
  linked_type: z.enum(TASK_LINKED_TYPES),
  linked_id: uuidSchema,
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(2000).nullable().optional(),
  assigned_to: uuidSchema.nullable().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  status: z.enum(TASK_STATUSES).default('todo'),
});
export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export const updateTaskSchema = createTaskSchema.partial();
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export const taskListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(TASK_STATUSES).optional(),
  linked_type: z.enum(TASK_LINKED_TYPES).optional(),
  linked_id: uuidSchema.optional(),
  assigned_to: uuidSchema.optional(),
});
export type TaskListQuery = z.infer<typeof taskListQuerySchema>;

// ----------------------------------------------------------------------------
// In-App Document Studio & Signing
// ----------------------------------------------------------------------------
export interface DocumentDto {
  id: string;
  organization_id: string;
  title: string;
  category: (typeof DOCUMENT_CATEGORIES)[number];
  linked_type: (typeof DOCUMENT_LINKED_TYPES)[number] | null;
  linked_id: string | null;
  content_markdown: string;
  status: (typeof DOCUMENT_STATUSES)[number];
  storage_path: string | null;
  signed_by: string | null;
  signed_at: string | null;
  signature_data_url: string | null;
  version: number;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export const createDocumentSchema = z.object({
  title: z.string().trim().min(2).max(180),
  category: z.enum(DOCUMENT_CATEGORIES).default('custom'),
  linked_type: z.enum(DOCUMENT_LINKED_TYPES).nullable().optional(),
  linked_id: uuidSchema.nullable().optional(),
  content_markdown: z.string().max(100_000).default(''),
  status: z.enum(DOCUMENT_STATUSES).default('draft'),
});
export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;

export const updateDocumentSchema = createDocumentSchema.partial();
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;

export const documentListQuerySchema = paginationQuerySchema.extend({
  category: z.enum(DOCUMENT_CATEGORIES).optional(),
  status: z.enum(DOCUMENT_STATUSES).optional(),
  linked_type: z.enum(DOCUMENT_LINKED_TYPES).optional(),
  linked_id: uuidSchema.optional(),
});
export type DocumentListQuery = z.infer<typeof documentListQuerySchema>;

export const renderTemplateSchema = z.object({
  template_key: z.enum([
    'lease_agreement',
    'offer_sheet',
    'move_in_checklist',
    'welcome_packet',
    'team_handbook',
  ]),
  title: z.string().trim().min(2).max(180).optional(),
  lease_id: uuidSchema.nullable().optional(),
  client_id: uuidSchema.nullable().optional(),
  property_id: uuidSchema.nullable().optional(),
  unit_id: uuidSchema.nullable().optional(),
  save_as_draft: z.boolean().default(true),
});
export type RenderTemplateInput = z.infer<typeof renderTemplateSchema>;

export const signDocumentSchema = z.object({
  signed_by: z.string().trim().min(2).max(140),
  signature_data_url: z.string().min(20).max(500_000),
});
export type SignDocumentInput = z.infer<typeof signDocumentSchema>;

// ----------------------------------------------------------------------------
// Vendors & Scheduling
// ----------------------------------------------------------------------------
export interface VendorDto {
  id: string;
  organization_id: string;
  name: string;
  specialty: string;
  email: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export const createVendorSchema = z.object({
  name: z.string().trim().min(2).max(140),
  specialty: z.string().trim().min(2).max(100).default('general'),
  email: z.string().trim().email().max(160).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
});
export type CreateVendorInput = z.infer<typeof createVendorSchema>;

export const updateVendorSchema = createVendorSchema.partial();
export type UpdateVendorInput = z.infer<typeof updateVendorSchema>;

export interface AgentAvailabilityDto {
  id: string;
  organization_id: string;
  agent_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
}

export const availabilityDaySchema = z.object({
  day_of_week: z.coerce.number().int().min(0).max(6),
  start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  end_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  is_active: z.boolean().default(true),
});

export const upsertAvailabilitySchema = z.object({
  agent_id: uuidSchema.optional(),
  slots: z.array(availabilityDaySchema).min(1).max(7),
});
export type UpsertAvailabilityInput = z.infer<typeof upsertAvailabilitySchema>;

export interface AppointmentDto {
  id: string;
  organization_id: string;
  property_id: string | null;
  unit_id: string | null;
  agent_id: string | null;
  client_id: string | null;
  title: string;
  start_at: string;
  end_at: string;
  status: (typeof APPOINTMENT_STATUSES)[number];
  notes: string | null;
  created_at: string;
  updated_at: string;
  properties?: { id: string; title: string; slug: string } | null;
  units?: { id: string; unit_number: string } | null;
  clients?: { id: string; full_name: string; email: string } | null;
}

export const createAppointmentSchema = z.object({
  property_id: uuidSchema.nullable().optional(),
  unit_id: uuidSchema.nullable().optional(),
  agent_id: uuidSchema.nullable().optional(),
  client_id: uuidSchema.nullable().optional(),
  title: z.string().trim().min(2).max(180),
  start_at: z.string().min(10),
  end_at: z.string().min(10),
  status: z.enum(APPOINTMENT_STATUSES).default('scheduled'),
  notes: z.string().trim().max(2000).nullable().optional(),
});
export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;

export const updateAppointmentSchema = createAppointmentSchema.partial();
export type UpdateAppointmentInput = z.infer<typeof updateAppointmentSchema>;

export const publicBookAppointmentSchema = z.object({
  property_id: uuidSchema,
  unit_id: uuidSchema.nullable().optional(),
  start_at: z.string().min(10),
  name: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(40).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});
export type PublicBookAppointmentInput = z.infer<typeof publicBookAppointmentSchema>;

// ----------------------------------------------------------------------------
// Financial Expenses, KPI Reporting & Notifications
// ----------------------------------------------------------------------------
export interface ExpenseDto {
  id: string;
  organization_id: string;
  property_id: string | null;
  unit_id: string | null;
  maintenance_ticket_id: string | null;
  category: string;
  description: string;
  amount: number;
  currency: string;
  incurred_at: string;
  receipt_path: string | null;
  created_at: string;
  updated_at: string;
  properties?: { id: string; title: string } | null;
}

export const createExpenseSchema = z.object({
  property_id: uuidSchema.nullable().optional(),
  unit_id: uuidSchema.nullable().optional(),
  maintenance_ticket_id: uuidSchema.nullable().optional(),
  category: z.string().trim().min(2).max(80).default('maintenance'),
  description: z.string().trim().min(2).max(500),
  amount: z.coerce.number().nonnegative(),
  currency: z.string().trim().toUpperCase().length(3).default('PHP'),
  incurred_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  receipt_path: z.string().trim().max(400).nullable().optional(),
});
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

export const updateExpenseSchema = createExpenseSchema.partial();
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;

export interface KpiSummaryDto {
  currency: string;
  active_leads: number;
  total_clients: number;
  conversion_rate_percent: number;
  total_units: number;
  occupied_units: number;
  occupancy_rate_percent: number;
  rent_collected: number;
  overdue_amount: number;
  open_invoices_amount: number;
  maintenance_spend: number;
  total_expenses: number;
  net_operating_income: number;
  open_tasks_count: number;
  upcoming_appointments_count: number;
}

export interface KpiSnapshotDto {
  id: string;
  organization_id: string;
  period_start: string;
  period_end: string;
  metrics: KpiSummaryDto;
  created_at: string;
}

export interface NotificationDto {
  id: string;
  organization_id: string;
  user_id: string | null;
  title: string;
  message: string;
  link_path: string | null;
  is_read: boolean;
  created_at: string;
}

export const publicWebhookInquirySchema = z.object({
  organization_id: uuidSchema.optional(),
  property_id: uuidSchema.optional(),
  property_slug: z.string().trim().optional(),
  name: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(40).nullable().optional(),
  message: z.string().trim().min(2).max(2000),
  budget_min: z.coerce.number().nonnegative().nullable().optional(),
  budget_max: z.coerce.number().nonnegative().nullable().optional(),
  preferred_location: z.string().trim().max(140).nullable().optional(),
});
export type PublicWebhookInquiryInput = z.infer<typeof publicWebhookInquirySchema>;
