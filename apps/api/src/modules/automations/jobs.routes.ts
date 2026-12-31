import { Router } from 'express';
import { asyncHandler } from '../../common/asyncHandler.js';
import { UnauthorizedError } from '../../common/errors.js';
import { env } from '../../config/env.js';
import { optionalAuth } from '../../middleware/auth.js';
import { runScheduledAutomationsJob } from './automations.service.js';

export const jobsRouter = Router();

/**
 * Shared automation runner:
 * - External cron triggers supply header `x-cron-secret: <CRON_SECRET>`
 * - Authenticated owner/manager can trigger directly from the in-app Automations console
 */
jobsRouter.post(
  '/run-automations',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const providedSecret = req.headers['x-cron-secret'];
    const validCron =
      Boolean(env.CRON_SECRET) &&
      typeof providedSecret === 'string' &&
      providedSecret === env.CRON_SECRET;

    const isStaffAdmin =
      req.auth && (req.auth.role === 'owner' || req.auth.role === 'manager');

    if (!validCron && !isStaffAdmin) {
      throw new UnauthorizedError(
        'Valid x-cron-secret header or owner/manager authentication required',
      );
    }

    const result = await runScheduledAutomationsJob(
      isStaffAdmin ? req.auth!.organizationId : undefined,
    );

    res.json({ success: true, data: result });
  }),
);
