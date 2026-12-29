import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const optionalText = z
  .string()
  .trim()
  .transform((value) => value || undefined)
  .optional();
const isLocal = (url) => ['localhost', '127.0.0.1'].includes(new URL(url).hostname);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must be a MongoDB URI').optional(),
    GOOGLE_CLIENT_ID: optionalText,
    // Where people open the app. Links in emails start with it.
    APP_URL: z.url({ protocol: /^https?$/, error: 'must be a web address, such as https://example.com' }).transform((url) => new URL(url).origin).optional(),
    SMTP_URL: optionalText.refine((url) => !url || /^smtps?:\/\//.test(url), 'must start with smtp:// or smtps://'),
    MAIL_FROM: optionalText,
    // How many proxies the host puts in front of the app.
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).optional(),
    JWT_SECRET: z.string().min(32, 'must be at least 32 characters').optional(),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.MONGODB_URI, {
    path: ['MONGODB_URI'],
    message: 'is required in production',
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.JWT_SECRET, {
    path: ['JWT_SECRET'],
    message: 'is required in production',
  })
  .refine((env) => !env.SMTP_URL || env.MAIL_FROM, { path: ['MAIL_FROM'], message: 'is required with SMTP_URL' })
  .refine((env) => env.NODE_ENV !== 'production' || !env.SMTP_URL || (env.APP_URL && (env.APP_URL.startsWith('https:') || isLocal(env.APP_URL))), {
    path: ['APP_URL'],
    message: 'is required with SMTP_URL, and must start with https://',
  })
  .transform((env) => ({
    ...env,
    APP_URL: env.APP_URL ?? 'http://localhost:5180',
    TRUST_PROXY: env.TRUST_PROXY ?? (env.NODE_ENV === 'production' ? 1 : 0),
    MONGODB_URI: env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/cricket_scorecard',
    JWT_SECRET: env.JWT_SECRET ?? 'development-only-secret-do-not-deploy',
  }));

export function parseEnv(source) {
  // A field left empty in .env counts as not set.
  const filled = Object.fromEntries(Object.entries(source).filter(([, value]) => value?.trim() !== ''));
  const result = envSchema.safeParse(filled);
  if (!result.success) {
    const details = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment: ${details}`);
  }
  return result.data;
}

export function loadEnv() {
  const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  return parseEnv(process.env);
}
