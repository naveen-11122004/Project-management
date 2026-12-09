import { Router } from 'express';
import {
  listSprints,
  createSprint,
  createIterationsBatch,
  updateSprint,
  deleteSprint,
} from '../controllers/sprint.controller';
import { authenticate } from '../middleware/authenticate';

export const sprintRoutes = Router();

sprintRoutes.get('/', authenticate, listSprints);
sprintRoutes.post('/', authenticate, createSprint);
sprintRoutes.post('/batch', authenticate, createIterationsBatch);
sprintRoutes.patch('/:id', authenticate, updateSprint);
sprintRoutes.delete('/:id', authenticate, deleteSprint);
