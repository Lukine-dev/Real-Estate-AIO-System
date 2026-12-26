import { Router } from 'express';
import {
  clientListQuerySchema,
  convertInquirySchema,
  createClientSchema,
  inquiryListQuerySchema,
  quickAssignClientSchema,
  updateClientSchema,
  updateViewingInquirySchema,
  uuidSchema,
} from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { authenticate } from '../../middleware/auth.js';
import { requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';
import { ClientsController } from './clients.controller.js';

const controller = new ClientsController();

export const clientsRouter = Router();
clientsRouter.use(authenticate);

clientsRouter.get(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  validate(clientListQuerySchema, 'query'),
  asyncHandler(controller.listClients),
);

clientsRouter.post(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  validate(createClientSchema),
  asyncHandler(controller.createClient),
);

clientsRouter.post(
  '/quick-assign',
  requireRoles('owner', 'manager', 'agent'),
  validate(quickAssignClientSchema),
  asyncHandler(controller.quickAssign),
);

clientsRouter.get(
  '/:id',
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(controller.getClientById),
);

clientsRouter.patch(
  '/:id',
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(updateClientSchema),
  asyncHandler(controller.updateClient),
);

clientsRouter.delete(
  '/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(controller.deleteClient),
);

export const inquiriesRouter = Router();
inquiriesRouter.use(authenticate);

inquiriesRouter.get(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  validate(inquiryListQuerySchema, 'query'),
  asyncHandler(controller.listInquiries),
);

inquiriesRouter.patch(
  '/:id',
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(updateViewingInquirySchema),
  asyncHandler(controller.updateInquiry),
);

inquiriesRouter.post(
  '/:id/convert',
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(convertInquirySchema),
  asyncHandler(controller.convertInquiry),
);

inquiriesRouter.delete(
  '/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(controller.deleteInquiry),
);
