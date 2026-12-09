import { Router } from 'express';
import { adminUserRoutes } from './adminUsers.routes';
import { authRoutes } from './auth.routes';
import { healthRoutes } from './health.routes';
import { projectRoutes } from './project.routes';
import { teamRoutes } from './team.routes';
import { accessRoutes, adminAccessRequestRoutes } from './accessRequest.routes';
import { notificationRoutes, activityRoutes } from './notification.routes';
import { dashboardRoutes } from './dashboard.routes';
import { workItemRoutes } from './workItem.routes';
import { programIncrementRoutes } from './programIncrement.routes';
import { sprintRoutes } from './sprint.routes';
import { workflowRoutes } from './workflow.routes';
import { customFieldRoutes } from './customField.routes';
import {
  organizationRoutes,
  settingsRoutes,
  todoRoutes,
  preferenceRoutes,
  fileRoutes,
  releaseRoutes,
  automationRoutes,
  savedFilterRoutes,
  retrospectiveRoutes,
} from './workspaceData.routes';

export const apiRoutes = Router();

apiRoutes.use('/health', healthRoutes);
apiRoutes.use('/auth', authRoutes);
apiRoutes.use('/admin/users', adminUserRoutes);
apiRoutes.use('/users', adminUserRoutes);
apiRoutes.use('/access', accessRoutes);
apiRoutes.use('/admin/access-requests', adminAccessRequestRoutes);
apiRoutes.use('/projects', projectRoutes);
apiRoutes.use('/workflows', workflowRoutes);
apiRoutes.use('/custom-fields', customFieldRoutes);
apiRoutes.use('/organization', organizationRoutes);
apiRoutes.use('/settings', settingsRoutes);
apiRoutes.use('/todos', todoRoutes);
apiRoutes.use('/preferences', preferenceRoutes);
apiRoutes.use('/files', fileRoutes);
apiRoutes.use('/releases', releaseRoutes);
apiRoutes.use('/automations', automationRoutes);
apiRoutes.use('/saved-filters', savedFilterRoutes);
apiRoutes.use('/retrospectives', retrospectiveRoutes);
apiRoutes.use('/teams', teamRoutes);
apiRoutes.use('/notifications', notificationRoutes);
apiRoutes.use('/activities', activityRoutes);
apiRoutes.use('/dashboard', dashboardRoutes);
apiRoutes.use('/work-items', workItemRoutes);
apiRoutes.use('/program-increments', programIncrementRoutes);
apiRoutes.use('/pis', programIncrementRoutes);
apiRoutes.use('/sprints', sprintRoutes);

