import { z } from 'zod';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Email is too long')
  .pipe(z.email('Enter a valid email address'));

export const signupSchema = z.strictObject({
  name: z.string().trim().min(2, 'Enter your name').max(60, 'Use 60 characters or fewer'),
  email,
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .max(128, 'Use 128 characters or fewer'),
});

export const loginSchema = z.strictObject({
  email,
  password: z.string().min(1, 'Enter your password').max(128, 'Use 128 characters or fewer'),
});

export const googleLoginSchema = z.strictObject({ credential: z.string().min(1).max(5000) });

// The first message for each field: { email: 'Enter a valid email address' }
export function fieldErrors(zodError) {
  const fields = {};
  for (const { path, message } of zodError.issues) fields[path.join('.')] ??= message;
  return fields;
}
