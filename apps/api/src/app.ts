import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { ForbiddenError } from './common/errors.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimiters.js';
import { sanitizeRequest } from './middleware/sanitize.js';
import { sequencesRouter } from './modules/automations/automations.routes.js';
import { jobsRouter } from './modules/automations/jobs.routes.js';
import { chatRouter } from './modules/chat/chat.routes.js';
import { clientsRouter, inquiriesRouter } from './modules/clients/clients.routes.js';
import { documentsRouter } from './modules/documents/documents.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { leasesRouter } from './modules/leases/leases.routes.js';
import { maintenanceRouter } from './modules/maintenance/maintenance.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { paymentsRouter } from './modules/payments/payments.routes.js';
import { profilesRouter } from './modules/profiles/profiles.routes.js';
import { propertiesRouter } from './modules/properties/properties.routes.js';
import { expensesRouter, reportsRouter } from './modules/reports/reports.routes.js';
import { schedulingRouter } from './modules/scheduling/scheduling.routes.js';
import { storageRouter } from './modules/storage/storage.routes.js';
import { tasksRouter } from './modules/tasks/tasks.routes.js';
import { vendorsRouter } from './modules/vendors/vendors.routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  const allowedOrigins = env.CORS_ORIGIN.split(',').map((origin) => origin.trim());

  app.disable('x-powered-by');
  app.use(
    helmet({
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Lightweight keep-alive health endpoint mounted before strict CORS, parsers, auth, and rate limiters
  app.use('/api/health', cors({ methods: ['GET', 'HEAD', 'OPTIONS'] }), healthRouter);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new ForbiddenError(`Origin '${origin}' is not allowed by CORS policy`));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(sanitizeRequest);
  app.use('/api', apiRateLimiter);

  app.use('/api/properties', propertiesRouter);
  app.use('/api/clients', clientsRouter);
  app.use('/api/inquiries', inquiriesRouter);
  app.use('/api/leases', leasesRouter);
  app.use('/api/maintenance', maintenanceRouter);
  app.use('/api/profiles', profilesRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/chat', chatRouter);
  app.use('/api/storage', storageRouter);
  app.use('/api/sequences', sequencesRouter);
  app.use('/api/jobs', jobsRouter);
  app.use('/api/tasks', tasksRouter);
  app.use('/api/documents', documentsRouter);
  app.use('/api/vendors', vendorsRouter);
  app.use('/api/appointments', schedulingRouter);
  app.use('/api/expenses', expensesRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/notifications', notificationsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
