import { Router } from 'express';
import {
  createLeaseSchema,
  leaseListQuerySchema,
  updateLeaseSchema,
  uuidSchema,
} from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { authenticate } from '../../middleware/auth.js';
import { requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';
import { LeasesController } from './leases.controller.js';

const controller = new LeasesController();
export const leasesRouter = Router();

leasesRouter.use(authenticate);

leasesRouter.get(
  '/',
  validate(leaseListQuerySchema, 'query'),
  asyncHandler(controller.list),
);

leasesRouter.post(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  validate(createLeaseSchema),
  asyncHandler(controller.create),
);

leasesRouter.patch(
  '/:id',
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(updateLeaseSchema),
  asyncHandler(controller.update),
);

leasesRouter.delete(
  '/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(controller.remove),
);
