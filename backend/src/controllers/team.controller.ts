import type { Request, Response } from 'express';
import { teamService } from '../services/team.service';
import { sendCreated, sendNoContent, sendSuccess } from '../utils/response';
import { paramId, requireUser } from '../types/express';
import type {
  AddTeamMemberBody,
  CreateTeamBody,
  ListTeamsQuery,
  UpdateTeamBody,
} from '../schemas/team.schema';

export async function listTeams(req: Request, res: Response): Promise<void> {
  const query = req.query as unknown as ListTeamsQuery;
  const page = await teamService.list(query, req.user);
  sendSuccess(res, page.items, { meta: page.meta });
}

export async function getTeam(req: Request, res: Response): Promise<void> {
  const team = await teamService.get(paramId(req));
  sendSuccess(res, team);
}

export async function createTeam(req: Request, res: Response): Promise<void> {
  const body = req.body as CreateTeamBody;
  const team = await teamService.create(body, requireUser(req));

  res.setHeader('Location', `/api/teams/${team.id}`);
  sendCreated(res, team);
}

export async function updateTeam(req: Request, res: Response): Promise<void> {
  const body = req.body as UpdateTeamBody;
  const team = await teamService.update(paramId(req), body, requireUser(req));
  sendSuccess(res, team);
}

export async function deleteTeam(req: Request, res: Response): Promise<void> {
  await teamService.delete(paramId(req), requireUser(req));
  sendNoContent(res);
}

export async function addTeamMember(req: Request, res: Response): Promise<void> {
  const body = req.body as AddTeamMemberBody;
  const team = await teamService.addMember(paramId(req), body, requireUser(req));
  sendSuccess(res, team);
}

export async function removeTeamMember(req: Request, res: Response): Promise<void> {
  const teamId = paramId(req);
  const userId = paramId(req, 'userId');
  const team = await teamService.removeMember(teamId, userId, requireUser(req));
  sendSuccess(res, team);
}
