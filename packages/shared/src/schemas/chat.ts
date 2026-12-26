import { z } from 'zod';
import {
  CHAT_SENDER_TYPES,
  CONVERSATION_CHANNELS,
  CONVERSATION_STATUSES,
} from '../enums.js';
import { uuidSchema } from './common.js';

export const conversationSchema = z.object({
  id: uuidSchema,
  organization_id: uuidSchema,
  property_id: uuidSchema.nullable(),
  participant_user_id: uuidSchema.nullable(),
  guest_name: z.string().nullable(),
  guest_email: z.string().email().nullable(),
  channel: z.enum(CONVERSATION_CHANNELS),
  status: z.enum(CONVERSATION_STATUSES),
  ai_enabled: z.boolean(),
  assigned_staff_id: uuidSchema.nullable(),
  last_message_at: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type ConversationDto = z.infer<typeof conversationSchema>;

export const chatMessageSchema = z.object({
  id: uuidSchema,
  conversation_id: uuidSchema,
  organization_id: uuidSchema,
  sender_id: uuidSchema.nullable(),
  sender_type: z.enum(CHAT_SENDER_TYPES),
  content: z.string(),
  metadata: z.record(z.unknown()).default({}),
  created_at: z.string(),
});

export type ChatMessageDto = z.infer<typeof chatMessageSchema>;

export const createConversationSchema = z.object({
  organization_id: uuidSchema,
  property_id: uuidSchema.nullable().optional(),
  channel: z.enum(CONVERSATION_CHANNELS).default('public_inquiry'),
  guest_name: z.string().trim().min(2).max(120).optional(),
  guest_email: z.string().trim().email().max(160).optional(),
  initial_message: z.string().trim().min(1).max(4000).optional(),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;

export const sendChatMessageSchema = z.object({
  content: z.string().trim().min(1).max(4000),
  visitor_token: z.string().min(8).max(200).optional(),
});

export type SendChatMessageInput = z.infer<typeof sendChatMessageSchema>;

export const toggleAiSchema = z.object({
  ai_enabled: z.boolean(),
});

export type ToggleAiInput = z.infer<typeof toggleAiSchema>;
