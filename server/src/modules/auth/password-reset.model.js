import mongoose from 'mongoose';

const passwordCodeSchema = new mongoose.Schema({
  // One each, so only the newest code works.
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User', unique: true },
  codeHash: { type: String, required: true },
  sentAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  wrongTries: { type: Number, required: true },
  // Codes sent since the first one. Kept for a day, so new codes do not give endless guesses.
  sends: { type: Number, required: true },
  dayEnds: { type: Date, required: true, expires: 0 },
});

export const PasswordCode = mongoose.model('PasswordCode', passwordCodeSchema);
