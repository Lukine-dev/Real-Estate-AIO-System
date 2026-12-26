import { Router } from 'express';
import {
  createPropertySchema,
  createUnitSchema,
  createViewingInquirySchema,
  propertyListQuerySchema,
  unitListQuerySchema,
  updatePropertySchema,
  updateUnitSchema,
  uuidSchema,
} from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { authenticate } from '../../middleware/auth.js';
import { publicInquiryRateLimiter } from '../../middleware/rateLimiters.js';
import { requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';
import { PropertiesController } from './properties.controller.js';

const controller = new PropertiesController();
export const propertiesRouter = Router();

// Public Catalogue endpoints (unauthenticated)
propertiesRouter.get(
  '/public',
  validate(propertyListQuerySchema, 'query'),
  asyncHandler(controller.listPublic),
);

propertiesRouter.get('/public/:slug', asyncHandler(controller.getPublicBySlug));

propertiesRouter.post(
  '/inquiries',
  publicInquiryRateLimiter,
  validate(createViewingInquirySchema),
  asyncHandler(controller.submitInquiry),
);

// Authenticated multi-tenant Dashboard endpoints
propertiesRouter.get(
  '/',
  authenticate,
  requireRoles('owner', 'manager', 'agent'),
  validate(propertyListQuerySchema, 'query'),
  asyncHandler(controller.listOrg),
);

propertiesRouter.get(
  '/:id',
  authenticate,
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(controller.getById),
);

propertiesRouter.post(
  '/',
  authenticate,
  requireRoles('owner', 'manager', 'agent'),
  validate(createPropertySchema),
  asyncHandler(controller.create),
);

propertiesRouter.patch(
  '/:id',
  authenticate,
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(updatePropertySchema),
  asyncHandler(controller.update),
);

propertiesRouter.delete(
  '/:id',
  authenticate,
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(controller.remove),
);

// Nested Units CRUD
propertiesRouter.get(
  '/:id/units',
  authenticate,
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(unitListQuerySchema, 'query'),
  asyncHandler(controller.listUnits),
);

propertiesRouter.post(
  '/:id/units',
  authenticate,
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(createUnitSchema),
  asyncHandler(controller.createUnit),
);

propertiesRouter.patch(
  '/:id/units/:unitId',
  authenticate,
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema, unitId: uuidSchema }), 'params'),
  validate(updateUnitSchema),
  asyncHandler(controller.updateUnit),
);

propertiesRouter.delete(
  '/:id/units/:unitId',
  authenticate,
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema, unitId: uuidSchema }), 'params'),
  asyncHandler(controller.deleteUnit),
);
