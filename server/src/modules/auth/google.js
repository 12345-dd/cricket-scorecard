import { createRemoteJWKSet, jwtVerify } from 'jose';
import { AppError } from '../../utils/app-error.js';

const HOUR = 60 * 60 * 1000;
const TRIES = 3;

// Kept for hours, so signing in does not depend on reaching Google each time. A new key is fetched when needed.
const GOOGLE_KEYS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'), { cacheMaxAge: 6 * HOUR });

const isBadToken = ({ code }) => Boolean(code?.startsWith('ERR_JW')) && code !== 'ERR_JWKS_TIMEOUT';

// Tries again when Google cannot be reached.
async function withRetries(work) {
  for (let tries = 1; ; tries += 1) {
    try {
      return await work();
    } catch (error) {
      if (isBadToken(error) || tries === TRIES) throw error;
    }
  }
}

// Called at the start, so the first person to sign in does not wait.
export const loadGoogleKeys = () => withRetries(() => GOOGLE_KEYS.reload());

// Checks the ID token Google gives the browser. Returns null if it cannot be trusted.
export function createGoogleVerifier(clientId, keys = GOOGLE_KEYS) {
  return async (credential) => {
    if (!clientId) return null;
    try {
      const { payload } = await withRetries(() => jwtVerify(credential, keys, {
        audience: clientId,
        issuer: ['https://accounts.google.com', 'accounts.google.com'],
        algorithms: ['RS256'],
      }));
      if (!payload.sub || !payload.email || payload.email_verified !== true) return null;
      const email = payload.email.toLowerCase();
      const name = (payload.name?.trim() || email.split('@')[0]).slice(0, 60);
      return { googleId: payload.sub, email, name };
    } catch (error) {
      // A bad token is the visitor's problem. Failing to reach Google is ours.
      if (isBadToken(error)) return null;
      console.error(`Could not reach Google: ${error.cause?.code ?? error.message}`);
      throw new AppError(503, 'GOOGLE_UNREACHABLE', 'The server can’t reach Google right now. Try again in a moment');
    }
  };
}
