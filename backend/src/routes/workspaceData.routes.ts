import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import {
  getOrganization,
  updateOrganization,
  getAdminSettings,
  updateAdminSettings,
  listTodos,
  createTodo,
  updateTodo,
  deleteTodo,
  getUserPreferences,
  upsertUserPreference,
  listFileRecords,
  createFileRecord,
  deleteFileRecord,
  listReleases,
  createRelease,
  updateRelease,
  deleteRelease,
  listAutomations,
  createAutomation,
  updateAutomation,
  deleteAutomation,
  listSavedFilters,
  createSavedFilter,
  deleteSavedFilter,
  listRetrospectiveItems,
  createRetrospectiveItem,
  updateRetrospectiveItem,
  deleteRetrospectiveItem,
} from '../controllers/workspaceData.controller';

export const organizationRoutes = Router();
organizationRoutes.use(authenticate);
organizationRoutes.get('/', getOrganization);
organizationRoutes.patch('/', updateOrganization);

export const settingsRoutes = Router();
settingsRoutes.use(authenticate);
settingsRoutes.get('/', getAdminSettings);
settingsRoutes.patch('/', updateAdminSettings);

export const todoRoutes = Router();
todoRoutes.use(authenticate);
todoRoutes.get('/', listTodos);
todoRoutes.post('/', createTodo);
todoRoutes.patch('/:id', updateTodo);
todoRoutes.delete('/:id', deleteTodo);

export const preferenceRoutes = Router();
preferenceRoutes.use(authenticate);
preferenceRoutes.get('/', getUserPreferences);
preferenceRoutes.put('/:key', upsertUserPreference);

export const fileRoutes = Router();
fileRoutes.use(authenticate);
fileRoutes.get('/', listFileRecords);
fileRoutes.post('/', createFileRecord);
fileRoutes.delete('/:id', deleteFileRecord);

export const releaseRoutes = Router();
releaseRoutes.use(authenticate);
releaseRoutes.get('/', listReleases);
releaseRoutes.post('/', createRelease);
releaseRoutes.patch('/:id', updateRelease);
releaseRoutes.delete('/:id', deleteRelease);

export const automationRoutes = Router();
automationRoutes.use(authenticate);
automationRoutes.get('/', listAutomations);
automationRoutes.post('/', createAutomation);
automationRoutes.patch('/:id', updateAutomation);
automationRoutes.delete('/:id', deleteAutomation);

export const savedFilterRoutes = Router();
savedFilterRoutes.use(authenticate);
savedFilterRoutes.get('/', listSavedFilters);
savedFilterRoutes.post('/', createSavedFilter);
savedFilterRoutes.delete('/:id', deleteSavedFilter);

export const retrospectiveRoutes = Router();
retrospectiveRoutes.use(authenticate);
retrospectiveRoutes.get('/', listRetrospectiveItems);
retrospectiveRoutes.post('/', createRetrospectiveItem);
retrospectiveRoutes.patch('/:id', updateRetrospectiveItem);
retrospectiveRoutes.delete('/:id', deleteRetrospectiveItem);
