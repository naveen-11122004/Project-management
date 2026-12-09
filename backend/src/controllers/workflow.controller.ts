import type { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { sendCreated, sendSuccess } from '../utils/response';
import { ApiError } from '../utils/apiError';

function buildDefaultStandardWorkflow(projectId: string, projectName: string) {
  const defaultWorkflowId = `wf-${projectId}`;
  const defaultStages = [
    {
      id: `${projectId}-plan`,
      workflowId: defaultWorkflowId,
      name: 'Planning',
      type: 'PLANNING',
      order: 1,
      color: '#7c3aed',
      allowedNextStages: [`${projectId}-dev`],
    },
    {
      id: `${projectId}-dev`,
      workflowId: defaultWorkflowId,
      name: 'Development',
      type: 'DEVELOPMENT',
      order: 2,
      color: '#2563eb',
      allowedNextStages: [`${projectId}-review`],
    },
    {
      id: `${projectId}-review`,
      workflowId: defaultWorkflowId,
      name: 'Code Review',
      type: 'CODE_REVIEW',
      order: 3,
      color: '#0891b2',
      allowedNextStages: [`${projectId}-testing`],
    },
    {
      id: `${projectId}-testing`,
      workflowId: defaultWorkflowId,
      name: 'Testing',
      type: 'TESTING',
      order: 4,
      color: '#d97706',
      allowedNextStages: [`${projectId}-bugfix`],
    },
    {
      id: `${projectId}-bugfix`,
      workflowId: defaultWorkflowId,
      name: 'Bug Fix',
      type: 'BUG_FIX',
      order: 5,
      color: '#dc2626',
      allowedNextStages: [`${projectId}-retest`],
    },
    {
      id: `${projectId}-retest`,
      workflowId: defaultWorkflowId,
      name: 'Re-test',
      type: 'RETEST',
      order: 6,
      color: '#f59e0b',
      allowedNextStages: [`${projectId}-testing`],
    },
  ];

  const defaultTransitions = [
    { id: `tr-start-${projectId}-plan`, fromStageId: 'START', toStageId: `${projectId}-plan`, name: '' },
    { id: `tr-${projectId}-plan-${projectId}-dev`, fromStageId: `${projectId}-plan`, toStageId: `${projectId}-dev`, name: '' },
    { id: `tr-${projectId}-dev-${projectId}-review`, fromStageId: `${projectId}-dev`, toStageId: `${projectId}-review`, name: '' },
    { id: `tr-${projectId}-review-${projectId}-testing`, fromStageId: `${projectId}-review`, toStageId: `${projectId}-testing`, name: '' },
    { id: `tr-${projectId}-testing-done`, fromStageId: `${projectId}-testing`, toStageId: 'DONE', name: '' },
    { id: `tr-${projectId}-testing-${projectId}-bugfix`, fromStageId: `${projectId}-testing`, toStageId: `${projectId}-bugfix`, name: '' },
    { id: `tr-${projectId}-bugfix-${projectId}-retest`, fromStageId: `${projectId}-bugfix`, toStageId: `${projectId}-retest`, name: '' },
    { id: `tr-${projectId}-retest-${projectId}-testing`, fromStageId: `${projectId}-retest`, toStageId: `${projectId}-testing`, name: '' },
  ];

  const defaultPositions = {
    'START': { x: 300, y: 30 },
    [`${projectId}-plan`]: { x: 275, y: 110 },
    [`${projectId}-dev`]: { x: 275, y: 200 },
    [`${projectId}-review`]: { x: 275, y: 290 },
    [`${projectId}-testing`]: { x: 275, y: 380 },
    [`${projectId}-bugfix`]: { x: 130, y: 490 },
    [`${projectId}-retest`]: { x: 130, y: 590 },
    'DONE': { x: 430, y: 490 },
  };

  return {
    id: defaultWorkflowId,
    projectId,
    name: `${projectName || 'Project'} Standard Workflow`,
    description: 'Default visual workflow template',
    stages: defaultStages,
    transitions: defaultTransitions,
    nodePositions: defaultPositions,
    status: 'ACTIVE',
  };
}

function buildDefaultIterationWorkflow(projectId: string, projectName: string) {
  const iterWorkflowId = `wf-iter-${projectId}`;
  const defaultStages = [
    { id: 'TODO', workflowId: iterWorkflowId, name: 'To Do', type: 'TODO', order: 1, color: '#0052cc' },
    { id: 'IN_PROGRESS', workflowId: iterWorkflowId, name: 'In Progress', type: 'IN_PROGRESS', order: 2, color: '#0052cc' },
    { id: 'DONE', workflowId: iterWorkflowId, name: 'Done', type: 'DONE', order: 3, color: '#0052cc' },
  ];
  const defaultTransitions = [
    { id: `tr-${projectId}-todo-inprog`, fromStageId: 'TODO', toStageId: 'IN_PROGRESS', name: '' },
    { id: `tr-${projectId}-inprog-done`, fromStageId: 'IN_PROGRESS', toStageId: 'DONE', name: '' },
  ];
  return {
    id: iterWorkflowId,
    projectId,
    name: `${projectName || 'Project'} — Default Workflow`,
    description: 'Iteration Default Workflow',
    stages: defaultStages,
    transitions: defaultTransitions,
    nodePositions: {},
    status: 'ACTIVE',
  };
}

export async function listWorkflows(req: Request, res: Response): Promise<void> {
  const { projectId } = req.query;

  const where: any = {};
  if (projectId) where.projectId = String(projectId);

  let workflows = await prisma.workflow.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
  });

  if (projectId) {
    const pId = String(projectId);
    const project = await prisma.project.findUnique({ where: { id: pId } });
    const hasStandard = workflows.some((w: any) => !String(w.id).startsWith('wf-iter-'));
    const hasIter = workflows.some((w: any) => String(w.id) === `wf-iter-${pId}`);

    if (!hasStandard) {
      const defaultWf = buildDefaultStandardWorkflow(pId, project?.name || 'Project');
      const created = await prisma.workflow.upsert({
        where: { id: defaultWf.id },
        create: defaultWf,
        update: {},
      });
      if (project && !project.workflowId) {
        await prisma.project.update({
          where: { id: project.id },
          data: { workflowId: created.id },
        }).catch(() => {});
      }
      workflows.push(created);
    }

    if (!hasIter) {
      const iterWf = buildDefaultIterationWorkflow(pId, project?.name || 'Project');
      const createdIter = await prisma.workflow.upsert({
        where: { id: iterWf.id },
        create: iterWf,
        update: {},
      });
      workflows.push(createdIter);
    }
  }

  // If fetching all workflows, ensure any project without standard/iteration workflow gets seeded
  if (!projectId) {
    const projects = await prisma.project.findMany();
    for (const p of projects) {
      const hasStandard = workflows.some((w: any) => w.projectId === p.id && !String(w.id).startsWith('wf-iter-'));
      if (!hasStandard) {
        const defaultWf = buildDefaultStandardWorkflow(p.id, p.name);
        try {
          const created = await prisma.workflow.upsert({
            where: { id: defaultWf.id },
            create: defaultWf,
            update: {},
          });
          if (!p.workflowId) {
            await prisma.project.update({
              where: { id: p.id },
              data: { workflowId: created.id },
            }).catch(() => {});
          }
          workflows.push(created);
        } catch {}
      }
      const hasIter = workflows.some((w: any) => w.projectId === p.id && String(w.id) === `wf-iter-${p.id}`);
      if (!hasIter) {
        const iterWf = buildDefaultIterationWorkflow(p.id, p.name);
        try {
          const createdIter = await prisma.workflow.upsert({
            where: { id: iterWf.id },
            create: iterWf,
            update: {},
          });
          workflows.push(createdIter);
        } catch {}
      }
    }
  }

  sendSuccess(res, workflows);
}

