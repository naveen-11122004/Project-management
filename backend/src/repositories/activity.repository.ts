import type { Activity, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

/**
 * Audit trail access. `userId` is the actor and is stored as a plain value so
 * audit rows survive user deletion.
 */
export const activityRepository = {
  create(data: Prisma.ActivityCreateInput): Promise<Activity> {
    return prisma.activity.create({ data });
  },

  findRecent(limit = 100): Promise<Activity[]> {
    return prisma.activity.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  },
};
