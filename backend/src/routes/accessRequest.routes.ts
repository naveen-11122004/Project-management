import { Router } from 'express';
import {
  getAvailableModules,
  getMyRequests,
  createRequest,
  cancelRequest,
  listAllRequestsAdmin,
  approveRequestAdmin,
  rejectRequestAdmin,
} from '../controllers/accessRequest.controller';
import { authenticate } from '../middleware/authenticate';
import { requireAdmin } from '../middleware/requireAdmin';

export const accessRoutes = Router();
export const adminAccessRequestRoutes = Router();

// User access request routes (/api/access)
accessRoutes.use(authenticate);
accessRoutes.get('/modules', getAvailableModules);
accessRoutes.get('/requests', getMyRequests);
accessRoutes.post('/requests', createRequest);
accessRoutes.post('/requests/:id/cancel', cancelRequest);

// Admin access requests management routes (/api/admin/access-requests)
adminAccessRequestRoutes.use(authenticate, requireAdmin);
adminAccessRequestRoutes.get('/', listAllRequestsAdmin);
adminAccessRequestRoutes.post('/:id/approve', approveRequestAdmin);
adminAccessRequestRoutes.post('/:id/reject', rejectRequestAdmin);

