import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { createUserFixture, resetDatabase, type UserFixture } from './helpers';

const app: Express = createApp();

let admin: UserFixture;
let member: UserFixture;
let adminToken: string;
let memberToken: string;

function uniqueEmail(prefix = 'user'): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@flowexec.test`;
}

async function tokenFor(email: string, password: string): Promise<string> {
  const response = await request(app).post('/api/auth/token').send({ email, password });
  expect(response.status).toBe(200);
  return response.body.data.token;
}

function createPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: 'Rahul Kumar',
    email: uniqueEmail('newbie'),
    employeeId: 'EMP1024',
    role: 'TEAM_LEADER',
    ...overrides,
  };
}

beforeAll(async () => {
  await resetDatabase();
  admin = await createUserFixture({ role: 'ADMIN', name: 'Test Admin' });
  member = await createUserFixture({ role: 'MEMBER', name: 'Test Member' });
  adminToken = await tokenFor(admin.user.email, admin.password);
  memberToken = await tokenFor(member.user.email, member.password);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('authentication', () => {
  it('GET /api/health is public and reports the database as UP', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('UP');
    expect(response.body.data.database).toBe('UP');
  });

  it('POST /api/auth/token issues a token for valid credentials', async () => {
    const response = await request(app)
      .post('/api/auth/token')
      .send({ email: admin.user.email, password: admin.password });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(typeof response.body.data.token).toBe('string');
    expect(response.body.data.user.role).toBe('ADMIN');
    expect(response.body.data.user.passwordHash).toBeUndefined();
  });

  it('POST /api/auth/token rejects a wrong password with 401', async () => {
    const response = await request(app)
      .post('/api/auth/token')
      .send({ email: admin.user.email, password: 'definitely-wrong' });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe('Invalid email or password');
  });

  it('POST /api/auth/token validates the body with 400', async () => {
    const response = await request(app).post('/api/auth/token').send({ email: admin.user.email });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe('Validation failed');
    expect(Array.isArray(response.body.errors)).toBe(true);
    expect(response.body.errors.map((e: { field: string }) => e.field)).toContain('password');
  });

  it('unauthenticated GET /api/admin/users returns 401', async () => {
    const response = await request(app).get('/api/admin/users');

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toMatch(/authentication/i);
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
  });

  it('unauthenticated POST /api/admin/users returns 401', async () => {
    const response = await request(app).post('/api/admin/users').send(createPayload());

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('a malformed bearer token returns 401', async () => {
    const response = await request(app)
      .get('/api/admin/users')
      .set('Authorization', 'Bearer not.a.real.token');

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });
});

describe('admin authorization', () => {
  it('authenticated non-admin gets 403 on GET /api/admin/users', async () => {
    const response = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toMatch(/admin/i);
  });

  it('authenticated non-admin gets 403 on POST /api/admin/users', async () => {
    const response = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${memberToken}`)
      .send(createPayload());

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
  });

  it('non-admin role cannot be smuggled through the request body', async () => {
    const response = await request(app)
      .get('/api/admin/users?role=ADMIN')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(response.status).toBe(403);
  });

  it('admin gets a successful 200 with data + meta', async () => {
    const response = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBeGreaterThanOrEqual(2);
    expect(response.body.meta.total).toBeGreaterThanOrEqual(2);
    expect(response.body.meta.page).toBe(1);
    expect(response.body.meta.limit).toBe(20);
  });
});

describe('POST /api/admin/users', () => {
  it('creates an invited user and returns 201 with Location', async () => {
    const payload = createPayload();

    const response = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);

    expect(response.status).toBe(201);
    expect(response.headers.location).toContain('/api/admin/users/');
    expect(response.body.success).toBe(true);
    expect(response.body.data.email).toBe(payload.email);
    expect(response.body.data.role).toBe('TEAM_LEADER');
    expect(response.body.data.status).toBe('INVITATION_PENDING');
    expect(response.body.data.authProvider).toBe('PASSWORD');
    expect(response.body.data.organizationId).toBe('org-001');
    expect(response.body.data.avatarColor).toMatch(/^#/);
    expect(response.body.data.passwordHash).toBeUndefined();
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');

    // PostgreSQL actually persisted the row
    const persisted = await prisma.user.findUnique({ where: { id: response.body.data.id } });
    expect(persisted).not.toBeNull();
    expect(persisted?.email).toBe(payload.email);
    expect(persisted?.passwordHash).toBeNull();
  });

  it('returns 400 with field errors for an invalid payload', async () => {
    const response = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: '', email: 'not-an-email', role: 'MEMBER' });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe('Validation failed');
    const fields = response.body.errors.map((error: { field: string }) => error.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'employeeId']));
  });

  it('returns 400 for an unknown role value', async () => {
    const response = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload({ role: 'SUPERUSER' }));

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Validation failed');
  });

  it('returns 409 for a duplicate email', async () => {
    const email = uniqueEmail('dup');

    const first = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload({ email }));
    expect(first.status).toBe(201);

    const second = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload({ email, name: 'Someone Else' }));

    expect(second.status).toBe(409);
    expect(second.body.success).toBe(false);
    expect(second.body.message).toMatch(/already exists/i);
  });
});

