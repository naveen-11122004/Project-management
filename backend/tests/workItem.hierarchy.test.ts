import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { createUserFixture, resetDatabase } from './helpers';

const app: Express = createApp();

/**
 * Verifies that the backend schema preserves the existing frontend hierarchy
 * (Epic -> Story/Task -> Sub-task) through a single self-referencing parentId
 * that always points at the IMMEDIATE parent - never flattened, never
 * hardcoded per level.
 */
describe('work item hierarchy', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('keeps Epic -> Story -> Task -> Sub-task chained by immediate parentId', async () => {
    const admin = await createUserFixture({ role: 'ADMIN' });

    const project = await prisma.project.create({
      data: {
        id: 'proj-test-001',
        key: 'ECOMM',
        organizationId: 'org-001',
        name: 'E-Commerce Platform',
        description: 'Hierarchy fixture',
        type: 'Product',
        status: 'ACTIVE',
        startDate: new Date('2026-01-01'),
        targetDate: new Date('2026-12-31'),
        projectManagerId: admin.user.id,
        teamIds: [],
        createdByAdminId: admin.user.id,
      },
    });

    const epic = await prisma.workItem.create({
      data: {
        projectId: project.id,
        title: 'Checkout & Cart',
        type: 'EPIC',
        status: 'IN_PROGRESS',
        priority: 'HIGH',
        reporterId: admin.user.id,
      },
    });

    const story = await prisma.workItem.create({
      data: {
        projectId: project.id,
        parentId: epic.id,
        title: 'Checkout & Cart Delivery',
        type: 'STORY',
        reporterId: admin.user.id,
      },
    });

    const task = await prisma.workItem.create({
      data: {
        projectId: project.id,
        parentId: story.id,
        title: 'Implement payment gateway',
        type: 'TASK',
        status: 'IN_PROGRESS',
        reporterId: admin.user.id,
        assigneeId: admin.user.id,
      },
    });

    const subTask = await prisma.workItem.create({
      data: {
        projectId: project.id,
        parentId: task.id,
        title: 'Add unit tests',
        type: 'SUB_TASK',
        reporterId: admin.user.id,
      },
    });

    // Epic sits at the root
    expect(epic.parentId).toBeNull();

    // Each level points at its IMMEDIATE parent (no flattening onto the epic)
    expect(story.parentId).toBe(epic.id);
    expect(task.parentId).toBe(story.id);
    expect(task.parentId).not.toBe(epic.id);
    expect(subTask.parentId).toBe(task.id);

    // The chain resolves back to the epic through three hops
    const loadedSubTask = await prisma.workItem.findUniqueOrThrow({
      where: { id: subTask.id },
      include: { parent: { include: { parent: { include: { parent: true } } } } },
    });
    expect(loadedSubTask.parent?.parent?.parent?.id).toBe(epic.id);
    expect(loadedSubTask.parent?.parent?.parent?.parentId).toBeNull();

    // The frontend literal "SUB-TASK" is what actually reaches PostgreSQL
    const rows = await prisma.$queryRaw<Array<{ type: string }>>`
      SELECT type FROM work_items WHERE id = ${subTask.id}`;
    expect(rows[0].type).toBe('SUB-TASK');

    const deleted = await request(app)
      .delete(`/api/admin/users/${admin.user.id}`)
      .set('Authorization', 'Bearer invalid-token');
    // hierarchy rows are plain references: unauthorized deletion is blocked
    // by auth, and no cascade ever touches the work items
    expect(deleted.status).toBe(401);

    const remaining = await prisma.workItem.count({ where: { projectId: project.id } });
    expect(remaining).toBe(4);
  });

  it('keeps sibling epics independent', async () => {
    const admin = await createUserFixture({ role: 'ADMIN' });

    const projectId = 'proj-test-002';
    const first = await prisma.workItem.create({
      data: { projectId, title: 'Epic A', type: 'EPIC', reporterId: admin.user.id },
    });
    const second = await prisma.workItem.create({
      data: { projectId, title: 'Epic B', type: 'EPIC', reporterId: admin.user.id },
    });

    expect(first.parentId).toBeNull();
    expect(second.parentId).toBeNull();
    expect(first.id).not.toBe(second.id);

    const task = await prisma.workItem.create({
      data: { projectId, title: 'Standalone task', type: 'TASK', reporterId: admin.user.id },
    });
    expect(task.parentId).toBeNull();
  });
});
