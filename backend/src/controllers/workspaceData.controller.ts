import type { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { sendCreated, sendSuccess } from '../utils/response';
import { ApiError } from '../utils/apiError';

const DEFAULT_ORG_ID = 'org-001';

async function ensureOrganization(orgId = DEFAULT_ORG_ID) {
  const existing = await prisma.organization.findUnique({ where: { id: orgId } });
  if (existing) return existing;
  return prisma.organization.create({
    data: {
      id: orgId,
      name: 'Invictus Tec',
      slug: 'invictus-tec',
      storageUsedBytes: 0,
      storageLimitBytes: 10 * 1024 * 1024 * 1024,
      storagePlan: 'STARTER',
      maxFileSizeLimitBytes: 25 * 1024 * 1024,
      perUserStorageLimitBytes: 2 * 1024 * 1024 * 1024,
      adminSettings: {},
      auditLog: [],
    },
  });
}

// ---- ORGANIZATION & ADMIN SETTINGS ----

export async function getOrganization(req: Request, res: Response): Promise<void> {
  const orgId = String(req.user?.organizationId || DEFAULT_ORG_ID);
  const org = await ensureOrganization(orgId);
  sendSuccess(res, org);
}

export async function updateOrganization(req: Request, res: Response): Promise<void> {
  const orgId = String(req.user?.organizationId || DEFAULT_ORG_ID);
  await ensureOrganization(orgId);
  const body = req.body || {};

  const updated = await prisma.organization.update({
    where: { id: orgId },
    data: {
      ...(body.name !== undefined ? { name: String(body.name) } : {}),
      ...(body.slug !== undefined ? { slug: String(body.slug) } : {}),
      ...(body.storagePlan !== undefined ? { storagePlan: String(body.storagePlan) } : {}),
      ...(body.storageLimitBytes !== undefined ? { storageLimitBytes: Number(body.storageLimitBytes) } : {}),
      ...(body.storageUsedBytes !== undefined ? { storageUsedBytes: Number(body.storageUsedBytes) } : {}),
      ...(body.maxFileSizeLimitBytes !== undefined ? { maxFileSizeLimitBytes: Number(body.maxFileSizeLimitBytes) } : {}),
      ...(body.perUserStorageLimitBytes !== undefined ? { perUserStorageLimitBytes: Number(body.perUserStorageLimitBytes) } : {}),
    },
  });
  sendSuccess(res, updated);
}

export async function getAdminSettings(req: Request, res: Response): Promise<void> {
  const orgId = String(req.user?.organizationId || DEFAULT_ORG_ID);
  const org = await ensureOrganization(orgId);
  sendSuccess(res, {
    settings: org.adminSettings && typeof org.adminSettings === 'object' ? org.adminSettings : {},
    auditLog: Array.isArray(org.auditLog) ? org.auditLog : [],
  });
}

export async function updateAdminSettings(req: Request, res: Response): Promise<void> {
  const orgId = String(req.user?.organizationId || DEFAULT_ORG_ID);
  const org = await ensureOrganization(orgId);
  const body = req.body || {};

  const prevSettings = (org.adminSettings && typeof org.adminSettings === 'object' ? org.adminSettings : {}) as Record<string, any>;
  const nextSettings = body.settings !== undefined ? body.settings : prevSettings;
  const nextAudit = Array.isArray(body.auditLog) ? body.auditLog.slice(0, 500) : (Array.isArray(org.auditLog) ? org.auditLog : []);

  const orgNameFromSettings = nextSettings?.general?.organizationName;
  const updated = await prisma.organization.update({
    where: { id: orgId },
    data: {
      adminSettings: nextSettings,
      auditLog: nextAudit,
      ...(typeof orgNameFromSettings === 'string' && orgNameFromSettings.trim()
        ? {
            name: orgNameFromSettings.trim(),
            slug: orgNameFromSettings.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || org.slug,
          }
        : {}),
    },
  });

  sendSuccess(res, {
    settings: updated.adminSettings || {},
    auditLog: updated.auditLog || [],
    organization: updated,
  });
}

// ---- TODOS ----

export async function listTodos(req: Request, res: Response): Promise<void> {
  const targetUserId = req.query.userId ? String(req.query.userId) : req.user?.id;
  const where = targetUserId ? { userId: targetUserId } : {};
  const todos = await prisma.todo.findMany({
    where,
    orderBy: { createdAt: 'desc' },
  });
  sendSuccess(res, todos);
}

export async function createTodo(req: Request, res: Response): Promise<void> {
  const body = req.body || {};
  const userId = String(body.userId || req.user?.id || '').trim();
  const title = String(body.title || '').trim();
  if (!userId || !title) {
    throw ApiError.badRequest('userId and title are required');
  }

  const created = await prisma.todo.create({
    data: {
      ...(body.id ? { id: String(body.id) } : {}),
      userId,
      taskId: body.taskId ? String(body.taskId) : null,
      projectId: body.projectId ? String(body.projectId) : null,
      title,
      notes: body.notes !== undefined ? String(body.notes) : '',
      priority: String(body.priority || 'MEDIUM').toUpperCase(),
      source: String(body.source || 'PERSONAL').toUpperCase(),
      completed: Boolean(body.completed),
      completedAt: body.completedAt ? new Date(body.completedAt) : null,
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
    },
  });
  sendCreated(res, created);
}

export async function updateTodo(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const body = req.body || {};
  const existing = await prisma.todo.findUnique({ where: { id } });
  if (!existing) {
    throw ApiError.notFound(`Todo "${id}" not found`);
  }

  const updated = await prisma.todo.update({
    where: { id },
    data: {
      ...(body.title !== undefined ? { title: String(body.title) } : {}),
      ...(body.notes !== undefined ? { notes: String(body.notes) } : {}),
      ...(body.priority !== undefined ? { priority: String(body.priority).toUpperCase() } : {}),
      ...(body.completed !== undefined ? { completed: Boolean(body.completed) } : {}),
      ...(body.completedAt !== undefined ? { completedAt: body.completedAt ? new Date(body.completedAt) : null } : {}),
      ...(body.dueDate !== undefined ? { dueDate: body.dueDate ? new Date(body.dueDate) : null } : {}),
    },
  });
  sendSuccess(res, updated);
}

export async function deleteTodo(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const existing = await prisma.todo.findUnique({ where: { id } });
  if (existing) {
    await prisma.todo.delete({ where: { id } });
  }
  sendSuccess(res, { deleted: true, id });
}

// ---- USER PREFERENCES ----

export async function getUserPreferences(req: Request, res: Response): Promise<void> {
  const userId = req.user?.id;
  if (!userId) {
    sendSuccess(res, {});
    return;
  }
  const rows = await prisma.userPreference.findMany({ where: { userId } });
  const map: Record<string, any> = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  sendSuccess(res, map);
}

export async function upsertUserPreference(req: Request, res: Response): Promise<void> {
  const userId = req.user?.id;
  if (!userId) {
    throw ApiError.unauthorized('Authentication required');
  }
  const key = String(req.params.key || '').trim();
  if (!key) {
    throw ApiError.badRequest('Preference key is required');
  }
  const value = req.body?.value !== undefined ? req.body.value : req.body;

  const saved = await prisma.userPreference.upsert({
    where: { userId_key: { userId, key } },
    update: { value },
    create: { userId, key, value },
  });
  sendSuccess(res, saved);
}

// ---- FILE RECORDS ----

export async function listFileRecords(req: Request, res: Response): Promise<void> {
  const { projectId, taskId, bugId } = req.query;
  const where: any = { isDeleted: false };
  if (projectId) where.projectId = String(projectId);
  if (taskId) where.taskId = String(taskId);
  if (bugId) where.bugId = String(bugId);

  const records = await prisma.fileRecord.findMany({
    where,
    orderBy: { createdAt: 'desc' },
  });
  sendSuccess(res, records);
}

export async function createFileRecord(req: Request, res: Response): Promise<void> {
  const body = req.body || {};
  if (!body.fileName || !body.fileUrl) {
    throw ApiError.badRequest('fileName and fileUrl are required');
  }

  const orgId = String(body.organizationId || DEFAULT_ORG_ID);
  const fileSize = Number(body.fileSize || 0);
  const created = await prisma.fileRecord.create({
    data: {
      ...(body.id ? { id: String(body.id) } : {}),
      organizationId: orgId,
      projectId: body.projectId ? String(body.projectId) : null,
      taskId: body.taskId ? String(body.taskId) : null,
      bugId: body.bugId ? String(body.bugId) : null,
      uploadedById: body.uploadedById ? String(body.uploadedById) : req.user?.id || null,
      fileName: String(body.fileName),
      originalFileName: body.originalFileName ? String(body.originalFileName) : String(body.fileName),
      fileUrl: String(body.fileUrl),
      fileSize,
      mimeType: String(body.mimeType || 'application/octet-stream'),
      checksum: body.checksum ? String(body.checksum) : null,
      version: Number(body.version || 1),
      versionGroupId: body.versionGroupId ? String(body.versionGroupId) : null,
      isLatestVersion: body.isLatestVersion !== undefined ? Boolean(body.isLatestVersion) : true,
      isDeleted: false,
    },
  });

  if (fileSize > 0) {
    await ensureOrganization(orgId);
    await prisma.organization.update({
      where: { id: orgId },
      data: { storageUsedBytes: { increment: fileSize } },
    });
  }

  sendCreated(res, created);
}

export async function deleteFileRecord(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const existing = await prisma.fileRecord.findUnique({ where: { id } });
  if (existing && !existing.isDeleted) {
    await prisma.fileRecord.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedById: req.user?.id || null,
      },
    });
    if (existing.fileSize > 0) {
      const org = await ensureOrganization(existing.organizationId);
      const nextUsed = Math.max(0, (org.storageUsedBytes || 0) - existing.fileSize);
      await prisma.organization.update({
        where: { id: existing.organizationId },
        data: { storageUsedBytes: nextUsed },
      });
    }
  }
  sendSuccess(res, { deleted: true, id });
}

