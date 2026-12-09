import { type Prisma, type Project, type ProjectStatus } from '@prisma/client';
import { prisma } from '../config/prisma';

export type ProjectMemberRole =
  | 'PROJECT_MANAGER'
  | 'ASSISTANT_PROJECT_MANAGER'
  | 'CONTRIBUTOR'
  | 'VIEWER'
  | 'MEMBER'
  | 'DESIGNER';

export interface ListProjectsFilters {
  q?: string;
  status?: ProjectStatus;
  category?: string;
  piId?: string;
  projectManagerId?: string;
  organizationId?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedProjects {
  items: Project[];
  total: number;
}

function buildWhere(filters: ListProjectsFilters): Prisma.ProjectWhereInput {
  const where: Prisma.ProjectWhereInput = {};

  if (filters.organizationId) where.organizationId = filters.organizationId;
  if (filters.status) where.status = filters.status;
  if (filters.category) where.category = filters.category;
  if (filters.piId) where.piId = filters.piId;
  if (filters.projectManagerId) where.projectManagerId = filters.projectManagerId;

  if (filters.q) {
    const search = filters.q;
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { key: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
      { category: { contains: search, mode: 'insensitive' } },
    ];
  }

  return where;
}

export const projectRepository = {
  findById(id: string): Promise<Project | null> {
    return prisma.project.findUnique({
      where: { id },
      include: {
        memberships: true,
        pi: true,
        piAllocations: { orderBy: { updatedAt: 'desc' } },
      },
    });
  },

  findByKey(key: string, organizationId?: string): Promise<Project | null> {
    return prisma.project.findFirst({
      where: {
        key: { equals: key, mode: 'insensitive' },
        ...(organizationId ? { organizationId } : {}),
      },
    });
  },

  async create(data: Prisma.ProjectCreateInput): Promise<Project> {
    return prisma.project.create({
      data,
      include: {
        memberships: true,
        pi: true,
        piAllocations: { orderBy: { updatedAt: 'desc' } },
      },
    });
  },

  async update(id: string, data: Prisma.ProjectUpdateInput): Promise<Project> {
    return prisma.project.update({
      where: { id },
      data,
      include: {
        memberships: true,
        pi: true,
        piAllocations: { orderBy: { updatedAt: 'desc' } },
      },
    });
  },

  async delete(id: string): Promise<Project> {
    return prisma.project.delete({
      where: { id },
    });
  },

  async findMany(filters: ListProjectsFilters): Promise<PaginatedProjects> {
    const where = buildWhere(filters);
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 50));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      prisma.project.findMany({
        where,
        include: {
          memberships: true,
          pi: true,
          piAllocations: { orderBy: { updatedAt: 'desc' } },
        },
        orderBy: { updatedAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.project.count({ where }),
    ]);

    return { items, total };
  },

  async addMember(projectId: string, userId: string, role: ProjectMemberRole | string = 'MEMBER') {
    const memberRole = (role as any) || 'MEMBER';
    return prisma.projectMembership.upsert({
      where: {
        projectId_userId: { projectId, userId },
      },
      create: {
        projectId,
        userId,
        role: memberRole,
      },
      update: {
        role: memberRole,
      },
    });
  },

  async removeMember(projectId: string, userId: string) {
    return prisma.projectMembership.deleteMany({
      where: {
        projectId,
        userId,
      },
    });
  },

  async listMembers(projectId: string) {
    return prisma.projectMembership.findMany({
      where: { projectId },
      orderBy: { assignedAt: 'asc' },
    });
  },

  count(): Promise<number> {
    return prisma.project.count();
  },
};
