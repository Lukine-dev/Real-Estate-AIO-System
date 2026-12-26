export const USER_ROLES = ['owner', 'manager', 'agent', 'tenant'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const STAFF_ROLES: readonly UserRole[] = ['owner', 'manager', 'agent'];
export const ADMIN_ROLES: readonly UserRole[] = ['owner', 'manager'];

export const PROPERTY_TYPES = [
  'residential',
  'commercial',
  'industrial',
  'land',
  'mixed_use',
] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const PROPERTY_STATUSES = [
  'draft',
  'published',
  'leased',
  'sold',
  'archived',
] as const;
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

export const LISTING_TYPES = ['rent', 'sale'] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

export const UNIT_STATUSES = [
  'vacant',
  'occupied',
  'maintenance',
  'reserved',
] as const;
export type UnitStatus = (typeof UNIT_STATUSES)[number];

export const CLIENT_TYPES = ['lead', 'prospect', 'tenant', 'buyer'] as const;
export type ClientType = (typeof CLIENT_TYPES)[number];

export const INQUIRY_STATUSES = [
  'new',
  'contacted',
  'scheduled',
  'closed',
] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const LEASE_STATUSES = [
  'draft',
  'active',
  'expired',
  'terminated',
] as const;
export type LeaseStatus = (typeof LEASE_STATUSES)[number];

export const INVOICE_STATUSES = [
  'draft',
  'open',
  'paid',
  'overdue',
  'void',
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_STATUSES = [
  'pending',
  'succeeded',
  'failed',
  'refunded',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = [
  'prototype_card',
  'prototype_bank_transfer',
  'prototype_wallet',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const MAINTENANCE_PRIORITIES = [
  'low',
  'medium',
  'high',
  'urgent',
] as const;
export type MaintenancePriority = (typeof MAINTENANCE_PRIORITIES)[number];

export const MAINTENANCE_STATUSES = [
  'open',
  'in_progress',
  'resolved',
  'closed',
] as const;
export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];

export const CONVERSATION_CHANNELS = [
  'public_inquiry',
  'tenant_support',
] as const;
export type ConversationChannel = (typeof CONVERSATION_CHANNELS)[number];

export const CONVERSATION_STATUSES = ['open', 'closed'] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];

export const CHAT_SENDER_TYPES = [
  'tenant',
  'public_visitor',
  'staff',
  'ai',
] as const;
export type ChatSenderType = (typeof CHAT_SENDER_TYPES)[number];