// ---- RELEASES ----

export async function listReleases(req: Request, res: Response): Promise<void> {
  const { projectId } = req.query;
  const rows = await prisma.release.findMany({
    where: projectId ? { projectId: String(projectId) } : {},
    orderBy: { createdAt: 'desc' },
  });
  sendSuccess(res, rows);
}

export async function createRelease(req: Request, res: Response): Promise<void> {
  const body = req.body || {};
  if (!body.projectId || !body.name) {
    throw ApiError.badRequest('projectId and name are required');
  }
  const created = await prisma.release.create({
    data: {
      ...(body.id ? { id: String(body.id) } : {}),
      projectId: String(body.projectId),
      name: String(body.name),
      version: body.version ? String(body.version) : null,
      description: body.description ? String(body.description) : '',
      status: String(body.status || 'PLANNED'),
      releaseDate: body.releaseDate ? new Date(body.releaseDate) : null,
      progress: Number(body.progress || 0),
      taskIds: Array.isArray(body.taskIds) ? body.taskIds.map(String) : [],
      createdById: body.createdById ? String(body.createdById) : req.user?.id || null,
    },
  });
  sendCreated(res, created);
}

export async function updateRelease(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const body = req.body || {};
  const existing = await prisma.release.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound(`Release "${id}" not found`);

  const updated = await prisma.release.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: String(body.name) } : {}),
      ...(body.version !== undefined ? { version: body.version ? String(body.version) : null } : {}),
      ...(body.description !== undefined ? { description: String(body.description) } : {}),
      ...(body.status !== undefined ? { status: String(body.status) } : {}),
      ...(body.releaseDate !== undefined ? { releaseDate: body.releaseDate ? new Date(body.releaseDate) : null } : {}),
      ...(body.progress !== undefined ? { progress: Number(body.progress) } : {}),
      ...(body.taskIds !== undefined ? { taskIds: Array.isArray(body.taskIds) ? body.taskIds.map(String) : [] } : {}),
    },
  });
  sendSuccess(res, updated);
}

