import type { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { sendCreated, sendSuccess } from '../utils/response';
import { ApiError } from '../utils/apiError';

function computePiEndDate(startDate: Date, durationMonths: number): Date {
  const end = new Date(startDate.getTime());
  end.setUTCMonth(end.getUTCMonth() + durationMonths);
  end.setUTCDate(end.getUTCDate() - 1);
  return end;
}

const piInclude = {
  sprints: {
    where: { isArchived: false },
    orderBy: { iterationNumber: 'asc' as const },
  },
  projects: {
    include: { memberships: true },
    orderBy: { updatedAt: 'desc' as const },
  },
  projectAllocations: {
    include: {
      project: {
        select: {
          id: true,
          key: true,
          name: true,
          status: true,
          progress: true,
          projectManagerId: true,
          startDate: true,
          targetDate: true,
          piId: true,
        },
      },
    },
    orderBy: { updatedAt: 'desc' as const },
  },
};

export async function listProgramIncrements(req: Request, res: Response): Promise<void> {
  const { projectId, organizationId, status } = req.query;
  const orgId = organizationId ? String(organizationId) : req.user?.organizationId || 'org-001';

  const where: any = { organizationId: orgId };
  if (status) {
    where.status = String(status).toUpperCase();
  }
  if (projectId) {
    const pid = String(projectId);
    where.OR = [
      { projectId: pid },
      { projects: { some: { id: pid } } },
      { projectAllocations: { some: { projectId: pid } } },
      { sprints: { some: { projectId: pid } } },
    ];
  }

  const pis = await prisma.programIncrement.findMany({
    where,
    include: piInclude,
    orderBy: { number: 'asc' },
  });

  sendSuccess(res, pis);
}

async function assertCanManageProgramIncrements(req: Request, fallbackUserId?: string | null): Promise<void> {
  if (fallbackUserId) {
    const actor = await prisma.user.findUnique({
      where: { id: String(fallbackUserId) },
      select: { role: true },
    });
    if (actor && actor.role !== 'ADMIN') {
      throw ApiError.forbidden('Only Administrators can create or manage Program Increments');
    }
  }

  if (req.user?.role !== 'ADMIN') {
    throw ApiError.forbidden('Only Administrators can create or manage Program Increments');
  }
}

export async function createProgramIncrement(req: Request, res: Response): Promise<void> {
  const body = req.body;
  await assertCanManageProgramIncrements(req, body.createdById);

  const organizationId = String(body.organizationId || req.user?.organizationId || 'org-001');
  const projectId = body.projectId ? String(body.projectId).trim() : null;

  let piNumber: number;
  if (body.number !== undefined && body.number !== null && body.number !== '') {
    piNumber = Number(body.number);
    if (!Number.isInteger(piNumber) || piNumber < 1) {
      throw ApiError.badRequest('number must be a positive integer');
    }
  } else {
    const existingMax = await prisma.programIncrement.aggregate({
      where: projectId ? { projectId } : { organizationId },
      _max: { number: true },
    });
    piNumber = (existingMax._max.number || 0) + 1;
  }

  if (body.creationRequestId) {
    const existing = await prisma.programIncrement.findFirst({
      where: { creationRequestId: String(body.creationRequestId) },
      include: piInclude,
    });
    if (existing) {
      sendSuccess(res, existing);
      return;
    }
  }

  const conflict = await prisma.programIncrement.findFirst({
    where: projectId
      ? { projectId, number: piNumber }
      : { organizationId, projectId: null, number: piNumber },
  });
  if (conflict) {
    throw ApiError.conflict(
      projectId
        ? `PI ${piNumber} already exists for this project`
        : `PI ${piNumber} already exists in this organization`,
    );
  }

  let durationMonths: number | null = null;
  if (body.durationMonths !== undefined && body.durationMonths !== null && body.durationMonths !== '') {
    durationMonths = Number(body.durationMonths);
    if (!Number.isInteger(durationMonths) || durationMonths < 1 || durationMonths > 24) {
      throw ApiError.badRequest('durationMonths must be an integer between 1 and 24');
    }
  }

  const startDate = body.startDate ? new Date(body.startDate) : new Date();
  let endDate = body.endDate ? new Date(body.endDate) : null;
  if (!endDate && durationMonths) {
    endDate = computePiEndDate(startDate, durationMonths);
  }

  const id = body.id || `pi-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const name = body.name ? String(body.name).trim() : `PI ${piNumber}`;

  const created = await prisma.programIncrement.create({
    data: {
      id,
      organizationId,
      projectId,
      number: piNumber,
      name,
      title: body.title || null,
      description: body.description || '',
      goal: body.goal || '',
      status: body.status || 'PLANNED',
      durationMonths,
      startDate,
      endDate,
      iterationDurationDays: body.iterationDurationDays ? Number(body.iterationDurationDays) : null,
      creationRequestId: body.creationRequestId || null,
      createdById: body.createdById || req.user?.id || null,
    },
    include: piInclude,
  });

  try {
    await prisma.activity.create({
      data: {
        organizationId,
        projectId: projectId || null,
        userId: body.createdById || req.user?.id || 'u-admin-01',
        action: `created ${name}${durationMonths ? ` (${durationMonths} months)` : ''}`,
        entityType: 'PROGRAM_INCREMENT',
        entityId: created.id,
        entityTitle: name,
      },
    });
  } catch {}

  sendCreated(res, created);
}

export async function updateProgramIncrement(req: Request, res: Response): Promise<void> {
  await assertCanManageProgramIncrements(req);
  const id = String(req.params.id);
  const body = req.body || {};

  const existing = await prisma.programIncrement.findUnique({ where: { id } });
  if (!existing) {
    throw ApiError.notFound('Program Increment not found');
  }

  const data: Record<string, any> = {};
  if (body.name !== undefined) data.name = String(body.name).trim();
  if (body.title !== undefined) data.title = body.title ? String(body.title).trim() : null;
  if (body.description !== undefined) data.description = String(body.description || '');
  if (body.goal !== undefined) data.goal = String(body.goal || '');
  if (body.status !== undefined) data.status = String(body.status).toUpperCase();
  if (body.durationMonths !== undefined) {
    data.durationMonths = body.durationMonths ? Number(body.durationMonths) : null;
  }
  if (body.startDate !== undefined) {
    data.startDate = body.startDate ? new Date(body.startDate) : null;
  }
  if (body.endDate !== undefined) {
    data.endDate = body.endDate ? new Date(body.endDate) : null;
  } else if (data.durationMonths && (data.startDate || existing.startDate)) {
    data.endDate = computePiEndDate(data.startDate || existing.startDate!, data.durationMonths);
  }
  if (body.iterationDurationDays !== undefined) {
    data.iterationDurationDays = body.iterationDurationDays ? Number(body.iterationDurationDays) : null;
  }

  const updated = await prisma.programIncrement.update({
    where: { id },
    data,
    include: piInclude,
  });

  sendSuccess(res, updated);
}

export async function transferProjectToPi(req: Request, res: Response): Promise<void> {
  const actorRole = req.user?.role;
  if (actorRole !== 'ADMIN' && actorRole !== 'PROJECT_MANAGER') {
    throw ApiError.forbidden('Only Administrators or Project Managers can transfer projects between PIs');
  }

  const projectId = String(req.params.id || req.body?.projectId || '').trim();
  const targetPiId = String(req.body?.targetPiId || '').trim();
  const sourcePiParam = req.params.piId
    ? String(req.params.piId).trim()
    : (req.body?.sourcePiId ? String(req.body.sourcePiId).trim() : null);
  const moveIncompleteToBacklog = req.body?.moveIncompleteToBacklog !== false;
  const extendTargetDate = req.body?.extendTargetDate !== false;
  const notes = String(req.body?.notes || '').trim();

  if (!projectId || !targetPiId) {
    throw ApiError.badRequest('projectId and targetPiId are required');
  }

  const [project, targetPi] = await Promise.all([
    prisma.project.findUnique({ where: { id: projectId } }),
    prisma.programIncrement.findUnique({ where: { id: targetPiId } }),
  ]);

  if (!project) {
    throw ApiError.notFound(`Project "${projectId}" not found`);
  }
  if (!targetPi) {
    throw ApiError.notFound(`Target Program Increment "${targetPiId}" not found`);
  }
  if (project.status === 'COMPLETED') {
    throw ApiError.badRequest('Completed projects do not need to be transferred to another PI');
  }

  const sourcePiId = sourcePiParam || project.piId || null;
  if (sourcePiId === targetPiId) {
    throw ApiError.badRequest('Project is already assigned to this Program Increment');
  }

  const sourcePi = sourcePiId
    ? await prisma.programIncrement.findUnique({ where: { id: sourcePiId } })
    : null;

  const actorId = req.user?.id || 'u-admin-01';
  const now = new Date();

  const result = await prisma.$transaction(async (tx) => {
    if (sourcePiId) {
      await tx.projectPiAllocation.upsert({
        where: { projectId_piId: { projectId, piId: sourcePiId } },
        create: {
          projectId,
          piId: sourcePiId,
          status: 'TRANSFERRED',
          transferredToPiId: targetPiId,
          transferredAt: now,
          transferredById: actorId,
          notes,
        },
        update: {
          status: 'TRANSFERRED',
          transferredToPiId: targetPiId,
          transferredAt: now,
          transferredById: actorId,
          ...(notes ? { notes } : {}),
        },
      });
    }

    await tx.projectPiAllocation.upsert({
      where: { projectId_piId: { projectId, piId: targetPiId } },
      create: {
        projectId,
        piId: targetPiId,
        status: 'ACTIVE',
        transferredFromPiId: sourcePiId,
        notes,
      },
      update: {
        status: 'ACTIVE',
        transferredFromPiId: sourcePiId,
        transferredToPiId: null,
        transferredAt: null,
        ...(notes ? { notes } : {}),
      },
    });

    const projectUpdateData: Record<string, any> = {
      piId: targetPiId,
    };
    if (extendTargetDate && targetPi.endDate) {
      projectUpdateData.targetDate = targetPi.endDate;
    }

    const updatedProject = await tx.project.update({
      where: { id: projectId },
      data: projectUpdateData,
      include: {
        memberships: true,
        pi: true,
        piAllocations: { orderBy: { updatedAt: 'desc' } },
      },
    });

    let movedIncompleteTaskCount = 0;
    let movedIncompleteSprintsCount = 0;
    let keptCompletedSprintsCount = 0;
    let keptCompletedTaskCount = 0;

    if (sourcePiId) {
      const existingTargetSprints = await tx.sprint.findMany({
        where: { projectId, piId: targetPiId },
        select: { iterationNumber: true },
      });
      let nextSeq = existingTargetSprints.reduce((max, s) => {
        const part = Number(String(s.iterationNumber || '').split('.')[1]);
        return Number.isFinite(part) && part > max ? part : max;
      }, 0);

      const allocTargetSprintIdentity = (oldIterNum?: string | null, oldName?: string | null) => {
        nextSeq += 1;
        const iterationNumber = `${targetPi.number}.${nextSeq}`;
        const trimmedName = String(oldName || '').trim();
        const trimmedOldNum = String(oldIterNum || '').trim();
        const isGeneric = !trimmedName || trimmedName === trimmedOldNum;
        const name = isGeneric
          ? (trimmedOldNum ? `${iterationNumber} (from ${trimmedOldNum})` : iterationNumber)
          : trimmedName;
        return { iterationNumber, name };
      };

      const sourceSprints = await tx.sprint.findMany({
        where: { projectId, piId: sourcePiId, isArchived: false },
        orderBy: { iterationNumber: 'asc' },
      });
      const sourceSprintIds = sourceSprints.map((s) => s.id);

      const sourceItemsWhereOr: any[] = [{ piId: sourcePiId }];
      if (sourceSprintIds.length > 0) {
        sourceItemsWhereOr.push({ sprintId: { in: sourceSprintIds } });
      }
      if (project.piId === sourcePiId) {
        sourceItemsWhereOr.push({ piId: null, sprintId: null });
      }

      const sourceItems = await tx.workItem.findMany({
        where: {
          projectId,
          isDeleted: false,
          OR: sourceItemsWhereOr,
        },
        select: {
          id: true,
          type: true,
          status: true,
          sprintId: true,
          piId: true,
          parentId: true,
        },
      });

      const itemsBySprint = new Map<string, typeof sourceItems>();
      for (const item of sourceItems) {
        if (item.sprintId) {
          const list = itemsBySprint.get(item.sprintId) || [];
          list.push(item);
          itemsBySprint.set(item.sprintId, list);
        }
      }

      const movedItemIds = new Set<string>();
      const backlogItemIdsToMove: string[] = [];
      const stayInSourceDoneIds: string[] = [];

      for (const sprint of sourceSprints) {
        const sprintItems = itemsBySprint.get(sprint.id) || [];
        const doneItems = sprintItems.filter((w) => w.status === 'DONE');
        const incompleteItems = sprintItems.filter((w) => w.status !== 'DONE');

        if (sprint.status === 'COMPLETED') {
          // Completed sprint and its completed work stay in sourcePiId.
          keptCompletedSprintsCount += 1;
          for (const d of doneItems) {
            stayInSourceDoneIds.push(d.id);
            keptCompletedTaskCount += 1;
          }
          if (incompleteItems.length > 0 && moveIncompleteToBacklog) {
            const incIds = incompleteItems.map((w) => w.id);
            await tx.sprint.update({
              where: { id: sprint.id },
              data: { taskIds: doneItems.map((d) => d.id) },
            });
            for (const id of incIds) {
              movedItemIds.add(id);
              backlogItemIdsToMove.push(id);
            }
          }
          continue;
        }

        // Incomplete sprint (ACTIVE / PLANNED)
        if (doneItems.length === 0) {
          // No completed work inside -> move the entire incomplete sprint to targetPiId.
          const nextId = allocTargetSprintIdentity(sprint.iterationNumber, sprint.name);
          await tx.sprint.update({
            where: { id: sprint.id },
            data: {
              piId: targetPiId,
              iterationNumber: nextId.iterationNumber,
              name: nextId.name,
            },
          });
          movedIncompleteSprintsCount += 1;

          if (incompleteItems.length > 0) {
            const incIds = incompleteItems.map((w) => w.id);
            await tx.workItem.updateMany({
              where: { id: { in: incIds } },
              data: { piId: targetPiId },
            });
            for (const id of incIds) movedItemIds.add(id);
          }
        } else if (incompleteItems.length > 0) {
          // Mixed sprint (has DONE work + incomplete work):
          // Keep completed part frozen in sourcePiId, and spin up carried-over sprint in targetPiId for incomplete items.
          await tx.sprint.update({
            where: { id: sprint.id },
            data: {
              status: 'COMPLETED',
              taskIds: doneItems.map((d) => d.id),
            },
          });
          keptCompletedSprintsCount += 1;
          for (const d of doneItems) {
            stayInSourceDoneIds.push(d.id);
            keptCompletedTaskCount += 1;
          }

          const nextId = allocTargetSprintIdentity(sprint.iterationNumber, sprint.name);
          const carriedSprintId = `spr-${Date.now()}-${nextSeq}-${Math.random().toString(36).slice(2, 6)}`;
          const incIds = incompleteItems.map((w) => w.id);
          await tx.sprint.create({
            data: {
              id: carriedSprintId,
              projectId,
              piId: targetPiId,
              iterationNumber: nextId.iterationNumber,
              name: nextId.name,
              goal: sprint.goal || '',
              status: sprint.status,
              startDate: sprint.startDate,
              endDate: sprint.endDate,
              taskIds: incIds,
              teamLeaderId: sprint.teamLeaderId,
              memberIds: sprint.memberIds,
              isArchived: false,
              createdById: actorId,
            },
          });
          movedIncompleteSprintsCount += 1;

          await tx.workItem.updateMany({
            where: { id: { in: incIds } },
            data: {
              sprintId: moveIncompleteToBacklog ? carriedSprintId : sprint.id,
              piId: targetPiId,
            },
          });
          for (const id of incIds) movedItemIds.add(id);
        } else {
          // Non-completed sprint status, yet all its items are DONE and 0 incomplete -> keep completed work in sourcePiId.
          keptCompletedSprintsCount += 1;
          for (const d of doneItems) {
            stayInSourceDoneIds.push(d.id);
            keptCompletedTaskCount += 1;
          }
        }
      }

      // Handle unassigned / backlog items in sourcePiId (Epics, Stories, Tasks, Subtasks, Bugs not in moved sprints)
      const sourceSprintIdSet = new Set(sourceSprintIds);
      for (const item of sourceItems) {
        if (movedItemIds.has(item.id)) continue;
        if (item.sprintId && sourceSprintIdSet.has(item.sprintId)) {
          // Already processed inside its sprint above
          continue;
        }
        if (item.status === 'DONE') {
          stayInSourceDoneIds.push(item.id);
          keptCompletedTaskCount += 1;
        } else {
          movedItemIds.add(item.id);
          backlogItemIdsToMove.push(item.id);
        }
      }

      if (stayInSourceDoneIds.length > 0) {
        await tx.workItem.updateMany({
          where: { id: { in: stayInSourceDoneIds } },
          data: { piId: sourcePiId },
        });
      }

      if (backlogItemIdsToMove.length > 0) {
        await tx.workItem.updateMany({
          where: { id: { in: backlogItemIdsToMove } },
          data: { sprintId: null, piId: targetPiId },
        });
      }

      movedIncompleteTaskCount = movedItemIds.size;
    }

    return {
      updatedProject,
      movedIncompleteTaskCount,
      movedIncompleteSprintsCount,
      keptCompletedSprintsCount,
      keptCompletedTaskCount,
    };
  });

  try {
    await prisma.activity.create({
      data: {
        organizationId: project.organizationId || 'org-001',
        projectId,
        userId: actorId,
        action: `rolled over ${result.movedIncompleteSprintsCount} sprint(s) and ${result.movedIncompleteTaskCount} incomplete item(s) for "${project.name}"${sourcePi ? ` from ${sourcePi.name}` : ''} to ${targetPi.name}`,
        entityType: 'PROJECT',
        entityId: projectId,
        entityTitle: project.name,
        metadata: {
          sourcePiId,
          targetPiId,
          movedIncompleteTaskCount: result.movedIncompleteTaskCount,
          movedIncompleteSprintsCount: result.movedIncompleteSprintsCount,
          keptCompletedSprintsCount: result.keptCompletedSprintsCount,
          keptCompletedTaskCount: result.keptCompletedTaskCount,
        },
      },
    });
  } catch {}

  sendSuccess(res, {
    project: result.updatedProject,
    sourcePiId,
    targetPiId,
    movedIncompleteTaskCount: result.movedIncompleteTaskCount,
    movedIncompleteSprintsCount: result.movedIncompleteSprintsCount,
    keptCompletedSprintsCount: result.keptCompletedSprintsCount,
    keptCompletedTaskCount: result.keptCompletedTaskCount,
  });
}

export async function deleteProgramIncrement(req: Request, res: Response): Promise<void> {
  await assertCanManageProgramIncrements(req);
  const id = String(req.params.id);

  const existing = await prisma.programIncrement.findUnique({
    where: { id },
  });
  if (!existing) {
    throw ApiError.notFound('Program Increment not found');
  }

  await prisma.programIncrement.delete({
    where: { id },
  });

  sendSuccess(res, { deleted: true, id });
}
