import { AppError } from '../../utils/app-error.js';
import { isDuplicate } from '../../utils/is-duplicate.js';
import { hashPassword, verifyPassword } from './password.js';
import { Session } from './session.model.js';
import { createSessionToken, hashSessionToken } from './tokens.js';
import { User } from './user.model.js';

export const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

const publicUser = ({ id, name, email }) => ({ id, name, email });
const sessionExpiry = () => new Date(Date.now() + SESSION_MS);

async function startSession(user) {
  const sessionToken = createSessionToken();
  await Session.create({
    userId: user.id,
    tokenHash: hashSessionToken(sessionToken),
    expiresAt: sessionExpiry(),
  });
  return { user: publicUser(user), sessionToken };
}

export async function signUp({ name, email, password }) {
  const passwordHash = await hashPassword(password);
  try {
    return await startSession(await User.create({ name, email, passwordHash }));
  } catch (error) {
    if (!isDuplicate(error, 'email')) throw error;
    const message = 'An account with this email already exists';
    throw new AppError(409, 'EMAIL_TAKEN', message, { email: message });
  }
}

let unknownUserHash;

export async function logIn({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  // Check a password either way, so response time does not reveal which emails have accounts.
  unknownUserHash ??= hashPassword(createSessionToken());
  const matches = await verifyPassword(password, user?.passwordHash ?? (await unknownUserHash));
  if (!user || !matches) {
    throw new AppError(401, 'WRONG_CREDENTIALS', 'Email or password is incorrect');
  }
  return startSession(user);
}

// The session token is deliberately not replaced on each use. If the reply were lost on a weak
// signal, the scorer would be left holding a dead token and get signed out mid-match.
export async function resumeSession(sessionToken) {
  const session = await Session.findOneAndUpdate(
    { tokenHash: hashSessionToken(sessionToken), expiresAt: { $gt: new Date() } },
    { expiresAt: sessionExpiry() },
  );
  const user = session && (await User.findById(session.userId));
  return user ? publicUser(user) : null;
}

export const endSession = (sessionToken) =>
  Session.deleteOne({ tokenHash: hashSessionToken(sessionToken) });

export const endAllSessions = (userId) => Session.deleteMany({ userId });
