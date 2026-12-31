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
  'pending_signature',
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
  'cash',
  'bank_transfer',
  'check',
  'online',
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

export const SEQUENCE_TRIGGER_EVENTS = [
  'inquiry_created',
  'client_created',
  'lease_expiring',
  'manual',
] as const;
export type SequenceTriggerEvent = (typeof SEQUENCE_TRIGGER_EVENTS)[number];

export const ENROLLMENT_STATUSES = [
  'active',
  'paused',
  'completed',
  'replied',
] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export const MESSAGE_CHANNELS = ['email', 'sms', 'in_app'] as const;
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number];

export const MESSAGE_DIRECTIONS = ['outbound', 'inbound'] as const;
export type MessageDirection = (typeof MESSAGE_DIRECTIONS)[number];

export const TASK_LINKED_TYPES = [
  'lease',
  'property',
  'client',
  'maintenance',
] as const;
export type TaskLinkedType = (typeof TASK_LINKED_TYPES)[number];

export const TASK_STATUSES = ['todo', 'in_progress', 'done'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const DOCUMENT_CATEGORIES = [
  'lease',
  'offer',
  'disclosure',
  'welcome_packet',
  'checklist',
  'internal_doc',
  'custom',
] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const DOCUMENT_STATUSES = [
  'draft',
  'sent',
  'signed',
  'archived',
] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const DOCUMENT_LINKED_TYPES = [
  'lease',
  'property',
  'client',
  'unit',
  'organization',
] as const;
export type DocumentLinkedType = (typeof DOCUMENT_LINKED_TYPES)[number];

export const APPOINTMENT_STATUSES = [
  'scheduled',
  'confirmed',
  'completed',
  'cancelled',
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const EXPENSE_CATEGORIES = [
  'maintenance',
  'utilities',
  'tax',
  'insurance',
  'marketing',
  'management_fee',
  'other',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
