import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { userRepository } from '../repositories/user.repository';
import { accessRequestRepository } from '../repositories/accessRequest.repository';
import { accessRequestService } from './accessRequest.service';
import { ApiError } from '../utils/apiError';
import { avatarColorFor, toUserResponse } from '../utils/mappers';
import type { UserResponse } from '../types/user';
import { entraTokenVerifier } from './entraTokenVerifier';
import { recordActivity } from './activity.service';
import { notificationService } from './notification.service';

export interface IssuedToken {
  token: string;
  user: UserResponse;
}

/**
 * Exchanges an existing account (email + password) or verified Microsoft Entra ID token for a bearer token.
 */
export const authService = {
  async issueToken(identifier: string, password: string): Promise<IssuedToken> {
    const trimmed = identifier.trim();
    const user = await userRepository.findByIdentifier(trimmed);

    // Same message for every failure so the endpoint cannot be used to probe
    // which emails exist.
    if (!user || !user.passwordHash) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    if (user.status !== 'ACTIVE') {
      throw ApiError.unauthorized('This account is not active');
    }

    if (user.role !== 'ADMIN') {
      throw ApiError.forbidden('Password login is restricted to Administrators only. Please sign in via Microsoft Entra ID.');
    }

    const approvedModules = await accessRequestService.getMyApprovedModules(user.id, user.role);

    const token = jwt.sign({ sub: user.id, email: user.email, role: user.role }, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN,
    } as jwt.SignOptions);

    return { token, user: toUserResponse(user, approvedModules) };
  },

  async adminLogin(identifier: string, password: string): Promise<IssuedToken> {
    const result = await this.issueToken(identifier, password);

    if (result.user.role !== 'ADMIN') {
      throw ApiError.forbidden(
        'Access denied: Username and password login is restricted exclusively to Administrators. Employees must sign in with Microsoft Entra ID.'
      );
    }

    recordActivity(
      {
        id: result.user.id,
        email: result.user.email,
        organizationId: result.user.organizationId,
        role: result.user.role,
        status: result.user.status,
      },
      {
        action: 'signed in via administrator portal',
        entityType: 'USER',
        entityId: result.user.id,
        entityTitle: result.user.name,
      }
    );

    return result;
  },

  async logout(userId: string): Promise<void> {
    const user = await userRepository.findById(userId);
    if (user) {
      recordActivity(
        {
          id: user.id,
          email: user.email,
          organizationId: user.organizationId,
          role: user.role,
          status: user.status,
        },
        {
          action: 'signed out of session',
          entityType: 'USER',
          entityId: user.id,
          entityTitle: user.name,
        }
      );
    }
  },

  async authenticateWithMicrosoft(bearerOrToken: string): Promise<IssuedToken> {
    const rawToken = bearerOrToken.startsWith('Bearer ')
      ? bearerOrToken.slice('Bearer '.length).trim()
      : bearerOrToken.trim();

    // 1. Verify Microsoft Entra ID access token against JWKS keys
    const claims = await entraTokenVerifier.verifyAccessToken(rawToken);

    // 2. Look up user by linked Microsoft identity (tid + oid)
    let user = await userRepository.findByMicrosoftIdentity(claims.tid, claims.oid);

    if (!user) {
      // 3. User not yet linked: match by verified email or UPN in PostgreSQL
      user = await userRepository.findByEmail(claims.email);
    }

    let isNewEmployee = false;

    // 4. Automatic first-time employee onboarding for verified tenant accounts
    if (!user) {
      isNewEmployee = true;
      const employeeNumber = Math.floor(1000 + Math.random() * 9000);
      const employeeId = `EMP-${employeeNumber}`;

      try {
        user = await userRepository.create({
          organizationId: env.DEFAULT_ORGANIZATION_ID,
          employeeId,
          name: claims.name || claims.email.split('@')[0],
          email: claims.email,
          role: 'MEMBER',
          status: 'INVITATION_PENDING',
          jobTitle: 'Pending Role Assignment',
          avatarColor: avatarColorFor(claims.email),
          authProvider: 'MICROSOFT',
          microsoftTenantId: claims.tid,
          ssoExternalId: claims.oid,
          lastActiveAt: new Date(),
        });

        // Automatically create pending Access Request in PostgreSQL so it appears in Admin Access Requests
        try {
          await accessRequestRepository.create({
            userId: user.id,
            moduleKey: 'PROJECT_MANAGEMENT',
            reason: 'First-time Microsoft Entra ID employee onboarding. Access approval requested.',
          });
        } catch {
          // If already created concurrently, continue
        }

        // Record audit activity and notification for administrator review
        recordActivity(
          {
            id: user.id,
            email: user.email,
            organizationId: user.organizationId,
            role: user.role,
            status: user.status,
          },
          {
            action: 'registered via Microsoft Entra ID (pending admin approval)',
            entityType: 'USER_REGISTRATION',
            entityId: user.id,
            entityTitle: `New Employee Registration: ${user.name}`,
            metadata: {
              microsoftTenantId: claims.tid,
              microsoftObjectId: claims.oid,
              employeeId: user.employeeId,
              email: user.email,
              status: user.status,
            },
          }
        );

        notificationService
          .notifyAdmins({
            title: 'New Member Registered',
            message: `New teammate ${user.name} (${user.email}) registered via Microsoft Entra ID. Access approval requested.`,
            type: 'USER_REGISTRATION',
            link: '/admin/access-requests',
            metadata: {
              userId: user.id,
              name: user.name,
              email: user.email,
              employeeId: user.employeeId,
              authProvider: 'MICROSOFT',
              timestamp: new Date().toISOString(),
            },
          })
          .catch((err) => console.error('[auth] failed to notify admins of new member', err));
      } catch (err: unknown) {
        user =
          (await userRepository.findByMicrosoftIdentity(claims.tid, claims.oid)) ||
          (await userRepository.findByEmail(claims.email));
        if (!user) {
          throw err;
        }
      }
    } else {
      if (user.status === 'INACTIVE') {
        throw ApiError.forbidden('This account has been deactivated. Please contact an administrator.');
      }

      if (!isNewEmployee) {
        user = await userRepository.update(user.id, {
          microsoftTenantId: claims.tid,
          ssoExternalId: claims.oid,
          authProvider: 'MICROSOFT',
          lastActiveAt: new Date(),
        });
      }
    }

    // 4b. Ensure all non-admin employees have a pending access request in PostgreSQL if not already granted
    if (user.role !== 'ADMIN') {
      const hasAccess = await accessRequestRepository.hasModuleAccess(user.id, 'PROJECT_MANAGEMENT');
      const pendingReq = await accessRequestRepository.findPendingByUserAndModule(user.id, 'PROJECT_MANAGEMENT');
      if (!hasAccess && !pendingReq) {
        try {
          await accessRequestRepository.create({
            userId: user.id,
            moduleKey: 'PROJECT_MANAGEMENT',
            reason: 'Microsoft Entra ID employee onboarding. Access approval requested.',
          });
        } catch {
          // If already created concurrently, continue
        }
      }
    }

    // 5. Query authoritative approved modules from PostgreSQL
    const approvedModules = await accessRequestService.getMyApprovedModules(user.id, user.role);

    // 6. Issue JWT
    const token = jwt.sign({ sub: user.id, email: user.email, role: user.role }, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN,
    } as jwt.SignOptions);

    // 7. Record activity audit
    recordActivity(
      {
        id: user.id,
        email: user.email,
        organizationId: user.organizationId,
        role: user.role,
        status: user.status,
      },
      {
        action: 'logged in via Microsoft Entra ID',
        entityType: 'USER_LOGIN',
        entityId: user.id,
        entityTitle: `Microsoft Login: ${user.name}`,
        metadata: {
          microsoftTenantId: claims.tid,
          microsoftObjectId: claims.oid,
          email: user.email,
          status: user.status,
          approvedModules: approvedModules.join(', '),
        },
      }
    );

    // Notify administrators in PostgreSQL
    notificationService
      .notifyAdmins({
        title: 'Member Logged In',
        message: `Teammate ${user.name} (${user.email}) logged in via Microsoft Entra ID.`,
        type: 'MEMBER_LOGIN',
        link: '/admin/users',
        metadata: {
          userId: user.id,
          name: user.name,
          email: user.email,
          employeeId: user.employeeId,
          authProvider: 'MICROSOFT',
          timestamp: new Date().toISOString(),
        },
      })
      .catch((err) => console.error('[auth] failed to notify admins of member login', err));

    return { token, user: toUserResponse(user, approvedModules) };
  },
};
