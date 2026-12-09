import type { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { sendCreated, sendSuccess } from '../utils/response';
import { ApiError } from '../utils/apiError';

export async function listWorkItems(req: Request, res: Response): Promise<void> {
  const { projectId, status, assigneeId, type } = req.query;

  const where: any = { isDeleted: false };
  if (projectId) where.projectId = String(projectId);
  if (status) where.status = String(status);
  if (assigneeId) where.assigneeId = String(assigneeId);
  if (type) {
    let t = String(type).toUpperCase();
    if (t === 'BUG') t = 'BUG_FIX';
    where.type = t;
  }

  const items = await prisma.workItem.findMany({
    where,
    orderBy: { createdAt: 'asc' },
  });

  sendSuccess(res, items);
}

export async function getWorkItem(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const item = await prisma.workItem.findFirst({
    where: {
      OR: [{ id }, { key: id }],
      isDeleted: false,
    },
  });

  if (!item) {
    throw ApiError.notFound(`Work item "${id}" not found`);
  }

  sendSuccess(res, item);
}

export async function createWorkItem(req: Request, res: Response): Promise<void> {
  const body = req.body;
  if (!body.title || !body.projectId) {
    throw ApiError.badRequest('title and projectId are required');
  }

  // Calculate next sequential stable key for this project (e.g. FM-105)
  let itemKey = body.key || body.issueKey;
  if (!itemKey) {
    const project = await prisma.project.findUnique({ where: { id: body.projectId }, select: { key: true } });
    const pfx = project?.key || 'TASK';
    const allProjectItems = await prisma.workItem.findMany({
      where: { projectId: body.projectId },
      select: { key: true },
    });
    let maxNum = 100;
    for (const it of allProjectItems) {
      if (it.key) {
        const parts = it.key.split('-');
        const n = parseInt(parts[parts.length - 1], 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }
    }
    itemKey = `${pfx}-${maxNum + 1}`;
  }

  // Normalize WorkItemType for PostgreSQL enum
  let workItemType: any = (body.type || 'TASK').toUpperCase();
  if (workItemType === 'BUG') workItemType = 'BUG_FIX';
  if (workItemType === 'SUBTASK' || workItemType === 'SUB-TASK') workItemType = 'SUB_TASK';
  if (!['EPIC', 'STORY', 'TASK', 'SUB_TASK', 'FEATURE', 'BUG_FIX', 'IMPROVEMENT'].includes(workItemType)) {
    workItemType = 'TASK';
  }

  // Normalize WorkItemStatus for PostgreSQL enum
  let workItemStatus: any = (body.status || 'TODO').toUpperCase();
  if (workItemStatus === 'OPEN' || workItemStatus === 'REOPENED') workItemStatus = 'TODO';
  else if (workItemStatus === 'FIXED') workItemStatus = 'TESTING';
  else if (workItemStatus === 'RETESTING') workItemStatus = 'RETEST';
  else if (workItemStatus === 'CLOSED') workItemStatus = 'DONE';
  else if (!['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'TESTING', 'BUG_FIX', 'RETEST', 'BLOCKED', 'DONE'].includes(workItemStatus)) {
    workItemStatus = 'TODO';
  }

  let reporterId = body.reporterId;
  if (!reporterId || reporterId === 'u-admin-01') {
    const adminUser = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
    reporterId = adminUser ? adminUser.id : (body.assigneeId || '008d00f4-47a3-4da1-81bf-85aed23ff993');
  }

  let resolvedPiId: string | null = body.piId ? String(body.piId) : null;
  if (!resolvedPiId && body.sprintId) {
    const sprint = await prisma.sprint.findUnique({ where: { id: String(body.sprintId) }, select: { piId: true } });
    resolvedPiId = sprint?.piId || null;
  }
  if (!resolvedPiId) {
    const project = await prisma.project.findUnique({ where: { id: body.projectId }, select: { piId: true } });
    resolvedPiId = project?.piId || null;
  }

  const rawAc = body.acceptanceCriteria;
  const acText = typeof rawAc === 'string'
    ? (rawAc || null)
    : (typeof body.acceptanceCriteriaText === 'string' ? (body.acceptanceCriteriaText || null) : null);
  const acChecklistVal = Array.isArray(body.acChecklist)
    ? body.acChecklist
    : (Array.isArray(rawAc) ? rawAc : []);

  const created = await prisma.workItem.create({
    data: {
      ...(body.id ? { id: body.id } : {}),
      key: itemKey,
      projectId: body.projectId,
      parentId: body.parentId || null,
      title: body.title,
      description: body.description || '',
      descriptionHtml: body.descriptionHtml || null,
      type: workItemType,
      status: workItemStatus,
      priority: body.priority || 'MEDIUM',
      resolution: body.resolution || null,
      assigneeId: body.assigneeId || null,
      ownerId: body.ownerId || null,
      reporterId: reporterId,
      sprintId: body.sprintId || null,
      piId: resolvedPiId,
      component: body.component || (Array.isArray(body.components) && body.components.length > 0 ? body.components.join(', ') : null),
      components: Array.isArray(body.components) ? body.components : (body.component ? body.component.split(',').map((s: string) => s.trim()).filter(Boolean) : []),
      severity: body.severity || null,
      environment: body.environment || null,
      reproducible: body.reproducible || null,
      rootCause: body.rootCause || null,
      functionalityIssue: body.functionalityIssue || null,
      stepsToReproduce: body.stepsToReproduce || null,
      expectedResult: body.expectedResult || null,
      actualResult: body.actualResult || null,
      acceptanceCriteria: acText,
      acChecklist: acChecklistVal,
      customCards: body.customCards !== undefined ? body.customCards : [],
      customFieldValues: body.customFieldValues !== undefined && typeof body.customFieldValues === 'object' ? body.customFieldValues : {},
      statusTransitions: Array.isArray(body.statusTransitions) ? body.statusTransitions : [],
      comments: Array.isArray(body.comments) ? body.comments : [],
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      targetStartDate: body.targetStartDate ? new Date(body.targetStartDate) : null,
      targetEndDate: body.targetEndDate ? new Date(body.targetEndDate) : null,
      storyPoints: body.storyPoints !== undefined && body.storyPoints !== null && body.storyPoints !== '' ? Number(body.storyPoints) : null,
      estimatedHours: body.estimatedHours !== undefined && body.estimatedHours !== null && body.estimatedHours !== '' ? Number(body.estimatedHours) : null,
      loggedHours: body.loggedHours !== undefined && body.loggedHours !== null && body.loggedHours !== '' ? Number(body.loggedHours) : 0,
      tags: Array.isArray(body.tags) ? body.tags : [],
      attachments: Array.isArray(body.attachments)
        ? body.attachments.map((a: any) => typeof a === 'string' ? a : JSON.stringify(a))
        : [],
    },
  });

  sendCreated(res, created);
}

export async function updateWorkItem(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const body = req.body;

  const existing = await prisma.workItem.findFirst({
    where: {
      OR: [{ id }, { key: id }],
    },
  });

  if (!existing) {
    throw ApiError.notFound(`Work item "${id}" not found`);
  }

  let normalizedStatus = body.status;
  if (normalizedStatus) {
    const s = String(normalizedStatus).toUpperCase();
    if (s === 'OPEN' || s === 'REOPENED') normalizedStatus = 'TODO';
    else if (s === 'FIXED') normalizedStatus = 'TESTING';
    else if (s === 'RETESTING') normalizedStatus = 'RETEST';
    else if (s === 'CLOSED') normalizedStatus = 'DONE';
  }

  const acUpdate: any = {};
  if (body.acceptanceCriteria !== undefined) {
    if (Array.isArray(body.acceptanceCriteria)) {
      acUpdate.acChecklist = body.acceptanceCriteria;
    } else {
      acUpdate.acceptanceCriteria = body.acceptanceCriteria || null;
    }
  }
  if (body.acceptanceCriteriaText !== undefined) {
    acUpdate.acceptanceCriteria = body.acceptanceCriteriaText || null;
  }
  if (body.acChecklist !== undefined) {
    acUpdate.acChecklist = Array.isArray(body.acChecklist) ? body.acChecklist : [];
  }

  let nextPiIdUpdate: { piId?: string | null } = {};
  if (body.piId !== undefined) {
    nextPiIdUpdate = { piId: body.piId ? String(body.piId) : null };
  } else if (body.sprintId !== undefined && body.sprintId !== existing.sprintId && body.sprintId) {
    const targetSprint = await prisma.sprint.findUnique({ where: { id: String(body.sprintId) }, select: { piId: true } });
    if (targetSprint?.piId) {
      nextPiIdUpdate = { piId: targetSprint.piId };
    }
  }

  const updated = await prisma.workItem.update({
    where: { id: existing.id },
    data: {
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.descriptionHtml !== undefined ? { descriptionHtml: body.descriptionHtml || null } : {}),
      ...(normalizedStatus !== undefined ? { status: normalizedStatus } : {}),
      ...(body.priority !== undefined ? { priority: body.priority } : {}),
      ...(body.resolution !== undefined ? { resolution: body.resolution || null } : {}),
      ...(body.parentId !== undefined ? { parentId: body.parentId || null } : {}),
      ...(body.assigneeId !== undefined ? { assigneeId: body.assigneeId || null } : {}),
      ...(body.ownerId !== undefined ? { ownerId: body.ownerId || null } : {}),
      ...(body.reporterId !== undefined ? { reporterId: body.reporterId } : {}),
      ...(body.sprintId !== undefined ? { sprintId: body.sprintId || null } : {}),
      ...nextPiIdUpdate,
      ...(body.dueDate !== undefined ? { dueDate: body.dueDate ? new Date(body.dueDate) : null } : {}),
      ...(body.targetStartDate !== undefined ? { targetStartDate: body.targetStartDate ? new Date(body.targetStartDate) : null } : {}),
      ...(body.targetEndDate !== undefined ? { targetEndDate: body.targetEndDate ? new Date(body.targetEndDate) : null } : {}),
      ...(body.storyPoints !== undefined ? { storyPoints: body.storyPoints !== null && body.storyPoints !== '' ? Number(body.storyPoints) : null } : {}),
      ...(body.estimatedHours !== undefined ? { estimatedHours: body.estimatedHours !== null && body.estimatedHours !== '' ? Number(body.estimatedHours) : null } : {}),
      ...(body.loggedHours !== undefined ? { loggedHours: body.loggedHours !== null && body.loggedHours !== '' ? Number(body.loggedHours) : 0 } : {}),
      ...acUpdate,
      ...(body.components !== undefined && Array.isArray(body.components) ? {
        components: body.components,
        component: body.components.length > 0 ? body.components.join(', ') : null
      } : (body.component !== undefined ? {
        component: body.component || null,
        components: body.component ? String(body.component).split(',').map((s: string) => s.trim()).filter(Boolean) : []
      } : {})),
      ...(body.tags !== undefined && Array.isArray(body.tags) ? { tags: body.tags } : {}),
      ...(body.severity !== undefined ? { severity: body.severity || null } : {}),
      ...(body.environment !== undefined ? { environment: body.environment || null } : {}),
      ...(body.reproducible !== undefined ? { reproducible: body.reproducible || null } : {}),
      ...(body.rootCause !== undefined ? { rootCause: body.rootCause || null } : {}),
      ...(body.functionalityIssue !== undefined ? { functionalityIssue: body.functionalityIssue || null } : {}),
      ...(body.stepsToReproduce !== undefined ? { stepsToReproduce: body.stepsToReproduce || null } : {}),
      ...(body.expectedResult !== undefined ? { expectedResult: body.expectedResult || null } : {}),
      ...(body.actualResult !== undefined ? { actualResult: body.actualResult || null } : {}),
      ...(body.customCards !== undefined ? { customCards: body.customCards } : {}),
      ...(body.customFieldValues !== undefined && typeof body.customFieldValues === 'object' ? { customFieldValues: body.customFieldValues } : {}),
      ...(body.statusTransitions !== undefined ? { statusTransitions: Array.isArray(body.statusTransitions) ? body.statusTransitions : [] } : {}),
      ...(body.comments !== undefined ? { comments: Array.isArray(body.comments) ? body.comments : [] } : {}),
      ...(body.attachments !== undefined ? {
        attachments: Array.isArray(body.attachments)
          ? body.attachments.map((a: any) => typeof a === 'string' ? a : JSON.stringify(a))
          : []
      } : {}),
      ...(body.isDeleted !== undefined ? { isDeleted: body.isDeleted } : {}),
    },
  });

  sendSuccess(res, updated);
}

export async function deleteWorkItem(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);

  // Role check: Only ADMIN or PROJECT_MANAGER can delete work items
  if (req.user && req.user.role !== 'ADMIN' && req.user.role !== 'PROJECT_MANAGER') {
    throw ApiError.forbidden('Only Admin and Project Manager can delete work items');
  }

  // Find item by id or key
  const item = await prisma.workItem.findFirst({
    where: {
      OR: [{ id }, { key: id }],
      isDeleted: false,
    },
  });

  if (!item) {
    // If already deleted or not found, still return success to keep UI idempotent
    sendSuccess(res, { deleted: true, id });
    return;
  }

  // Soft delete item and any direct child items
  await prisma.workItem.update({
    where: { id: item.id },
    data: { isDeleted: true },
  });

  await prisma.workItem.updateMany({
    where: { parentId: item.id },
    data: { isDeleted: true },
  });

  sendSuccess(res, { deleted: true, id: item.id, key: item.key, title: item.title });
}

export async function listWorkItemLinks(req: Request, res: Response): Promise<void> {
  const { taskId, projectId } = req.query;
  const where: any = {};

  if (taskId) {
    const tId = String(taskId);
    where.OR = [{ taskId: tId }, { dependsOnTaskId: tId }];
  } else if (projectId) {
    const projectItems = await prisma.workItem.findMany({
      where: { projectId: String(projectId), isDeleted: false },
      select: { id: true },
    });
    const ids = projectItems.map((i) => i.id);
    if (ids.length === 0) {
      sendSuccess(res, []);
      return;
    }
    where.OR = [{ taskId: { in: ids } }, { dependsOnTaskId: { in: ids } }];
  }

  const links = await prisma.workItemLink.findMany({
    where,
    orderBy: { createdAt: 'asc' },
  });

  sendSuccess(res, links);
}

export async function createWorkItemLink(req: Request, res: Response): Promise<void> {
  const body = req.body || {};
  const rawTaskId = String(body.taskId || '').trim();
  const rawDependsOnId = String(body.dependsOnTaskId || '').trim();
  const linkType = String(body.type || 'BLOCKS').trim().toUpperCase();
  const comment = body.comment ? String(body.comment).trim() : null;

  if (!rawTaskId || !rawDependsOnId) {
    throw ApiError.badRequest('taskId and dependsOnTaskId are required');
  }

  const [taskItem, targetItem] = await Promise.all([
    prisma.workItem.findFirst({ where: { OR: [{ id: rawTaskId }, { key: rawTaskId }], isDeleted: false }, select: { id: true } }),
    prisma.workItem.findFirst({ where: { OR: [{ id: rawDependsOnId }, { key: rawDependsOnId }], isDeleted: false }, select: { id: true } }),
  ]);

  if (!taskItem || !targetItem) {
    throw ApiError.notFound('Both linked work items must exist');
  }

  if (taskItem.id === targetItem.id) {
    throw ApiError.badRequest('A work item cannot be linked to itself');
  }

  const existing = await prisma.workItemLink.findFirst({
    where: {
      taskId: taskItem.id,
      dependsOnTaskId: targetItem.id,
      type: linkType,
    },
  });

  if (existing) {
    sendSuccess(res, existing);
    return;
  }

  const created = await prisma.workItemLink.create({
    data: {
      ...(body.id ? { id: String(body.id) } : {}),
      taskId: taskItem.id,
      dependsOnTaskId: targetItem.id,
      type: linkType,
      comment,
    },
  });

  sendCreated(res, created);
}

export async function deleteWorkItemLink(req: Request, res: Response): Promise<void> {
  const linkId = String(req.params.linkId);
  const existing = await prisma.workItemLink.findUnique({ where: { id: linkId } });
  if (existing) {
    await prisma.workItemLink.delete({ where: { id: linkId } });
  }
  sendSuccess(res, { deleted: true, id: linkId });
}
