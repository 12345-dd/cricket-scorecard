import { randomInt } from 'node:crypto';
import { APP_NAME, RESET_CODE } from '@cricket/shared';
import { AppError } from '../../utils/app-error.js';
import { isDuplicate } from '../../utils/is-duplicate.js';
import { startSession } from './auth.service.js';
import { hashPassword, verifyPassword } from './password.js';
import { PasswordCode } from './password-reset.model.js';
import { Session } from './session.model.js';
import { User } from './user.model.js';

const DAY_MS = 24 * 60 * 60 * 1000;
// Together these allow 50 guesses a day at a million possible codes.
const MAX_WRONG_TRIES = 5;
const MAX_SENDS = 10;

// Checked when there is no code, so the time taken does not reveal who has an account.
const noCodeHash = hashPassword('no code');

const codeEmail = (code) => ({
  subject: `${code} is your ${APP_NAME} code`,
  text: [
    `Your code to choose a new ${APP_NAME} password:`,
    code,
    `It works for ${RESET_CODE.minutes} minutes. Never share it with anyone.`,
    'If you did not ask for this, ignore this email. Your password stays the same.',
  ].join('\n\n'),
  html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;max-width:440px">
<p>Your code to choose a new ${APP_NAME} password:</p>
<p style="font-size:36px;font-weight:bold;letter-spacing:8px;margin:20px 0">${code}</p>
<p>It works for ${RESET_CODE.minutes} minutes. Never share it with anyone.</p>
<p>If you did not ask for this, ignore this email. Your password stays the same.</p>
</div>`,
});

// Emails a code, if there is such an account. The caller must not say whether there was.
export async function sendResetCode({ email, sendMail }) {
  const user = await User.findOne({ email });
  if (!user) return;
  const code = String(randomInt(10 ** RESET_CODE.length)).padStart(RESET_CODE.length, '0');
  const codeHash = await hashPassword(code);
  const now = Date.now();
  await PasswordCode.deleteOne({ userId: user._id, dayEnds: { $lte: new Date(now) } });
  try {
    // Too soon or too many: this matches nothing, and adding a second one is refused.
    await PasswordCode.updateOne(
      { userId: user._id, sentAt: { $lte: new Date(now - RESET_CODE.resendSeconds * 1000) }, sends: { $lt: MAX_SENDS } },
      {
        $set: { codeHash, sentAt: new Date(now), expiresAt: new Date(now + RESET_CODE.minutes * 60 * 1000), wrongTries: 0 },
        $inc: { sends: 1 },
        $setOnInsert: { dayEnds: new Date(now + DAY_MS) },
      },
      { upsert: true },
    );
  } catch (error) {
    if (isDuplicate(error, 'userId')) return;
    throw error;
  }
  try {
    await sendMail({ to: user.email, ...codeEmail(code) });
  } catch (error) {
    // They can ask again straight away.
    await PasswordCode.updateOne({ userId: user._id, codeHash }, { $set: { sentAt: new Date(0) }, $inc: { sends: -1 } });
    throw error;
  }
}

// Returns the matching reset. The answer is the same for a wrong code, an old one and an unknown email.
export async function checkResetCode({ email, code }) {
  const user = await User.findOne({ email });
  // Counted before checking, so guesses sent together cannot slip past the limit.
  const reset = user && (await PasswordCode.findOneAndUpdate(
    { userId: user._id, expiresAt: { $gt: new Date() }, wrongTries: { $lt: MAX_WRONG_TRIES } },
    { $inc: { wrongTries: 1 } },
  ));
  const matches = await verifyPassword(code, reset?.codeHash ?? (await noCodeHash));
  if (!reset || !matches) {
    throw new AppError(400, 'WRONG_CODE', 'That code is wrong or too old. Check the newest email, or ask for a new code');
  }
  await PasswordCode.updateOne({ _id: reset._id, codeHash: reset.codeHash }, { $inc: { wrongTries: -1 } });
  return reset;
}

// The code proves who owns the email. Everyone signed in to the account is signed out.
export async function resetPassword({ email, code, password }) {
  const { _id, codeHash } = await checkResetCode({ email, code });
  const passwordHash = await hashPassword(password);
  const used = await PasswordCode.findOneAndDelete({ _id, codeHash });
  const user = used && (await User.findByIdAndUpdate(used.userId, { passwordHash }, { returnDocument: 'after' }));
  if (!user) throw new AppError(400, 'WRONG_CODE', 'That code has been used. Ask for a new one');
  await Session.deleteMany({ userId: user._id });
  return startSession(user);
}
