import { Router } from 'express';
import { forgotPasswordSchema, googleLoginSchema, loginSchema, resetCodeSchema, resetPasswordSchema, signupSchema } from '@cricket/shared';
import { addressOf, limiter } from '../../middleware/security.js';
import { validateBody } from '../../middleware/validate-body.js';
import { AppError } from '../../utils/app-error.js';
import {
  endAllSessions, endSession, logIn, logInWithGoogle, resumeSession, SESSION_MS, signUp,
} from './auth.service.js';
import { checkResetCode, resetPassword, sendResetCode } from './password-reset.service.js';

const COOKIE = 'session';

const QUARTER_HOUR = 15 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

export function createAuthRouter({
  tokens,
  requireAuth,
  secureCookies,
  googleClientId,
  verifyGoogleToken,
  sendMail,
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
    windowMs: QUARTER_HOUR,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `${addressOf(req)}|${req.body.email}`,
  });
  // Trying one password on many accounts.
  const guessLimit = limiter({ windowMs: QUARTER_HOUR, limit: 100, skipSuccessfulRequests: true });
  const signupLimit = limiter({ windowMs: HOUR, limit: 30 });
  const forgotLimit = limiter({ windowMs: HOUR, limit: 30 });
  // Guessing codes.
  const codeLimit = limiter({ windowMs: HOUR, limit: 30, skipSuccessfulRequests: true });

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

  router.post('/login', validateBody(loginSchema), guessLimit, loginLimit, async (req, res) => {
    const { user, sessionToken } = await logIn(req.body);
    await sendSession(res, 200, user, sessionToken);
  });

  router.get('/config', (req, res) => {
    res.json({ googleClientId: googleClientId ?? null, canResetPassword: Boolean(sendMail) });
  });

  // Always the same answer, sent before the email, so it does not reveal who has an account.
  router.post('/forgot-password', forgotLimit, validateBody(forgotPasswordSchema), (req, res) => {
    if (!sendMail) throw new AppError(503, 'NO_EMAIL', 'Emails are not set up yet, so passwords cannot be reset');
    sendResetCode({ email: req.body.email, sendMail }).catch((error) => console.error(`Password email failed: ${error.message}`));
    res.status(204).end();
  });

  router.post('/check-reset-code', codeLimit, validateBody(resetCodeSchema), async (req, res) => {
    await checkResetCode(req.body);
    res.status(204).end();
  });

  router.post('/reset-password', codeLimit, validateBody(resetPasswordSchema), async (req, res) => {
    const { user, sessionToken } = await resetPassword(req.body);
    await sendSession(res, 200, user, sessionToken);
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
