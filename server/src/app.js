import express from 'express';
import { errorHandler, notFound } from './middleware/errors.js';
import { createHealthRouter } from './modules/health/health.routes.js';

export function createApp({ getDatabaseState }) {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', createHealthRouter({ getDatabaseState }));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