export async function deleteRelease(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const existing = await prisma.release.findUnique({ where: { id } });
  if (existing) await prisma.release.delete({ where: { id } });
  sendSuccess(res, { deleted: true, id });
}

// ---- AUTOMATION RULES ----

export async function listAutomations(req: Request, res: Response): Promise<void> {
  const { projectId } = req.query;
  const rows = await prisma.automationRule.findMany({
    where: projectId ? { projectId: String(projectId) } : {},
    orderBy: { createdAt: 'desc' },
  });
  sendSuccess(res, rows);
}

export async function createAutomation(req: Request, res: Response): Promise<void> {
  const body = req.body || {};
  if (!body.name || !body.trigger) {
    throw ApiError.badRequest('name and trigger are required');
  }
  const created = await prisma.automationRule.create({
    data: {
      ...(body.id ? { id: String(body.id) } : {}),
      projectId: body.projectId ? String(body.projectId) : null,
      name: String(body.name),
      trigger: String(body.trigger),
      condition: body.condition ?? undefined,
      action: body.action ?? undefined,
      enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
      createdById: body.createdById ? String(body.createdById) : req.user?.id || null,
    },
  });
  sendCreated(res, created);
}

export async function updateAutomation(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const body = req.body || {};
  const existing = await prisma.automationRule.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound(`Automation rule "${id}" not found`);

  const updated = await prisma.automationRule.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: String(body.name) } : {}),
      ...(body.trigger !== undefined ? { trigger: String(body.trigger) } : {}),
      ...(body.condition !== undefined ? { condition: body.condition } : {}),
      ...(body.action !== undefined ? { action: body.action } : {}),
      ...(body.enabled !== undefined ? { enabled: Boolean(body.enabled) } : {}),
    },
  });
  sendSuccess(res, updated);
}

