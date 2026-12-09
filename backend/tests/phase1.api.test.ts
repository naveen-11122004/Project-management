import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { createUserFixture, resetDatabase } from './helpers';

const app: Express = createApp();

describe('Phase 1 PostgreSQL persistence APIs', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('persists statusTransitions, customFieldValues, work item links, and custom field definitions in DB', async () => {
    const admin = await createUserFixture({ role: 'ADMIN' });

    const project = await prisma.project.create({
      data: {
        id: 'proj-phase1-test',
        key: 'PH1',
        organizationId: 'org-001',
        name: 'Phase 1 Test Project',
        description: 'DB persistence verification',
        type: 'Product',
        status: 'ACTIVE',
        startDate: new Date('2026-01-01'),
        targetDate: new Date('2026-12-31'),
        projectManagerId: admin.user.id,
        teamIds: [],
        createdByAdminId: admin.user.id,
      },
    });

    const itemA = await prisma.workItem.create({
      data: {
        key: 'PH1-101',
        projectId: project.id,
        title: 'First Work Item',
        type: 'STORY',
        reporterId: admin.user.id,
      },
    });

    const itemB = await prisma.workItem.create({
      data: {
        key: 'PH1-102',
        projectId: project.id,
        title: 'Second Work Item',
        type: 'TASK',
        reporterId: admin.user.id,
      },
    });

    // 1. statusTransitions & customFieldValues
    const patchRes = await request(app)
      .patch(`/api/work-items/${itemA.id}`)
      .send({
        status: 'IN_PROGRESS',
        statusTransitions: [{ id: 'tr-1', from: 'TODO', to: 'IN_PROGRESS', changedById: admin.user.id }],
        customFieldValues: { 'cf-test-1': 'Enterprise Tier' },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.statusTransitions).toHaveLength(1);
    expect(patchRes.body.data.customFieldValues).toEqual({ 'cf-test-1': 'Enterprise Tier' });

    const getRes = await request(app).get(`/api/work-items/${itemA.id}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.statusTransitions).toHaveLength(1);
    expect(getRes.body.data.customFieldValues).toEqual({ 'cf-test-1': 'Enterprise Tier' });

    // 2. Work item links
    const selfLink = await request(app)
      .post('/api/work-items/links')
      .send({ taskId: itemA.id, dependsOnTaskId: itemA.id, type: 'BLOCKS' });
    expect(selfLink.status).toBe(400);

    const createLink = await request(app)
      .post('/api/work-items/links')
      .send({ taskId: itemA.id, dependsOnTaskId: itemB.id, type: 'BLOCKS', comment: 'API blocker' });
    expect(createLink.status).toBe(201);
    const linkId = createLink.body.data.id;

    const listLinks = await request(app).get(`/api/work-items/links?projectId=${project.id}`);
    expect(listLinks.status).toBe(200);
    expect(listLinks.body.data).toHaveLength(1);
    expect(listLinks.body.data[0].comment).toBe('API blocker');

    const delLink = await request(app).delete(`/api/work-items/links/${linkId}`);
    expect(delLink.status).toBe(200);
    const afterDelLinks = await request(app).get(`/api/work-items/links?projectId=${project.id}`);
    expect(afterDelLinks.body.data).toHaveLength(0);

    // 3. Custom field definitions
    const cfCreate = await request(app).post('/api/custom-fields').send({
      projectId: project.id,
      name: 'Release Channel',
      label: 'Release Channel',
      type: 'SELECT',
      options: ['Canary', 'Stable'],
      applicableIssueTypes: ['STORY'],
    });
    expect(cfCreate.status).toBe(201);
    const cfId = cfCreate.body.data.id;

    const cfDup = await request(app).post('/api/custom-fields').send({
      projectId: project.id,
      name: 'release_channel',
      label: 'release_channel',
      type: 'TEXT',
      applicableIssueTypes: ['STORY'],
    });
    expect(cfDup.status).toBe(200);
    expect(cfDup.body.data.id).toBe(cfId);

    const cfList = await request(app).get(`/api/custom-fields?projectId=${project.id}`);
    expect(cfList.status).toBe(200);
    expect(cfList.body.data).toHaveLength(1);

    const cfPatch = await request(app)
      .patch(`/api/custom-fields/${cfId}`)
      .send({ required: true });
    expect(cfPatch.status).toBe(200);
    expect(cfPatch.body.data.required).toBe(true);

    const cfDel = await request(app).delete(`/api/custom-fields/${cfId}`);
    expect(cfDel.status).toBe(200);
    const cfAfterDel = await request(app).get(`/api/custom-fields?projectId=${project.id}`);
    expect(cfAfterDel.body.data).toHaveLength(0);
  });
});
