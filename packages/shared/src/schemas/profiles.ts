import { z } from 'zod';
import { USER_ROLES } from '../enums.js';
import { paginationQuerySchema, slugSchema, uuidSchema } from './common.js';

export const organizationSettingsSchema = z.object({
  billing: z
    .object({
      tax_rate_percent: z.coerce.number().min(0).max(100).default(0),
      payment_terms_days: z.coerce.number().int().min(0).max(365).default(14),
      late_fee_percent: z.coerce.number().min(0).max(100).default(0),
      invoice_prefix: z.string().trim().min(1).max(16).default('INV'),
    })
    .default({}),
  public_site: z
    .object({
      tagline: z.string().trim().max(200).default(''),
      hero_title: z.string().trim().max(200).default(''),
      show_agent_contact: z.boolean().default(true),
      allow_public_inquiries: z.boolean().default(true),
    })
    .default({}),
});

export type OrganizationSettings = z.infer<typeof organizationSettingsSchema>;

export const organizationSchema = z.object({
  id: uuidSchema,
  name: z.string().min(2).max(160),
  slug: slugSchema,
  logo_url: z.string().url().nullable(),
  contact_email: z.string().email().nullable(),
  contact_phone: z.string().max(40).nullable(),
  address: z.string().max(300).nullable(),
  currency: z.string().length(3).default('USD'),
  settings: organizationSettingsSchema,
  created_at: z.string(),
  updated_at: z.string(),
});

export type OrganizationDto = z.infer<typeof organizationSchema>;

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  logo_url: z.string().url().nullable().optional(),
  contact_email: z.string().trim().email().max(160).nullable().optional(),
  contact_phone: z.string().trim().max(40).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  currency: z.string().trim().toUpperCase().length(3).optional(),
  settings: organizationSettingsSchema.partial().optional(),
});

export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;

export const notificationPreferencesSchema = z.object({
  email_invoices: z.boolean().default(true),
  email_maintenance: z.boolean().default(true),
  email_chat: z.boolean().default(true),
  in_app_alerts: z.boolean().default(true),
});

export type NotificationPreferences = z.infer<typeof notificationPreferencesSchema>;

export const userProfileSchema = z.object({
  id: uuidSchema,
  organization_id: uuidSchema,
  role: z.enum(USER_ROLES),
  full_name: z.string().max(140),
  email: z.string().email(),
  phone: z.string().max(40).nullable(),
  avatar_url: z.string().url().nullable(),
  notification_preferences: notificationPreferencesSchema,
  is_active: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type UserProfileDto = z.infer<typeof userProfileSchema>;

/**
 * Self-service profile update schema.
 * Intentionally excludes restricted system fields (`role`, `organization_id`, `is_active`, `email`).
 */
export const selfUpdateProfileSchema = z
  .object({
    full_name: z.string().trim().min(2).max(140).optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    avatar_url: z.string().url().nullable().optional(),
    notification_preferences: notificationPreferencesSchema.partial().optional(),
  })
  .strict();

export type SelfUpdateProfileInput = z.infer<typeof selfUpdateProfileSchema>;

export const inviteTeamMemberSchema = z.object({
  email: z.string().trim().email().max(160),
  full_name: z.string().trim().min(2).max(140),
  role: z.enum(USER_ROLES).default('agent'),
  phone: z.string().trim().max(40).nullable().optional(),
});

export type InviteTeamMemberInput = z.infer<typeof inviteTeamMemberSchema>;

export const updateTeamMemberSchema = z.object({
  role: z.enum(USER_ROLES).optional(),
  is_active: z.boolean().optional(),
  full_name: z.string().trim().min(2).max(140).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
});

export type UpdateTeamMemberInput = z.infer<typeof updateTeamMemberSchema>;

export const teamListQuerySchema = paginationQuerySchema.extend({
  role: z.enum(USER_ROLES).optional(),
  is_active: z.coerce.boolean().optional(),
});

export type TeamListQuery = z.infer<typeof teamListQuerySchema>;
