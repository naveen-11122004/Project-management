import 'dotenv/config';
import { execSync } from 'node:child_process';

/**
 * Runs Prisma migrations against the dedicated test database once per test
 * run, so `npm test` works from a fresh environment.
 */
export default function globalSetup(): void {
  const databaseUrl = process.env.DATABASE_URL_TEST ?? process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL_TEST (or DATABASE_URL) must be set to run the tests');
  }

  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
}
