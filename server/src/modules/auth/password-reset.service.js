import { APP_NAME } from '@cricket/shared';
import { AppError } from '../../utils/app-error.js';
import { isDuplicate } from '../../utils/is-duplicate.js';
import { startSession } from './auth.service.js';
import { hashPassword } from './password.js';
import { PasswordReset } from './password-reset.model.js';
import { Session } from './session.model.js';
import { createSessionToken, hashSessionToken } from './tokens.js';
import { User } from './user.model.js';

const LINK_MS = 60 * 60 * 1000;
// Stops anyone from filling another person's inbox.
const WAIT_MS = 2 * 60 * 1000;

// Emails a link, if there is such an account. The caller must not say whether there was.
export async function sendPasswordReset({ email, appUrl, sendMail }) {
  const user = await User.findOne({ email });
  if (!user) return;
  const token = createSessionToken();
  const now = Date.now();
  try {
    // With a recent link this matches nothing, and adding a second one is refused.
    await PasswordReset.updateOne(
      { userId: user._id, sentAt: { $lt: new Date(now - WAIT_MS) } },
      { tokenHash: hashSessionToken(token), sentAt: new Date(now), expiresAt: new Date(now + LINK_MS) },
      { upsert: true },
    );
  } catch (error) {
    if (isDuplicate(error, 'userId')) return;
    throw error;
  }
  try {
    await sendMail({
      to: user.email,
      subject: `Choose a new ${APP_NAME} password`,
      // The part after # is never sent to a server, so the token stays out of logs.
      text: [
        `Hello ${user.name},`,
        `Open this link to choose a new password. It works once, for one hour.`,
        `${appUrl}/reset-password#${token}`,
        `If you did not ask for this, ignore this email. Your password stays the same.`,
      ].join('\n\n'),
    });
  } catch (error) {
    // They can ask again straight away.
    await PasswordReset.deleteOne({ userId: user._id });
    throw error;
  }
}

// Opening the link proves who owns the email. Everyone signed in to the account is signed out.
export async function resetPassword({ token, password }) {
  const passwordHash = await hashPassword(password);
  const reset = await PasswordReset.findOneAndDelete({ tokenHash: hashSessionToken(token), expiresAt: { $gt: new Date() } });
  const user = reset && (await User.findByIdAndUpdate(reset.userId, { passwordHash }, { returnDocument: 'after' }));
  if (!user) throw new AppError(400, 'LINK_EXPIRED', 'This link has been used or is too old. Ask for a new one');
  await Session.deleteMany({ userId: user._id });
  return startSession(user);
}
