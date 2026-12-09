import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { userRepository } from '../repositories/user.repository';
import { ApiError } from '../utils/apiError';
import { avatarColorFor, toUserResponse } from '../utils/mappers';
import { recordActivity } from './activity.service';
import type { AuthenticatedUser } from '../types/express';
import type {
  CreateUserInput,
  ListUsersQuery,
  UpdateUserInput,
  UserResponse,
} from '../types/user';
import type { PaginationMeta } from '../types/api';
import type { UserStatus } from '@prisma/client';

const INVITATION_PASSWORD_PLACEHOLDER = null;
const BCRYPT_ROUNDS = 10;

export interface UserPage {
  items: UserResponse[];
  meta: PaginationMeta;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function notFound(id: string): ApiError {
  return ApiError.notFound(`User ${id} was not found`);
}

/**
 * User Administration use cases for the Admin console.
 * Authorization is enforced upstream by `authenticate` + `requireAdmin`; this
 * layer owns the business rules (uniqueness, invitation lifecycle,
 * self-protection, last-administrator protection) and the audit trail.
 */
export const adminUserService = {
  async list(query: ListUsersQuery): Promise<UserPage> {
    const { items, total } = await userRepository.list(query);
    return {
      items: items.map(toUserResponse),
      meta: {
        total,
        page: query.page ?? 1,
        limit: query.limit ?? 20,
      },
    };
  },

  async get(id: string): Promise<UserResponse> {
    const user = await userRepository.findById(id);
    if (!user) throw notFound(id);
    return toUserResponse(user);
  },

  async create(input: CreateUserInput, actor: AuthenticatedUser): Promise<UserResponse> {
    const organizationId =
      input.organizationId && input.organizationId.length > 0
        ? input.organizationId
        : actor.organizationId || env.DEFAULT_ORGANIZATION_ID;

    const email = normalizeEmail(input.email);

    if (await userRepository.emailExists(email, organizationId)) {
      throw ApiError.conflict(`A user with email ${email} already exists in this organization`);
    }

    const user = await userRepository.create({
      organizationId,
      employeeId: input.employeeId.trim(),
      name: input.name.trim(),
      email,
      role: input.role,
      status: 'INVITATION_PENDING',
      avatarColor: avatarColorFor(email),
      authProvider: 'PASSWORD',
      passwordHash: INVITATION_PASSWORD_PLACEHOLDER,
      ...(input.teamId ? { teamId: input.teamId.trim() } : {}),
      ...(input.jobTitle ? { jobTitle: input.jobTitle.trim() } : {}),
    });

    recordActivity(actor, {
      action: 'created user account',
      entityType: 'USER',
      entityId: user.id,
      entityTitle: user.name,
      metadata: { email: user.email, role: user.role },
    });

    return toUserResponse(user);
  },

  async update(id: string, input: UpdateUserInput, actor: AuthenticatedUser): Promise<UserResponse> {
    const existing = await userRepository.findById(id);
    if (!existing) throw notFound(id);

    const email = normalizeEmail(input.email);
    if (await userRepository.emailExists(email, existing.organizationId, id)) {
      throw ApiError.conflict(`A user with email ${email} already exists in this organization`);
    }

    const user = await userRepository.update(id, {
      name: input.name.trim(),
      email,
      employeeId: input.employeeId.trim(),
      ...(input.role ? { role: input.role } : {}),
      teamId: input.teamId ? input.teamId.trim() : null,
      jobTitle: input.jobTitle ? input.jobTitle.trim() : null,
      avatarColor: avatarColorFor(email),
    });

    recordActivity(actor, {
      action: 'updated user account',
      entityType: 'USER',
      entityId: user.id,
      entityTitle: user.name,
      metadata: { email: user.email },
    });

    return toUserResponse(user);
  },

  async updateStatus(id: string, status: UserStatus, actor: AuthenticatedUser): Promise<UserResponse> {
    const existing = await userRepository.findById(id);
    if (!existing) throw notFound(id);

    if (status === 'INACTIVE' && existing.email.toLowerCase() === actor.email.toLowerCase()) {
      throw ApiError.conflict('You cannot deactivate your own account');
    }

    if (status === 'INVITATION_PENDING' && existing.status === 'ACTIVE') {
      throw ApiError.conflict('An active user cannot be moved back to invitation pending');
    }

    const user = await userRepository.update(id, { status });

    recordActivity(actor, {
      action:
        status === 'ACTIVE'
          ? 'activated user account'
          : status === 'INACTIVE'
            ? 'deactivated user account'
            : 'changed user account status',
      entityType: 'USER',
      entityId: user.id,
      entityTitle: user.name,
      metadata: { status: user.status },
    });

    return toUserResponse(user);
  },

  async resendInvitation(id: string, actor: AuthenticatedUser): Promise<UserResponse> {
    const user = await userRepository.findById(id);
    if (!user) throw notFound(id);

    if (user.status !== 'INVITATION_PENDING') {
      throw ApiError.conflict('An invitation can only be resent while the user is invitation pending');
    }

    recordActivity(actor, {
      action: 'resent invitation to',
      entityType: 'USER',
      entityId: user.id,
      entityTitle: user.name,
      metadata: { email: user.email },
    });

    return toUserResponse(user);
  },

  async remove(id: string, actor: AuthenticatedUser): Promise<void> {
    const user = await userRepository.findById(id);
    if (!user) throw notFound(id);

    const isActiveAdmin = user.role === 'ADMIN' && user.status === 'ACTIVE';
    if (isActiveAdmin && (await userRepository.countActiveAdmins()) <= 1) {
      throw ApiError.conflict('The last active administrator cannot be removed');
    }

    await userRepository.remove(id);

    recordActivity(actor, {
      action: 'deleted user account',
      entityType: 'USER',
      entityId: user.id,
      entityTitle: user.name,
      metadata: { email: user.email },
    });
  },

  /**
   * Creates an ACTIVE account with a password hash. Used by the seed script
   * (and tests) to provision the identities that can call the API.
   */
  async createWithPassword(
    input: CreateUserInput & { password: string; status?: UserStatus },
    actorEmail = 'system',
  ): Promise<UserResponse> {
    const organizationId = input.organizationId || env.DEFAULT_ORGANIZATION_ID;
    const email = normalizeEmail(input.email);

    if (await userRepository.emailExists(email, organizationId)) {
      throw ApiError.conflict(`A user with email ${email} already exists in this organization`);
    }

    const user = await userRepository.create({
      organizationId,
      employeeId: input.employeeId.trim(),
      name: input.name.trim(),
      email,
      role: input.role,
      status: input.status ?? 'ACTIVE',
      avatarColor: avatarColorFor(email),
      authProvider: 'PASSWORD',
      passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
      ...(input.teamId ? { teamId: input.teamId.trim() } : {}),
      ...(input.jobTitle ? { jobTitle: input.jobTitle.trim() } : {}),
    });

    return toUserResponse(user);
  },
};
