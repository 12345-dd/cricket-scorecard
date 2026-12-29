import { healthSchema } from '@cricket/shared';

export class ApiError extends Error {
  constructor({ status = 0, code = 'UNREACHABLE', message, fields = {} }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

// No connection, a server in trouble, or a session to renew: worth trying again. Anything else is a refusal.
export const isTemporary = ({ status }) => !(status >= 400 && status < 500) || [401, 408, 429].includes(status);

const TIMEOUT_MS = 20_000;

// Kept in memory only, so other scripts cannot read it from storage.
let accessToken = null;
let refreshing = null;
let onSignedOut = () => {};

export const setSignedOutHandler = (handler) => {
  onSignedOut = handler;
};

async function send(method, path, body) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: body && JSON.stringify(body),
      // On a weak signal a request can hang for minutes.
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiError({ message: 'Can’t reach the server. Check your connection and try again.' });
  }
  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (response.ok && data) return data;
  throw new ApiError({
    status: response.status,
    message: 'The server had a problem. Try again in a moment.',
    ...data?.error,
  });
}

async function startSession(path, body) {
  const data = await send('POST', path, body);
  accessToken = data.accessToken;
  return data.user;
}

export const signUp = (details) => startSession('/auth/signup', details);
export const logIn = (details) => startSession('/auth/login', details);
export const logInWithGoogle = (credential) => startSession('/auth/google', { credential });
export const resetPassword = (details) => startSession('/auth/reset-password', details);
export const sendResetCode = (email) => send('POST', '/auth/forgot-password', { email });
export const checkResetCode = (details) => send('POST', '/auth/check-reset-code', details);
export const fetchAuthConfig = () => send('GET', '/auth/config');

// Returns the signed-in user, or null for a visitor. Calls made together share one request.
export function resumeSession() {
  refreshing ??= startSession('/auth/refresh').finally(() => {
    refreshing = null;
  });
  return refreshing;
}

// Signed-in request. Renews an expired access token once, then retries.
export async function request(method, path, body) {
  try {
    return await send(method, path, body);
  } catch (error) {
    if (error.status !== 401) throw error;
    if (!(await resumeSession())) {
      onSignedOut();
      throw error;
    }
    return send(method, path, body);
  }
}

export async function logOut({ everywhere = false } = {}) {
  if (everywhere) await request('POST', '/auth/logout-all');
  else await send('POST', '/auth/logout');
  accessToken = null;
}

export async function fetchHealth({ signal } = {}) {
  const response = await fetch('/api/health', { signal });
  // A 503 still carries a valid body saying what is down.
  return healthSchema.parse(await response.json());
}
