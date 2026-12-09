import { prisma } from '../config/prisma';
import type { AccessRequest, AccessRequestStatus, UserModuleAccess } from '@prisma/client';

export interface CreateAccessRequestInput {
  userId: string;
  moduleKey: string;
  reason?: string;
}

export interface ListAccessRequestsQuery {
  status?: AccessRequestStatus;
  moduleKey?: string;
  page?: number;
  limit?: number;
}

export const accessRequestRepository = {
  async create(data: CreateAccessRequestInput) {
    return prisma.accessRequest.create({
      data: {
        userId: data.userId,
        moduleKey: data.moduleKey,
        reason: data.reason?.trim() || null,
        status: 'PENDING',
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            employeeId: true,
            avatarColor: true,
            role: true,
            status: true,
          },
        },
      },
    });
  },

  async findById(id: string) {
    return prisma.accessRequest.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            employeeId: true,
            avatarColor: true,
            role: true,
            status: true,
          },
        },
      },
    });
  },

  async findPendingByUserAndModule(userId: string, moduleKey: string): Promise<AccessRequest | null> {
    return prisma.accessRequest.findFirst({
      where: {
        userId,
        moduleKey,
        status: 'PENDING',
      },
    });
  },

  async findByUserId(userId: string) {
    return prisma.accessRequest.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  },

  async findUserApprovedModules(userId: string): Promise<string[]> {
    const records = await prisma.userModuleAccess.findMany({
      where: { userId },
      select: { moduleKey: true },
    });
    return records.map((r) => r.moduleKey);
  },

  async hasModuleAccess(userId: string, moduleKey: string): Promise<boolean> {
    const record = await prisma.userModuleAccess.findUnique({
      where: {
        userId_moduleKey: {
          userId,
          moduleKey,
        },
      },
    });
    return !!record;
  },

  async listAll(query: ListAccessRequestsQuery = {}) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 50));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.moduleKey) where.moduleKey = query.moduleKey;

    const [total, requests] = await Promise.all([
      prisma.accessRequest.count({ where }),
      prisma.accessRequest.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              employeeId: true,
              avatarColor: true,
              role: true,
              status: true,
            },
          },
        },
      }),
    ]);

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      requests,
    };
  },

  async updateStatus(
    id: string,
    data: {
      status: AccessRequestStatus;
      reviewedBy: string;
      reviewedAt: Date;
      rejectionReason?: string | null;
    }
  ) {
    return prisma.accessRequest.update({
      where: { id },
      data: {
        status: data.status,
        reviewedBy: data.reviewedBy,
        reviewedAt: data.reviewedAt,
        rejectionReason: data.rejectionReason || null,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            employeeId: true,
            avatarColor: true,
            role: true,
            status: true,
          },
        },
      },
    });
  },

  async grantModuleAccess(data: {
    userId: string;
    moduleKey: string;
    grantedBy: string;
  }): Promise<UserModuleAccess> {
    return prisma.userModuleAccess.upsert({
      where: {
        userId_moduleKey: {
          userId: data.userId,
          moduleKey: data.moduleKey,
        },
      },
      create: {
        userId: data.userId,
        moduleKey: data.moduleKey,
        grantedBy: data.grantedBy,
        grantedAt: new Date(),
      },
      update: {
        grantedBy: data.grantedBy,
        grantedAt: new Date(),
      },
    });
  },
};

