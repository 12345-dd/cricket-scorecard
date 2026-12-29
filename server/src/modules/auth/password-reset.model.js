import mongoose from 'mongoose';

const passwordResetSchema = new mongoose.Schema(
  {
    // One at a time, so only the newest link works.
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User', unique: true },
    tokenHash: { type: String, required: true, unique: true },
    sentAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
);

export const PasswordReset = mongoose.model('PasswordReset', passwordResetSchema);
