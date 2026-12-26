import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    // An account has a password, a Google link, or both.
    passwordHash: { type: String, select: false },
    googleId: { type: String },
  },
  { timestamps: true },
);

userSchema.index(
  { googleId: 1 },
  { unique: true, partialFilterExpression: { googleId: { $exists: true } } },
);

export const User = mongoose.model('User', userSchema);
