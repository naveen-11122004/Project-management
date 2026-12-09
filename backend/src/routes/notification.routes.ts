import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller';
import { authenticate } from '../middleware/authenticate';

export const notificationRoutes = Router();

// Allow member login recording (called when any member signs in)
notificationRoutes.post('/record-login', notificationController.recordMemberLogin);

// Authenticated notification routes
notificationRoutes.use(authenticate);
notificationRoutes.get('/', notificationController.getNotifications);
notificationRoutes.patch('/:id/read', notificationController.markAsRead);
notificationRoutes.post('/read-all', notificationController.markAllAsRead);

export const activityRoutes = Router();
activityRoutes.use(authenticate);
activityRoutes.get('/', notificationController.getActivities);
activityRoutes.post('/', notificationController.createActivity);
