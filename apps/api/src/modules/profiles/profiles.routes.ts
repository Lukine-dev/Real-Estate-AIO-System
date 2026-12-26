import { Router } from 'express';
import {
  inviteTeamMemberSchema,
  selfUpdateProfileSchema,
  teamListQuerySchema,
  updateOrganizationSchema,
  updateTeamMemberSchema,
  uuidSchema,
} from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { authenticate } from '../../middleware/auth.js';
import { authSensitiveRateLimiter } from '../../middleware/rateLimiters.js';
import { requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';
import { ProfilesController } from './profiles.controller.js';

const controller = new ProfilesController();
export const profilesRouter = Router();

profilesRouter.use(authenticate);

// Self-service user/tenant profile routes (no role or organization_id mutations permitted)
profilesRouter.get('/me', asyncHandler(controller.getMe));
profilesRouter.patch(
  '/me',
  validate(selfUpdateProfileSchema),
  asyncHandler(controller.updateMe),
);

// Organization self-service settings (read by any member; updated only by owner/manager)
profilesRouter.get('/organization', asyncHandler(controller.getOrganization));
profilesRouter.patch(
  '/organization',
  requireRoles('owner', 'manager'),
  validate(updateOrganizationSchema),
  asyncHandler(controller.updateOrganization),
);

// Team directory & RBAC-guarded invites/updates
profilesRouter.get(
  '/team',
  requireRoles('owner', 'manager', 'agent'),
  validate(teamListQuerySchema, 'query'),
  asyncHandler(controller.listTeam),
);

profilesRouter.post(
  '/team/invite',
  authSensitiveRateLimiter,
  requireRoles('owner', 'manager'),
  validate(inviteTeamMemberSchema),
  asyncHandler(controller.inviteTeamMember),
);

profilesRouter.patch(
  '/team/:userId',
  authSensitiveRateLimiter,
  requireRoles('owner', 'manager'),
  validate(z.object({ userId: uuidSchema }), 'params'),
  validate(updateTeamMemberSchema),
  asyncHandler(controller.updateTeamMember),
);

profilesRouter.delete(
  '/team/:userId',
  authSensitiveRateLimiter,
  requireRoles('owner'),
  validate(z.object({ userId: uuidSchema }), 'params'),
  asyncHandler(controller.deactivateTeamMember),
);
