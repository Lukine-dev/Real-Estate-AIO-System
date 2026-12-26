import { Router } from 'express';
import {
  createConversationSchema,
  sendChatMessageSchema,
  toggleAiSchema,
  uuidSchema,
} from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { authenticate, optionalAuth } from '../../middleware/auth.js';
import { chatRateLimiter } from '../../middleware/rateLimiters.js';
import { requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';
import { ChatController } from './chat.controller.js';

const controller = new ChatController();
export const chatRouter = Router();

chatRouter.get('/conversations', authenticate, asyncHandler(controller.listConversations));

chatRouter.post(
  '/conversations',
  chatRateLimiter,
  optionalAuth,
  validate(createConversationSchema),
  asyncHandler(controller.createConversation),
);

chatRouter.get(
  '/conversations/:id/messages',
  optionalAuth,
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(controller.getMessages),
);

chatRouter.post(
  '/conversations/:id/messages',
  chatRateLimiter,
  optionalAuth,
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(sendChatMessageSchema),
  asyncHandler(controller.sendMessage),
);

// Staff human-takeover toggle (ai_enabled)
chatRouter.patch(
  '/conversations/:id/ai-toggle',
  authenticate,
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(toggleAiSchema),
  asyncHandler(controller.toggleAi),
);
