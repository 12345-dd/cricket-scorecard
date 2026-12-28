import cookieParser from 'cookie-parser';
import express from 'express';
import { errorHandler, notFound } from './middleware/errors.js';
import { requireAuth as createRequireAuth } from './middleware/require-auth.js';
import { requireDatabase } from './middleware/require-database.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createGoogleVerifier } from './modules/auth/google.js';
import { createTokens } from './modules/auth/tokens.js';
import { createRegistrationsRouter } from './modules/teams/registrations.routes.js';
import { createPlayerInvitesRouter } from './modules/teams/player-invites.routes.js';
import { createTeamsRouter } from './modules/teams/teams.routes.js';
import { createMatchesRouter, createMyMatchesRouter } from './modules/matches/matches.routes.js';
import { createLiveRouter } from './modules/matches/live.routes.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { createScorerInvitesRouter } from './modules/tournaments/scorer-invites.routes.js';
import { createStandingsRouter } from './modules/standings/standings.routes.js';
import { createCareerRouter, createStatsRouter } from './modules/stats/stats.routes.js';
import { createTournamentsRouter } from './modules/tournaments/tournaments.routes.js';

export function createApp({ env, getDatabaseState, googleKeys, publish = () => {} }) {
  const app = express();
  const tokens = createTokens(env.JWT_SECRET);
  const requireAuth = createRequireAuth(tokens);

  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api/health', createHealthRouter({ getDatabaseState }));

  app.use('/api', requireDatabase(getDatabaseState));
  app.use('/api/live', createLiveRouter());
  app.use(
    '/api/auth',
    createAuthRouter({
      tokens,
      requireAuth,
      secureCookies: env.NODE_ENV === 'production',
      googleClientId: env.GOOGLE_CLIENT_ID,
      verifyGoogleToken: createGoogleVerifier(env.GOOGLE_CLIENT_ID, googleKeys),
    }),
  );
  app.use('/api/tournaments/:tournamentId/teams', requireAuth, createTeamsRouter());
  app.use('/api/tournaments/:tournamentId/matches', requireAuth, createMatchesRouter({ publish }));
  app.use('/api/tournaments/:tournamentId/standings', requireAuth, createStandingsRouter());
  app.use('/api/tournaments/:tournamentId/stats', requireAuth, createStatsRouter());
  app.use('/api/career', requireAuth, createCareerRouter());
  app.use('/api/my-matches', requireAuth, createMyMatchesRouter());
  app.use('/api/tournaments', requireAuth, createTournamentsRouter({ publish }));
  app.use('/api/registrations', createRegistrationsRouter({ requireAuth }));
  app.use('/api/player-invites', createPlayerInvitesRouter({ requireAuth }));
  app.use('/api/scorer-invites', createScorerInvitesRouter({ requireAuth }));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
