import dotenv from 'dotenv';
import { z } from 'zod';

const conf = dotenv.config();
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { expand } = require('dotenv-expand');
  expand(conf);
} catch {
  // dotenv-expand optional fallback
}

// Fallback: If DATABASE_URL is not set directly, build it from separate DB_* variables
if (!process.env.DATABASE_URL && process.env.DB_HOST) {
  const user = encodeURIComponent(process.env.DB_USER || 'postgres');
  const pass = process.env.DB_PASSWORD ? encodeURIComponent(process.env.DB_PASSWORD) : '';
  const host = process.env.DB_HOST || 'localhost';
  const port = process.env.DB_PORT || '5432';
  const name = process.env.DB_NAME || 'flowexec_node';
  const auth = pass ? `${user}:${pass}` : user;
  process.env.DATABASE_URL = `postgresql://${auth}@${host}:${port}/${name}`;
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('8h'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:5174,http://localhost:5185,http://localhost:5175'),
  DEFAULT_ORGANIZATION_ID: z.string().min(1).default('org-001'),
  ENTRA_TENANT_ID: z.string().default('19096956-9d26-4f1d-bd2f-1ebef9b9fd7b'),
  ENTRA_CLIENT_ID: z.string().default('7ed9cac1-42a3-4f2c-a8da-b0d40ce355f9'),
  ENTRA_API_CLIENT_ID: z.string().default('7ed9cac1-42a3-4f2c-a8da-b0d40ce355f9'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${details}`);
}

export const env = parsed.data;

export const corsOrigins: (string | RegExp)[] = env.CORS_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);
