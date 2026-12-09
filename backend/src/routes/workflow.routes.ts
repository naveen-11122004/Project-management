import { Router } from 'express';
import {
  listWorkflows,
  getWorkflow,
  createWorkflow,
  updateWorkflow,
  deleteWorkflow,
} from '../controllers/workflow.controller';
import { authenticate } from '../middleware/authenticate';

export const workflowRoutes = Router();

workflowRoutes.get('/', authenticate, listWorkflows);
workflowRoutes.get('/:id', authenticate, getWorkflow);
workflowRoutes.post('/', authenticate, createWorkflow);
workflowRoutes.put('/:id', authenticate, updateWorkflow);
workflowRoutes.patch('/:id', authenticate, updateWorkflow);
workflowRoutes.delete('/:id', authenticate, deleteWorkflow);
