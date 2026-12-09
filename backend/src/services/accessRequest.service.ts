import { accessRequestRepository, type ListAccessRequestsQuery } from '../repositories/accessRequest.repository';
import { userRepository } from '../repositories/user.repository';
import { recordActivity } from './activity.service';
import { ApiError } from '../utils/apiError';
import type { Role } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface AvailableModule {
  key: string;
  name: string;
  description: string;
  icon: string;
  defaultPath: string;
}

export const AVAILABLE_MODULES: AvailableModule[] = [
  {
    key: 'PROJECT_MANAGEMENT',
    name: 'Project Management',
    description: 'Collaborate on sprint iterations, track backlog velocity, and execute tasks on Kanban boards.',
    icon: 'FolderKanban',
    defaultPath: '/pm',
  },
  {
    key: 'SOFTWARE',
    name: 'Software Module',
    description: 'Agile sprints, code repositories, bugs tracking, and release management.',
    icon: 'Layers',
    defaultPath: '/pm',
  },
  {
    key: 'HARDWARE',
    name: 'Hardware Module',
    description: 'Asset tracking, hardware inventory, and infrastructure maintenance.',
    icon: 'Shield',
    defaultPath: '/pm',
  },
];

export const accessRequestService = {
  getAvailableModules(): AvailableModule[] {
    return AVAILABLE_MODULES;
  },

  async getMyRequests(userId: string) {
    return accessRequestRepository.findByUserId(userId);
  },

  async getMyApprovedModules(userId: string, role: Role): Promise<string[]> {
    if (role === 'ADMIN') {
      return AVAILABLE_MODULES.map((m) => m.key);
    }
    return accessRequestRepository.findUserApprovedModules(userId);
  },

  async createRequest(userId: string, moduleKey: string, reason?: string) {
    const supported = AVAILABLE_MODULES.some((m) => m.key === moduleKey);
    if (!supported) {
      throw ApiError.badRequest(`Unknown module key: ${moduleKey}`);
    }

    const user = await userRepository.findById(userId);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    // Check if user already has approved module access
    if (user.role === 'ADMIN') {
      throw ApiError.badRequest('Administrators already have full workspace access.');
    }
    const alreadyApproved = await accessRequestRepository.hasModuleAccess(userId, moduleKey);
    if (alreadyApproved) {
      throw ApiError.badRequest('You already have approved access to this workspace module.');
    }

    // Check for duplicate pending requests
    const existingPending = await accessRequestRepository.findPendingByUserAndModule(userId, moduleKey);
    if (existingPending) {
      throw ApiError.conflict('You already have a pending access request for this module.');
    }

    const request = await accessRequestRepository.create({
      userId,
      moduleKey,
      reason,
    });

    recordActivity(
      {
        id: user.id,
        email: user.email,
        organizationId: user.organizationId,
        role: user.role,
        status: user.status,
      },
      {
        action: `submitted an access request for module [${moduleKey}]`,
        entityType: 'ACCESS_REQUEST',
        entityId: request.id,
        entityTitle: `${user.name} - ${moduleKey}`,
        metadata: {
          moduleKey,
          ...(reason ? { reason } : {}),
        },
      }
    );

    return request;
  },

  async cancelRequest(requestId: string, userId: string) {
    const request = await accessRequestRepository.findById(requestId);
    if (!request) {
      throw ApiError.notFound('Access request not found');
    }

    if (request.userId !== userId) {
      throw ApiError.forbidden('You can only cancel your own access requests.');
    }

    if (request.status !== 'PENDING') {
      throw ApiError.badRequest(`Cannot cancel request with status ${request.status}. Only PENDING requests can be cancelled.`);
    }

    const updated = await accessRequestRepository.updateStatus(requestId, {
      status: 'CANCELLED',
      reviewedBy: userId,
      reviewedAt: new Date(),
    });

    return updated;
  },

  async listAllRequests(query: ListAccessRequestsQuery) {
    return accessRequestRepository.listAll(query);
  },

  async approveRequest(requestId: string, adminUser: { id: string; email: string; organizationId: string; role: Role; status: any; name?: string }) {
    if (adminUser.role !== 'ADMIN') {
      throw ApiError.forbidden('Only administrators can approve access requests.');
    }

    const request = await accessRequestRepository.findById(requestId);
    if (!request) {
      throw ApiError.notFound('Access request not found');
    }

    if (request.status !== 'PENDING') {
      throw ApiError.badRequest(`Request has already been processed with status ${request.status}.`);
    }

    // 1. Grant module access in database
    await accessRequestRepository.grantModuleAccess({
      userId: request.userId,
      moduleKey: request.moduleKey,
      grantedBy: adminUser.id,
    });

    // 2. Update request status
    const updatedRequest = await accessRequestRepository.updateStatus(requestId, {
      status: 'APPROVED',
      reviewedBy: adminUser.id,
      reviewedAt: new Date(),
    });

    // 3. If target user was INVITATION_PENDING, activate them to ACTIVE status
    const targetUser = await userRepository.findById(request.userId);
    if (targetUser && targetUser.status === 'INVITATION_PENDING') {
      await userRepository.update(targetUser.id, {
        status: 'ACTIVE',
        jobTitle: targetUser.jobTitle === 'Pending Role Assignment' || targetUser.jobTitle === 'Access Pending'
          ? 'Team Member'
          : targetUser.jobTitle,
      });
    }

    // 3.5 If approved module is PROJECT_MANAGEMENT, enroll user in active projects
    if (request.moduleKey === 'PROJECT_MANAGEMENT') {
      try {
        const orgProjects = await prisma.project.findMany({
          where: { organizationId: targetUser?.organizationId || 'org-001' },
          select: { id: true },
        });
        for (const proj of orgProjects) {
          await prisma.projectMembership.upsert({
            where: {
              projectId_userId: {
                projectId: proj.id,
                userId: request.userId,
              },
            },
            create: {
              projectId: proj.id,
              userId: request.userId,
              role: 'MEMBER',
            },
            update: {},
          });
        }
      } catch (err) {
        console.warn('[accessRequest] Auto-assigning project memberships error:', err);
      }
    }

    // 4. Record audit log
    recordActivity(
      adminUser,
      {
        action: `approved access request for ${request.user.name} (${request.moduleKey})`,
        entityType: 'ACCESS_REQUEST',
        entityId: request.id,
        entityTitle: `${request.user.name} - ${request.moduleKey}`,
        metadata: {
          requestId: request.id,
          targetUserId: request.userId,
          moduleKey: request.moduleKey,
          approvedBy: adminUser.id,
        },
      }
    );

    const approvedModules = await accessRequestRepository.findUserApprovedModules(request.userId);

    return {
      request: updatedRequest,
      approvedModules,
    };
  },

  async rejectRequest(
    requestId: string,
    adminUser: { id: string; email: string; organizationId: string; role: Role; status: any; name?: string },
    rejectionReason?: string
  ) {
    if (adminUser.role !== 'ADMIN') {
      throw ApiError.forbidden('Only administrators can reject access requests.');
    }

    const request = await accessRequestRepository.findById(requestId);
    if (!request) {
      throw ApiError.notFound('Access request not found');
    }

    if (request.status !== 'PENDING') {
      throw ApiError.badRequest(`Request has already been processed with status ${request.status}.`);
    }

    const updatedRequest = await accessRequestRepository.updateStatus(requestId, {
      status: 'REJECTED',
      reviewedBy: adminUser.id,
      reviewedAt: new Date(),
      rejectionReason: rejectionReason?.trim() || 'Request declined by administrator.',
    });

    recordActivity(
      adminUser,
      {
        action: `rejected access request for ${request.user.name} (${request.moduleKey})`,
        entityType: 'ACCESS_REQUEST',
        entityId: request.id,
        entityTitle: `${request.user.name} - ${request.moduleKey}`,
        metadata: {
          requestId: request.id,
          targetUserId: request.userId,
          moduleKey: request.moduleKey,
          rejectionReason: rejectionReason?.trim() || 'Request declined by administrator.',
        },
      }
    );

    return updatedRequest;
  },
};
