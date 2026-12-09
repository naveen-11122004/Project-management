import { randomUUID } from 'node:crypto';
import type { Role, User, UserStatus } from '@prisma/client';
import { prisma } from '../src/config/prisma';

export interface UserFixture {
  user: User;
  password: string;
}

/**
 * Creates a real user row (with a bcrypt hash) so the test can obtain a token
 * through the public auth endpoint.
 */
export async function createUserFixture(options: {
  role: Role;
  status?: UserStatus;
  name?: string;
  email?: string;
  password?: string;
}): Promise<UserFixture> {
  const email = options.email ?? `user-${randomUUID().slice(0, 8)}@flowexec.test`;
  const password = options.password ?? `Pwd-${randomUUID()}`;

  const { hash } = await import('bcryptjs');
  const user = await prisma.user.create({
    data: {
      organizationId: 'org-001',
      employeeId: `EMP-${randomUUID().slice(0, 6)}`,
      name: options.name ?? `Test ${options.role}`,
      email,
      role: options.role,
      status: options.status ?? 'ACTIVE',
      avatarColor: '#0284c7',
      authProvider: 'PASSWORD',
      passwordHash: await hash(password, 4),
    },
  });

  return { user, password };
}

export async function resetDatabase(): Promise<void> {
  await prisma.activity.deleteMany();
  await prisma.workItem.deleteMany();
  await prisma.retrospectiveItem.deleteMany();
  await prisma.automationRule.deleteMany();
  await prisma.savedFilter.deleteMany();
  await prisma.todo.deleteMany();
  await prisma.fileRecord.deleteMany();
  await prisma.userPreference.deleteMany();
  await prisma.release.deleteMany();
  await prisma.sprint.deleteMany();
  await prisma.projectPiAllocation.deleteMany();
  await prisma.project.deleteMany();
  await prisma.programIncrement.deleteMany();
  await prisma.user.deleteMany();
}
