import { Router } from 'express';
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
  addProjectMember,
  removeProjectMember,
  listProjectMembers,
} from '../controllers/project.controller';
import { transferProjectToPi } from '../controllers/programIncrement.controller';
import { authenticate } from '../middleware/authenticate';
import { validate } from '../middleware/validate';
import {
  createProjectSchema,
  listProjectsSchema,
  projectIdParamSchema,
  updateProjectSchema,
} from '../schemas/project.schema';

export const projectRoutes = Router();

// List & Get can be called by authenticated users
projectRoutes.get('/', authenticate, validate(listProjectsSchema), listProjects);
projectRoutes.get('/:id', authenticate, validate(projectIdParamSchema), getProject);

// Creation, update, delete
projectRoutes.post('/', authenticate, validate(createProjectSchema), createProject);
projectRoutes.put('/:id', authenticate, validate(updateProjectSchema), updateProject);
projectRoutes.patch('/:id', authenticate, validate(updateProjectSchema), updateProject);
projectRoutes.post('/:id/transfer-pi', authenticate, transferProjectToPi);
projectRoutes.delete('/:id', authenticate, validate(projectIdParamSchema), deleteProject);

// Project Members
projectRoutes.get('/:id/members', authenticate, listProjectMembers);
projectRoutes.post('/:id/members', authenticate, addProjectMember);
projectRoutes.delete('/:id/members/:userId', authenticate, removeProjectMember);
