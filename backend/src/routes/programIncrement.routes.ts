import { Router } from 'express';
import {
  listProgramIncrements,
  createProgramIncrement,
  updateProgramIncrement,
  transferProjectToPi,
  deleteProgramIncrement,
} from '../controllers/programIncrement.controller';
import { authenticate } from '../middleware/authenticate';

export const programIncrementRoutes = Router();

programIncrementRoutes.get('/', authenticate, listProgramIncrements);
programIncrementRoutes.post('/', authenticate, createProgramIncrement);
programIncrementRoutes.patch('/:id', authenticate, updateProgramIncrement);
programIncrementRoutes.put('/:id', authenticate, updateProgramIncrement);
programIncrementRoutes.post('/:piId/transfer-projects', authenticate, transferProjectToPi);
programIncrementRoutes.delete('/:id', authenticate, deleteProgramIncrement);
