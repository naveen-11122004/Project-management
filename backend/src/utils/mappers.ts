import type { User } from '@prisma/client';
import type { UserResponse } from '../types/user';

// Same idea as the avatar palette the frontend store uses for new users.
const AVATAR_COLORS = [
  '#0284c7',
  '#7c3aed',
  '#db2777',
  '#ea580c',
  '#16a34a',
  '#0891b2',
  '#4f46e5',
  '#b45309',
] as const;

export function avatarColorFor(seed: string): string {
  let hash = 0;
  for (const char of seed.toLowerCase()) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }
  const index = Math.abs(hash) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index];
}

/**
 * Maps a Prisma user to the public DTO. `passwordHash` is never part of the
 * response and optional fields are omitted (rather than sent as null) so the
 * shape matches the optional properties of the frontend `User` type.
 */
export function toUserResponse(
  user: User,
  approvedModules?: string[] | unknown
): UserResponse {
  const response: UserResponse = {
    id: user.id,
    organizationId: user.organizationId,
    employeeId: user.employeeId,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    avatarColor: user.avatarColor,
    authProvider: user.authProvider,
    storageUsedBytes: user.storageUsedBytes,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };

  if (user.teamId) response.teamId = user.teamId;
  if (user.jobTitle) response.jobTitle = user.jobTitle;
  if (user.avatarUrl) response.avatarUrl = user.avatarUrl;
  if (user.ssoExternalId) response.ssoExternalId = user.ssoExternalId;
  if (user.lastActiveAt) response.lastActiveAt = user.lastActiveAt.toISOString();

  if (Array.isArray(approvedModules)) {
    response.approvedModules = approvedModules;
    response.hasModuleAccess = approvedModules.length > 0 || user.role === 'ADMIN';
  } else if (user.role === 'ADMIN') {
    response.approvedModules = ['PROJECT_MANAGEMENT'];
    response.hasModuleAccess = true;
  }

  return response;
}
