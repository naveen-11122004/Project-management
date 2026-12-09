import type { Request, Response } from 'express';
import { projectService } from '../services/project.service';
import { sendCreated, sendNoContent, sendSuccess } from '../utils/response';
import { paramId, requireUser } from '../types/express';
import type {
  CreateProjectBody,
  ListProjectsQuery,
  UpdateProjectBody,
} from '../schemas/project.schema';

export async function listProjects(req: Request, res: Response): Promise<void> {
  const query = req.query as unknown as ListProjectsQuery;
  const page = await projectService.list(query, req.user);
  sendSuccess(res, page.items, { meta: page.meta });
}

export async function getProject(req: Request, res: Response): Promise<void> {
  const project = await projectService.get(paramId(req));
  sendSuccess(res, project);
}

export async function createProject(req: Request, res: Response): Promise<void> {
  const body = req.body as CreateProjectBody;
  const project = await projectService.create(body, requireUser(req));

  res.setHeader('Location', `/api/projects/${project.id}`);
  sendCreated(res, project);
}

export async function updateProject(req: Request, res: Response): Promise<void> {
  const body = req.body as UpdateProjectBody;
  const project = await projectService.update(paramId(req), body, requireUser(req));
  sendSuccess(res, project);
}

export async function deleteProject(req: Request, res: Response): Promise<void> {
  await projectService.delete(paramId(req), requireUser(req));
  sendNoContent(res);
}

export async function addProjectMember(req: Request, res: Response): Promise<void> {
  const member = await projectService.addMember(paramId(req), req.body, requireUser(req));
  sendCreated(res, member);
}

export async function removeProjectMember(req: Request, res: Response): Promise<void> {
  await projectService.removeMember(paramId(req), req.params.userId as string, requireUser(req));
  sendSuccess(res, { success: true });
}

export async function listProjectMembers(req: Request, res: Response): Promise<void> {
  const members = await projectService.listMembers(paramId(req));
  sendSuccess(res, members);
}
