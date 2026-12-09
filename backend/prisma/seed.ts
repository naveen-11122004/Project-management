/**
 * Seeds the identities that can call the API.
 *
 * Credentials come from SEED_* environment variables (see .env.example) - the
 * defaults documented there mirror the existing frontend demo login
 * (src/data/mockData.ts demoCredentials). Nothing is hardcoded here.
 *
 * Run with: npm run db:seed
 */
import type { Role } from '@prisma/client';
import { prisma } from '../src/config/prisma';
import { adminUserService } from '../src/services/adminUser.service';

interface SeedAccount {
  emailEnv: string;
  passwordEnv: string;
  label: string;
  role: Role;
  employeeId: string;
  jobTitle: string;
}

const ACCOUNTS: SeedAccount[] = [
  {
    emailEnv: 'SEED_ADMIN_EMAIL',
    passwordEnv: 'SEED_ADMIN_PASSWORD',
    label: 'Administrator',
    role: 'ADMIN',
    employeeId: 'EMP0001',
    jobTitle: 'System Administrator',
  },
];

async function main(): Promise<void> {
  let seeded = 0;
  let skipped = 0;

  for (const account of ACCOUNTS) {
    const email = process.env[account.emailEnv];
    const password = process.env[account.passwordEnv];

    if (!email || !password) {
      console.log(`skip ${account.label}: ${account.emailEnv}/${account.passwordEnv} not set`);
      skipped += 1;
      continue;
    }

    try {
      await adminUserService.createWithPassword({
        name: account.label,
        email,
        employeeId: account.employeeId,
        jobTitle: account.jobTitle,
        role: account.role,
        password,
        status: 'ACTIVE',
      });
      console.log(`[SEED] Created ${account.role} (${email})`);
      seeded += 1;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('already exists')) {
        console.log(`[SEED] Skipping ${account.role} (${email}) - account already exists`);
        skipped += 1;
      } else {
        throw err;
      }
    }
  }

  console.log(`seed complete: ${seeded} created, ${skipped} skipped`);
}

main()
  .catch((error) => {
    console.error('seed failed', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