export async function getWorkflow(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const cleanId = String(id);

  let workflow = await prisma.workflow.findUnique({
    where: { id: cleanId },
  });

  if (!workflow) {
    const isIter = cleanId.startsWith('wf-iter-');
    const projectId = isIter
      ? cleanId.slice(8)
      : (cleanId.startsWith('wf-') ? cleanId.slice(3) : cleanId);
    const project = await prisma.project.findUnique({
      where: { id: projectId },
    });
    if (project) {
      const defaultWf = isIter
        ? buildDefaultIterationWorkflow(project.id, project.name)
        : buildDefaultStandardWorkflow(project.id, project.name);
      workflow = await prisma.workflow.upsert({
        where: { id: defaultWf.id },
        create: defaultWf,
        update: {},
      });
      if (!isIter && !project.workflowId) {
        await prisma.project.update({
          where: { id: project.id },
          data: { workflowId: workflow.id },
        }).catch(() => {});
      }
    }
  }

  if (!workflow) {
    throw ApiError.notFound('Workflow not found');
  }

  sendSuccess(res, workflow);
}

export async function createWorkflow(req: Request, res: Response): Promise<void> {
  const body = req.body;

  if (!body.projectId || !body.name) {
    throw ApiError.badRequest('projectId and name are required');
  }

  const workflowId = body.id || `wf-${body.projectId}`;

  const workflow = await prisma.workflow.upsert({
    where: { id: workflowId },
    create: {
      id: workflowId,
      projectId: String(body.projectId),
      name: String(body.name),
      description: body.description || '',
      stages: body.stages || [],
      transitions: body.transitions || [],
      nodePositions: body.nodePositions || {},
      status: body.status || 'ACTIVE',
    },
    update: {
      name: String(body.name),
      description: body.description !== undefined ? body.description : undefined,
      stages: body.stages !== undefined ? body.stages : undefined,
      transitions: body.transitions !== undefined ? body.transitions : undefined,
      nodePositions: body.nodePositions !== undefined ? body.nodePositions : undefined,
      status: body.status !== undefined ? body.status : undefined,
    },
  });

  // Automatically link project to main workflow (never overwrite with iteration default workflow)
  if (!workflow.id.startsWith('wf-iter-')) {
    try {
      await prisma.project.update({
        where: { id: String(body.projectId) },
        data: { workflowId: workflow.id },
      });
    } catch (err) {
      console.warn(`Could not update project ${body.projectId} workflowId:`, err);
    }
  }

  sendCreated(res, workflow);
}

