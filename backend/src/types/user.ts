import type { AuthProvider, Role, UserStatus } from '@prisma/client';

/**
 * DTO returned by the Admin API. Mirrors `User` in src/types/index.ts and
 * deliberately excludes `passwordHash` and any other internal field.
 */
export interface UserResponse {
  id: string;
  organizationId: string;
  employeeId: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  avatarColor: string;
  authProvider: AuthProvider;
  storageUsedBytes: number;
  createdAt: string;
  updatedAt: string;
  teamId?: string;
  jobTitle?: string;
  avatarUrl?: string;
  ssoExternalId?: string;
  lastActiveAt?: string;
  approvedModules?: string[];
  hasModuleAccess?: boolean;
}

export interface CreateUserInput {
  name: string;
  email: string;
  employeeId: string;
  role: Role;
  teamId?: string | null;
  jobTitle?: string | null;
  organizationId?: string | null;
}

export interface UpdateUserInput {
  name: string;
  email: string;
  employeeId: string;
  role?: Role;
  teamId?: string | null;
  jobTitle?: string | null;
}

export interface ListUsersQuery {
  q?: string;
  role?: Role;
  status?: UserStatus;
  page?: number;
  limit?: number;
}
