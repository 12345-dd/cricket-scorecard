import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/app-error.js';

const GOOGLE = 'https://accounts.google.com/gsi/';

// Only the app's own files run, plus Google's sign-in button. No other site can put the app in a frame.
const POLICY = [
  "default-src 'self'",
  `script-src 'self' ${GOOGLE}client`,
  // Charts and animations set styles from scripts.
  `style-src 'self' 'unsafe-inline' ${GOOGLE}style`,
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${GOOGLE}`,
  `frame-src ${GOOGLE}`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export const securityHeaders = ({ isHttps }) => (req, res, next) => {
  res.set({
    'Content-Security-Policy': POLICY,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    // Other sites see where a visitor came from, but not the page. Some links are private.
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    // Google signs people in through a pop-up.
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    ...(isHttps && { 'Strict-Transport-Security': 'max-age=31536000' }),
  });
  next();
};

export const limiter = (options) =>
  rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) => next(new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Wait a few minutes and try again')),
    ...options,
  });

export const addressOf = (req) => ipKeyGenerator(req.ip);
