import cookieParser from 'cookie-parser';
import express from 'express';
import { errorHandler, notFound } from './middleware/errors.js';
import { requireAuth as createRequireAuth } from './middleware/require-auth.js';
import { requireDatabase } from './middleware/require-database.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createTokens } from './modules/auth/tokens.js';
import { createRegistrationsRouter } from './modules/teams/registrations.routes.js';
import { createTeamsRouter } from './modules/teams/teams.routes.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { createTournamentsRouter } from './modules/tournaments/tournaments.routes.js';

export function createApp({ env, getDatabaseState }) {
  const app = express();
  const tokens = createTokens(env.JWT_SECRET);
  const requireAuth = createRequireAuth(tokens);

  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api/health', createHealthRouter({ getDatabaseState }));

  app.use('/api', requireDatabase(getDatabaseState));
  app.use(
    '/api/auth',
    createAuthRouter({ tokens, requireAuth, secureCookies: env.NODE_ENV === 'production' }),
  );
  app.use('/api/tournaments/:tournamentId/teams', requireAuth, createTeamsRouter());
  app.use('/api/tournaments', requireAuth, createTournamentsRouter());
  app.use('/api/registrations', createRegistrationsRouter({ requireAuth }));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
