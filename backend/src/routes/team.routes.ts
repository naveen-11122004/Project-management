import { Router } from 'express';
import {
  addTeamMember,
  createTeam,
  deleteTeam,
  getTeam,
  listTeams,
  removeTeamMember,
  updateTeam,
} from '../controllers/team.controller';
import { authenticate } from '../middleware/authenticate';
import { validate } from '../middleware/validate';
import {
  addTeamMemberSchema,
  createTeamSchema,
  listTeamsSchema,
  removeTeamMemberSchema,
  teamIdParamSchema,
  updateTeamSchema,
} from '../schemas/team.schema';

export const teamRoutes = Router();

// List & Get
teamRoutes.get('/', authenticate, validate(listTeamsSchema), listTeams);
teamRoutes.get('/:id', authenticate, validate(teamIdParamSchema), getTeam);

// Management
teamRoutes.post('/', authenticate, validate(createTeamSchema), createTeam);
teamRoutes.put('/:id', authenticate, validate(updateTeamSchema), updateTeam);
teamRoutes.patch('/:id', authenticate, validate(updateTeamSchema), updateTeam);
teamRoutes.delete('/:id', authenticate, validate(teamIdParamSchema), deleteTeam);

// Team membership
teamRoutes.post('/:id/members', authenticate, validate(addTeamMemberSchema), addTeamMember);
teamRoutes.delete('/:id/members/:userId', authenticate, validate(removeTeamMemberSchema), removeTeamMember);