export async function deleteAutomation(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const existing = await prisma.automationRule.findUnique({ where: { id } });
  if (existing) await prisma.automationRule.delete({ where: { id } });
  sendSuccess(res, { deleted: true, id });
}

// ---- SAVED FILTERS ----

export async function listSavedFilters(req: Request, res: Response): Promise<void> {
  const userId = req.query.userId ? String(req.query.userId) : req.user?.id;
  const rows = await prisma.savedFilter.findMany({
    where: userId ? { userId } : {},
    orderBy: { createdAt: 'desc' },
  });
  sendSuccess(res, rows);
}

export async function createSavedFilter(req: Request, res: Response): Promise<void> {
  const body = req.body || {};
  const userId = String(body.userId || req.user?.id || '').trim();
  const name = String(body.name || '').trim();
  if (!userId || !name) {
    throw ApiError.badRequest('userId and name are required');
  }
  const created = await prisma.savedFilter.create({
    data: {
      ...(body.id ? { id: String(body.id) } : {}),
      userId,
      name,
      filters: body.filters ?? {},
    },
  });
  sendCreated(res, created);
}

export async function deleteSavedFilter(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const existing = await prisma.savedFilter.findUnique({ where: { id } });
  if (existing) await prisma.savedFilter.delete({ where: { id } });
  sendSuccess(res, { deleted: true, id });
}

// ---- RETROSPECTIVE ITEMS ----

export async function listRetrospectiveItems(req: Request, res: Response): Promise<void> {
  const { sprintId } = req.query;
  const rows = await prisma.retrospectiveItem.findMany({
    where: sprintId ? { sprintId: String(sprintId) } : {},
    orderBy: { createdAt: 'desc' },
  });
  sendSuccess(res, rows);
}

export async function createRetrospectiveItem(req: Request, res: Response): Promise<void> {
  const body = req.body || {};
  if (!body.sprintId || !body.content) {
    throw ApiError.badRequest('sprintId and content are required');
  }
  const created = await prisma.retrospectiveItem.create({
    data: {
      ...(body.id ? { id: String(body.id) } : {}),
      sprintId: String(body.sprintId),
      projectId: body.projectId ? String(body.projectId) : null,
      category: String(body.category || 'WENT_WELL'),
      content: String(body.content),
      authorId: body.authorId ? String(body.authorId) : req.user?.id || null,
      votes: Array.isArray(body.votes) ? body.votes.map(String) : [],
      status: body.status ? String(body.status) : 'OPEN',
      assigneeId: body.assigneeId ? String(body.assigneeId) : null,
    },
  });
  sendCreated(res, created);
}

export async function updateRetrospectiveItem(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const body = req.body || {};
  const existing = await prisma.retrospectiveItem.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound(`Retrospective item "${id}" not found`);

  const updated = await prisma.retrospectiveItem.update({
    where: { id },
    data: {
      ...(body.content !== undefined ? { content: String(body.content) } : {}),
      ...(body.category !== undefined ? { category: String(body.category) } : {}),
      ...(body.votes !== undefined ? { votes: Array.isArray(body.votes) ? body.votes.map(String) : [] } : {}),
      ...(body.status !== undefined ? { status: body.status ? String(body.status) : null } : {}),
      ...(body.assigneeId !== undefined ? { assigneeId: body.assigneeId ? String(body.assigneeId) : null } : {}),
    },
  });
  sendSuccess(res, updated);
}

export async function deleteRetrospectiveItem(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const existing = await prisma.retrospectiveItem.findUnique({ where: { id } });
  if (existing) await prisma.retrospectiveItem.delete({ where: { id } });
  sendSuccess(res, { deleted: true, id });
}
