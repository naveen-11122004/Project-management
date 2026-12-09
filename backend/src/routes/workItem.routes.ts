import { Router } from 'express';
import {
  createWorkItem,
  listWorkItems,
  getWorkItem,
  updateWorkItem,
  deleteWorkItem,
  listWorkItemLinks,
  createWorkItemLink,
  deleteWorkItemLink,
} from '../controllers/workItem.controller';
import { authenticate } from '../middleware/authenticate';

export const workItemRoutes = Router();

workItemRoutes.get('/', listWorkItems);
workItemRoutes.get('/links', listWorkItemLinks);
workItemRoutes.post('/links', createWorkItemLink);
workItemRoutes.delete('/links/:linkId', deleteWorkItemLink);
workItemRoutes.get('/:id', getWorkItem);
workItemRoutes.post('/', createWorkItem);
workItemRoutes.patch('/:id', updateWorkItem);
workItemRoutes.delete('/:id', authenticate, deleteWorkItem);
