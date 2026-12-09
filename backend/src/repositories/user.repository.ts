import type { Prisma, Role, User, UserStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { ListUsersQuery } from '../types/user';

export interface PaginatedUsers {
  items: User[];
  total: number;
}

function buildWhere(query: ListUsersQuery): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = {};

  if (query.role) where.role = query.role;
  if (query.status) where.status = query.status;
  if (query.q) {
    const contains = query.q;
    where.OR = [
      { name: { contains, mode: 'insensitive' } },
      { email: { contains, mode: 'insensitive' } },
      { employeeId: { contains, mode: 'insensitive' } },
      { jobTitle: { contains, mode: 'insensitive' } },
    ];
  }

  return where;
}

/**
 * All SQL/Prisma access for users. Controllers and services never talk to
 * Prisma directly, and Prisma records never leave this layer un-mapped.
 */
export const userRepository = {
  findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  },

  findByIdentifier(identifier: string): Promise<User | null> {
    const trimmed = identifier.trim();
    return prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: trimmed, mode: 'insensitive' } },
          { employeeId: { equals: trimmed, mode: 'insensitive' } },
          { name: { equals: trimmed, mode: 'insensitive' } },
        ],
      },
    });
  },

  findByEmail(email: string, organizationId?: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: {
        email: { equals: email, mode: 'insensitive' },
        ...(organizationId ? { organizationId } : {}),
      },
    });
  },

  findByMicrosoftIdentity(tenantId: string, ssoExternalId: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: {
        microsoftTenantId: tenantId,
        ssoExternalId,
      },
    });
  },

  async emailExists(email: string, organizationId: string, excludeUserId?: string): Promise<boolean> {
    const count = await prisma.user.count({
      where: {
        email: { equals: email, mode: 'insensitive' },
        organizationId,
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
    });
    return count > 0;
  },

  async list(query: ListUsersQuery): Promise<PaginatedUsers> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where = buildWhere(query);

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return { items, total };
  },

  create(data: Prisma.UserCreateInput): Promise<User> {
    return prisma.user.create({ data });
  },

  update(id: string, data: Prisma.UserUpdateInput): Promise<User> {
    return prisma.user.update({ where: { id }, data });
  },

  remove(id: string): Promise<User> {
    return prisma.user.delete({ where: { id } });
  },

  async countActiveAdmins(): Promise<number> {
    return prisma.user.count({ where: { role: 'ADMIN', status: 'ACTIVE' } });
  },

  async findAdmins(): Promise<User[]> {
    return prisma.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' } });
  },
};

export type { Role, UserStatus };
