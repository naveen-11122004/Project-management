import type { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { sendCreated, sendSuccess } from '../utils/response';
import { ApiError } from '../utils/apiError';

export async function listSprints(req: Request, res: Response): Promise<void> {
  const { projectId, piId, status } = req.query;

  const where: any = {};
  if (projectId) where.projectId = String(projectId);
  if (piId) where.piId = String(piId);
  if (status) where.status = String(status);

  const sprints = await prisma.sprint.findMany({
    where,
    orderBy: { iterationNumber: 'asc' },
  });

  sendSuccess(res, sprints);
}

async function assertCanManageSprint(req: Request, fallbackUserId?: string | null): Promise<void> {
  if (fallbackUserId) {
    const actor = await prisma.user.findUnique({
      where: { id: String(fallbackUserId) },
      select: { role: true },
    });
    if (actor?.role === 'MEMBER') {
      throw ApiError.forbidden('Only Administrators, Project Managers, and Team Leaders can create or manage Iterations');
    }
  }

  if (req.user?.role === 'MEMBER') {
    throw ApiError.forbidden('Only Administrators, Project Managers, and Team Leaders can create or manage Iterations');
  }
}

export async function createSprint(req: Request, res: Response): Promise<void> {
  const body = req.body;
  await assertCanManageSprint(req, body.createdById);

  if (!body.projectId || !body.piId) {
    throw ApiError.badRequest('projectId and piId are required');
  }

  const id = body.id || `spr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const iterationNumber = String(body.iterationNumber || body.name || '').trim();
  const name = body.name || iterationNumber;

  const created = await prisma.sprint.create({
    data: {
      id,
      projectId: String(body.projectId),
      piId: String(body.piId),
      iterationNumber,
      name,
      goal: body.goal || '',
      status: body.status || 'PLANNED',
      startDate: body.startDate ? new Date(body.startDate) : null,
      endDate: body.endDate ? new Date(body.endDate) : null,
      taskIds: Array.isArray(body.taskIds) ? body.taskIds : [],
      teamLeaderId: body.teamLeaderId || null,
      memberIds: Array.isArray(body.memberIds) ? body.memberIds : [],
      isArchived: body.isArchived === true,
      creationRequestId: body.creationRequestId || null,
      createdById: body.createdById || null,
    },
  });

  // Log activity
  try {
    await prisma.activity.create({
      data: {
        organizationId: 'org-001',
        projectId: body.projectId,
        userId: body.createdById || 'u-admin-01',
        action: `created iteration ${name}`,
        entityType: 'SPRINT',
        entityId: created.id,
        entityTitle: name,
      },
    });
  } catch {}

  sendCreated(res, created);
}

export async function createIterationsBatch(req: Request, res: Response): Promise<void> {
  const { projectId, piId, entries, createdById, creationRequestId } = req.body;
  await assertCanManageSprint(req, createdById);

  if (!projectId || !piId || !Array.isArray(entries) || entries.length === 0) {
    throw ApiError.badRequest('projectId, piId, and a non-empty entries array are required');
  }

  if (creationRequestId) {
    const existing = await prisma.sprint.findMany({
      where: { creationRequestId: String(creationRequestId) },
    });
    if (existing.length > 0) {
      sendSuccess(res, existing);
      return;
    }
  }

  const pi = await prisma.programIncrement.findUnique({
    where: { id: String(piId) },
  });
  if (!pi) {
    throw ApiError.notFound('Parent Program Increment not found');
  }

  const createdSprints = await prisma.$transaction(
    entries.map((e: any, idx: number) => {
      const iterNum = String(e.iterationNumber || `${pi.number}.${idx + 1}`).trim();
      const sprintId = e.id || `spr-${Date.now()}-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`;
      return prisma.sprint.create({
        data: {
          id: sprintId,
          projectId: String(projectId),
          piId: String(piId),
          iterationNumber: iterNum,
          name: String(e.name || iterNum).trim(),
          goal: String(e.goal || '').trim(),
          status: e.status === 'ACTIVE' ? 'ACTIVE' : 'PLANNED',
          startDate: e.startDate ? new Date(e.startDate) : null,
          endDate: e.endDate ? new Date(e.endDate) : null,
          taskIds: Array.isArray(e.taskIds) ? e.taskIds : [],
          teamLeaderId: e.teamLeaderId || null,
          memberIds: Array.isArray(e.memberIds) ? e.memberIds : [],
          isArchived: false,
          creationRequestId: creationRequestId || null,
          createdById: createdById || null,
        },
      });
    })
  );

  // Log activity
  try {
    await prisma.activity.create({
      data: {
        organizationId: 'org-001',
        projectId,
        userId: createdById || 'u-admin-01',
        action: `created ${createdSprints.length} iterations for ${pi.name}`,
        entityType: 'SPRINT',
        entityId: createdSprints[0].id,
        entityTitle: pi.name,
      },
    });
  } catch {}

  sendCreated(res, createdSprints);
}

export async function updateSprint(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const body = req.body;

  if (body.status !== undefined || body.name !== undefined || body.startDate !== undefined || body.endDate !== undefined || body.goal !== undefined) {
    await assertCanManageSprint(req, body.userId);
  }

  const existing = await prisma.sprint.findUnique({
    where: { id },
  });
  if (!existing) {
    throw ApiError.notFound('Sprint not found');
  }

  const data: any = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.iterationNumber !== undefined) data.iterationNumber = body.iterationNumber;
  if (body.goal !== undefined) data.goal = body.goal;
  if (body.status !== undefined) data.status = body.status;
  if (body.startDate !== undefined) data.startDate = body.startDate ? new Date(body.startDate) : null;
  if (body.endDate !== undefined) data.endDate = body.endDate ? new Date(body.endDate) : null;

  const effectiveStatus = body.status !== undefined ? body.status : existing.status;
  const effectiveStart = data.startDate !== undefined ? data.startDate : existing.startDate;
  const effectiveEnd = data.endDate !== undefined ? data.endDate : existing.endDate;
  if (effectiveStatus === 'ACTIVE') {
    if (!effectiveStart || !effectiveEnd || Number.isNaN(new Date(effectiveStart).getTime()) || Number.isNaN(new Date(effectiveEnd).getTime()) || new Date(effectiveEnd) <= new Date(effectiveStart)) {
      throw ApiError.badRequest('Start Date and End Date are required (End Date must be after Start Date) before starting an iteration');
    }
  }
  if (body.taskIds !== undefined) data.taskIds = body.taskIds;
  if (body.teamLeaderId !== undefined) data.teamLeaderId = body.teamLeaderId;
  if (body.memberIds !== undefined) data.memberIds = body.memberIds;
  if (body.isArchived !== undefined) data.isArchived = body.isArchived;

  const updated = await prisma.sprint.update({
    where: { id },
    data,
  });

  // If status transitioned to ACTIVE or COMPLETED, log activity
  if (body.status && body.status !== existing.status) {
    try {
      await prisma.activity.create({
        data: {
          organizationId: 'org-001',
          projectId: existing.projectId,
          userId: body.userId || existing.createdById || 'u-admin-01',
          action: body.status === 'ACTIVE' ? 'started sprint' : 'completed sprint',
          entityType: 'SPRINT',
          entityId: id,
          entityTitle: updated.name,
        },
      });
    } catch {}
  }

  sendSuccess(res, updated);
}

export async function deleteSprint(req: Request, res: Response): Promise<void> {
  await assertCanManageSprint(req);
  const id = String(req.params.id);

  const existing = await prisma.sprint.findUnique({
    where: { id },
  });
  if (!existing) {
    throw ApiError.notFound('Sprint not found');
  }

  await prisma.sprint.delete({
    where: { id },
  });

  sendSuccess(res, { deleted: true, id });
}