describe('GET /api/admin/users', () => {
  it('supports search, role/status filters and pagination', async () => {
    const email = uniqueEmail('searchable');
    const created = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload({ email, role: 'MEMBER' }));
    expect(created.status).toBe(201);

    const search = await request(app)
      .get(`/api/admin/users?q=${encodeURIComponent(email)}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(search.status).toBe(200);
    expect(search.body.data).toHaveLength(1);
    expect(search.body.data[0].id).toBe(created.body.data.id);

    const filtered = await request(app)
      .get('/api/admin/users?role=MEMBER&status=INVITATION_PENDING&limit=1')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.meta.limit).toBe(1);
    expect(filtered.body.data[0].role).toBe('MEMBER');

    const invalid = await request(app)
      .get('/api/admin/users?role=NOT_A_ROLE')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalid.status).toBe(400);
    expect(invalid.body.message).toBe('Validation failed');

    const invalidPage = await request(app)
      .get('/api/admin/users?page=0')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidPage.status).toBe(400);
  });

  it('returns 404 for an unknown user id', async () => {
    const response = await request(app)
      .get('/api/admin/users/does-not-exist')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toMatch(/not found/i);
  });

  it('returns a single user for a valid id', async () => {
    const created = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload({ jobTitle: 'Delivery Lead' }));

    const response = await request(app)
      .get(`/api/admin/users/${created.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.id).toBe(created.body.data.id);
    expect(response.body.data.jobTitle).toBe('Delivery Lead');
    expect(response.body.data.passwordHash).toBeUndefined();
  });
});

describe('PUT /api/admin/users/:id', () => {
  it('updates profile fields and persists them', async () => {
    const email = uniqueEmail('updateme');
    const created = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload({ email }));

    const updated = await request(app)
      .put(`/api/admin/users/${created.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Renamed Person',
        email,
        employeeId: 'EMP777',
        role: 'PROJECT_MANAGER',
        jobTitle: 'Delivery Lead',
        teamId: 'team-001',
      });

    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('Renamed Person');
    expect(updated.body.data.role).toBe('PROJECT_MANAGER');
    expect(updated.body.data.teamId).toBe('team-001');

    const persisted = await prisma.user.findUnique({ where: { id: created.body.data.id } });
    expect(persisted?.name).toBe('Renamed Person');
    expect(persisted?.role).toBe('PROJECT_MANAGER');
  });

  it('returns 409 when updating to a duplicate email', async () => {
    const taken = uniqueEmail('owner');
    await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload({ email: taken }));

    const created = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload({ email: uniqueEmail('clash') }));

    const response = await request(app)
      .put(`/api/admin/users/${created.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Clashing', email: taken, employeeId: 'EMP888', role: 'MEMBER' });

    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
  });

  it('returns 404 for an unknown user id', async () => {
    const response = await request(app)
      .put('/api/admin/users/does-not-exist')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Ghost', email: uniqueEmail('ghost'), employeeId: 'EMP1', role: 'MEMBER' });

    expect(response.status).toBe(404);
  });
});

describe('PATCH /api/admin/users/:id/status', () => {
  it('activates an invited user', async () => {
    const created = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload());

    const response = await request(app)
      .patch(`/api/admin/users/${created.body.data.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ACTIVE');

    const persisted = await prisma.user.findUnique({ where: { id: created.body.data.id } });
    expect(persisted?.status).toBe('ACTIVE');
  });

  it('returns 400 for an unknown status value', async () => {
    const created = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload());

    const response = await request(app)
      .patch(`/api/admin/users/${created.body.data.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SUSPENDED' });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Validation failed');
  });

  it('returns 400 when status is missing', async () => {
    const created = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload());

    const response = await request(app)
      .patch(`/api/admin/users/${created.body.data.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.errors.map((error: { field: string }) => error.field)).toContain('status');
  });

  it('refuses to deactivate the calling administrator', async () => {
    const response = await request(app)
      .patch(`/api/admin/users/${admin.user.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INACTIVE' });

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/your own account/i);
  });

  it('returns 404 for an unknown user id', async () => {
    const response = await request(app)
      .patch('/api/admin/users/does-not-exist/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' });

    expect(response.status).toBe(404);
  });
});

describe('POST /api/admin/users/:id/resend-invitation', () => {
  it('succeeds while the user is invitation pending', async () => {
    const created = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload());

    const response = await request(app)
      .post(`/api/admin/users/${created.body.data.id}/resend-invitation`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('INVITATION_PENDING');
  });

  it('returns 409 once the invitation is no longer pending', async () => {
    const created = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload());

    await request(app)
      .patch(`/api/admin/users/${created.body.data.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' });

    const response = await request(app)
      .post(`/api/admin/users/${created.body.data.id}/resend-invitation`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/only be resent/i);
  });
});

describe('DELETE /api/admin/users/:id', () => {
  it('removes the user, after which GET returns 404', async () => {
    const created = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload());

    const deleted = await request(app)
      .delete(`/api/admin/users/${created.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleted.status).toBe(204);

    const after = await request(app)
      .get(`/api/admin/users/${created.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(after.status).toBe(404);

    const persisted = await prisma.user.findUnique({ where: { id: created.body.data.id } });
    expect(persisted).toBeNull();
  });

  it('refuses to remove the last active administrator', async () => {
    const response = await request(app)
      .delete(`/api/admin/users/${admin.user.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/last active administrator/i);
  });

  it('returns 404 for an unknown user id', async () => {
    const response = await request(app)
      .delete('/api/admin/users/does-not-exist')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(404);
  });
});

describe('audit trail', () => {
  it('records an activity row for admin user actions', async () => {
    const created = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createPayload({ name: 'Audited Person' }));

    // recordActivity is best effort, so give the write a moment to land
    await new Promise((resolve) => setTimeout(resolve, 250));

    const activity = await prisma.activity.findFirst({
      where: { entityId: created.body.data.id, entityType: 'USER' },
    });

    expect(activity).not.toBeNull();
    expect(activity?.action).toBe('created user account');
    expect(activity?.userId).toBe(admin.user.id);
    expect(activity?.organizationId).toBe('org-001');
  });
});
