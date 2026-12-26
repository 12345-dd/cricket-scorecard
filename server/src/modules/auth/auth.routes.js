import { Router } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { googleLoginSchema, loginSchema, signupSchema } from '@cricket/shared';
import { validateBody } from '../../middleware/validate-body.js';
import { AppError } from '../../utils/app-error.js';
import {
  endAllSessions, endSession, logIn, logInWithGoogle, resumeSession, SESSION_MS, signUp,
} from './auth.service.js';

const COOKIE = 'session';

const limiter = (options) =>
  rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Wait a few minutes and try again')),
    ...options,
  });

export function createAuthRouter({
  tokens,
  requireAuth,
  secureCookies,
  googleClientId,
  verifyGoogleToken,
}) {
  const router = Router();
  const cookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: secureCookies,
    path: '/api/auth',
  };

  // Counted per email as well as address, so one person cannot lock out a whole ground's Wi-Fi.
  const loginLimit = limiter({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${req.body.email}`,
  });
  const signupLimit = limiter({ windowMs: 60 * 60 * 1000, limit: 30 });

  const setCookie = (res, sessionToken) =>
    res.cookie(COOKIE, sessionToken, { ...cookieOptions, maxAge: SESSION_MS });

  async function sendSession(res, status, user, sessionToken) {
    setCookie(res, sessionToken);
    res.status(status).json({ user, accessToken: await tokens.signAccessToken(user.id) });
  }

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.post('/signup', signupLimit, validateBody(signupSchema), async (req, res) => {
    const { user, sessionToken } = await signUp(req.body);
    await sendSession(res, 201, user, sessionToken);
  });

  router.post('/login', validateBody(loginSchema), loginLimit, async (req, res) => {
    const { user, sessionToken } = await logIn(req.body);
    await sendSession(res, 200, user, sessionToken);
  });

  router.get('/config', (req, res) => {
    res.json({ googleClientId: googleClientId ?? null });
  });

  router.post('/google', validateBody(googleLoginSchema), async (req, res) => {
    const profile = await verifyGoogleToken(req.body.credential);
    if (!profile) throw new AppError(401, 'GOOGLE_FAILED', 'Google sign-in did not work. Try again');
    const { user, sessionToken } = await logInWithGoogle(profile);
    await sendSession(res, 200, user, sessionToken);
  });

  // Not being signed in is a normal answer here, not an error.
  router.post('/refresh', async (req, res) => {
    const sessionToken = req.cookies[COOKIE];
    const user = sessionToken ? await resumeSession(sessionToken) : null;
    if (user) return sendSession(res, 200, user, sessionToken);
    if (sessionToken) res.clearCookie(COOKIE, cookieOptions);
    res.json({ user: null, accessToken: null });
  });

  router.post('/logout', async (req, res) => {
    if (req.cookies[COOKIE]) await endSession(req.cookies[COOKIE]);
    res.clearCookie(COOKIE, cookieOptions).status(204).end();
  });

  router.post('/logout-all', requireAuth, async (req, res) => {
    await endAllSessions(req.userId);
    res.clearCookie(COOKIE, cookieOptions).status(204).end();
  });

  return router;
}
