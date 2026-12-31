import { z } from 'zod';
import { INVOICE_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from '../enums.js';
import { paginationQuerySchema, uuidSchema } from './common.js';

export const invoiceSchema = z.object({
  id: uuidSchema,
  organization_id: uuidSchema,
  lease_id: uuidSchema.nullable(),
  tenant_user_id: uuidSchema.nullable(),
  invoice_number: z.string(),
  description: z.string(),
  amount: z.coerce.number().positive(),
  currency: z.string().length(3),
  due_date: z.string(),
  status: z.enum(INVOICE_STATUSES),
  paid_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type InvoiceDto = z.infer<typeof invoiceSchema>;

export const createInvoiceSchema = z.object({
  lease_id: uuidSchema.nullable().optional(),
  tenant_user_id: uuidSchema.nullable().optional(),
  invoice_number: z.string().trim().min(2).max(40).optional(),
  description: z.string().trim().min(3).max(500),
  amount: z.coerce.number().positive(),
  currency: z.string().trim().toUpperCase().length(3).optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  status: z.enum(['draft', 'open']).default('open'),
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;

export const updateInvoiceSchema = z.object({
  description: z.string().trim().min(3).max(500).optional(),
  amount: z.coerce.number().positive().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').optional(),
  status: z.enum(INVOICE_STATUSES).optional(),
});

export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;

export const invoiceListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(INVOICE_STATUSES).optional(),
  lease_id: uuidSchema.optional(),
});

export type InvoiceListQuery = z.infer<typeof invoiceListQuerySchema>;

export const paymentSchema = z.object({
  id: uuidSchema,
  organization_id: uuidSchema,
  invoice_id: uuidSchema,
  tenant_user_id: uuidSchema.nullable(),
  provider: z.string(),
  provider_reference: z.string(),
  amount: z.coerce.number().positive(),
  currency: z.string().length(3),
  payment_method: z.enum(PAYMENT_METHODS),
  status: z.enum(PAYMENT_STATUSES),
  receipt_number: z.string().nullable(),
  metadata: z.record(z.unknown()).default({}),
  paid_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type PaymentDto = z.infer<typeof paymentSchema>;

export const paymentListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(PAYMENT_STATUSES).optional(),
  invoice_id: uuidSchema.optional(),
});

export type PaymentListQuery = z.infer<typeof paymentListQuerySchema>;

export const createCheckoutSchema = z.object({
  invoice_id: uuidSchema,
  payment_method: z.enum(PAYMENT_METHODS).default('prototype_card'),
});

export type CreateCheckoutInput = z.infer<typeof createCheckoutSchema>;

export const recordPaymentSchema = z.object({
  invoice_id: uuidSchema,
  amount_paid: z.coerce.number().positive(),
  payment_method: z.enum(PAYMENT_METHODS).default('bank_transfer'),
  reference_no: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  paid_at: z.string().optional(),
});

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

export const confirmPaymentSchema = z.object({
  payment_id: uuidSchema,
  simulate_outcome: z.enum(['succeed', 'fail']).default('succeed'),
});

export type ConfirmPaymentInput = z.infer<typeof confirmPaymentSchema>;

export interface PaymentReceiptDto {
  receipt_number: string;
  payment_id: string;
  invoice_id: string;
  invoice_number: string;
  provider: string;
  provider_reference: string;
  amount: number;
  currency: string;
  payment_method: string;
  status: string;
  paid_at: string;
}
