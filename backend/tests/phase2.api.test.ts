import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { createUserFixture, resetDatabase } from './helpers';

const app: Express = createApp();

describe('Phase 2 full PostgreSQL persistence APIs', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('persists organization, settings, todos, user preferences, file records, releases, automations, saved filters, and retro items', async () => {
    const admin = await createUserFixture({ role: 'ADMIN' });

    // 1. Organization & Admin Settings
    const orgGet = await request(app).get('/api/organization');
    expect(orgGet.status).toBe(200);
    expect(orgGet.body.data.id).toBe('org-001');

    const settingsPatch = await request(app)
      .patch('/api/settings')
      .send({
        settings: { general: { organizationName: 'Acme Corp' } },
        auditLog: [{ id: 'aud-1', action: 'updated general' }],
      });
    expect(settingsPatch.status).toBe(200);

    const settingsGet = await request(app).get('/api/settings');
    expect(settingsGet.status).toBe(200);
    expect(settingsGet.body.data.settings.general.organizationName).toBe('Acme Corp');
    expect(settingsGet.body.data.auditLog).toHaveLength(1);

    // 2. Todos
    const todoCreate = await request(app)
      .post('/api/todos')
      .send({ userId: admin.user.id, title: 'Ship Phase 2 DB sync', priority: 'HIGH' });
    expect(todoCreate.status).toBe(201);
    const todoId = todoCreate.body.data.id;

    const todoPatch = await request(app)
      .patch(`/api/todos/${todoId}`)
      .send({ completed: true });
    expect(todoPatch.status).toBe(200);
    expect(todoPatch.body.data.completed).toBe(true);

    const todoList = await request(app).get(`/api/todos?userId=${admin.user.id}`);
    expect(todoList.body.data).toHaveLength(1);

    const todoDel = await request(app).delete(`/api/todos/${todoId}`);
    expect(todoDel.status).toBe(200);

    // 3. User Preferences
    const prefPut = await request(app)
      .put('/api/preferences/notif_prefs')
      .send({ value: { email: false, push: true } });
    expect(prefPut.status).toBe(200);

    const prefsGet = await request(app).get('/api/preferences');
    expect(prefsGet.status).toBe(200);
    expect(prefsGet.body.data.notif_prefs).toEqual({ email: false, push: true });

    // 4. File Records + Organization Storage Accounting
    const fileCreate = await request(app)
      .post('/api/files')
      .send({
        organizationId: 'org-001',
        projectId: 'proj-p2',
        fileName: 'capture.png',
        fileUrl: 'data:image/png;base64,AA==',
        fileSize: 2048,
        mimeType: 'image/png',
      });
    expect(fileCreate.status).toBe(201);
    const fileId = fileCreate.body.data.id;

    const fileList = await request(app).get('/api/files?projectId=proj-p2');
    expect(fileList.body.data).toHaveLength(1);

    const fileDel = await request(app).delete(`/api/files/${fileId}`);
    expect(fileDel.status).toBe(200);
    const afterFileList = await request(app).get('/api/files?projectId=proj-p2');
    expect(afterFileList.body.data).toHaveLength(0);

    // 5. Releases, Automations, Saved Filters, Retrospectives
    const rel = await request(app).post('/api/releases').send({ projectId: 'proj-p2', name: 'v2.0', version: '2.0.0' });
    expect(rel.status).toBe(201);
    expect((await request(app).get('/api/releases?projectId=proj-p2')).body.data).toHaveLength(1);

    const auto = await request(app).post('/api/automations').send({ projectId: 'proj-p2', name: 'Auto Close', trigger: 'TASK_STATUS_CHANGED' });
    expect(auto.status).toBe(201);
    expect((await request(app).get('/api/automations?projectId=proj-p2')).body.data).toHaveLength(1);

    const sf = await request(app).post('/api/saved-filters').send({ userId: admin.user.id, name: 'My Bugs', filters: { type: 'BUG' } });
    expect(sf.status).toBe(201);
    expect((await request(app).get(`/api/saved-filters?userId=${admin.user.id}`)).body.data).toHaveLength(1);

    const retro = await request(app).post('/api/retrospectives').send({ sprintId: 'spr-1', content: 'Zero localStorage left!' });
    expect(retro.status).toBe(201);
    expect((await request(app).get('/api/retrospectives?sprintId=spr-1')).body.data).toHaveLength(1);
  });
});
