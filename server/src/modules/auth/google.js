import { createRemoteJWKSet, jwtVerify } from 'jose';

const GOOGLE_KEYS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

// Checks the ID token Google gives the browser. Returns null if it cannot be trusted.
export function createGoogleVerifier(clientId, keys = GOOGLE_KEYS) {
  return async (credential) => {
    if (!clientId) return null;
    try {
      const { payload } = await jwtVerify(credential, keys, {
        audience: clientId,
        issuer: ['https://accounts.google.com', 'accounts.google.com'],
        algorithms: ['RS256'],
      });
      if (!payload.sub || !payload.email || payload.email_verified !== true) return null;
      const email = payload.email.toLowerCase();
      const name = (payload.name?.trim() || email.split('@')[0]).slice(0, 60);
      return { googleId: payload.sub, email, name };
    } catch (error) {
      // A bad token is the visitor's problem. Failing to reach Google is ours.
      if (error.code?.startsWith('ERR_JW') && error.code !== 'ERR_JWKS_TIMEOUT') return null;
      throw error;
    }
  };
}
