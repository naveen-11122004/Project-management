import type { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { sendCreated, sendSuccess } from '../utils/response';
import { ApiError } from '../utils/apiError';

const normalizeName = (val: string) =>
  val.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');

export async function listCustomFields(req: Request, res: Response): Promise<void> {
  const { projectId } = req.query;
  const where: any = {};
  if (projectId) where.projectId = String(projectId);

  const fields = await prisma.customFieldDefinition.findMany({
    where,
    orderBy: { createdAt: 'asc' },
  });

  sendSuccess(res, fields);
}

export async function createCustomField(req: Request, res: Response): Promise<void> {
  const body = req.body || {};
  const projectId = String(body.projectId || '').trim();
  const label = String(body.label || body.name || '').trim();
  const name = String(body.name || label).trim();
  const type = String(body.type || 'TEXT').trim().toUpperCase();
  const options = Array.isArray(body.options) ? body.options : [];
  const required = Boolean(body.required);
  const applicableIssueTypes: string[] = Array.isArray(body.applicableIssueTypes)
    ? body.applicableIssueTypes.map((t: any) => String(t).trim()).filter(Boolean)
    : [];

  if (!projectId || !label) {
    throw ApiError.badRequest('projectId and label/name are required');
  }

  const projectFields = await prisma.customFieldDefinition.findMany({
    where: { projectId },
  });
  const targetTypesKey = [...applicableIssueTypes].sort().join('|');
  const duplicate = projectFields.find((f) => {
    const fTypesKey = [...(f.applicableIssueTypes || [])].sort().join('|');
    return normalizeName(f.label || f.name) === normalizeName(label) && fTypesKey === targetTypesKey;
  });

  if (duplicate) {
    sendSuccess(res, duplicate);
    return;
  }

  const created = await prisma.customFieldDefinition.create({
    data: {
      ...(body.id ? { id: String(body.id) } : {}),
      projectId,
      name,
      label,
      type,
      options,
      required,
      applicableIssueTypes,
      createdById: body.createdById ? String(body.createdById) : req.user?.id || null,
    },
  });

  sendCreated(res, created);
}

export async function updateCustomField(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const body = req.body || {};

  const existing = await prisma.customFieldDefinition.findUnique({ where: { id } });
  if (!existing) {
    throw ApiError.notFound(`Custom field "${id}" not found`);
  }

  const updated = await prisma.customFieldDefinition.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
      ...(body.label !== undefined ? { label: String(body.label).trim() } : {}),
      ...(body.type !== undefined ? { type: String(body.type).trim().toUpperCase() } : {}),
      ...(body.options !== undefined ? { options: Array.isArray(body.options) ? body.options : [] } : {}),
      ...(body.required !== undefined ? { required: Boolean(body.required) } : {}),
      ...(body.applicableIssueTypes !== undefined
        ? {
            applicableIssueTypes: Array.isArray(body.applicableIssueTypes)
              ? body.applicableIssueTypes.map((t: any) => String(t).trim()).filter(Boolean)
              : [],
          }
        : {}),
    },
  });

  sendSuccess(res, updated);
}

export async function deleteCustomField(req: Request, res: Response): Promise<void> {
  const id = String(req.params.id);
  const existing = await prisma.customFieldDefinition.findUnique({ where: { id } });
  if (existing) {
    await prisma.customFieldDefinition.delete({ where: { id } });
  }
  sendSuccess(res, { deleted: true, id });
}
