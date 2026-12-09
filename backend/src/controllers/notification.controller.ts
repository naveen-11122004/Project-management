import type { Request, Response, NextFunction } from 'express';
import { notificationService } from '../services/notification.service';
import { activityRepository } from '../repositories/activity.repository';
import { ApiError } from '../utils/apiError';

export const notificationController = {
  async getNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw ApiError.unauthorized('Authentication required');
      }

      const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 50;
      const result = await notificationService.getUserNotifications(req.user, limit);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async markAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw ApiError.unauthorized('Authentication required');
      }

      const id = String(req.params.id);
      const result = await notificationService.markAsRead(id, req.user);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async markAllAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw ApiError.unauthorized('Authentication required');
      }

      const result = await notificationService.markAllAsRead(req.user);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async recordMemberLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId, email, name, authProvider, employeeId } = req.body || {};
      if (!email || !name) {
        throw ApiError.badRequest('email and name are required');
      }
      const result = await notificationService.recordMemberLogin({
        userId,
        email,
        name,
        authProvider,
        employeeId,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async getActivities(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw ApiError.unauthorized('Authentication required');
      }

      const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 100;
      const activities = await activityRepository.findRecent(limit);
      res.json({ activities });
    } catch (err) {
      next(err);
    }
  },

  async createActivity(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body || {};
      const action = String(body.action || '').trim();
      const entityType = String(body.entityType || 'TASK').trim();
      const entityId = String(body.entityId || '').trim();
      const entityTitle = String(body.entityTitle || '').trim();
      if (!action || !entityId) {
        throw ApiError.badRequest('action and entityId are required');
      }

      const actorId = String(body.userId || req.user?.id || 'system');
      const created = await activityRepository.create({
        organizationId: String(body.organizationId || 'org-001'),
        userId: actorId,
        action,
        entityType,
        entityId,
        entityTitle: entityTitle || entityId,
        projectId: body.projectId ? String(body.projectId) : null,
        metadata: body.metadata ?? undefined,
      });

      res.status(201).json({ activity: created });
    } catch (err) {
      next(err);
    }
  },
};
