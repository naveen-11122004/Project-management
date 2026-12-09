import type { Express } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { createUserFixture, resetDatabase } from './helpers';

const app: Express = createApp();

function tokenForUser(user: { id: string; email: string; role: string }): string {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

describe('Admin Org-level PIs -> Multiple Projects -> PI Transfer / Rollover', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows Admin to create 2M/3M/6M PIs, create multiple projects inside a PI, and transfer unfinished projects to the next PI', async () => {
    const admin = await createUserFixture({ role: 'ADMIN' });
    const pm = await createUserFixture({ role: 'PROJECT_MANAGER' });
    const adminToken = tokenForUser(admin.user);
    const pmToken = tokenForUser(pm.user);

    // 1. Non-admin cannot create an org-level PI
    const pmPiAttempt = await request(app)
      .post('/api/pis')
      .set('Authorization', `Bearer ${pmToken}`)
      .send({ number: 1, name: 'PI 1', durationMonths: 3, startDate: '2026-01-01' });
    expect(pmPiAttempt.status).toBe(403);

    // 2. Admin creates 3-month PI 1 and 6-month PI 2 without needing a projectId
    const pi1Res = await request(app)
      .post('/api/pis')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        number: 1,
        name: 'PI 1',
        title: 'Q1 Platform Foundation',
        durationMonths: 3,
        startDate: '2026-01-01',
        status: 'ACTIVE',
      });
    expect(pi1Res.status).toBe(201);
    expect(pi1Res.body.data.projectId).toBeNull();
    expect(pi1Res.body.data.durationMonths).toBe(3);
    expect(String(pi1Res.body.data.endDate).slice(0, 10)).toBe('2026-03-31');

    const pi2Res = await request(app)
      .post('/api/pis')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        number: 2,
        name: 'PI 2',
        title: 'H1 Scale & Checkout',
        durationMonths: 6,
        startDate: '2026-04-01',
        status: 'PLANNED',
      });
    expect(pi2Res.status).toBe(201);
    expect(pi2Res.body.data.durationMonths).toBe(6);
    expect(String(pi2Res.body.data.endDate).slice(0, 10)).toBe('2026-09-30');

    const pi1Id = pi1Res.body.data.id;
    const pi2Id = pi2Res.body.data.id;

    // 3. Create multiple projects inside PI 1
    const projARes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Finance Core',
        key: 'FIN',
        piId: pi1Id,
        status: 'ACTIVE',
        projectManagerId: pm.user.id,
      });
    expect(projARes.status).toBe(201);
    expect(projARes.body.data.piId).toBe(pi1Id);

    const projBRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Vault Ledger',
        key: 'VLT',
        piId: pi1Id,
        status: 'ACTIVE',
        projectManagerId: pm.user.id,
      });
    expect(projBRes.status).toBe(201);
    expect(projBRes.body.data.piId).toBe(pi1Id);

    const projAId = projARes.body.data.id;
    const projBId = projBRes.body.data.id;

    // Verify PI 1 lists both projects
    const pisListRes = await request(app)
      .get('/api/pis')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pisListRes.status).toBe(200);
    const fetchedPi1 = pisListRes.body.data.find((p: any) => p.id === pi1Id);
    expect(fetchedPi1.projects.map((p: any) => p.id).sort()).toEqual([projAId, projBId].sort());

    // 4. Seed sprints & all work item types (STORY, TASK, EPIC, SUB_TASK, BUG_FIX) under PI 1
    // 4a. Completed sprint 1.0 with 1 DONE story (stays) + 1 TODO subtask (moves out to PI 2)
    const compSprRes = await request(app)
      .post('/api/sprints')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        projectId: projAId,
        piId: pi1Id,
        iterationNumber: '1.0',
        name: '1.0',
        status: 'COMPLETED',
      });
    expect(compSprRes.status).toBe(201);
    const compSprintId = compSprRes.body.data.id;

    // 4b. Mixed ACTIVE sprint 1.1 with 1 DONE story + 1 IN_PROGRESS task
    const sprRes = await request(app)
      .post('/api/sprints')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        projectId: projAId,
        piId: pi1Id,
        iterationNumber: '1.1',
        name: '1.1',
        status: 'ACTIVE',
      });
    expect(sprRes.status).toBe(201);
    const activeSprintId = sprRes.body.data.id;

    // 4c. Pure incomplete PLANNED sprint 1.2 with 1 TODO bug
    const plannedSprRes = await request(app)
      .post('/api/sprints')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        projectId: projAId,
        piId: pi1Id,
        iterationNumber: '1.2',
        name: '1.2',
        status: 'PLANNED',
      });
    expect(plannedSprRes.status).toBe(201);
    const plannedSprintId = plannedSprRes.body.data.id;

    const doneInCompleted = await prisma.workItem.create({
      data: {
        projectId: projAId,
        title: 'Completed auth setup',
        type: 'STORY',
        status: 'DONE',
        reporterId: pm.user.id,
        sprintId: compSprintId,
        piId: pi1Id,
      },
    });
    const openSubtaskInCompleted = await prisma.workItem.create({
      data: {
        projectId: projAId,
        title: 'Remaining auth unit tests',
        type: 'SUB_TASK',
        status: 'TODO',
        reporterId: pm.user.id,
        sprintId: compSprintId,
        piId: pi1Id,
      },
    });
    const doneInMixed = await prisma.workItem.create({
      data: {
        projectId: projAId,
        title: 'Completed ledger schema',
        type: 'STORY',
        status: 'DONE',
        reporterId: pm.user.id,
        sprintId: activeSprintId,
        piId: pi1Id,
      },
    });
    const openTaskInMixed = await prisma.workItem.create({
      data: {
        projectId: projAId,
        title: 'Unfinished bank reconciliation',
        type: 'TASK',
        status: 'IN_PROGRESS',
        reporterId: pm.user.id,
        sprintId: activeSprintId,
        piId: pi1Id,
      },
    });
    const openBugInPlanned = await prisma.workItem.create({
      data: {
        projectId: projAId,
        title: 'Ledger rounding bug',
        type: 'BUG_FIX',
        status: 'TODO',
        reporterId: pm.user.id,
        sprintId: plannedSprintId,
        piId: pi1Id,
      },
    });
    const openEpicUnassigned = await prisma.workItem.create({
      data: {
        projectId: projAId,
        title: 'Ledger Reporting Epic',
        type: 'EPIC',
        status: 'IN_PROGRESS',
        reporterId: pm.user.id,
        sprintId: null,
        piId: pi1Id,
      },
    });
    const doneBugUnassigned = await prisma.workItem.create({
      data: {
        projectId: projAId,
        title: 'Resolved startup warning bug',
        type: 'BUG_FIX',
        status: 'DONE',
        reporterId: pm.user.id,
        sprintId: null,
        piId: pi1Id,
      },
    });

    // 5. Transfer unfinished sprints & items of Finance Core from PI 1 -> PI 2
    const transferRes = await request(app)
      .post(`/api/projects/${projAId}/transfer-pi`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sourcePiId: pi1Id,
        targetPiId: pi2Id,
        moveIncompleteToBacklog: true,
        extendTargetDate: true,
        notes: 'Carry over pending sprints & items to PI 2',
      });
    expect(transferRes.status).toBe(200);
    expect(transferRes.body.data.project.piId).toBe(pi2Id);
    expect(transferRes.body.data.movedIncompleteSprintsCount).toBe(2); // carried-over 1.1 + moved 1.2
    expect(transferRes.body.data.movedIncompleteTaskCount).toBe(4); // subtask + task + bug + epic

    // Verify sprints:
    // - Completed sprint 1.0 stays in PI 1
    // - Mixed sprint 1.1 becomes COMPLETED snapshot in PI 1 + spun-off continuation sprint 2.1 in PI 2
    // - Planned sprint 1.2 moves directly to PI 2 as 2.2
    const allProjSprints = await prisma.sprint.findMany({ where: { projectId: projAId }, orderBy: { iterationNumber: 'asc' } });
    const pi1Sprints = allProjSprints.filter((s) => s.piId === pi1Id);
    const pi2Sprints = allProjSprints.filter((s) => s.piId === pi2Id);
    expect(pi1Sprints.map((s) => s.id).sort()).toEqual([compSprintId, activeSprintId].sort());
    expect(pi1Sprints.every((s) => s.status === 'COMPLETED')).toBe(true);
    expect(pi2Sprints).toHaveLength(2);
    const movedPlanned = pi2Sprints.find((s) => s.id === plannedSprintId);
    const carriedActive = pi2Sprints.find((s) => s.id !== plannedSprintId);
    expect(movedPlanned?.status).toBe('PLANNED');
    expect(carriedActive?.status).toBe('ACTIVE');

    // Verify work items:
    // - Completed items stay in PI 1 (sprintId & piId preserved)
    // - Incomplete items moved to PI 2 (task stays on carried sprint, bug stays on moved planned sprint, subtask & epic in PI 2 backlog)
    const itemsAfter = await prisma.workItem.findMany({ where: { projectId: projAId } });
    const byId = new Map(itemsAfter.map((w) => [w.id, w]));

    expect(byId.get(doneInCompleted.id)?.piId).toBe(pi1Id);
    expect(byId.get(doneInCompleted.id)?.sprintId).toBe(compSprintId);
    expect(byId.get(doneInMixed.id)?.piId).toBe(pi1Id);
    expect(byId.get(doneInMixed.id)?.sprintId).toBe(activeSprintId);
    expect(byId.get(doneBugUnassigned.id)?.piId).toBe(pi1Id);
    expect(byId.get(doneBugUnassigned.id)?.sprintId).toBeNull();

    expect(byId.get(openSubtaskInCompleted.id)?.piId).toBe(pi2Id);
    expect(byId.get(openSubtaskInCompleted.id)?.sprintId).toBeNull();
    expect(byId.get(openTaskInMixed.id)?.piId).toBe(pi2Id);
    expect(byId.get(openTaskInMixed.id)?.sprintId).toBe(carriedActive?.id);
    expect(byId.get(openBugInPlanned.id)?.piId).toBe(pi2Id);
    expect(byId.get(openBugInPlanned.id)?.sprintId).toBe(plannedSprintId);
    expect(byId.get(openEpicUnassigned.id)?.piId).toBe(pi2Id);
    expect(byId.get(openEpicUnassigned.id)?.sprintId).toBeNull();

    // Allocations keep project visible in BOTH PI 1 (completed history) and PI 2 (active carry-over)
    const allocs = await prisma.projectPiAllocation.findMany({ where: { projectId: projAId } });
    const allocPi1 = allocs.find((a) => a.piId === pi1Id);
    const allocPi2 = allocs.find((a) => a.piId === pi2Id);
    expect(allocPi1?.status).toBe('TRANSFERRED');
    expect(allocPi1?.transferredToPiId).toBe(pi2Id);
    expect(allocPi2?.status).toBe('ACTIVE');
    expect(allocPi2?.transferredFromPiId).toBe(pi1Id);
  });
});
