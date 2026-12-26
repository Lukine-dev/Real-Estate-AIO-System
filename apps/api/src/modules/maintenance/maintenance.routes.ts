import { Router } from 'express';
import {
  createMaintenanceTicketSchema,
  maintenanceListQuerySchema,
  updateMaintenanceTicketSchema,
  uuidSchema,
} from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { authenticate } from '../../middleware/auth.js';
import { requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';
import { MaintenanceController } from './maintenance.controller.js';

const controller = new MaintenanceController();
export const maintenanceRouter = Router();

maintenanceRouter.use(authenticate);

maintenanceRouter.get(
  '/',
  validate(maintenanceListQuerySchema, 'query'),
  asyncHandler(controller.list),
);

maintenanceRouter.post(
  '/',
  validate(createMaintenanceTicketSchema),
  asyncHandler(controller.create),
);

maintenanceRouter.patch(
  '/:id',
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(updateMaintenanceTicketSchema),
  asyncHandler(controller.update),
);

maintenanceRouter.delete(
  '/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(controller.remove),
);
