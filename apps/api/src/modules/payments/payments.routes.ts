import { Router } from 'express';
import {
  confirmPaymentSchema,
  createCheckoutSchema,
  createInvoiceSchema,
  invoiceListQuerySchema,
  paymentListQuerySchema,
  recordPaymentSchema,
  updateInvoiceSchema,
  uuidSchema,
} from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { authenticate } from '../../middleware/auth.js';
import { requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';
import { PaymentsController } from './payments.controller.js';

const controller = new PaymentsController();
export const paymentsRouter = Router();

paymentsRouter.use(authenticate);

paymentsRouter.get(
  '/invoices',
  validate(invoiceListQuerySchema, 'query'),
  asyncHandler(controller.listInvoices),
);

paymentsRouter.post(
  '/invoices',
  requireRoles('owner', 'manager'),
  validate(createInvoiceSchema),
  asyncHandler(controller.createInvoice),
);

paymentsRouter.patch(
  '/invoices/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(updateInvoiceSchema),
  asyncHandler(controller.updateInvoice),
);

paymentsRouter.delete(
  '/invoices/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(controller.deleteInvoice),
);

paymentsRouter.get(
  '/',
  validate(paymentListQuerySchema, 'query'),
  asyncHandler(controller.listPayments),
);

paymentsRouter.post(
  '/checkout',
  validate(createCheckoutSchema),
  asyncHandler(controller.createCheckout),
);

paymentsRouter.post(
  '/confirm',
  validate(confirmPaymentSchema),
  asyncHandler(controller.confirmPayment),
);

paymentsRouter.post(
  '/record',
  requireRoles('owner', 'manager'),
  validate(recordPaymentSchema),
  asyncHandler(controller.recordPayment),
);

paymentsRouter.get(
  '/:paymentId/receipt',
  validate(z.object({ paymentId: uuidSchema }), 'params'),
  asyncHandler(controller.getReceipt),
);