export async function updateWorkflow(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const body = req.body;

  const targetId = String(id);
  const derivedProjectId = targetId.startsWith('wf-iter-')
    ? targetId.slice(8)
    : (targetId.startsWith('wf-') ? targetId.slice(3) : targetId);

  const updated = await prisma.workflow.upsert({
    where: { id: targetId },
    create: {
      id: targetId,
      projectId: String(body.projectId || derivedProjectId),
      name: String(body.name || 'Standard Workflow'),
      description: body.description || '',
      stages: body.stages || [],
      transitions: body.transitions || [],
      nodePositions: body.nodePositions || {},
      status: body.status || 'ACTIVE',
    },
    update: {
      name: body.name !== undefined ? String(body.name) : undefined,
      description: body.description !== undefined ? String(body.description) : undefined,
      stages: body.stages !== undefined ? body.stages : undefined,
      transitions: body.transitions !== undefined ? body.transitions : undefined,
      nodePositions: body.nodePositions !== undefined ? body.nodePositions : undefined,
      status: body.status !== undefined ? String(body.status) : undefined,
    },
  });

  if (body.projectId && !updated.id.startsWith('wf-iter-')) {
    try {
      await prisma.project.update({
        where: { id: String(body.projectId) },
        data: { workflowId: updated.id },
      });
    } catch {}
  }

  sendSuccess(res, updated);
}

export async function deleteWorkflow(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  await prisma.workflow.delete({
    where: { id: String(id) },
  });

  sendSuccess(res, { deleted: true });
}
