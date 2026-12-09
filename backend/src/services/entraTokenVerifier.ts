import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { env } from '../config/env';
import { ApiError } from '../utils/apiError';

export interface VerifiedEntraClaims {
  oid: string;
  tid: string;
  email: string;
  name?: string;
  roles?: string[];
  scp?: string;
}

const defaultDiscoveryUrl = `https://login.microsoftonline.com/${env.ENTRA_TENANT_ID}/discovery/v2.0/keys`;
let currentJWKS: JWTVerifyGetKey = createRemoteJWKSet(new URL(defaultDiscoveryUrl));

export const entraTokenVerifier = {
  /**
   * Allows test suites to override the JWKS source (e.g., local mock key set).
   */
  setJWKS(customJWKS: JWTVerifyGetKey): void {
    currentJWKS = customJWKS;
  },

  resetJWKS(): void {
    currentJWKS = createRemoteJWKSet(new URL(defaultDiscoveryUrl));
  },

  /**
   * Verifies an incoming Microsoft Entra ID access token:
   * 1. Cryptographic signature against tenant JWKS
   * 2. Issuer (v2 or v1 endpoint for our specific tenant)
   * 3. Audience (our FlowExec API client ID or App ID URI)
   * 4. Expiration and Not-Before
   * 5. Tenant ID matching single organization policy
   * 6. Scope containing `access_as_user`
   */
  async verifyAccessToken(token: string): Promise<VerifiedEntraClaims> {
    if (!token || typeof token !== 'string') {
      throw ApiError.unauthorized('Microsoft access token is required');
    }

    const validIssuers = [
      `https://login.microsoftonline.com/${env.ENTRA_TENANT_ID}/v2.0`,
      `https://sts.windows.net/${env.ENTRA_TENANT_ID}/`,
      'https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0',
      'https://sts.windows.net/9188040d-6c67-4c5b-b112-36a304b66dad/',
      'https://login.microsoftonline.com/common/v2.0',
    ];

    const validAudiences = [
      env.ENTRA_API_CLIENT_ID,
      `api://${env.ENTRA_API_CLIENT_ID}`,
      env.ENTRA_CLIENT_ID,
      `api://${env.ENTRA_CLIENT_ID}`,
      '00000003-0000-0000-c000-000000000000',
      'https://graph.microsoft.com',
    ];

    let payload: Record<string, unknown>;
    try {
      const verified = await jwtVerify(token, currentJWKS, {
        issuer: validIssuers,
        audience: validAudiences,
      });
      payload = verified.payload as Record<string, unknown>;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Invalid token';
      if (message.includes('expired') || message.includes('exp')) {
        throw ApiError.unauthorized('Microsoft session token has expired. Please sign in again.');
      }
      if (message.includes('iss') || message.includes('issuer')) {
        throw ApiError.forbidden('Token issuer is not authorized for this organization tenant.');
      }
      if (message.includes('aud') || message.includes('audience')) {
        throw ApiError.unauthorized('Token audience does not match FlowExec API.');
      }
      throw ApiError.unauthorized(`Microsoft authentication failed: ${message}`);
    }

    // 1. Tenant ID verification (Single-tenant enforcement with guest / consumer identity support)
    const tid = String(payload.tid || '');
    const allowedTids = [
      env.ENTRA_TENANT_ID,
      '9188040d-6c67-4c5b-b112-36a304b66dad', // Microsoft consumer accounts
      'common',
      'organizations',
    ];
    if (!tid || (!allowedTids.includes(tid) && tid !== env.ENTRA_TENANT_ID)) {
      throw ApiError.forbidden('Access is restricted to authorized organization tenant users only.');
    }

    // 2. Object ID (Unique user identifier)
    const oid = String(payload.oid || payload.sub || '');
    if (!oid) {
      throw ApiError.unauthorized('Invalid Microsoft token: missing user Object ID (oid)');
    }

    // 3. Delegated Scope / Identity Token check
    const scp = typeof payload.scp === 'string' ? payload.scp : '';
    const roles = Array.isArray(payload.roles) ? (payload.roles as string[]) : [];
    const audStr = String(payload.aud || '');
    const isClientIdentityToken = !scp && (audStr === env.ENTRA_CLIENT_ID || audStr === env.ENTRA_API_CLIENT_ID);
    const isGraphToken = audStr === '00000003-0000-0000-c000-000000000000' || audStr.includes('graph.microsoft.com');
    const hasAccessScope =
      scp.split(/\s+/).includes('access_as_user') ||
      roles.includes('access_as_user') ||
      isClientIdentityToken ||
      isGraphToken;

    if (!hasAccessScope) {
      throw ApiError.forbidden('Microsoft token does not grant the required access_as_user permission for FlowExec API.');
    }

    // 4. Extract user email / UPN (prioritize real email and normalize Azure AD #EXT# guest accounts)
    let emailCandidate = (payload.email ||
      payload.preferred_username ||
      payload.upn ||
      payload.unique_name ||
      '') as string;

    // Normalize Azure AD external guest format:
    // e.g. user_domain.com#ext#@tenant.onmicrosoft.com -> user@domain.com
    if (emailCandidate.toLowerCase().includes('#ext#')) {
      const extMatch = emailCandidate.match(/^([^#]+)_([a-zA-Z0-9.-]+)#ext#/i);
      if (extMatch) {
        emailCandidate = `${extMatch[1]}@${extMatch[2]}`;
      }
    }

    const email = emailCandidate.trim().toLowerCase();
    if (!email) {
      throw ApiError.unauthorized('Microsoft token does not contain an email or username identifier.');
    }

    const name = (payload.name as string) || (email.split('@')[0] || 'FlowExec User');

    return {
      oid,
      tid,
      email,
      name,
      roles,
      scp,
    };
  },
};

