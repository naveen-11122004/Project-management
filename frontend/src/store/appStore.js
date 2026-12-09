import { create } from 'zustand';
import { authApi } from '../services/authApi';












const DEFAULT_ORGANIZATION = {
  id: 'org-001',
  name: 'Invictus Tec',
  slug: 'invictus-tec',
  storageUsedBytes: 0,
  storageLimitBytes: 10 * 1024 * 1024 * 1024,
  storagePlan: 'STARTER',
  maxFileSizeLimitBytes: 25 * 1024 * 1024,
  perUserStorageLimitBytes: 2 * 1024 * 1024 * 1024,
};
import {
  validateUploadQuota,
  DEFAULT_MAX_FILE_SIZE_BYTES,
  DEFAULT_USER_STORAGE_LIMIT_BYTES,
  DEFAULT_ORG_STORAGE_LIMIT_BYTES } from
'../utils/storageUtils';
import { dedupeCustomFieldDefinitions } from '../utils/customFieldPersistence';
import { purgeLegacyPersistedData } from '../utils/taskStatePersistence';
import { isBlankCommentHtml } from '../utils/commentText';
import { canModerateComments } from '../utils/roleUtils';
import { isDuplicateLink, ISSUE_LINK_LABEL, plainTextFromHtml } from '../utils/issueLinks';
import { getIssueKey, mintIssueKey } from '../utils/workItemHierarchy';
import {
  deriveIssueKeyPrefix,
  getIssueKeyPrefix,
  normalizeProjectName,
  rekeyIssueKey,
  rekeyPrefixInText,
  replaceProjectNameInText } from
'../utils/projectIdentity';
import { buildStatusTransition } from '../utils/statusTransitions';
import { evaluateInitiativeStatusChange, explainInitiativeTransition } from '../utils/initiativeWorkflow';
import {
  validatePiDraft,
  validateIterationDraft,
  validateIterationBatch,
  isBatchValid,
  sortProjectPis } from
'../utils/programIncrement';

/**
 * Optional context for a status/resolution change on a sprint issue that is
 * not a store Task yet. The board already knows the issue's previous status,
 * who is dragging it and when it entered that status — passing that in lets
 * the override path write the exact same transition record the Task path does.
 */









/**
 * Result of a status-changing store action. `ok: false` means the Initiative
 * workflow gate refused the move — `reason` is a ready-to-display message.
 * Non-status fields may still have been saved by `updateTask`; only the status
 * change was dropped.
 */





/** Appends one transition record to a not-yet-materialised issue's history. */
const recordOverrideTransition = (params) =>






{
  const { history = [], from, to, sourceEnteredAt, userId, users } = params;
  if (!from || from === to) return undefined;
  const last = history.length > 0 ? history[history.length - 1] : undefined;
  const actor = userId ? users.find((u) => u.id === userId) : undefined;
  return [
  ...history,
  buildStatusTransition({
    fromStatus: from,
    toStatus: to,
    sourceEnteredAt: sourceEnteredAt || last?.changedAt || new Date().toISOString(),
    actor: actor ?
    { id: actor.id, name: actor.name, avatarUrl: actor.avatarUrl, avatarColor: actor.avatarColor } :
    { id: userId || 'system' }
  })];

};









































































































































































































































































































const generateId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const avatarColors = ['#2563eb', '#7c3aed', '#0f766e', '#be185d', '#d97706', '#059669', '#0891b2', '#172554'];

const syncTaskToUserTodo = (
todos,
task,
projects,
users,
assignedById,
prevAssigneeId) =>
{
  let updatedTodos = [...todos];

  // If task was reassigned from a previous user, remove old assigned todo for that user
  if (prevAssigneeId && prevAssigneeId !== task.assigneeId) {
    updatedTodos = updatedTodos.filter(
      (t) => !(t.taskId === task.id && t.userId === prevAssigneeId)
    );
  }

  // If no assignee now, nothing to add
  if (!task.assigneeId) {
    return updatedTodos;
  }

  const proj = projects.find((p) => p.id === task.projectId);
  const assigner = assignedById ? users.find((u) => u.id === assignedById) : undefined;
  const isDone = task.status === 'DONE';
  const dueDate = task.dueDate ? task.dueDate.split('T')[0] : undefined;

  const existingIdx = updatedTodos.findIndex(
    (t) => t.taskId === task.id && t.userId === task.assigneeId
  );

  const notes = task.description ?
  `[Project: ${proj?.name || 'Project'}${assigner ? ` | Assigned by: ${assigner.name}` : ''}] ${task.description}` :
  `Assigned task from ${proj?.name || 'Project'}${assigner ? ` by ${assigner.name}` : ''}`;

  if (existingIdx >= 0) {
    const existing = updatedTodos[existingIdx];
    updatedTodos[existingIdx] = {
      ...existing,
      title: task.title,
      notes: notes,
      priority: task.priority,
      dueDate: dueDate,
      completed: isDone,
      completedAt: isDone ? existing.completedAt || new Date().toISOString() : undefined,
      updatedAt: new Date().toISOString(),
      projectId: task.projectId,
      assignedById: assignedById || existing.assignedById,
      source: 'ASSIGNED'
    };
  } else {
    updatedTodos.unshift({
      id: `todo-assigned-${task.id}-${Date.now()}`,
      userId: task.assigneeId,
      title: task.title,
      notes: notes,
      priority: task.priority,
      dueDate: dueDate,
      completed: isDone,
      completedAt: isDone ? new Date().toISOString() : undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      taskId: task.id,
      projectId: task.projectId,
      source: 'ASSIGNED',
      assignedById: assignedById || task.createdById
    });
  }

  return updatedTodos;
};

/**
 * Transition-history list for a task whose status is about to change.
 *
 * Returns the existing list reference unchanged when the *displayed* status is
 * not actually changing, so a no-op write (an edit that re-saves the current
 * status) never fabricates a record. The displayed status is CANCELLED while
 * the issue carries a CANCELLED resolution — a cancellation must be recorded
 * as CANCELLED, never as DONE. `sourceEnteredAt` is the previous transition's
 * timestamp, or the task's creation when this is the first recorded change -
 * which is what makes every "Time In Source Status" value recomputed from real
 * timestamps. Changes without a user context (automations, bulk jobs) fall
 * back to the "System" actor.
 */
const nextStatusTransitions = (
prevTask,
nextStatus,
userId,
users,
nextResolution) =>
{
  const fromStatus = prevTask.resolution === 'CANCELLED' ? 'CANCELLED' : prevTask.status;
  const toStatus = nextResolution === 'CANCELLED' ? 'CANCELLED' : nextStatus;
  if (fromStatus === toStatus) return prevTask.statusTransitions;
  const history = prevTask.statusTransitions || [];
  const last = history.length > 0 ? history[history.length - 1] : undefined;
  const actor = userId ? users.find((u) => u.id === userId) : undefined;
  return [
  ...history,
  buildStatusTransition({
    fromStatus,
    toStatus,
    sourceEnteredAt: last ? last.changedAt : prevTask.createdAt,
    actor: actor ?
    { id: actor.id, name: actor.name, avatarUrl: actor.avatarUrl, avatarColor: actor.avatarColor } :
    { id: userId || 'system' }
  })];

};

/**
 * Structured member mentions inside comment HTML (`span[data-mention-id]`),
 * stored on the comment so mention state is part of the model, not just markup.
 */
const mentionIdsFromHtml = (content) => {
  const ids = new Set();
  const re = /data-mention-id="([^"]+)"/g;
  let match;
  while ((match = re.exec(content)) !== null) {
    if (match[1]) ids.add(match[1]);
  }
  return ids.size > 0 ? Array.from(ids) : undefined;
};

// Purge any stale legacy demo data from previous browser sessions
purgeLegacyPersistedData();

export const normalizeAttachment = (att) => {
  if (!att) return null;
  if (typeof att === 'object' && att !== null) {
    return {
      ...att,
      id: att.id || `att-${Math.random().toString(36).slice(2, 7)}`,
      fileName: att.fileName || att.name || 'image.png',
      url: att.url || att.dataUrl || '',
      dataUrl: att.dataUrl || att.url || '',
    };
  }
  if (typeof att === 'string') {
    try {
      const parsed = JSON.parse(att);
      if (parsed && typeof parsed === 'object') {
        return normalizeAttachment(parsed);
      }
    } catch (_) {
      // not JSON string
    }
    const cleanName = att.split('/').pop()?.split('?')[0] || 'Image Attachment';
    return {
      id: `att-${Math.random().toString(36).slice(2, 7)}`,
      fileName: cleanName,
      fileSize: undefined,
      fileType: att.startsWith('data:image/') ? att.slice(5, att.indexOf(';')) : 'image/png',
      url: att,
      dataUrl: att,
      createdAt: new Date().toISOString()
    };
  }
  return null;
};

export const useAppStore = create()((set, get) => ({
  organization: DEFAULT_ORGANIZATION,
  users: [],
  teams: [],
  projects: [],
  workflows: [],
  sprints: [],
  pis: [],
  tasks: [],
  bugs: [],
  todos: [],
  userPreferences: {},
  notifications: [],
  activities: [],
  retrospectives: [],
  retrospectiveItems: [],
  sprintLinks: [],
  releases: [],

  taskDependencies: [],

  automationRules: [],

  automationExecutions: [],
  initiatives: [],

  customFieldDefinitions: [],
  savedFilters: [],
  scenarios: [],
  sprintConfigs: {},
  bulkSelectedTaskIds: [],
  issueStatusOverrides: {},
  issueResolutions: {},
  issueComments: {},
  issueStatusTransitions: {},
  issueStatusEnteredAt: {},
  issueAssigneeOverrides: {},
  approvals: [],
  activeTimer: null,
  fileRecords: [],


  // ---- USER PREFERENCES (PostgreSQL-backed) ----
  fetchUserPreferences: async (explicitToken) => {
    const prefs = await authApi.getPreferences(explicitToken);
    if (prefs && typeof prefs === 'object') {
      set({ userPreferences: prefs });
    }
    return prefs || {};
  },

  getUserPreference: (key, fallback = undefined) => {
    const prefs = get().userPreferences || {};
    return prefs[key] !== undefined ? prefs[key] : fallback;
  },

  setUserPreference: (key, value) => {
    set((s) => ({
      userPreferences: { ...(s.userPreferences || {}), [key]: value }
    }));
    authApi.setPreference(null, key, value).catch(() => {});
  },

  // ---- FILE ACTIONS (PostgreSQL-backed) ----
  fetchFileRecords: async (explicitToken, params = {}) => {
    const records = await authApi.listFileRecords(explicitToken, params);
    if (Array.isArray(records)) {
      set({ fileRecords: records });
    }
    return records || [];
  },

  addFileRecord: (record) => {
    const now = new Date().toISOString();
    const optimisticId = `fr-${generateId()}`;
    const newRecord = {
      ...record,
      id: optimisticId,
      createdAt: now,
      updatedAt: now
    };
    set((s) => ({ fileRecords: [newRecord, ...s.fileRecords] }));
    authApi.createFileRecord(null, record).then((saved) => {
      if (saved && saved.id) {
        set((s) => ({
          fileRecords: s.fileRecords.map((fr) => (fr.id === optimisticId ? saved : fr))
        }));
      }
    }).catch(() => {});
    return newRecord;
  },

  removeFileRecord: (fileId, userId) => {
    const now = new Date().toISOString();
    set((s) => ({
      fileRecords: s.fileRecords.map((fr) =>
      fr.id === fileId ? { ...fr, isDeleted: true, deletedAt: now, deletedById: userId, updatedAt: now } : fr
      )
    }));
    authApi.deleteFileRecord(null, fileId).catch(() => {});
  },

  getFileRecordsForTask: (taskId) => {
    return get().fileRecords.filter((fr) => fr.taskId === taskId && !fr.isDeleted);
  },

  getFileRecordsForBug: (bugId) => {
    return get().fileRecords.filter((fr) => fr.bugId === bugId && !fr.isDeleted);
  },

  getFileVersions: (versionGroupId) => {
    return get().fileRecords.
    filter((fr) => fr.versionGroupId === versionGroupId && !fr.isDeleted).
    sort((a, b) => b.version - a.version);
  },

  getStorageUsage: (projectId) => {
    const projectFiles = get().fileRecords.filter((fr) => fr.projectId === projectId && !fr.isDeleted);
    const projectUsedBytes = projectFiles.reduce((sum, fr) => sum + fr.fileSize, 0);
    return {
      usedBytes: projectUsedBytes,
      quotaBytes: 51200 * 1024 * 1024,
      projectUsedBytes,
      projectQuotaBytes: 10 * 1024 * 1024 * 1024
    };
  },

  // ---- USER ----
  createUser: (userData) => {
    const newUser = {
      ...userData,
      id: `u-new-${generateId()}`,
      status: 'INVITATION_PENDING',
      avatarColor: avatarColors[Math.floor(Math.random() * avatarColors.length)],
      createdAt: new Date().toISOString()
    };
    set((s) => ({ users: [...s.users, newUser] }));
    get().addActivity({
      organizationId: 'org-001',
      userId: 'u-admin-01',
      action: 'created user account',
      entityType: 'USER',
      entityId: newUser.id,
      entityTitle: newUser.name,
      createdAt: new Date().toISOString()
    });
    return newUser;
  },

  updateUser: (userId, updates, explicitToken) => {
    set((s) => ({ users: s.users.map((u) => u.id === userId ? { ...u, ...updates } : u) }));
    let token = explicitToken;
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    const target = get().users.find((u) => u.id === userId);
    if (target && target.name && target.email && target.employeeId) {
      const payload = {
        name: updates.name || target.name,
        email: updates.email || target.email,
        employeeId: updates.employeeId || target.employeeId,
        role: updates.role || target.role,
        jobTitle: updates.jobTitle !== undefined ? updates.jobTitle : target.jobTitle,
        teamId: updates.teamId !== undefined ? updates.teamId : target.teamId,
      };
      authApi.updateUser(token, userId, payload).catch((err) => {
        console.warn('Background sync of updateUser to DB failed:', err);
      });
    }
  },

  deactivateUser: (userId) => {
    set((s) => ({
      users: s.users.map((u) => u.id === userId ? { ...u, status: 'INACTIVE' } : u)
    }));
  },

  resendInvitation: (userId) => {
    // In a real app would call API. Here just trigger a notification.
    const user = get().users.find((u) => u.id === userId);
    if (user) {
      get().addActivity({
        organizationId: 'org-001',
        userId: 'u-admin-01',
        action: 'resent invitation to',
        entityType: 'USER',
        entityId: userId,
        entityTitle: user.name,
        createdAt: new Date().toISOString()
      });
    }
  },

  cancelInvitation: (userId) => {
    const user = get().users.find((u) => u.id === userId);
    set((s) => ({ users: s.users.filter((u) => u.id !== userId) }));
    if (user) {
      get().addActivity({
        organizationId: 'org-001',
        userId: 'u-admin-01',
        action: 'cancelled invitation for',
        entityType: 'USER',
        entityId: userId,
        entityTitle: user.name,
        createdAt: new Date().toISOString()
      });
    }
  },

  activateUser: (userId) => {
    set((s) => ({
      users: s.users.map((u) => u.id === userId ? { ...u, status: 'ACTIVE' } : u)
    }));
  },

  // ---- TEAM ----
  createTeam: (teamData) => {
    const newTeam = {
      ...teamData,
      id: `team-${generateId()}`,
      createdAt: new Date().toISOString()
    };
    set((s) => ({ teams: [...s.teams, newTeam] }));
    return newTeam;
  },

  updateTeam: (teamId, updates) => {
    set((s) => ({ teams: s.teams.map((t) => t.id === teamId ? { ...t, ...updates } : t) }));
  },

  addTeamMember: (teamId, userId) => {
    set((s) => ({
      teams: s.teams.map((t) =>
      t.id === teamId && !t.memberIds.includes(userId) ?
      { ...t, memberIds: [...t.memberIds, userId] } :
      t
      ),
      users: s.users.map((u) => u.id === userId ? { ...u, teamId } : u)
    }));
  },

  removeTeamMember: (teamId, userId) => {
    set((s) => ({
      teams: s.teams.map((t) =>
      t.id === teamId ? { ...t, memberIds: t.memberIds.filter((id) => id !== userId) } : t
      )
    }));
  },

  fetchTeams: async (explicitToken) => {
    let token = explicitToken;
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    try {
      const data = await authApi.listTeams(token);
      if (Array.isArray(data) && data.length > 0) {
        set({ teams: data });
      }
    } catch (err) {
      console.warn('Failed to fetch teams from backend:', err);
    }
  },

  addProjectMember: async (projectId, userId, role = 'MEMBER') => {
    set((s) => ({
      projects: s.projects.map((p) => {
        if (p.id !== projectId) return p;
        const currentMemberships = Array.isArray(p.memberships) ? p.memberships : [];
        if (currentMemberships.some((m) => m.userId === userId)) return p;
        return {
          ...p,
          memberships: [
            ...currentMemberships,
            {
              id: `pmem-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
              projectId,
              userId,
              role,
              assignedAt: new Date().toISOString()
            }
          ]
        };
      })
    }));

    let token = undefined;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    try {
      if (token) {
        await authApi.addProjectMember(token, projectId, { userId, role });
      }
    } catch (err) {
      console.warn('Failed to sync project member to backend:', err);
    }
  },

  removeProjectMember: async (projectId, userId) => {
    set((s) => ({
      projects: s.projects.map((p) => {
        if (p.id !== projectId) return p;
        const currentMemberships = Array.isArray(p.memberships) ? p.memberships : [];
        return {
          ...p,
          memberships: currentMemberships.filter((m) => m.userId !== userId)
        };
      })
    }));

    let token = undefined;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    try {
      if (token) {
        await authApi.removeProjectMember(token, projectId, userId);
      }
    } catch (err) {
      console.warn('Failed to remove project member from backend:', err);
    }
  },

  // ---- PROJECT ----
  fetchProjects: async (explicitToken) => {
    let token = explicitToken;
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    try {
      const data = await authApi.listProjects(token);
      if (Array.isArray(data) && data.length > 0) {
        const formatted = data.map((p) => ({
          ...p,
          startDate: p.startDate ? (typeof p.startDate === 'string' ? p.startDate.slice(0, 10) : new Date(p.startDate).toISOString().slice(0, 10)) : '',
          targetDate: p.targetDate ? (typeof p.targetDate === 'string' ? p.targetDate.slice(0, 10) : new Date(p.targetDate).toISOString().slice(0, 10)) : '',
          isArchived: p.status === 'ARCHIVED' || p.isArchived === true,
          progress: typeof p.progress === 'number' ? p.progress : 0,
          status: p.status || 'ACTIVE',
          teamIds: Array.isArray(p.teamIds) ? p.teamIds : [],
          memberships: Array.isArray(p.memberships) ? p.memberships : [],
        }));
        set({ projects: formatted });
      } else if (Array.isArray(data) && data.length === 0) {
        set({ projects: [] });
      }
    } catch (err) {
      console.warn('Failed to fetch projects from backend:', err);
    }
  },

  createProject: async (projectData) => {
    const existingProjects = get().projects;
    const finalId = projectData.id && projectData.id.trim() ?
    projectData.id.trim() :
    `proj-${String(existingProjects.length + 1).padStart(3, '0')}`;

    const finalKey = projectData.key && projectData.key.trim() ?
    projectData.key.trim().toUpperCase() :
    (projectData.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4) || 'PROJ').toUpperCase();

    const finalCategory = projectData.category && projectData.category.trim() ?
    projectData.category.trim() :
    'Software Development';

    const newProject = {
      ...projectData,
      id: finalId,
      key: finalKey,
      category: finalCategory,
      status: projectData.status || 'ACTIVE',
      progress: projectData.progress ?? 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    set((s) => ({ projects: [...s.projects.filter((p) => p.id !== finalId), newProject] }));
    get().addActivity({
      organizationId: 'org-001',
      userId: projectData.createdByAdminId,
      action: 'created project',
      entityType: 'PROJECT',
      entityId: newProject.id,
      entityTitle: newProject.name,
      createdAt: new Date().toISOString()
    });
    get().addNotification({
      userId: newProject.projectManagerId,
      type: 'PROJECT_ASSIGNED',
      title: 'Project Assigned',
      message: `You have been assigned as Project Manager for "${newProject.name}".`,
      read: false,
      relatedEntityId: newProject.id,
      relatedEntityType: 'PROJECT',
      createdAt: new Date().toISOString()
    });

    // Persist to backend database
    try {
      const payload = {
        id: finalId,
        key: finalKey,
        name: newProject.name,
        category: finalCategory,
        piId: newProject.piId || null,
        description: newProject.description || '',
        type: newProject.type || 'Web Application',
        status: newProject.status,
        startDate: newProject.startDate || new Date().toISOString(),
        targetDate: newProject.targetDate || new Date(Date.now() + 90 * 86400000).toISOString(),
        projectManagerId: newProject.projectManagerId || 'u-pm-01',
        teamIds: newProject.teamIds || [],
        fieldConfig: newProject.fieldConfig || undefined,
        organizationId: newProject.organizationId || 'org-001',
      };
      const saved = await authApi.createProject(null, payload);
      if (saved && saved.id) {
        set((s) => ({
          projects: s.projects.map((p) => (p.id === finalId ? { ...p, ...saved } : p)),
        }));
        if (get().fetchProgramIncrements) {
          get().fetchProgramIncrements();
        }
      }
    } catch (err) {
      console.warn('Failed to store project in backend DB:', err);
    }

    return newProject;
  },

  updateProject: (projectId, updates, currentUserId) => {
    const prev = get().projects.find((p) => p.id === projectId);

    // Normalize identity fields ONCE so the stored project, the persisted
    // identity override and the audit entries can never disagree on
    // casing/whitespace (modals already normalize; this is the last line).
    const normalized = { ...updates };
    if (normalized.name !== undefined) normalized.name = normalizeProjectName(normalized.name);
    if (typeof normalized.key === 'string') normalized.key = normalized.key.trim().toUpperCase();

    set((s) => ({
      projects: s.projects.map((p) =>
      p.id === projectId ? { ...p, ...normalized, updatedAt: new Date().toISOString() } : p
      )
    }));

    // Persist update to backend database
    try {
      authApi.updateProject(null, projectId, normalized).catch((err) => {
        console.warn('Failed to update project in backend DB:', err);
      });
    } catch {}
    if (!prev) return;

    const nextKey =
    normalized.key !== undefined ?
    normalized.key :
    (prev.key || '').trim().toUpperCase();
    const prevKey = (prev.key || '').trim().toUpperCase();
    const keyChanged = Boolean(nextKey) && nextKey !== prevKey;

    const nextName = normalized.name !== undefined ? normalized.name : '';
    const nameChanged = Boolean(nextName) && nextName !== prev.name;

    // Identity updates persist directly via authApi.updateProject above.

    // ---- Identity change: keep every reference in sync, immediately ----
    if (keyChanged) {
      const prevPrefix = deriveIssueKeyPrefix(prevKey);
      const nextPrefix = deriveIssueKeyPrefix(nextKey);

      if (prevPrefix && nextPrefix && prevPrefix !== nextPrefix) {
        set((s) => ({
          // Issue keys: prefix re-issued, numeric part untouched (ECOMM-500 -> WEBCORM-500).
          tasks: s.tasks.map((t) =>
          t.projectId === projectId && t.issueKey ?
          { ...t, issueKey: rekeyIssueKey(nextPrefix, t.issueKey) } :
          t
          ),
          // Iteration names that embed the old prefix ("ECOMM 4.0" and
          // digit-adjacent "ECOMM3.5") — token-aware replacement that never
          // touches longer words/keys ("ECOMMERCE") or other projects.
          sprints: s.sprints.map((sp) => {
            if (sp.projectId !== projectId) return sp;
            const name = rekeyPrefixInText(sp.name, prevPrefix, nextPrefix);
            return name === sp.name ? sp : { ...sp, name };
          }),
          // Project-scoped notifications only (relatedEntityId === projectId):
          // rekey any embedded issue prefixes while preserving ids, read
          // state and timestamps. Other projects' notifications are never
          // touched; notifications scoped to a sprint/task stay historical.
          notifications: s.notifications.map((n) => {
            if (n.relatedEntityId !== projectId) return n;
            const title = rekeyPrefixInText(n.title, prevPrefix, nextPrefix);
            const message = rekeyPrefixInText(n.message, prevPrefix, nextPrefix);
            return title === n.title && message === n.message ? n : { ...n, title, message };
          })
        }));
      }
    }

    // ---- Rename: denormalized project name references (audit, notifications) ----
    if (nameChanged) {
      set((s) => ({
        // PROJECT activities denormalize the project's current name — but
        // identity-change activities (rename/rekey audit entries) are
        // historical records and keep the values from when they were written.
        activities: s.activities.map((a) =>
        a.entityType === 'PROJECT' && a.entityId === projectId && !a.metadata?.identityChange ?
        { ...a, entityTitle: nextName } :
        a
        ),
        // Strictly this project's notifications: never select by
        // relatedEntityType alone, and replace whole-name tokens only so
        // short/overlapping names cannot corrupt unrelated text.
        notifications: s.notifications.map((n) => {
          if (n.relatedEntityId !== projectId) return n;
          const title = replaceProjectNameInText(n.title, prev.name, nextName);
          const message = replaceProjectNameInText(n.message, prev.name, nextName);
          return title === n.title && message === n.message ? n : { ...n, title, message };
        })
      }));
    }

    // ---- Audit: exactly one entry per identity field that actually changed ----
    if (nameChanged || keyChanged) {
      const createdAt = new Date().toISOString();
      const auditBase = {
        organizationId: 'org-001',
        userId: currentUserId || 'system',
        entityType: 'PROJECT',
        entityId: projectId,
        createdAt
      };
      if (nameChanged) {
        get().addActivity({
          ...auditBase,
          action: `renamed project from "${prev.name}" to`,
          entityTitle: nextName,
          metadata: { identityChange: 'name' }
        });
      }
      if (keyChanged) {
        get().addActivity({
          ...auditBase,
          action: `changed project key from "${prevKey}" to`,
          entityTitle: nextKey,
          metadata: { identityChange: 'key' }
        });
      }
    }
  },

  assignProjectManager: (projectId, pmId) => {
    get().updateProject(projectId, { projectManagerId: pmId });
  },

  // ---- WORKFLOW ----
  fetchWorkflows: async (explicitToken, projectId) => {
    let token = explicitToken;
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    try {
      const data = await authApi.listWorkflows(token, projectId);
      if (Array.isArray(data)) {
        if (projectId) {
          set((s) => ({
            workflows: [...s.workflows.filter((w) => w.projectId !== projectId), ...data]
          }));
        } else {
          set((s) => {
            const backendIds = new Set(data.map((w) => w.id));
            const backendProjects = new Set(data.map((w) => w.projectId).filter(Boolean));
            const preserved = s.workflows.filter((w) => !backendIds.has(w.id) && !backendProjects.has(w.projectId));
            return { workflows: [...preserved, ...data] };
          });
        }
        return data;
      }
      return [];
    } catch (err) {
      console.warn('Failed to fetch workflows from backend:', err);
      return [];
    }
  },

  createWorkflow: async (workflowData) => {
    const newWorkflow = {
      ...workflowData,
      id: workflowData.id || (workflowData.projectId ? `wf-${workflowData.projectId}` : `wf-${generateId()}`),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    set((s) => ({ workflows: [...s.workflows.filter((w) => w.id !== newWorkflow.id), newWorkflow] }));

    let token = null;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    try {
      const saved = await authApi.createWorkflow(token, newWorkflow);
      if (saved && saved.id) {
        const isIterWorkflow = String(saved.id).startsWith('wf-iter-');
        set((s) => ({
          workflows: [...s.workflows.filter((w) => w.id !== saved.id), saved],
          projects: isIterWorkflow
            ? s.projects
            : s.projects.map((p) => p.id === saved.projectId ? { ...p, workflowId: saved.id } : p)
        }));
        return saved;
      }
    } catch (err) {
      console.warn('Failed to store workflow in backend:', err);
    }

    return newWorkflow;
  },

  updateWorkflow: async (workflowId, updates) => {
    let updatedWf = null;
    set((s) => {
      const existing = s.workflows.find((w) => w.id === workflowId);
      if (existing) {
        updatedWf = { ...existing, ...updates, updatedAt: new Date().toISOString() };
        return {
          workflows: s.workflows.map((w) => (w.id === workflowId ? updatedWf : w))
        };
      }
      updatedWf = {
        id: workflowId,
        status: 'ACTIVE',
        ...updates,
        updatedAt: new Date().toISOString()
      };
      return {
        workflows: [...s.workflows.filter((w) => w.id !== updatedWf.id), updatedWf]
      };
    });

    let token = null;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    if (updatedWf) {
      try {
        const saved = await authApi.updateWorkflow(token, workflowId, updatedWf);
        if (saved && saved.id) {
          const isIterWorkflow = String(saved.id).startsWith('wf-iter-');
          set((s) => ({
            workflows: s.workflows.map((w) => (w.id === workflowId ? saved : w)),
            projects: isIterWorkflow
              ? s.projects
              : s.projects.map((p) => p.id === saved.projectId ? { ...p, workflowId: saved.id } : p)
          }));
          return { ok: true, workflow: saved };
        }
        return { ok: true, workflow: updatedWf };
      } catch (err) {
        console.warn('Failed to save workflow update to backend:', err);
        return { ok: false, error: err?.message || 'Failed to save workflow to database' };
      }
    }
    return { ok: false, error: 'Workflow not found' };
  },

  // ---- PROGRAM INCREMENT (PI) ----
  fetchProgramIncrements: async (explicitToken, projectId) => {
    let token = explicitToken;
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    try {
      const data = await authApi.listProgramIncrements(token, projectId);
      if (Array.isArray(data)) {
        const formatted = data.map((p) => ({
          ...p,
          startDate: p.startDate ? (typeof p.startDate === 'string' ? p.startDate.slice(0, 10) : new Date(p.startDate).toISOString().slice(0, 10)) : '',
          endDate: p.endDate ? (typeof p.endDate === 'string' ? p.endDate.slice(0, 10) : new Date(p.endDate).toISOString().slice(0, 10)) : '',
          status: p.status || 'PLANNED',
        }));
        if (projectId) {
          set((s) => ({
            pis: [...s.pis.filter((item) => !formatted.some((f) => f.id === item.id) && item.projectId !== projectId), ...formatted]
          }));
        } else {
          set({ pis: formatted });
        }
      }
    } catch (err) {
      console.warn('Failed to fetch PIs from backend:', err);
    }
  },

  fetchSprints: async (explicitToken, projectId, piId) => {
    let token = explicitToken;
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    try {
      const data = await authApi.listSprints(token, projectId, piId);
      if (Array.isArray(data)) {
        const formatted = data.map((s) => ({
          ...s,
          startDate: s.startDate ? (typeof s.startDate === 'string' ? s.startDate.slice(0, 10) : new Date(s.startDate).toISOString().slice(0, 10)) : '',
          endDate: s.endDate ? (typeof s.endDate === 'string' ? s.endDate.slice(0, 10) : new Date(s.endDate).toISOString().slice(0, 10)) : '',
          status: s.status || 'PLANNED',
          taskIds: Array.isArray(s.taskIds) ? s.taskIds : [],
          memberIds: Array.isArray(s.memberIds) ? s.memberIds : [],
        }));
        if (projectId) {
          set((state) => ({
            sprints: [...state.sprints.filter((item) => item.projectId !== projectId), ...formatted]
          }));
        } else {
          set((state) => {
            const backendIds = new Set(formatted.map((s) => s.id));
            const backendProjects = new Set(formatted.map((s) => s.projectId));
            const preservedOtherProjects = state.sprints.filter((s) => !backendProjects.has(s.projectId) && !backendIds.has(s.id));
            return { sprints: [...preservedOtherProjects, ...formatted] };
          });
        }
      }
    } catch (err) {
      console.warn('Failed to fetch sprints from backend:', err);
    }
  },

  fetchTasks: async (explicitToken, projectId) => {
    let token = explicitToken;
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    // Also trigger user fetching so all team members (e.g. sethu) are loaded
    get().fetchUsers(token);
    try {
      const data = await authApi.listWorkItems(token, projectId);
      if (Array.isArray(data)) {
        const formatted = data.map((t) => {
          const parsedChecklist = Array.isArray(t.acChecklist)
            ? t.acChecklist
            : (typeof t.acChecklist === 'string' ? (() => { try { return JSON.parse(t.acChecklist); } catch { return []; } })() : []);
          return {
            ...t,
            type: t.type === 'SUB_TASK' ? 'SUB-TASK' : t.type,
            key: t.key || t.issueKey,
            issueKey: t.key || t.issueKey,
            components: Array.isArray(t.components)
              ? t.components
              : (t.component ? t.component.split(',').map((s) => s.trim()).filter(Boolean) : []),
            resolution: t.resolution ?? undefined,
            severity: t.severity ?? undefined,
            environment: t.environment ?? undefined,
            reproducible: t.reproducible ?? undefined,
            rootCause: t.rootCause ?? undefined,
            functionalityIssue: t.functionalityIssue ?? undefined,
            stepsToReproduce: t.stepsToReproduce ?? undefined,
            expectedResult: t.expectedResult ?? undefined,
            actualResult: t.actualResult ?? undefined,
            acceptanceCriteriaText: typeof t.acceptanceCriteria === 'string' ? t.acceptanceCriteria : undefined,
            acChecklist: parsedChecklist,
            acceptanceCriteria: parsedChecklist.length > 0 ? parsedChecklist : (t.acceptanceCriteria ?? undefined),
            customCards: Array.isArray(t.customCards) ? t.customCards : (typeof t.customCards === 'string' ? (() => { try { return JSON.parse(t.customCards); } catch { return []; } })() : (t.customCards || [])),
            customFieldValues: t.customFieldValues && typeof t.customFieldValues === 'object' ? t.customFieldValues : (typeof t.customFieldValues === 'string' ? (() => { try { return JSON.parse(t.customFieldValues); } catch { return {}; } })() : {}),
            statusTransitions: Array.isArray(t.statusTransitions) ? t.statusTransitions : (typeof t.statusTransitions === 'string' ? (() => { try { return JSON.parse(t.statusTransitions); } catch { return []; } })() : []),
            descriptionHtml: t.descriptionHtml ?? undefined,
            comments: Array.isArray(t.comments) ? t.comments : (typeof t.comments === 'string' ? (() => { try { return JSON.parse(t.comments); } catch { return []; } })() : []),
            attachments: Array.isArray(t.attachments) ? t.attachments.map(normalizeAttachment).filter(Boolean) : [],
            tags: Array.isArray(t.tags) ? t.tags : [],
          };
        });

        // Extract bug work items and synchronize into `bugs` store
        const bugItems = formatted
          .filter((t) => t.type === 'BUG_FIX' || t.type === 'BUG')
          .map((t) => ({
            id: t.key || t.id,
            realId: t.id,
            key: t.key,
            title: t.title,
            description: t.description || '',
            severity: t.priority || 'MEDIUM',
            status: t.status === 'TODO' ? 'OPEN' : t.status === 'DONE' ? 'CLOSED' : (t.status === 'TESTING' || t.status === 'BUG_FIX') ? 'FIXED' : t.status === 'RETEST' ? 'RETESTING' : t.status,
            projectId: t.projectId,
            reportedById: t.reporterId,
            assignedToId: t.assigneeId,
            taskId: t.parentId || null,
            attachments: Array.isArray(t.attachments) ? t.attachments.map(normalizeAttachment).filter(Boolean) : [],
            createdAt: t.createdAt,
            updatedAt: t.updatedAt
          }));

        if (projectId) {
          set((state) => {
            const existingOther = state.tasks.filter((t) => t.projectId !== projectId);
            const existingOtherBugs = state.bugs.filter((b) => b.projectId !== projectId);
            return {
              tasks: [...existingOther, ...formatted],
              bugs: [...existingOtherBugs, ...bugItems]
            };
          });
        } else {
          set((state) => {
            const backendIds = new Set(formatted.map((t) => t.id));
            const backendKeys = new Set(formatted.map((t) => t.key || t.issueKey).filter(Boolean));
            const remaining = state.tasks.filter((t) => !backendIds.has(t.id) && !backendKeys.has(t.issueKey || t.key));

            const bugIds = new Set(bugItems.map(b => b.id));
            const bugKeys = new Set(bugItems.map(b => b.key).filter(Boolean));
            const remainingBugs = state.bugs.filter(b => !bugIds.has(b.id) && !bugKeys.has(b.key) && !bugIds.has(b.key));

            return {
              tasks: [...remaining, ...formatted],
              bugs: [...remainingBugs, ...bugItems]
            };
          });
        }
      }
    } catch (err) {
      console.warn('Failed to fetch tasks from backend:', err);
    }
  },

  fetchBugs: async (explicitToken, projectId) => {
    return get().fetchTasks(explicitToken, projectId);
  },

  createProgramIncrement: ({ projectId = null, organizationId = 'org-001', number, name, title, description, goal, status = 'PLANNED', durationMonths = null, startDate, endDate, createdById, requestId }) => {
    if (!Number.isInteger(number) || number < 1) {
      throw new Error('PI number must be a positive whole number');
    }
    const existingConflict = projectId
      ? get().pis.some((p) => p.projectId === projectId && p.number === number)
      : get().pis.some((p) => !p.projectId && p.number === number);
    if (existingConflict) {
      throw new Error(projectId ? `PI ${number} already exists for this project` : `PI ${number} already exists`);
    }
    const newPi = {
      id: `pi-${generateId()}`,
      organizationId,
      projectId: projectId || null,
      number,
      name: name || `PI ${number}`,
      title: title || '',
      description: description || '',
      goal: goal || '',
      status,
      durationMonths: durationMonths ? Number(durationMonths) : null,
      startDate,
      endDate,
      createdById,
      requestId,
      projects: [],
      projectAllocations: [],
      sprints: [],
      createdAt: new Date().toISOString()
    };
    set((s) => ({ pis: [...s.pis, newPi] }));

    authApi.createProgramIncrement(null, newPi)
      .then((saved) => {
        if (saved && saved.id) {
          const formatted = {
            ...saved,
            startDate: saved.startDate ? String(saved.startDate).slice(0, 10) : '',
            endDate: saved.endDate ? String(saved.endDate).slice(0, 10) : '',
          };
          set((s) => ({
            pis: s.pis.map((p) => (p.id === newPi.id ? formatted : p)),
          }));
        }
      })
      .catch((err) => {
        console.warn('Failed to persist PI to backend database:', err);
      });

    return newPi;
  },

  createAdminProgramIncrement: async ({ projectId = null, organizationId = 'org-001', number, name, title, description, goal, status = 'PLANNED', durationMonths = null, startDate, endDate, createdById, requestId }) => {
    if (!Number.isInteger(number) || number < 1) {
      throw new Error('PI number must be a positive whole number');
    }
    const existingConflict = projectId
      ? get().pis.some((p) => p.projectId === projectId && p.number === number)
      : get().pis.some((p) => !p.projectId && p.number === number);
    if (existingConflict) {
      throw new Error(projectId ? `PI ${number} already exists for this project` : `PI ${number} already exists`);
    }
    const tempId = `pi-${generateId()}`;
    const newPi = {
      id: tempId,
      organizationId,
      projectId: projectId || null,
      number,
      name: name || `PI ${number}`,
      title: title || '',
      description: description || '',
      goal: goal || '',
      status,
      durationMonths: durationMonths ? Number(durationMonths) : null,
      startDate,
      endDate,
      createdById,
      requestId,
      projects: [],
      projectAllocations: [],
      sprints: [],
      createdAt: new Date().toISOString()
    };
    set((s) => ({ pis: [...s.pis, newPi] }));

    try {
      const saved = await authApi.createProgramIncrement(null, newPi);
      if (saved && saved.id) {
        const formatted = {
          ...saved,
          startDate: saved.startDate ? String(saved.startDate).slice(0, 10) : '',
          endDate: saved.endDate ? String(saved.endDate).slice(0, 10) : '',
        };
        set((s) => ({
          pis: s.pis.map((p) => (p.id === tempId ? formatted : p)),
        }));
        return formatted;
      }
      return newPi;
    } catch (err) {
      set((s) => ({ pis: s.pis.filter((p) => p.id !== tempId) }));
      throw err;
    }
  },

  updateProgramIncrement: async (piId, updates) => {
    const saved = await authApi.updateProgramIncrement(null, piId, updates);
    if (saved && saved.id) {
      const formatted = {
        ...saved,
        startDate: saved.startDate ? String(saved.startDate).slice(0, 10) : '',
        endDate: saved.endDate ? String(saved.endDate).slice(0, 10) : '',
      };
      set((s) => ({
        pis: s.pis.map((p) => (p.id === piId ? formatted : p)),
      }));
      return formatted;
    }
    return null;
  },

  transferProjectToPi: async (projectId, { sourcePiId = null, targetPiId, moveIncompleteToBacklog = true, extendTargetDate = true, notes = '' }) => {
    const res = await authApi.transferProjectToPi(null, projectId, {
      ...(sourcePiId ? { sourcePiId } : {}),
      targetPiId,
      moveIncompleteToBacklog,
      extendTargetDate,
      notes,
    });
    if (res?.project) {
      const updatedProj = {
        ...res.project,
        startDate: res.project.startDate ? String(res.project.startDate).slice(0, 10) : '',
        targetDate: res.project.targetDate ? String(res.project.targetDate).slice(0, 10) : '',
      };
      set((s) => ({
        projects: s.projects.map((p) => (p.id === projectId ? { ...p, ...updatedProj } : p)),
      }));
    }
    await Promise.all([
      get().fetchProgramIncrements?.(),
      get().fetchProjects?.(),
      get().fetchSprints?.(),
      get().fetchTasks?.(),
    ]);
    return res;
  },

  createProgramIncrementWithIterations: ({
    requestId,
    projectId,
    number,
    goal,
    startDate,
    endDate,
    durationDays,
    mode,
    count,
    createdById,
  }) => {
    const state = get();
    if (requestId) {
      const existing = state.pis.find((p) => p.creationRequestId === requestId);
      if (existing) {
        return {
          pi: existing,
          sprints: state.sprints.filter((s) => s.piId === existing.id),
          duplicate: true,
        };
      }
    }
    const { errors, iterations } = validatePiDraft({
      number, goal, startDate, endDate, durationDays, mode, count,
      projectPis: state.pis.filter((p) => p.projectId === projectId),
      projectSprints: state.sprints.filter((s) => s.projectId === projectId),
    });
    const firstError = Object.values(errors)[0];
    if (firstError)
      throw new Error(firstError);
    if (iterations.length === 0)
      throw new Error('The PI dates do not produce any iterations');
    const now = new Date().toISOString();
    const piNumber = Number(number);
    const newPi = {
      id: `pi-${generateId()}`,
      projectId,
      number: piNumber,
      name: `PI ${piNumber}`,
      goal: goal.trim(),
      startDate,
      endDate,
      iterationDurationDays: durationDays,
      creationRequestId: requestId,
      createdById,
      createdAt: now,
    };
    const newSprints = iterations.map((it) => ({
      id: `spr-${generateId()}-${it.seq}`,
      projectId,
      piId: newPi.id,
      iterationNumber: it.iterationNumber,
      name: it.iterationNumber,
      goal: '',
      status: 'PLANNED',
      startDate: it.startDate,
      endDate: it.endDate,
      taskIds: [],
      createdById,
      createdAt: now,
    }));
    set((s) => ({ pis: [...s.pis, newPi], sprints: [...s.sprints, ...newSprints] }));

    // Persist PI and generated iterations to backend DB
    authApi.createProgramIncrement(null, newPi)
      .then(() => authApi.createIterationsBatch(null, {
        projectId,
        piId: newPi.id,
        entries: newSprints,
        createdById,
        creationRequestId: requestId,
      }))
      .catch((err) => {
        console.warn('Failed to persist PI and iterations batch to backend DB:', err);
      });

    get().addActivity({
      organizationId: 'org-001',
      projectId,
      userId: createdById,
      action: `created ${newPi.name} with ${newSprints.length} iteration${newSprints.length === 1 ? '' : 's'}`,
      entityType: 'SPRINT',
      entityId: newSprints[0].id,
      entityTitle: newPi.name,
      createdAt: now,
    });
    return { pi: newPi, sprints: newSprints, duplicate: false };
  },

  deleteProgramIncrement: (piId) => {
    const children = get().sprints.filter((sp) => sp.piId === piId);
    if (children.length > 0) {
      throw new Error(
        `PI still has ${children.length} iteration${children.length === 1 ? '' : 's'} — remove or reassign them first`
      );
    }
    set((s) => ({ pis: s.pis.filter((p) => p.id !== piId) }));
    authApi.deleteProgramIncrement(null, piId).catch((err) => {
      console.warn('Failed to delete PI from backend DB:', err);
    });
  },

  // ---- SPRINT ----
  createSprint: (sprintData) => {
    // An iteration must always belong to a PI (Project → PI → Iteration).
    if (!sprintData.piId) {
      throw new Error('Iteration must belong to a PI');
    }
    const state = get();
    const pi = state.pis.find((p) => p.id === sprintData.piId);
    if (!pi) {
      throw new Error('Parent PI does not exist');
    }
    if (pi.projectId) {
      const associated = sortProjectPis([pi], sprintData.projectId, state.projects, state.sprints);
      if (associated.length === 0 && pi.projectId !== sprintData.projectId) {
        throw new Error(`${pi.name} belongs to a different project`);
      }
    } else if (sprintData.projectId) {
      const associated = sortProjectPis([pi], sprintData.projectId, state.projects, state.sprints);
      const proj = state.projects.find((p) => p.id === sprintData.projectId);
      if (associated.length === 0 && proj?.piId && proj.piId !== pi.id) {
        throw new Error(`${pi.name} belongs to a different project`);
      }
    }

    const projectSprints = sprintData.projectId
      ? state.sprints.filter((s) => s.projectId === sprintData.projectId)
      : state.sprints;

    if (sprintData.iterationNumber) {
      const errors = validateIterationDraft({
        pi,
        sprints: projectSprints,
        projectId: sprintData.projectId || null,
        iterationNumber: sprintData.iterationNumber,
        startDate: sprintData.startDate,
        endDate: sprintData.endDate,
      });
      const firstError = Object.values(errors)[0];
      if (firstError) {
        throw new Error(firstError);
      }
    } else {
      const nextDates = get().getNextSprintDates(sprintData.projectId, sprintData.piId);
      const startDate = sprintData.startDate || nextDates.startDate;
      const endDate = sprintData.endDate || nextDates.endDate;
      if (get().validateSprintOverlap(sprintData.projectId, startDate, endDate)) {
        throw new Error('Sprint overlaps with an existing sprint');
      }
    }

    const newSprint = {
      ...sprintData,
      iterationNumber: (sprintData.iterationNumber || '').trim(),
      id: `spr-${generateId()}`,
      createdAt: new Date().toISOString()
    };
    set((s) => ({ sprints: [...s.sprints, newSprint] }));
    authApi.createSprint(null, newSprint).catch((err) => {
      console.warn('Failed to persist sprint to backend DB:', err);
    });
    return newSprint;
  },

  /**
   * Creates several iterations of ONE PI in a single, all-or-nothing update.
   */
  createIterationsBatch: ({ requestId, projectId, piId, entries, createdById }) => {
    const state = get();
    if (requestId) {
      const already = state.sprints.filter((s) => s.creationRequestId === requestId);
      if (already.length)
        return already;
    }
    const pi = state.pis.find((p) => p.id === piId);
    if (!pi)
      throw new Error('Parent PI does not exist');
    if (pi.projectId) {
      const associated = sortProjectPis([pi], projectId, state.projects, state.sprints);
      if (associated.length === 0 && pi.projectId !== projectId)
        throw new Error(`${pi.name} belongs to a different project`);
    } else if (projectId) {
      const associated = sortProjectPis([pi], projectId, state.projects, state.sprints);
      const proj = state.projects.find((p) => p.id === projectId);
      if (associated.length === 0 && proj?.piId && proj.piId !== pi.id)
        throw new Error(`${pi.name} belongs to a different project`);
    }
    const projectSprints = projectId
      ? state.sprints.filter((s) => s.projectId === projectId)
      : state.sprints;
    const result = validateIterationBatch({ pi, sprints: projectSprints, projectId: projectId || null, entries });
    if (!isBatchValid(result)) {
      const first = result.formError ||
        result.entryErrors.map((e, i) => (Object.keys(e).length ? `${entries[i].iterationNumber || `Entry ${i + 1}`}: ${Object.values(e)[0]}` : '')).find(Boolean);
      throw new Error(first);
    }
    const now = new Date().toISOString();
    const created = entries.map((e, i) => {
      const number = String(e.iterationNumber).trim();
      return {
        id: `spr-${generateId()}-${i + 1}`,
        projectId,
        piId,
        iterationNumber: number,
        name: String(e.name ?? '').trim() || number,
        goal: String(e.goal).trim(),
        status: e.status === 'ACTIVE' ? 'ACTIVE' : 'PLANNED',
        startDate: e.startDate,
        endDate: e.endDate,
        taskIds: [],
        createdById,
        ...(requestId ? { creationRequestId: requestId } : {}),
        createdAt: now,
      };
    });
    set((s) => ({ sprints: [...s.sprints, ...created] }));
    authApi.createIterationsBatch(null, {
      projectId,
      piId,
      entries: created,
      createdById,
      creationRequestId: requestId,
    }).catch((err) => {
      console.warn('Failed to persist iterations batch to backend DB:', err);
    });
    return created;
  },

  updateSprintStatus: (sprintId, status) => {
    const existingSprint = get().sprints.find((s) => s.id === sprintId);
    if (status === 'ACTIVE' && existingSprint) {
      const sDate = existingSprint.startDate ? new Date(existingSprint.startDate) : null;
      const eDate = existingSprint.endDate ? new Date(existingSprint.endDate) : null;
      if (!sDate || !eDate || Number.isNaN(sDate.getTime()) || Number.isNaN(eDate.getTime()) || eDate <= sDate) {
        console.warn('Blocked starting iteration without valid startDate and endDate:', sprintId);
        return false;
      }
    }
    set((s) => ({
      sprints: s.sprints.map((sp) => sp.id === sprintId ? { ...sp, status } : sp)
    }));
    authApi.updateSprint(null, sprintId, { status }).catch((err) => {
      console.warn('Failed to update sprint status in backend DB:', err);
    });
    const sprint = get().sprints.find((s) => s.id === sprintId);
    if (sprint) {
      get().addActivity({
        organizationId: 'org-001',
        userId: sprint.createdById,
        action: status === 'ACTIVE' ? 'started sprint' : 'completed sprint',
        entityType: 'SPRINT',
        entityId: sprintId,
        entityTitle: sprint.name,
        createdAt: new Date().toISOString()
      });
    }
    return true;
  },

  assignSprintTeamLeader: (sprintId, teamLeaderId) => {
    set((s) => ({
      sprints: s.sprints.map((sp) =>
      sp.id === sprintId ? { ...sp, teamLeaderId } : sp
      )
    }));
    const sprint = get().sprints.find((s) => s.id === sprintId);
    const tl = get().users.find((u) => u.id === teamLeaderId);
    if (sprint && tl) {
      get().addActivity({
        organizationId: 'org-001',
        userId: sprint.createdById,
        action: 'assigned Team Leader to sprint',
        entityType: 'SPRINT',
        entityId: sprintId,
        entityTitle: `${sprint.name} → ${tl.name}`,
        createdAt: new Date().toISOString()
      });
      get().addNotification({
        userId: teamLeaderId,
        type: 'PROJECT_ASSIGNED',
        title: 'Iteration Assigned',
        message: `You have been assigned as Team Leader for iteration "${sprint.name}".`,
        read: false,
        relatedEntityId: sprintId,
        relatedEntityType: 'SPRINT',
        createdAt: new Date().toISOString()
      });
    }
  },

  addSprintMember: (sprintId, memberId) => {
    set((s) => ({
      sprints: s.sprints.map((sp) =>
      sp.id === sprintId ?
      { ...sp, memberIds: [...(sp.memberIds || []).filter((id) => id !== memberId), memberId] } :
      sp
      )
    }));
  },

  removeSprintMember: (sprintId, memberId) => {
    set((s) => ({
      sprints: s.sprints.map((sp) =>
      sp.id === sprintId ?
      { ...sp, memberIds: (sp.memberIds || []).filter((id) => id !== memberId) } :
      sp
      )
    }));
  },

  // ---- TASK ----
  createTask: (taskData) => {
    const project = get().projects.find((p) => p.id === taskData.projectId);
    const projectPrefix = getIssueKeyPrefix(project) || 'PRJ';
    let nextNum = 101;
    const existingProjectTasks = get().tasks.filter((t) => t.projectId === taskData.projectId);
    existingProjectTasks.forEach((t) => {
      const k = t.key || t.issueKey;
      if (k) {
        const parts = k.split('-');
        const n = parseInt(parts[parts.length - 1], 10);
        if (!isNaN(n) && n >= nextNum) nextNum = n + 1;
      }
    });
    const assignedKey = taskData.issueKey || taskData.key || `${projectPrefix}-${nextNum}`;
    const newTask = {
      ...taskData,
      id: `task-${generateId()}`,
      status: taskData.type === 'INITIATIVE' ? 'BACKLOG' : taskData.status,
      initiativePreviousStatus:
      taskData.type === 'INITIATIVE' ? undefined : taskData.initiativePreviousStatus,
      key: assignedKey,
      issueKey: assignedKey,
      tags: taskData.tags ?? [],
      comments: taskData.comments ?? [],
      attachments: taskData.attachments ?? [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Automatically add to assignee's to-do list if assigned
    let nextTodos = get().todos;
    if (newTask.assigneeId) {
      nextTodos = syncTaskToUserTodo(
        nextTodos,
        newTask,
        get().projects,
        get().users,
        taskData.createdById
      );
    }

    set((s) => ({ tasks: [...s.tasks, newTask], todos: nextTodos }));
    authApi.createWorkItem(null, { ...newTask, key: assignedKey, issueKey: assignedKey }).then((created) => {
      if (created && created.id) {
        set((s) => ({
          tasks: s.tasks.map((t) => t.id === newTask.id ? { ...t, ...created, key: created.key || assignedKey, issueKey: created.key || assignedKey } : t)
        }));
      }
    }).catch((e) => {
      console.warn('Failed to persist work item to backend:', e);
    });

    if (newTask.assigneeId) {
      get().addNotification({
        userId: newTask.assigneeId,
        type: 'TASK_ASSIGNED',
        title: 'New Task Assigned',
        message: `You have been assigned: "${newTask.title}". Added to your To-Do list.`,
        read: false,
        relatedEntityId: newTask.id,
        relatedEntityType: 'TASK',
        createdAt: new Date().toISOString()
      });
    }
    get().addActivity({
      organizationId: 'org-001',
      userId: taskData.createdById,
      action: 'created task',
      entityType: 'TASK',
      entityId: newTask.id,
      entityTitle: newTask.title,
      createdAt: new Date().toISOString()
    });
    // Trigger automations
    get().checkAndExecuteAutomations('TASK_CREATED', { type: 'TASK', id: newTask.id });
    if (newTask.assigneeId) {
      get().checkAndExecuteAutomations('TASK_ASSIGNED', { type: 'TASK', id: newTask.id });
    }
    return newTask;
  },

  updateTaskStatus: (taskId, status, currentUserId, resolution) => {
    const prevTask = get().tasks.find((t) => t.id === taskId);
    if (!prevTask) return { ok: false, reason: 'Work item not found.' };

    // Initiative workflow gate: every status change on an INITIATIVE must obey
    // the centralised rules (one chain step, On Hold entry/exit, Completed
    // terminal). Illegal moves are refused without crashing callers —
    // automations, bulk operations and todo sync all flow through here.
    let initiativeGate;
    if (prevTask.type === 'INITIATIVE' && status !== prevTask.status) {
      initiativeGate = evaluateInitiativeStatusChange(prevTask, status);
      if (!initiativeGate.allowed) {
        console.warn(
          `[initiative-workflow] Refused ${prevTask.status} -> ${status} on "${prevTask.title}" — not a legal Initiative transition.`
        );
        return {
          ok: false,
          reason: explainInitiativeTransition(prevTask.status, status, prevTask.initiativePreviousStatus)
        };
      }
    }

    const transitions = prevTask ?
    nextStatusTransitions(prevTask, status, currentUserId, get().users, resolution) :
    undefined;
    set((s) => ({
      tasks: s.tasks.map((t) =>
      t.id === taskId ?
      {
        ...t,
        status,
        // Enter On Hold: store the resume target. Resume/chain move: clear it.
        ...(initiativeGate ?
        { initiativePreviousStatus: initiativeGate.initiativePreviousStatus } :
        {}),
        updatedAt: new Date().toISOString(),
        completedAt: status === 'DONE' ? new Date().toISOString() : t.completedAt,
        ...(resolution !== undefined ?
        {
          resolution,
          resolvedAt: resolution ? new Date().toISOString() : undefined
        } :
        {}),
        ...(transitions && transitions !== t.statusTransitions ?
        { statusTransitions: transitions } :
        {})
      } :
      t
      ),
      todos: s.todos.map((td) =>
      td.taskId === taskId ?
      {
        ...td,
        completed: status === 'DONE',
        completedAt: status === 'DONE' ? td.completedAt || new Date().toISOString() : undefined,
        updatedAt: new Date().toISOString()
      } :
      td
      )
    }));
    const task = get().tasks.find((t) => t.id === taskId);
    if (task) {
      const dbPatch = {
        status,
        ...(status === 'DONE' ? { completedAt: task.completedAt || new Date().toISOString() } : {}),
        ...(resolution !== undefined ? { resolution, resolvedAt: resolution ? (task.resolvedAt || new Date().toISOString()) : undefined } : {}),
        ...(transitions && transitions !== prevTask.statusTransitions ? { statusTransitions: transitions } : {}),
        ...(initiativeGate ? { initiativePreviousStatus: initiativeGate.initiativePreviousStatus } : {})
      };
      authApi.updateWorkItem(null, taskId, dbPatch).catch((err) => {
        console.warn('Failed to persist task status to backend DB:', err);
      });
      get().addActivity({
        organizationId: 'org-001',
        userId: currentUserId,
        action: `updated status to ${status.replace(/_/g, ' ')}`,
        entityType: 'TASK',
        entityId: taskId,
        entityTitle: task.title,
        createdAt: new Date().toISOString()
      });
      // Update project progress (exclude cancelled items)
      const allProjectTasks = get().tasks.filter((t) => t.projectId === task.projectId && t.status !== 'CANCELLED' && t.resolution !== 'CANCELLED');
      const doneTasks = allProjectTasks.filter((t) => t.status === 'DONE').length;
      const progress = allProjectTasks.length > 0 ? Math.round(doneTasks / allProjectTasks.length * 100) : 0;
      get().updateProject(task.projectId, { progress });
      // Trigger automations
      get().checkAndExecuteAutomations('TASK_STATUS_CHANGED', { type: 'TASK', id: taskId, data: { status } });
      if (status === 'DONE') {
        get().checkAndExecuteAutomations('TASK_DONE', { type: 'TASK', id: taskId });
      }
    }
    return { ok: true };
  },

  updateTask: (taskId, updates, currentUserId) => {
    const prevTask = get().tasks.find((t) => t.id === taskId);
    if (!prevTask) return { ok: false, reason: 'Work item not found.' };

    // Converting any work item into an INITIATIVE re-enters the workflow at
    // Backlog: a generic status (In Progress, Done, ...) must never carry over
    // and pre-complete a freshly created Initiative.
    let statusRefused = false;
    let statusReason;
    let gatedUpdates = updates;
    if (prevTask.type !== 'INITIATIVE' && updates.type === 'INITIATIVE') {
      gatedUpdates = {
        ...updates,
        status: 'BACKLOG',
        initiativePreviousStatus: undefined,
        resolution: undefined,
        resolvedAt: undefined,
        completedAt: undefined
      };
    } else if (
    prevTask.type === 'INITIATIVE' &&
    updates.status !== undefined &&
    updates.status !== prevTask.status)
    {
      // Initiative workflow gate: a status carried in `updates` must obey the
      // centralised rules. A refused move drops the status change (and its
      // completion fields) while every other field still saves, so editing
      // titles/assignees on an Initiative never breaks.
      const gate = evaluateInitiativeStatusChange(prevTask, updates.status);
      if (!gate.allowed) {
        console.warn(
          `[initiative-workflow] Refused ${prevTask.status} -> ${updates.status} on "${prevTask.title}" — not a legal Initiative transition.`
        );
        statusRefused = true;
        statusReason = explainInitiativeTransition(
          prevTask.status,
          updates.status,
          prevTask.initiativePreviousStatus
        );
        const { status: _status, resolution: _resolution, resolvedAt: _resolvedAt, completedAt: _completedAt, ...rest } = updates;
        gatedUpdates = rest;
      } else {
        gatedUpdates = { ...updates, initiativePreviousStatus: gate.initiativePreviousStatus };
      }
    }

    // A resolution-only change is a real status transition too: a cancelled
    // issue displays CANCELLED (not DONE), so flipping the resolution must
    // append a record instead of silently keeping the old history.
    const nextStatusValue = gatedUpdates.status !== undefined ? gatedUpdates.status : prevTask.status;
    const nextResolutionValue = 'resolution' in gatedUpdates ? gatedUpdates.resolution : prevTask.resolution;
    const transitions = nextStatusTransitions(
      prevTask,
      nextStatusValue,
      currentUserId || '',
      get().users,
      nextResolutionValue
    );

    const updatedTask = {
      ...prevTask,
      ...gatedUpdates,
      updatedAt: new Date().toISOString(),
      ...(transitions && transitions !== prevTask.statusTransitions ?
      { statusTransitions: transitions } :
      {})
    };

    let nextTodos = get().todos;
    // If assignee changed, or if task is assigned and title/priority/dueDate/status changed
    if (
    gatedUpdates.assigneeId !== undefined ||
    updatedTask.assigneeId && (
    gatedUpdates.title !== undefined ||
    gatedUpdates.priority !== undefined ||
    gatedUpdates.dueDate !== undefined ||
    gatedUpdates.status !== undefined ||
    gatedUpdates.description !== undefined))
    {
      nextTodos = syncTaskToUserTodo(
        nextTodos,
        updatedTask,
        get().projects,
        get().users,
        undefined,
        prevTask.assigneeId
      );
    }

    set((s) => ({
      tasks: s.tasks.map((t) => t.id === taskId ? updatedTask : t),
      todos: nextTodos
    }));
    const dbPatch = {
      ...gatedUpdates,
      ...(transitions && transitions !== prevTask.statusTransitions ? { statusTransitions: transitions } : {})
    };
    authApi.updateWorkItem(null, taskId, dbPatch).catch((e) => {
      console.warn('Failed to patch work item on backend:', e);
    });
    if (gatedUpdates.status !== undefined && updatedTask.projectId) {
      const activeProjectTasks = get().tasks.filter(
        (t) => t.projectId === updatedTask.projectId && t.status !== 'CANCELLED' && t.resolution !== 'CANCELLED'
      );
      const doneCount = activeProjectTasks.filter((t) => t.status === 'DONE').length;
      const nextProgress = activeProjectTasks.length > 0 ? Math.round((doneCount / activeProjectTasks.length) * 100) : 0;
      get().updateProject(updatedTask.projectId, { progress: nextProgress });
    }
    return statusRefused ? { ok: false, reason: statusReason } : { ok: true };
  },

  reorderTasks: (activeTaskId, targetTaskId, position = 'after') => {
    set((s) => {
      const list = [...s.tasks];
      const activeIndex = list.findIndex((t) => t.id === activeTaskId);
      const targetIndex = list.findIndex((t) => t.id === targetTaskId);
      if (activeIndex === -1 || targetIndex === -1 || activeIndex === targetIndex) {
        return s;
      }
      const [moved] = list.splice(activeIndex, 1);
      let insertIndex = list.findIndex((t) => t.id === targetTaskId);
      if (position === 'after') {
        insertIndex += 1;
      }
      list.splice(insertIndex, 0, moved);
      return { tasks: list };
    });
  },

  moveTask: (taskId, updates, currentUserId) => {
    const prevTask = get().tasks.find((t) => t.id === taskId);
    if (!prevTask) return { ok: false, reason: 'Work item not found.' };

    // Converting into an INITIATIVE rewrites the status to Backlog inside
    // updateTask — never push a generic status through the status path first.
    const convertingToInitiative = prevTask.type !== 'INITIATIVE' && updates.type === 'INITIATIVE';

    let result = { ok: true };
    if (!convertingToInitiative && updates.status && updates.status !== prevTask.status && currentUserId) {
      result = get().updateTaskStatus(taskId, updates.status, currentUserId);
    }

    const updateResult = get().updateTask(taskId, updates, currentUserId);
    return result.ok ? updateResult : result;
  },

  deleteTask: (taskId, deleteChildren = true) => {
    const allTasks = get().tasks;
    const idsToDelete = new Set([taskId]);

    if (deleteChildren) {
      // Find all direct children
      let foundMore = true;
      while (foundMore) {
        foundMore = false;
        allTasks.forEach((t) => {
          if (t.parentId && idsToDelete.has(t.parentId) && !idsToDelete.has(t.id)) {
            idsToDelete.add(t.id);
            foundMore = true;
          }
        });
      }
    }

    // Call backend to soft delete
    authApi.deleteWorkItem(null, taskId).catch((err) => {
      console.warn('Failed to delete work item in backend:', err);
    });

    set((s) => ({
      tasks: s.tasks.filter((t) => !idsToDelete.has(t.id)),
      todos: s.todos.filter((t) => !t.taskId || !idsToDelete.has(t.taskId))
    }));
  },

  assignTask: (taskId, assigneeId, currentUserId) => {
    const prevTask = get().tasks.find((t) => t.id === taskId);
    const prevAssigneeId = prevTask?.assigneeId;

    get().updateTask(taskId, { assigneeId });
    const task = get().tasks.find((t) => t.id === taskId);
    if (task) {
      set((s) => ({
        todos: syncTaskToUserTodo(
          s.todos,
          task,
          s.projects,
          s.users,
          currentUserId,
          prevAssigneeId
        )
      }));

      get().addNotification({
        userId: assigneeId,
        type: 'TASK_ASSIGNED',
        title: 'Task Assigned to You',
        message: `You have been assigned: "${task.title}". Added to your To-Do list.`,
        read: false,
        relatedEntityId: taskId,
        relatedEntityType: 'TASK',
        createdAt: new Date().toISOString()
      });
      get().addActivity({
        organizationId: 'org-001',
        userId: currentUserId,
        action: 'assigned task',
        entityType: 'TASK',
        entityId: taskId,
        entityTitle: task.title,
        createdAt: new Date().toISOString()
      });
    }
  },

  addComment: (taskId, userId, content, attachments = []) => {
    // Blank bodies (empty / whitespace / markup-only) are never stored, no
    // matter which surface submits them.
    if (isBlankCommentHtml(content)) return false;
    const comment = {
      id: `c-${generateId()}`, userId, content, createdAt: new Date().toISOString(), attachments,
      mentionIds: mentionIdsFromHtml(content)
    };
    set((s) => ({
      tasks: s.tasks.map((t) =>
      t.id === taskId ? { ...t, comments: [...(t.comments || []), comment], updatedAt: new Date().toISOString() } : t
      )
    }));
    const updatedTaskForComment = get().tasks.find((t) => t.id === taskId);
    if (updatedTaskForComment) {
      authApi.updateWorkItem(null, taskId, { comments: updatedTaskForComment.comments || [] }).catch((err) => {
        console.warn('Failed to persist comment to backend DB:', err);
      });
    }
    // Notify task assignee if someone else commented
    const task = get().tasks.find((t) => t.id === taskId);
    if (task?.assigneeId && task.assigneeId !== userId) {
      const commenter = get().users.find((u) => u.id === userId);
      get().addNotification({
        userId: task.assigneeId, type: 'TASK_STATUS_CHANGED',
        title: 'New Comment', message: `${commenter?.name || 'Someone'} commented on "${task.title}"`,
        read: false, relatedEntityId: taskId, relatedEntityType: 'TASK',
        createdAt: new Date().toISOString()
      });
    }
    return true;
  },

  editComment: (taskId, commentId, content, currentUserId) => {
    if (isBlankCommentHtml(content)) return false;
    const target = (get().tasks.find((t) => t.id === taskId)?.comments || []).find((c) => c.id === commentId);
    // Authors edit their own words only — never someone else's.
    if (!target || target.userId !== currentUserId) return false;

    set((s) => ({
      tasks: s.tasks.map((t) =>
      t.id === taskId ?
      {
        ...t,
        comments: (t.comments || []).map((c) =>
        c.id === commentId ?
        {
          ...c,
          content,
          mentionIds: mentionIdsFromHtml(content),
          updatedAt: new Date().toISOString()
        } :
        c
        ),
        updatedAt: new Date().toISOString()
      } :
      t
      )
    }));
    const editedTask = get().tasks.find((t) => t.id === taskId);
    if (editedTask) {
      authApi.updateWorkItem(null, taskId, { comments: editedTask.comments || [] }).catch((err) => {
        console.warn('Failed to persist edited comment to backend DB:', err);
      });
    }
    return true;
  },

  deleteComment: (taskId, commentId, currentUserId) => {
    const target = (get().tasks.find((t) => t.id === taskId)?.comments || []).find((c) => c.id === commentId);
    // Authors delete their own comments only (the UI shows the action solely
    // for the author, and the store enforces it regardless of the surface).
    if (!target || target.userId !== currentUserId) return false;

    set((s) => ({
      tasks: s.tasks.map((t) =>
      t.id === taskId ?
      {
        ...t,
        comments: (t.comments || []).filter((c) => c.id !== commentId),
        updatedAt: new Date().toISOString()
      } :
      t
      )
    }));
    const afterDeleteTask = get().tasks.find((t) => t.id === taskId);
    if (afterDeleteTask) {
      authApi.updateWorkItem(null, taskId, { comments: afterDeleteTask.comments || [] }).catch((err) => {
        console.warn('Failed to persist deleted comment to backend DB:', err);
      });
    }
    return true;
  },

  toggleCommentPin: (taskId, commentId, currentUserId) => {
    const state = get();
    const target = (state.tasks.find((t) => t.id === taskId)?.comments || []).find((c) => c.id === commentId);
    if (!target) return false;
    const actor = state.users.find((u) => u.id === currentUserId);
    // Pinning is author-or-moderator (ADMIN/PM) — non-destructive, so it may
    // go beyond the comment's author, unlike edit/delete.
    if (target.userId !== currentUserId && !canModerateComments(actor?.role)) return false;

    set((s) => ({
      tasks: s.tasks.map((t) =>
      t.id === taskId ?
      {
        ...t,
        comments: (t.comments || []).map((c) =>
        c.id === commentId ? { ...c, pinned: !c.pinned } : c
        )
      } :
      t
      )
    }));
    const pinnedTask = get().tasks.find((t) => t.id === taskId);
    if (pinnedTask) {
      authApi.updateWorkItem(null, taskId, { comments: pinnedTask.comments || [] }).catch((err) => {
        console.warn('Failed to persist pinned comment to backend DB:', err);
      });
    }
    return true;
  },

  // Workflow state for sprint issues that are not store tasks yet (seed work items
  // rendered by buildSprintIssuesMap). Stored centrally so the Live Iteration page and
  // the Iteration Board always agree on status / terminal resolution — and so the
  // transition history recorded here is carried onto the Task when it is materialised.
  setIssueStatusOverride: (issueId, status, meta) => {
    set((s) => {
      const resolutions = { ...s.issueResolutions };
      // A terminal resolution only applies while the issue sits in DONE.
      if (status !== 'DONE') delete resolutions[issueId];else
      if (meta?.resolution) resolutions[issueId] = meta.resolution;

      const previous = s.issueStatusOverrides[issueId] ?? meta?.previousStatus;
      const from =
      previous === undefined ?
      undefined :
      s.issueResolutions[issueId] === 'CANCELLED' ?
      'CANCELLED' :
      previous;
      const to = meta?.resolution === 'CANCELLED' ? 'CANCELLED' : status;
      const transitions = recordOverrideTransition({
        history: s.issueStatusTransitions[issueId],
        from,
        to,
        sourceEnteredAt: s.issueStatusEnteredAt[issueId] ?? meta?.sourceEnteredAt,
        userId: meta?.userId,
        users: s.users
      });

      return {
        issueStatusOverrides: { ...s.issueStatusOverrides, [issueId]: status },
        issueResolutions: resolutions,
        ...(transitions ?
        { issueStatusTransitions: { ...s.issueStatusTransitions, [issueId]: transitions } } :
        {}),
        issueStatusEnteredAt: { ...s.issueStatusEnteredAt, [issueId]: new Date().toISOString() }
      };
    });
  },

  setIssueResolutionOverride: (issueId, resolution, meta) => {
    set((s) => {
      const next = { ...s.issueResolutions };
      if (resolution) next[issueId] = resolution;else
      delete next[issueId];

      const status = s.issueStatusOverrides[issueId] ?? meta?.previousStatus;
      if (status === undefined) return { issueResolutions: next };
      const from = s.issueResolutions[issueId] === 'CANCELLED' ? 'CANCELLED' : status;
      const to = resolution === 'CANCELLED' ? 'CANCELLED' : status;
      const transitions = recordOverrideTransition({
        history: s.issueStatusTransitions[issueId],
        from,
        to,
        sourceEnteredAt: s.issueStatusEnteredAt[issueId] ?? meta?.sourceEnteredAt,
        userId: meta?.userId,
        users: s.users
      });

      return {
        issueResolutions: next,
        ...(transitions ?
        { issueStatusTransitions: { ...s.issueStatusTransitions, [issueId]: transitions } } :
        {}),
        ...(transitions ? { issueStatusEnteredAt: { ...s.issueStatusEnteredAt, [issueId]: new Date().toISOString() } } : {})
      };
    });
  },

  setIssueAssigneeOverride: (issueId, assigneeId) => {
    set((s) => ({ issueAssigneeOverrides: { ...s.issueAssigneeOverrides, [issueId]: assigneeId } }));
  },

  addIssueComment: (issueId, userId, content, attachments = []) => {
    const comment = {
      id: `ic-${generateId()}`,
      userId,
      content,
      createdAt: new Date().toISOString(),
      attachments,
      mentionIds: mentionIdsFromHtml(content)
    };
    set((s) => ({
      issueComments: { ...s.issueComments, [issueId]: [...(s.issueComments[issueId] || []), comment] }
    }));
  },

  toggleTaskFlag: (taskId, isFlagged, reason, currentUserId) => {
    const task = get().tasks.find((t) => t.id === taskId);
    if (!task) return;
    const now = new Date().toISOString();
    const updates = {
      isFlagged,
      flaggedReason: isFlagged ? reason?.trim() || 'Impediment flagged / Needs attention' : undefined,
      flaggedAt: isFlagged ? now : undefined,
      flaggedById: isFlagged ? currentUserId : undefined,
      updatedAt: now
    };
    get().updateTask(taskId, updates);

    if (currentUserId) {
      get().addActivity({
        organizationId: 'org-001',
        userId: currentUserId,
        action: isFlagged ? `flagged task as impeded: "${reason || 'Needs attention'}"` : 'cleared impediment flag from task',
        entityType: 'TASK',
        entityId: taskId,
        entityTitle: task.title,
        createdAt: now
      });

      if (isFlagged && task.assigneeId && task.assigneeId !== currentUserId) {
        get().addNotification({
          userId: task.assigneeId,
          type: 'TASK_ASSIGNED',
          title: 'Task Impeded / Flagged',
          message: `Task "${task.title}" was flagged: ${reason || 'Impediment flagged'}`,
          read: false,
          relatedEntityId: taskId,
          relatedEntityType: 'TASK',
          createdAt: now
        });
      }
    }
  },

  // ---- BUG ----
  createBug: (bugData) => {
    const project = get().projects.find((p) => p.id === bugData.projectId);
    const projectPrefix = getIssueKeyPrefix(project) || 'PRJ';
    let nextNum = 101;
    const existingProjectTasks = get().tasks.filter((t) => t.projectId === bugData.projectId);
    existingProjectTasks.forEach((t) => {
      const k = t.key || t.issueKey;
      if (k) {
        const parts = k.split('-');
        const n = parseInt(parts[parts.length - 1], 10);
        if (!isNaN(n) && n >= nextNum) nextNum = n + 1;
      }
    });
    const assignedKey = bugData.key || `${projectPrefix}-${nextNum}`;
    const newBug = {
      ...bugData,
      id: `bug-${generateId()}`,
      key: assignedKey,
      status: bugData.status || 'OPEN',
      severity: bugData.severity || 'MEDIUM',
      attachments: bugData.attachments || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    set((s) => ({ bugs: [...s.bugs, newBug] }));

    // Also track in tasks state
    const matchingTask = {
      id: newBug.id,
      key: assignedKey,
      issueKey: assignedKey,
      projectId: bugData.projectId,
      title: bugData.title,
      description: bugData.description || (bugData.steps ? `**Steps to Reproduce:**\n${bugData.steps}` : ''),
      type: 'BUG_FIX',
      status: bugData.status === 'CLOSED' ? 'DONE' : 'TODO',
      priority: bugData.severity || 'MEDIUM',
      assigneeId: bugData.assignedToId || null,
      reporterId: bugData.reportedById || undefined,
      parentId: bugData.taskId || null,
      tags: ['bug'],
      attachments: bugData.attachments || [],
      createdAt: newBug.createdAt,
      updatedAt: newBug.updatedAt
    };
    set((s) => ({ tasks: [...s.tasks, matchingTask] }));

    // Persist to backend database!
    authApi.createWorkItem(null, {
      projectId: bugData.projectId,
      title: bugData.title,
      description: bugData.description || (bugData.steps ? `**Steps to Reproduce:**\n${bugData.steps}` : ''),
      type: 'BUG_FIX',
      status: bugData.status === 'CLOSED' ? 'DONE' : 'TODO',
      priority: bugData.severity || 'MEDIUM',
      assigneeId: bugData.assignedToId || null,
      reporterId: bugData.reportedById || undefined,
      parentId: bugData.taskId || null,
      tags: ['bug'],
      attachments: bugData.attachments || []
    }).then((created) => {
      if (created && created.id) {
        set((s) => ({
          bugs: s.bugs.map((b) => b.id === newBug.id ? { ...b, realId: created.id, key: created.key || assignedKey, id: created.key || b.id } : b),
          tasks: s.tasks.map((t) => t.id === newBug.id ? { ...t, id: created.id, key: created.key || assignedKey, issueKey: created.key || assignedKey } : t)
        }));
      }
    }).catch((e) => {
      console.warn('Failed to persist bug to backend:', e);
    });

    get().addActivity({
      organizationId: 'org-001',
      userId: bugData.reportedById,
      action: 'reported bug',
      entityType: 'BUG',
      entityId: newBug.id,
      entityTitle: newBug.title,
      createdAt: new Date().toISOString()
    });
    get().addNotification({
      userId: 'u-tl-01',
      type: 'BUG_REPORTED',
      title: 'New Bug Reported',
      message: `Bug: "${newBug.title}" has been reported.`,
      read: false,
      relatedEntityId: newBug.id,
      relatedEntityType: 'BUG',
      createdAt: new Date().toISOString()
    });
    return newBug;
  },

  updateBugStatus: (bugId, status) => {
    set((s) => ({
      bugs: s.bugs.map((b) =>
        (b.id === bugId || b.key === bugId || b.realId === bugId) ?
        { ...b, status, updatedAt: new Date().toISOString(), fixedAt: status === 'FIXED' ? new Date().toISOString() : b.fixedAt } :
        b
      ),
      tasks: s.tasks.map((t) =>
        (t.id === bugId || t.key === bugId || t.issueKey === bugId) ?
        { ...t, status: status === 'OPEN' ? 'TODO' : status === 'CLOSED' ? 'DONE' : status === 'FIXED' ? 'TESTING' : status === 'RETESTING' ? 'RETEST' : status } :
        t
      )
    }));
    // Persist status to backend database!
    let backendStatus = status;
    if (status === 'OPEN' || status === 'REOPENED') backendStatus = 'TODO';
    else if (status === 'FIXED') backendStatus = 'TESTING';
    else if (status === 'RETESTING') backendStatus = 'RETEST';
    else if (status === 'CLOSED') backendStatus = 'DONE';
    authApi.updateWorkItem(null, bugId, { status: backendStatus }).catch((e) => {
      console.warn('Failed to patch bug status on backend:', e);
    });
  },

  assignBug: (bugId, userId) => {
    set((s) => ({
      bugs: s.bugs.map((b) => (b.id === bugId || b.key === bugId) ? { ...b, assignedToId: userId, updatedAt: new Date().toISOString() } : b),
      tasks: s.tasks.map((t) => (t.id === bugId || t.key === bugId) ? { ...t, assigneeId: userId } : t)
    }));
    // Persist assignee to backend database!
    authApi.updateWorkItem(null, bugId, { assigneeId: userId }).catch((e) => {
      console.warn('Failed to patch bug assignee on backend:', e);
    });
    const bug = get().bugs.find((b) => b.id === bugId || b.key === bugId);
    if (bug && userId) {
      get().addNotification({
        userId,
        type: 'BUG_ASSIGNED',
        title: 'Bug Assigned to You',
        message: `Bug: "${bug.title}" has been assigned to you.`,
        read: false,
        relatedEntityId: bugId,
        relatedEntityType: 'BUG',
        createdAt: new Date().toISOString()
      });
    }
  },

  // ---- TODO (PostgreSQL-backed) ----
  fetchTodos: async (explicitToken, userId) => {
    const list = await authApi.listTodos(explicitToken, userId);
    if (Array.isArray(list)) {
      set({ todos: list });
    }
    return list || [];
  },

  createTodo: (todoData) => {
    const optimisticId = `todo-${generateId()}`;
    const newTodo = {
      ...todoData,
      id: optimisticId,
      source: todoData?.source || 'PERSONAL',
      completed: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    set((s) => ({ todos: [newTodo, ...s.todos] }));
    authApi.createTodo(null, newTodo).then((saved) => {
      if (saved && saved.id) {
        set((s) => ({
          todos: s.todos.map((t) => (t.id === optimisticId ? saved : t))
        }));
      }
    }).catch(() => {});
    return newTodo;
  },

  updateTodo: (todoId, updates) => {
    set((s) => ({
      todos: s.todos.map((t) => t.id === todoId ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t)
    }));
    authApi.updateTodo(null, todoId, updates).catch(() => {});
  },

  toggleTodo: (todoId) => {
    const target = get().todos.find((t) => t.id === todoId);
    if (!target) return;
    const nextCompleted = !target.completed;
    const completedAt = nextCompleted ? new Date().toISOString() : null;

    set((s) => ({
      todos: s.todos.map((t) =>
      t.id === todoId ?
      {
        ...t,
        completed: nextCompleted,
        completedAt: completedAt || undefined,
        updatedAt: new Date().toISOString()
      } :
      t
      )
    }));
    authApi.updateTodo(null, todoId, { completed: nextCompleted, completedAt }).catch(() => {});

    // If this todo is linked to an assigned task, keep task status in sync
    if (target.taskId) {
      const task = get().tasks.find((tk) => tk.id === target.taskId);
      if (task) {
        if (nextCompleted && task.status !== 'DONE') {
          get().updateTaskStatus(target.taskId, 'DONE', target.userId);
        } else if (!nextCompleted && task.status === 'DONE') {
          get().updateTaskStatus(target.taskId, 'IN_PROGRESS', target.userId);
        }
      }
    }
  },

  deleteTodo: (todoId) => {
    set((s) => ({ todos: s.todos.filter((t) => t.id !== todoId) }));
    authApi.deleteTodo(null, todoId).catch(() => {});
  },

  // ---- NOTIFICATIONS, ACTIVITIES & USERS ----
  fetchNotifications: async (explicitToken) => {
    let token = explicitToken;
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    try {
      const data = await authApi.getNotifications(token);
      if (data && Array.isArray(data.notifications)) {
        set({ notifications: data.notifications });
      }
    } catch (err) {
      console.warn('Failed to fetch notifications:', err);
    }
  },

  fetchActivities: async (explicitToken) => {
    let token = explicitToken;
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    try {
      const activities = await authApi.getActivities(token);
      if (Array.isArray(activities)) {
        set({ activities });
      }
    } catch (err) {
      console.warn('Failed to fetch activities:', err);
    }
  },

  fetchUsers: async (explicitToken) => {
    let token = explicitToken;
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    try {
      const userList = await authApi.listUsers(token);
      if (Array.isArray(userList) && userList.length > 0) {
        set((s) => {
          const merged = [...userList];
          const dbIds = new Set(userList.map((u) => u.id));
          const dbEmails = new Set(userList.map((u) => (u.email || '').toLowerCase()));
          for (const u of s.users) {
            if (!dbIds.has(u.id) && (!u.email || !dbEmails.has(u.email.toLowerCase()))) {
              merged.push(u);
            }
          }
          return { users: merged };
        });

        // Auto-sync current user in auth-storage if their role or status changed in the database
        if (typeof window !== 'undefined' && window.localStorage) {
          try {
            const rawAuth = window.localStorage.getItem('auth-storage');
            if (rawAuth) {
              const authParsed = JSON.parse(rawAuth);
              const cur = authParsed?.state?.currentUser;
              if (cur) {
                const fresh = userList.find(
                  (u) =>
                    u.id === cur.id ||
                    (u.email && cur.email && u.email.toLowerCase() === cur.email.toLowerCase())
                );
                if (fresh && (fresh.role !== cur.role || fresh.status !== cur.status || fresh.jobTitle !== cur.jobTitle)) {
                  authParsed.state.currentUser = { ...cur, ...fresh };
                  window.localStorage.setItem('auth-storage', JSON.stringify(authParsed));
                }
              }
            }
          } catch {}
        }
      }
    } catch (err) {
      console.warn('Failed to fetch users from backend:', err);
    }
  },

  markNotificationRead: (notifId, explicitToken) => {
    set((s) => ({
      notifications: s.notifications.map((n) => (n.id === notifId ? { ...n, read: true } : n)),
    }));
    let token = explicitToken;
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    if (token) {
      authApi.markNotificationRead(token, notifId);
    }
  },

  markAllNotificationsRead: (userId, explicitToken) => {
    set((s) => ({
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
    }));
    let token = explicitToken;
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    if (token) {
      authApi.markAllNotificationsRead(token);
    }
  },

  // ---- HELPERS ----
  addActivity: (activity) => {
    let resolvedProjectId = activity.projectId;
    if (!resolvedProjectId) {
      if (activity.entityType === 'PROJECT') {
        resolvedProjectId = activity.entityId;
      } else if (activity.entityType === 'TASK') {
        resolvedProjectId = get().tasks.find((t) => t.id === activity.entityId)?.projectId;
      } else if (activity.entityType === 'BUG') {
        resolvedProjectId = get().bugs.find((b) => b.id === activity.entityId)?.projectId;
      } else if (activity.entityType === 'SPRINT') {
        resolvedProjectId = get().sprints.find((s) => s.id === activity.entityId)?.projectId;
      } else if (activity.entityType === 'RELEASE') {
        resolvedProjectId = get().releases.find((r) => r.id === activity.entityId)?.projectId;
      } else if (activity.entityType === 'INITIATIVE') {
        resolvedProjectId = get().initiatives.find((i) => i.id === activity.entityId)?.projectId;
      }
    }

    const newActivity = {
      ...activity,
      projectId: resolvedProjectId,
      id: `act-${generateId()}`
    };
    set((s) => ({ activities: [newActivity, ...s.activities] }));
    authApi.createActivity(null, {
      ...newActivity,
      projectId: resolvedProjectId || undefined,
    }).catch((err) => {
      console.warn('Failed to persist activity to backend:', err);
    });
  },

  addNotification: (notif) => {
    const newNotif = {
      ...notif,
      id: `notif-${generateId()}`
    };
    set((s) => ({ notifications: [newNotif, ...s.notifications] }));
  },

  // ---- RELEASE (PostgreSQL-backed) ----
  fetchReleases: async (explicitToken, projectId) => {
    const rows = await authApi.listReleases(explicitToken, projectId);
    if (Array.isArray(rows)) set({ releases: rows });
    return rows || [];
  },

  createRelease: (releaseData) => {
    const optimisticId = `rel-${generateId()}`;
    const newRelease = {
      ...releaseData,
      id: optimisticId,
      progress: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    set((s) => ({ releases: [...s.releases, newRelease] }));
    authApi.createRelease(null, releaseData).then((saved) => {
      if (saved && saved.id) {
        set((s) => ({ releases: s.releases.map((r) => (r.id === optimisticId ? saved : r)) }));
      }
    }).catch(() => {});
    get().addActivity({
      organizationId: 'org-001',
      userId: releaseData.createdById,
      action: 'created release',
      entityType: 'RELEASE',
      entityId: newRelease.id,
      entityTitle: newRelease.name,
      createdAt: new Date().toISOString()
    });
    return newRelease;
  },

  updateRelease: (releaseId, updates) => {
    set((s) => ({
      releases: s.releases.map((r) =>
      r.id === releaseId ? { ...r, ...updates, updatedAt: new Date().toISOString() } : r
      )
    }));
    authApi.updateRelease(null, releaseId, updates).catch(() => {});
  },

  deleteRelease: (releaseId) => {
    set((s) => ({ releases: s.releases.filter((r) => r.id !== releaseId) }));
    authApi.deleteRelease(null, releaseId).catch(() => {});
  },

  // ---- DEPENDENCIES (PostgreSQL-backed) ----
  fetchTaskDependencies: async (explicitToken, params = {}) => {
    try {
      const links = await authApi.listWorkItemLinks(explicitToken, params);
      if (Array.isArray(links)) {
        set({ taskDependencies: links });
        return links;
      }
      return [];
    } catch (err) {
      console.warn('Failed to fetch work item links from backend:', err);
      return [];
    }
  },

  addTaskDependency: (taskId, dependsOnTaskId, type = 'BLOCKS', comment) => {
    if (!taskId || !dependsOnTaskId || taskId === dependsOnTaskId) return false;
    if (isDuplicateLink(get().taskDependencies, taskId, dependsOnTaskId, type)) return false;

    const optimisticId = `dep-${generateId()}`;
    const newDep = {
      id: optimisticId,
      taskId,
      dependsOnTaskId,
      type,
      comment: comment?.trim() ? comment.trim() : undefined,
      createdAt: new Date().toISOString()
    };
    set((s) => ({ taskDependencies: [...s.taskDependencies, newDep] }));

    authApi.createWorkItemLink(null, {
      taskId,
      dependsOnTaskId,
      type,
      comment: newDep.comment,
    }).then((saved) => {
      if (saved && saved.id) {
        set((s) => ({
          taskDependencies: s.taskDependencies.map((d) => (d.id === optimisticId ? saved : d))
        }));
      }
    }).catch((err) => {
      console.warn('Failed to save work item link to backend:', err);
    });

    const task = get().tasks.find((t) => t.id === taskId);
    const target = get().tasks.find((t) => t.id === dependsOnTaskId);
    if (task && target) {
      const note = newDep.comment ? ` — ${plainTextFromHtml(newDep.comment)}` : '';
      get().addActivity({
        organizationId: 'org-001',
        userId: task.createdById || task.reporterId || 'system',
        action: `linked ${task.title} ${ISSUE_LINK_LABEL[type]} ${target.title}${note}`,
        entityType: 'TASK',
        entityId: taskId,
        entityTitle: task.title,
        createdAt: new Date().toISOString()
      });
    }
    return true;
  },

  removeTaskDependency: (dependencyId) => {
    set((s) => ({
      taskDependencies: s.taskDependencies.filter((d) => d.id !== dependencyId)
    }));
    authApi.deleteWorkItemLink(null, dependencyId).catch((err) => {
      console.warn('Failed to delete work item link from backend:', err);
    });
  },

  rehydrateIssueLinks: () => {},

  // ---- AUTOMATION (PostgreSQL-backed) ----
  fetchAutomationRules: async (explicitToken, projectId) => {
    const rows = await authApi.listAutomations(explicitToken, projectId);
    if (Array.isArray(rows)) set({ automationRules: rows });
    return rows || [];
  },

  createAutomationRule: (ruleData) => {
    const optimisticId = `auto-${generateId()}`;
    const newRule = {
      ...ruleData,
      id: optimisticId,
      createdAt: new Date().toISOString()
    };
    set((s) => ({ automationRules: [...s.automationRules, newRule] }));
    authApi.createAutomation(null, ruleData).then((saved) => {
      if (saved && saved.id) {
        set((s) => ({ automationRules: s.automationRules.map((r) => (r.id === optimisticId ? saved : r)) }));
      }
    }).catch(() => {});
    return newRule;
  },

  toggleAutomationRule: (ruleId) => {
    const target = get().automationRules.find((r) => r.id === ruleId);
    const nextEnabled = target ? !target.enabled : true;
    set((s) => ({
      automationRules: s.automationRules.map((r) =>
      r.id === ruleId ? { ...r, enabled: !r.enabled } : r
      )
    }));
    authApi.updateAutomation(null, ruleId, { enabled: nextEnabled }).catch(() => {});
  },

  deleteAutomationRule: (ruleId) => {
    set((s) => ({
      automationRules: s.automationRules.filter((r) => r.id !== ruleId)
    }));
    authApi.deleteAutomation(null, ruleId).catch(() => {});
  },

  // ---- SPRINT GOAL ----
  updateSprintGoal: (sprintId, goal) => {
    set((s) => ({
      sprints: s.sprints.map((sp) =>
      sp.id === sprintId ? { ...sp, goal } : sp
      )
    }));
  },

  // ---- SPRINT HELPERS ----
  getNextSprintDates: (projectId, piId) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const projectSprints = get().sprints.
    filter((s) => s.projectId === projectId && (!piId || s.piId === piId)).
    filter((s) => s.endDate && !isNaN(new Date(s.endDate).getTime())).
    sort((a, b) => new Date(b.endDate).getTime() - new Date(a.endDate).getTime());

    if (projectSprints.length === 0) {
      const startDate = new Date(today);
      const endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + 13);
      return {
        startDate: startDate.toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0]
      };
    }

    const lastSprint = projectSprints[0];
    const lastEnd = new Date(lastSprint.endDate);
    // If the latest iteration ended in the past, schedule starting from today so new iterations are never placed in the past
    const baseDate = lastEnd.getTime() < today.getTime() ? today : lastEnd;
    const startDate = new Date(baseDate);
    if (lastEnd.getTime() >= today.getTime()) {
      startDate.setDate(baseDate.getDate() + 1);
    }
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 13);
    return {
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0]
    };
  },

  validateSprintOverlap: (projectId, startDate, endDate, excludeSprintId) => {
    if (!startDate || !endDate) return false;
    const newStart = new Date(startDate).getTime();
    const newEnd = new Date(endDate).getTime();
    if (isNaN(newStart) || isNaN(newEnd)) return false;

    const projectSprints = get().sprints.filter(
      (s) => s.projectId === projectId && s.id !== excludeSprintId
    );
    return projectSprints.some((sprint) => {
      if (!sprint.startDate || !sprint.endDate) return false;
      const existingStart = new Date(sprint.startDate).getTime();
      const existingEnd = new Date(sprint.endDate).getTime();
      if (isNaN(existingStart) || isNaN(existingEnd)) return false;
      return newStart <= existingEnd && newEnd >= existingStart;
    });
  },

  // ---- STORY POINTS ----
  setTaskStoryPoints: (taskId, points) => {
    set((s) => ({
      tasks: s.tasks.map((t) =>
      t.id === taskId ? { ...t, storyPoints: points, updatedAt: new Date().toISOString() } : t
      )
    }));
  },

  // ---- TIME TRACKING ----
  addTimeLog: (taskId, userId, hours, description) => {
    const log = {
      id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      taskId, userId, hours, description,
      date: new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString()
    };
    set((s) => ({
      tasks: s.tasks.map((t) =>
      t.id === taskId ?
      {
        ...t,
        timeLogs: [...(t.timeLogs || []), log],
        loggedHours: (t.loggedHours || 0) + hours,
        remainingEstimate: Math.max(0, (t.remainingEstimate || t.originalEstimate || 0) - hours),
        updatedAt: new Date().toISOString()
      } :
      t
      )
    }));
  },

  updateTaskEstimates: (taskId, updates) => {
    set((s) => ({
      tasks: s.tasks.map((t) =>
      t.id === taskId ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t
      )
    }));
  },

  // ---- EPIC ROLLUP ----
  getEpicRollup: (epicId) => {
    const allTasks = get().tasks;
    // Collect all descendants recursively
    const collectDescendants = (parentId) => {
      const direct = allTasks.filter((t) => t.parentId === parentId);
      let result = [...direct];
      for (const child of direct) {
        result = [...result, ...collectDescendants(child.id)];
      }
      return result;
    };
    const children = collectDescendants(epicId);
    const totalTasks = children.length;
    const completed = children.filter((t) => t.status === 'DONE').length;
    const inProgress = children.filter((t) => t.status === 'IN_PROGRESS' || t.status === 'IN_REVIEW' || t.status === 'TESTING' || t.status === 'BUG_FIX').length;
    const blocked = children.filter((t) => t.status === 'BLOCKED').length;
    const remaining = totalTasks - completed - inProgress - blocked;
    const completionPct = totalTasks > 0 ? Math.round(completed / totalTasks * 100) : 0;
    const totalPoints = children.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
    const completedPoints = children.filter((t) => t.status === 'DONE').reduce((sum, t) => sum + (t.storyPoints || 0), 0);
    const remainingPoints = totalPoints - completedPoints;
    return { totalTasks, completed, inProgress, remaining, blocked, completionPct, totalPoints, completedPoints, remainingPoints };
  },

  // ---- OVERDUE DETECTION ----
  getOverdueTasks: (projectId) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return get().tasks.
    filter((t) => {
      if (!t.dueDate || t.status === 'DONE') return false;
      if (projectId && t.projectId !== projectId) return false;
      return new Date(t.dueDate) < today;
    }).
    map((t) => {
      const due = new Date(t.dueDate);
      const diffMs = today.getTime() - due.getTime();
      return {
        taskId: t.id,
        isOverdue: true,
        daysOverdue: Math.ceil(diffMs / (1000 * 60 * 60 * 24)),
        dueDate: t.dueDate
      };
    });
  },

  isTaskOverdue: (taskId) => {
    const task = get().tasks.find((t) => t.id === taskId);
    if (!task || !task.dueDate || task.status === 'DONE') return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(task.dueDate) < today;
  },

  // ---- SPRINT AUTOMATION ----
  checkAndAutoStartSprints: () => {
    const today = new Date().toISOString().split('T')[0];
    const { sprints } = get();
    sprints.forEach((sprint) => {
      if (
        sprint.status === 'PLANNED' &&
        sprint.startDate &&
        sprint.endDate &&
        !isNaN(new Date(sprint.startDate).getTime()) &&
        !isNaN(new Date(sprint.endDate).getTime()) &&
        sprint.startDate <= today &&
        sprint.endDate >= today
      ) {
        // Only ONE active sprint per project: never auto-start a sprint while the
        // project already has an active iteration (activating completes/deactivates
        // the previous one via the manual start flow, not here).
        const projectHasActive = get().sprints.some(
          (s) => s.projectId === sprint.projectId && s.status === 'ACTIVE'
        );
        if (projectHasActive) return;
        get().updateSprintStatus(sprint.id, 'ACTIVE');
        get().addNotification({
          userId: sprint.createdById,
          type: 'SPRINT_STARTED',
          title: 'Iteration Auto-Started',
          message: `Iteration "${sprint.name}" has been automatically started.`,
          read: false,
          relatedEntityId: sprint.id,
          relatedEntityType: 'SPRINT',
          createdAt: new Date().toISOString()
        });
      }
    });
  },

  checkAndAutoCompleteSprints: () => {
    const today = new Date().toISOString().split('T')[0];
    const { sprints, sprintConfigs } = get();
    sprints.forEach((sprint) => {
      if (
        sprint.status === 'ACTIVE' &&
        sprint.endDate &&
        !isNaN(new Date(sprint.endDate).getTime()) &&
        sprint.endDate < today
      ) {
        // Never leave the project without an active iteration: only auto-complete
        // when a PLANNED successor exists to take over, so the Live Iteration page
        // can never fall back to its empty state while work remains planned.
        const hasSuccessor = get().sprints.some(
          (s) => s.projectId === sprint.projectId && s.status === 'PLANNED'
        );
        if (!hasSuccessor) return;
        const config = sprintConfigs[sprint.projectId];
        const action = config?.incompleteTaskAction || 'MOVE_TO_NEXT_SPRINT';
        get().handleIncompleteTasks(sprint.id, action);
        get().updateSprintStatus(sprint.id, 'COMPLETED');
        get().addNotification({
          userId: sprint.createdById,
          type: 'SPRINT_COMPLETED',
          title: 'Iteration Auto-Completed',
          message: `Iteration "${sprint.name}" has been automatically completed.`,
          read: false,
          relatedEntityId: sprint.id,
          relatedEntityType: 'SPRINT',
          createdAt: new Date().toISOString()
        });
      }
    });
  },

  handleIncompleteTasks: (sprintId, action) => {
    const sprint = get().sprints.find((s) => s.id === sprintId);
    if (!sprint) return;
    const incompleteTasks = get().tasks.filter(
      (t) => t.sprintId === sprintId && t.status !== 'DONE'
    );

    if (action === 'MOVE_TO_NEXT_SPRINT') {
      const nextSprint = get().sprints.find(
        (s) => s.projectId === sprint.projectId && s.status === 'PLANNED'
      );
      const targetSprintId = nextSprint?.id;
      incompleteTasks.forEach((task) => {
        get().updateTask(task.id, { sprintId: targetSprintId });
      });
    } else if (action === 'MOVE_TO_BACKLOG') {
      incompleteTasks.forEach((task) => {
        get().updateTask(task.id, { sprintId: undefined });
      });
    }
    // REMAIN_IN_COMPLETED: do nothing, tasks stay in completed sprint
  },

  setSprintConfig: (projectId, config) => {
    set((s) => ({
      sprintConfigs: {
        ...s.sprintConfigs,
        [projectId]: {
          ...(s.sprintConfigs[projectId] || { projectId, incompleteTaskAction: 'MOVE_TO_NEXT_SPRINT', updatedAt: new Date().toISOString() }),
          ...config,
          updatedAt: new Date().toISOString()
        }
      }
    }));
  },

  // ---- AUTOMATION ENGINE (with loop prevention) ----
  executeAutomationRule: (ruleId, trigger, entity, _depth = 0, _chain = []) => {
    const MAX_DEPTH = 5;
    const rule = get().automationRules.find((r) => r.id === ruleId);
    if (!rule || !rule.enabled) return;
    if (_depth >= MAX_DEPTH) {
      const exec = {
        id: `exec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        ruleId, triggeredBy: entity.type, triggeredEntityType: entity.type, triggeredEntityId: entity.id,
        success: false, message: `Loop prevention: max depth ${MAX_DEPTH} reached. Chain: ${_chain.join(' → ')}`,
        executedAt: new Date().toISOString()
      };
      set((s) => ({ automationExecutions: [exec, ...s.automationExecutions] }));
      return;
    }
    if (_chain.includes(ruleId)) {
      const exec = {
        id: `exec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        ruleId, triggeredBy: entity.type, triggeredEntityType: entity.type, triggeredEntityId: entity.id,
        success: false, message: `Cycle detected: rule ${ruleId} already in chain [${_chain.join(', ')}]`,
        executedAt: new Date().toISOString()
      };
      set((s) => ({ automationExecutions: [exec, ...s.automationExecutions] }));
      return;
    }

    // Check conditions
    const conditionsMet = rule.conditions.every((cond) => {
      const task = get().tasks.find((t) => t.id === entity.id);
      if (!task) return false;
      const fieldValue = task[cond.field];
      switch (cond.operator) {
        case 'EQUALS':return String(fieldValue) === cond.value;
        case 'NOT_EQUALS':return String(fieldValue) !== cond.value;
        case 'GREATER_THAN':return Number(fieldValue) > Number(cond.value);
        case 'LESS_THAN':return Number(fieldValue) < Number(cond.value);
        case 'CONTAINS':return String(fieldValue).includes(cond.value);
        default:return true;
      }
    });

    if (!conditionsMet) return;

    // Execute actions
    const execution = {
      id: `exec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      ruleId, triggeredBy: entity.type, triggeredEntityType: entity.type, triggeredEntityId: entity.id,
      success: true, executedAt: new Date().toISOString()
    };

    rule.actions.forEach((action) => {
      try {
        const task = get().tasks.find((t) => t.id === entity.id);
        switch (action) {
          case 'UPDATE_SPRINT_PROGRESS':
            if (task?.sprintId) {
              const sprintTasks = get().tasks.filter((t) => t.sprintId === task.sprintId);
              const doneCount = sprintTasks.filter((t) => t.status === 'DONE').length;
              // Progress is auto-calculated elsewhere
            }
            break;
          case 'UPDATE_PROJECT_PROGRESS':
            if (task) {
              const allProjTasks = get().tasks.filter((t) => t.projectId === task.projectId);
              const done = allProjTasks.filter((t) => t.status === 'DONE').length;
              const progress = allProjTasks.length > 0 ? Math.round(done / allProjTasks.length * 100) : 0;
              get().updateProject(task.projectId, { progress });
            }
            break;
          case 'NOTIFY_ASSIGNEE':
            if (task?.assigneeId) {
              get().addNotification({
                userId: task.assigneeId, type: 'TASK_STATUS_CHANGED',
                title: 'Automation Alert', message: `Rule "${rule.name}" triggered for "${task.title}"`,
                read: false, relatedEntityId: task.id, relatedEntityType: 'TASK',
                createdAt: new Date().toISOString()
              });
            }
            break;
          case 'CHANGE_STATUS':
            if (task && rule.actionConfig?.status) {
              get().updateTaskStatus(task.id, rule.actionConfig.status, 'automation');
            }
            break;
          case 'LOG_ACTIVITY':
            if (task) {
              get().addActivity({
                organizationId: 'org-001', userId: 'automation',
                action: `automation: ${rule.name}`, entityType: 'TASK',
                entityId: task.id, entityTitle: task.title,
                createdAt: new Date().toISOString()
              });
            }
            break;
          case 'NOTIFY_TEAM_LEAD':
            if (task?.teamId) {
              const team = get().teams.find((t) => t.id === task.teamId);
              if (team?.teamLeaderId) {
                get().addNotification({
                  userId: team.teamLeaderId, type: 'TASK_STATUS_CHANGED',
                  title: 'Automation Alert', message: `Rule "${rule.name}" triggered for "${task.title}"`,
                  read: false, relatedEntityId: task.id, relatedEntityType: 'TASK',
                  createdAt: new Date().toISOString()
                });
              }
            }
            break;
          case 'ASSIGN_USER':
            if (task && rule.actionConfig?.assigneeId) {
              get().updateTask(task.id, { assigneeId: rule.actionConfig.assigneeId });
              get().addActivity({
                organizationId: 'org-001', userId: 'automation',
                action: `auto-assigned task`, entityType: 'TASK',
                entityId: task.id, entityTitle: task.title,
                createdAt: new Date().toISOString()
              });
            }
            break;
          case 'ASSIGN_TEAM':
            if (task && rule.actionConfig?.teamId) {
              get().updateTask(task.id, { teamId: rule.actionConfig.teamId });
              get().addActivity({
                organizationId: 'org-001', userId: 'automation',
                action: `auto-assigned team`, entityType: 'TASK',
                entityId: task.id, entityTitle: task.title,
                createdAt: new Date().toISOString()
              });
            }
            break;
          case 'CHANGE_PRIORITY':
            if (task && rule.actionConfig?.priority) {
              get().updateTask(task.id, { priority: rule.actionConfig.priority });
            }
            break;
          case 'ADD_NOTIFICATION':
            if (task?.assigneeId) {
              get().addNotification({
                userId: task.assigneeId, type: 'TASK_STATUS_CHANGED',
                title: rule.actionConfig?.notifTitle || 'Automation Notification',
                message: rule.actionConfig?.notifMessage || `Rule "${rule.name}" executed on "${task.title}"`,
                read: false, relatedEntityId: task.id, relatedEntityType: 'TASK',
                createdAt: new Date().toISOString()
              });
            }
            break;
          case 'UPDATE_SPRINT':
            if (task && rule.actionConfig?.sprintId) {
              get().updateTask(task.id, { sprintId: rule.actionConfig.sprintId });
            }
            break;
          case 'UPDATE_RELEASE':
            if (task && rule.actionConfig?.releaseId) {
              get().updateTask(task.id, { releaseId: rule.actionConfig.releaseId });
            }
            break;
        }
      } catch {
        execution.success = false;
        execution.message = `Failed to execute action: ${action}`;
      }
    });

    set((s) => ({
      automationExecutions: [execution, ...s.automationExecutions],
      automationRules: s.automationRules.map((r) =>
      r.id === ruleId ? { ...r, lastExecutedAt: new Date().toISOString(), executionCount: r.executionCount + 1 } : r
      )
    }));
  },

  checkAndExecuteAutomations: (trigger, entity) => {
    const { automationRules } = get();
    const matchingRules = automationRules.filter((r) => r.enabled && r.trigger === trigger);
    matchingRules.forEach((rule) => {
      get().executeAutomationRule(rule.id, trigger, entity, 0, []);
    });
  },

  // ---- BULK OPERATIONS ----
  toggleBulkSelect: (taskId) => {
    set((s) => ({
      bulkSelectedTaskIds: s.bulkSelectedTaskIds.includes(taskId) ?
      s.bulkSelectedTaskIds.filter((id) => id !== taskId) :
      [...s.bulkSelectedTaskIds, taskId]
    }));
  },

  selectAllTasks: (taskIds) => {
    set({ bulkSelectedTaskIds: taskIds });
  },

  clearBulkSelection: () => {
    set({ bulkSelectedTaskIds: [] });
  },

  bulkUpdateStatus: (status) => {
    const { bulkSelectedTaskIds } = get();
    let updated = 0;
    let refused = 0;
    bulkSelectedTaskIds.forEach((taskId) => {
      const res = get().updateTaskStatus(taskId, status, 'bulk-operation');
      if (res.ok) updated += 1;else
      refused += 1;
    });
    set({ bulkSelectedTaskIds: [] });
    return { updated, refused };
  },

  bulkUpdatePriority: (priority) => {
    const { bulkSelectedTaskIds } = get();
    bulkSelectedTaskIds.forEach((taskId) => {
      get().updateTask(taskId, { priority });
    });
    set({ bulkSelectedTaskIds: [] });
  },

  bulkAssignUser: (userId) => {
    const { bulkSelectedTaskIds } = get();
    bulkSelectedTaskIds.forEach((taskId) => {
      get().updateTask(taskId, { assigneeId: userId });
    });
    set({ bulkSelectedTaskIds: [] });
  },

  bulkAssignTeam: (teamId) => {
    const { bulkSelectedTaskIds } = get();
    bulkSelectedTaskIds.forEach((taskId) => {
      get().updateTask(taskId, { teamId });
    });
    set({ bulkSelectedTaskIds: [] });
  },

  bulkMoveSprint: (sprintId) => {
    const { bulkSelectedTaskIds } = get();
    bulkSelectedTaskIds.forEach((taskId) => {
      get().updateTask(taskId, { sprintId });
    });
    set({ bulkSelectedTaskIds: [] });
  },

  bulkAssignRelease: (releaseId) => {
    const { bulkSelectedTaskIds } = get();
    bulkSelectedTaskIds.forEach((taskId) => {
      get().updateTask(taskId, { releaseId });
    });
    set({ bulkSelectedTaskIds: [] });
  },

  bulkDeleteTasks: () => {
    const { bulkSelectedTaskIds } = get();
    bulkSelectedTaskIds.forEach((taskId) => {
      get().deleteTask(taskId, true);
    });
    set({ bulkSelectedTaskIds: [] });
  },

  // ---- INITIATIVE ----
  createInitiative: (data) => {
    const newInit = {
      ...data, id: `init-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      progress: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    set((s) => ({ initiatives: [...s.initiatives, newInit] }));
    return newInit;
  },

  updateInitiative: (initiativeId, updates) => {
    set((s) => ({
      initiatives: s.initiatives.map((i) =>
      i.id === initiativeId ? { ...i, ...updates, updatedAt: new Date().toISOString() } : i
      )
    }));
  },

  deleteInitiative: (initiativeId) => {
    set((s) => ({ initiatives: s.initiatives.filter((i) => i.id !== initiativeId) }));
  },

  // ---- CUSTOM FIELDS (PostgreSQL-backed) ----
  fetchCustomFields: async (explicitToken, projectId) => {
    try {
      const data = await authApi.listCustomFields(explicitToken, projectId);
      if (Array.isArray(data)) {
        const deduped = dedupeCustomFieldDefinitions(data);
        if (projectId) {
          set((s) => ({
            customFieldDefinitions: [
              ...s.customFieldDefinitions.filter((f) => f.projectId !== projectId),
              ...deduped
            ]
          }));
        } else {
          set({ customFieldDefinitions: deduped });
        }
        return deduped;
      }
      return [];
    } catch (err) {
      console.warn('Failed to fetch custom fields from backend:', err);
      return [];
    }
  },

  createCustomField: (data) => {
    const normalize = (v) => String(v || '').trim().toLowerCase();
    const typesKey = (data.applicableIssueTypes ?? []).slice().sort().join('|');
    const duplicate = get().customFieldDefinitions.find((f) => {
      if (f.projectId !== data.projectId) return false;
      const fTypes = (f.applicableIssueTypes ?? []).slice().sort().join('|');
      return normalize(f.label ?? f.name) === normalize(data.label ?? data.name) && fTypes === typesKey;
    });
    if (duplicate) return duplicate;

    const optimisticId = `cf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newField = {
      ...data,
      id: optimisticId,
      createdAt: new Date().toISOString()
    };
    const next = dedupeCustomFieldDefinitions([...get().customFieldDefinitions, newField]);
    set({ customFieldDefinitions: next });
    const createdField = next.find((f) => f.id === newField.id) ?? newField;

    authApi.createCustomField(null, createdField).then((saved) => {
      if (saved && saved.id) {
        set((s) => ({
          customFieldDefinitions: dedupeCustomFieldDefinitions(
            s.customFieldDefinitions.map((f) => (f.id === optimisticId ? saved : f))
          )
        }));
      }
    }).catch((err) => {
      console.warn('Failed to persist custom field definition to backend:', err);
    });

    return createdField;
  },

  updateCustomField: (fieldId, updates) => {
    set((s) => ({
      customFieldDefinitions: s.customFieldDefinitions.map((f) =>
      f.id === fieldId ? { ...f, ...updates } : f
      )
    }));
    authApi.updateCustomField(null, fieldId, updates).catch((err) => {
      console.warn('Failed to update custom field definition on backend:', err);
    });
  },

  deleteCustomField: (fieldId) => {
    set((s) => ({ customFieldDefinitions: s.customFieldDefinitions.filter((f) => f.id !== fieldId) }));
    authApi.deleteCustomField(null, fieldId).catch((err) => {
      console.warn('Failed to delete custom field definition from backend:', err);
    });
  },

  setTaskCustomFieldValue: (taskId, fieldId, value) => {
    let nextCustomFieldValues = {};
    set((s) => ({
      tasks: s.tasks.map((t) => {
        if (t.id !== taskId) return t;
        nextCustomFieldValues = { ...(t.customFieldValues || {}), [fieldId]: value };
        return { ...t, customFieldValues: nextCustomFieldValues, updatedAt: new Date().toISOString() };
      })
    }));
    authApi.updateWorkItem(null, taskId, { customFieldValues: nextCustomFieldValues }).catch((err) => {
      console.warn('Failed to persist custom field value to backend DB:', err);
    });
  },

  // ---- SAVED FILTERS (PostgreSQL-backed) ----
  fetchSavedFilters: async (explicitToken, userId) => {
    const rows = await authApi.listSavedFilters(explicitToken, userId);
    if (Array.isArray(rows)) set({ savedFilters: rows });
    return rows || [];
  },

  saveFilter: (data) => {
    const optimisticId = `sf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newFilter = {
      ...data, id: optimisticId,
      createdAt: new Date().toISOString()
    };
    set((s) => ({ savedFilters: [...s.savedFilters, newFilter] }));
    authApi.createSavedFilter(null, data).then((saved) => {
      if (saved && saved.id) {
        set((s) => ({ savedFilters: s.savedFilters.map((f) => (f.id === optimisticId ? saved : f)) }));
      }
    }).catch(() => {});
    return newFilter;
  },

  deleteFilter: (filterId) => {
    set((s) => ({ savedFilters: s.savedFilters.filter((f) => f.id !== filterId) }));
    authApi.deleteSavedFilter(null, filterId).catch(() => {});
  },

  // ---- SCENARIO ----
  createScenario: (data) => {
    const newScenario = {
      ...data, id: `sc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      changes: [], createdAt: new Date().toISOString()
    };
    set((s) => ({ scenarios: [...s.scenarios, newScenario] }));
    return newScenario;
  },

  addScenarioChange: (scenarioId, change) => {
    set((s) => ({
      scenarios: s.scenarios.map((sc) =>
      sc.id === scenarioId ? { ...sc, changes: [...sc.changes, change] } : sc
      )
    }));
  },

  applyScenario: (scenarioId) => {
    const scenario = get().scenarios.find((s) => s.id === scenarioId);
    if (!scenario) return;
    scenario.changes.forEach((change) => {
      if (change.entityType === 'task') {
        get().updateTask(change.entityId, { [change.field]: change.newValue });
      } else if (change.entityType === 'sprint') {
        const sprint = get().sprints.find((s) => s.id === change.entityId);
        if (sprint) {
          set((s) => ({
            sprints: s.sprints.map((sp) =>
            sp.id === change.entityId ? { ...sp, [change.field]: change.newValue } : sp
            )
          }));
        }
      } else if (change.entityType === 'release') {
        const release = get().releases.find((r) => r.id === change.entityId);
        if (release) {
          set((s) => ({
            releases: s.releases.map((r) =>
            r.id === change.entityId ? { ...r, [change.field]: change.newValue } : r
            )
          }));
        }
      }
    });
    get().deleteScenario(scenarioId);
  },

  deleteScenario: (scenarioId) => {
    set((s) => ({ scenarios: s.scenarios.filter((sc) => sc.id !== scenarioId) }));
  },

  // ---- ADVANCED SEARCH ----
  searchTasks: (projectId, filters) => {
    let results = get().tasks.filter((t) => t.projectId === projectId);
    if (filters.search) {
      const q = filters.search.toLowerCase();
      results = results.filter((t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q) || t.id.toLowerCase().includes(q));
    }
    if (filters.status) results = results.filter((t) => t.status === filters.status);
    if (filters.priority) results = results.filter((t) => t.priority === filters.priority);
    if (filters.assigneeId) results = results.filter((t) => t.assigneeId === filters.assigneeId);
    if (filters.teamId) results = results.filter((t) => t.teamId === filters.teamId);
    if (filters.sprintId) results = results.filter((t) => t.sprintId === filters.sprintId);
    if (filters.stageId) results = results.filter((t) => t.stageId === filters.stageId);
    if (filters.epicId) results = results.filter((t) => t.parentId === filters.epicId);
    if (filters.releaseId) results = results.filter((t) => t.releaseId === filters.releaseId);
    if (filters.dueDate) results = results.filter((t) => t.dueDate === filters.dueDate);
    if (filters.overdue) {
      const today = new Date().toISOString().split('T')[0];
      results = results.filter((t) => t.dueDate && t.dueDate < today && t.status !== 'DONE');
    }
    if (filters.blocked) results = results.filter((t) => t.status === 'BLOCKED');
    return results;
  },

  // ---- EXPORT ----
  exportTasksCSV: (projectId) => {
    const tasks = get().tasks.filter((t) => t.projectId === projectId);
    const headers = ['ID', 'Title', 'Type', 'Status', 'Priority', 'Assignee', 'Story Points', 'Due Date', 'Sprint', 'Est. Hours'];
    const rows = tasks.map((t) => {
      const assignee = get().users.find((u) => u.id === t.assigneeId);
      const sprint = get().sprints.find((s) => s.id === t.sprintId);
      return [t.id, t.title, t.type, t.status, t.priority, assignee?.name || '', t.storyPoints || '', t.dueDate || '', sprint?.name || '', t.estimatedHours || ''].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',');
    });
    return [headers.join(','), ...rows].join('\n');
  },

  exportSprintReportCSV: (sprintId) => {
    const sprint = get().sprints.find((s) => s.id === sprintId);
    if (!sprint) return '';
    const tasks = get().tasks.filter((t) => t.sprintId === sprintId);
    const headers = ['ID', 'Title', 'Type', 'Status', 'Priority', 'Assignee', 'Story Points', 'Est. Hours', 'Actual Hours', 'Logged Hours'];
    const rows = tasks.map((t) => {
      const assignee = get().users.find((u) => u.id === t.assigneeId);
      return [t.id, t.title, t.type, t.status, t.priority, assignee?.name || '', t.storyPoints || '', t.estimatedHours || '', t.actualHours || '', t.loggedHours || ''].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',');
    });
    return [headers.join(','), ...rows].join('\n');
  },

  exportRoadmapCSV: (projectId) => {
    const epics = get().tasks.filter((t) => t.projectId === projectId && t.type === 'EPIC');
    const headers = ['Epic', 'Status', 'Priority', 'Start Date', 'Due Date', 'Progress', 'Story Points', 'Assignee'];
    const rows = epics.map((e) => {
      const assignee = get().users.find((u) => u.id === e.assigneeId);
      const childTasks = get().tasks.filter((t) => t.parentId === e.id);
      const completed = childTasks.filter((t) => t.status === 'DONE').length;
      const progress = childTasks.length > 0 ? Math.round(completed / childTasks.length * 100) : 0;
      const points = childTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
      return [e.title, e.status, e.priority, e.startDate || '', e.dueDate || '', `${progress}%`, points, assignee?.name || ''].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',');
    });
    return [headers.join(','), ...rows].join('\n');
  },

  exportReleaseCSV: (releaseId) => {
    const release = get().releases.find((r) => r.id === releaseId);
    if (!release) return '';
    const tasks = get().tasks.filter((t) => t.releaseId === releaseId);
    const headers = ['ID', 'Title', 'Type', 'Status', 'Priority', 'Assignee', 'Story Points', 'Sprint'];
    const rows = tasks.map((t) => {
      const assignee = get().users.find((u) => u.id === t.assigneeId);
      const sprint = get().sprints.find((s) => s.id === t.sprintId);
      return [t.id, t.title, t.type, t.status, t.priority, assignee?.name || '', t.storyPoints || '', sprint?.name || ''].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',');
    });
    return [headers.join(','), ...rows].join('\n');
  },

  exportProjectReportPDF: (projectId) => {
    const project = get().projects.find((p) => p.id === projectId);
    if (!project) return '';
    const tasks = get().tasks.filter((t) => t.projectId === projectId);
    const done = tasks.filter((t) => t.status === 'DONE').length;
    const total = tasks.length;
    const points = tasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
    const completedPoints = tasks.filter((t) => t.status === 'DONE').reduce((sum, t) => sum + (t.storyPoints || 0), 0);
    return [
    `Project Report: ${project.name}`,
    `Status: ${project.status}`,
    `Progress: ${project.progress}%`,
    `Tasks: ${done}/${total} completed`,
    `Story Points: ${completedPoints}/${points} completed`,
    `Start: ${project.startDate}`,
    `Target: ${project.targetDate}`].
    join('\n');
  },

  // ---- APPROVALS ----
  requestApproval: (taskId, approverId) => {
    const approval = {
      id: `apr-${generateId()}`,
      taskId,
      approverId,
      status: 'PENDING',
      timestamp: new Date().toISOString()
    };
    set((s) => ({ approvals: [...s.approvals, approval] }));
  },

  approveTask: (taskId, approverId, comment) => {
    set((s) => ({
      approvals: s.approvals.map((a) =>
      a.taskId === taskId && a.approverId === approverId && a.status === 'PENDING' ?
      { ...a, status: 'APPROVED', comment, timestamp: new Date().toISOString() } :
      a
      )
    }));
  },

  rejectTask: (taskId, approverId, comment) => {
    set((s) => ({
      approvals: s.approvals.map((a) =>
      a.taskId === taskId && a.approverId === approverId && a.status === 'PENDING' ?
      { ...a, status: 'REJECTED', comment, timestamp: new Date().toISOString() } :
      a
      )
    }));
  },

  getTaskApprovals: (taskId) => {
    return get().approvals.filter((a) => a.taskId === taskId);
  },

  // ---- LIVE TIMER ----
  startTimer: (taskId, userId, projectId) => {
    const existing = get().activeTimer;
    if (existing) {
      if (existing.taskId === taskId) return;
      get().stopTimer();
    }
    const timer = {
      taskId,
      userId,
      projectId,
      startedAt: new Date().toISOString()
    };
    set({ activeTimer: timer });
    try {
      get().setUserPreference?.('flowexec_active_timer', timer);
      // Broadcast to other tabs
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('flowexec_timer');
        bc.postMessage({ type: 'start', timer });
        bc.close();
      }
    } catch {}
  },

  stopTimer: () => {
    const timer = get().activeTimer;
    if (!timer) return;
    const elapsedMs = Date.now() - new Date(timer.startedAt).getTime();
    const hours = Math.round(elapsedMs / (1000 * 60 * 60) * 100) / 100;
    if (hours > 0.01) {
      get().addTimeLog(timer.taskId, timer.userId, hours, 'Auto-logged via timer');
    }
    set({ activeTimer: null });
    try {
      get().setUserPreference?.('flowexec_active_timer', null);
      // Broadcast to other tabs
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('flowexec_timer');
        bc.postMessage({ type: 'stop' });
        bc.close();
      }
    } catch {}
  },

  getTimerElapsed: () => {
    const timer = get().activeTimer;
    if (!timer) return 0;
    return Date.now() - new Date(timer.startedAt).getTime();
  },

  restoreTimer: () => {
    try {
      const timer = get().userPreferences?.flowexec_active_timer;
      if (timer && timer.taskId && timer.userId && timer.startedAt) {
        set({ activeTimer: timer });
      }
      // Listen for cross-tab timer sync
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('flowexec_timer');
        bc.onmessage = (event) => {
          const { type, timer: receivedTimer } = event.data;
          if (type === 'start' && receivedTimer) {
            set({ activeTimer: receivedTimer });
          } else if (type === 'stop') {
            set({ activeTimer: null });
          }
        };
      }
    } catch {}
  },

  // ---- MISSING DELETE ACTIONS ----
  deleteSprint: (sprintId) => {
    // Move tasks back to backlog
    set((s) => ({
      tasks: s.tasks.map((t) => t.sprintId === sprintId ? { ...t, sprintId: undefined } : t),
      sprints: s.sprints.filter((sp) => sp.id !== sprintId)
    }));
    authApi.deleteSprint(null, sprintId).catch((err) => {
      console.warn('Failed to delete sprint from backend DB:', err);
    });
  },

  deleteProject: (projectId) => {
    set((s) => ({
      tasks: s.tasks.filter((t) => t.projectId !== projectId),
      bugs: s.bugs.filter((b) => b.projectId !== projectId),
      sprints: s.sprints.filter((sp) => sp.projectId !== projectId),
      pis: s.pis.filter((p) => p.projectId !== projectId),
      releases: s.releases.filter((r) => r.projectId !== projectId),
      projects: s.projects.filter((p) => p.id !== projectId)
    }));
    try {
      authApi.deleteProject(null, projectId).catch((err) => {
        console.warn('Failed to delete project in backend DB:', err);
      });
    } catch {}
  },

  deleteTeam: (teamId) => {
    set((s) => ({
      teams: s.teams.filter((t) => t.id !== teamId),
      tasks: s.tasks.map((t) => t.teamId === teamId ? { ...t, teamId: undefined } : t),
      users: s.users.map((u) => u.teamId === teamId ? { ...u, teamId: undefined } : u)
    }));
  },

  deleteWorkflow: (workflowId) => {
    set((s) => ({
      workflows: s.workflows.filter((w) => w.id !== workflowId)
    }));
    let token = null;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    authApi.deleteWorkflow(token, workflowId).catch((err) => {
      console.warn('Failed to delete workflow on backend:', err);
    });
  },

  updateSprint: (sprintId, updates) => {
    set((s) => ({
      sprints: s.sprints.map((sp) =>
      sp.id === sprintId ? { ...sp, ...updates } : sp
      )
    }));
    authApi.updateSprint(null, sprintId, updates).catch((err) => {
      console.warn('Failed to update sprint on backend DB:', err);
    });
  },

  // ---- ATTACHMENT & STORAGE METHODS ----
  getUserStorageUsed: (userId) => {
    let totalBytes = 0;
    const tasks = get().tasks;
    for (const t of tasks) {
      if (t.attachments) {
        for (const att of t.attachments) {
          if (att.userId === userId && att.source !== 'CLOUD_LINK') {
            totalBytes += att.fileSize || 0;
          }
        }
      }
    }
    return totalBytes;
  },

  getOrganizationStorageStats: () => {
    const org = get().organization;
    let computedUsed = 0;
    for (const t of get().tasks) {
      if (t.attachments) {
        for (const att of t.attachments) {
          if (att.source !== 'CLOUD_LINK') {
            computedUsed += att.fileSize || 0;
          }
        }
      }
    }
    // Blend with base usage from mock data if greater
    const usedBytes = Math.max(computedUsed, org.storageUsedBytes || 0);
    const limitBytes = org.storageLimitBytes || DEFAULT_ORG_STORAGE_LIMIT_BYTES;
    const percent = Math.min(100, Math.round(usedBytes / limitBytes * 100));
    const maxFileSizeBytes = org.maxFileSizeLimitBytes || DEFAULT_MAX_FILE_SIZE_BYTES;
    const perUserLimitBytes = org.perUserStorageLimitBytes || DEFAULT_USER_STORAGE_LIMIT_BYTES;

    return {
      usedBytes,
      limitBytes,
      percent,
      maxFileSizeBytes,
      perUserLimitBytes
    };
  },

  uploadTaskAttachment: (taskId, attachmentData) => {
    const task = get().tasks.find((t) => t.id === taskId);
    if (!task) {
      return { success: false, error: 'Task not found' };
    }

    const org = get().organization;
    const orgStats = get().getOrganizationStorageStats();
    const userUsedBytes = get().getUserStorageUsed(attachmentData.userId);

    // If direct upload, validate quota guardrails
    if (attachmentData.source !== 'CLOUD_LINK' && attachmentData.fileSize > 0) {
      const validation = validateUploadQuota({
        fileSizeBytes: attachmentData.fileSize,
        currentOrgUsedBytes: orgStats.usedBytes,
        orgLimitBytes: orgStats.limitBytes,
        currentUserUsedBytes: userUsedBytes,
        userLimitBytes: orgStats.perUserLimitBytes,
        maxFileSizeBytes: orgStats.maxFileSizeBytes
      });

      if (!validation.allowed) {
        return { success: false, error: validation.reason };
      }
    }

    const newAttachment = {
      ...attachmentData,
      id: `att-${generateId()}`,
      createdAt: new Date().toISOString()
    };

    set((s) => ({
      tasks: s.tasks.map((t) =>
      t.id === taskId ?
      {
        ...t,
        attachments: [...(t.attachments || []), newAttachment],
        updatedAt: new Date().toISOString()
      } :
      t
      ),
      organization: {
        ...s.organization,
        storageUsedBytes: (s.organization.storageUsedBytes || 0) + (attachmentData.source !== 'CLOUD_LINK' ? attachmentData.fileSize : 0)
      }
    }));

    get().addActivity({
      organizationId: org.id,
      userId: attachmentData.userId,
      action: attachmentData.source === 'CLOUD_LINK' ? 'linked external asset' : 'uploaded attachment',
      entityType: 'TASK',
      entityId: taskId,
      entityTitle: `${task.title} (${newAttachment.fileName})`,
      createdAt: new Date().toISOString()
    });

    return { success: true, attachment: newAttachment };
  },

  deleteTaskAttachment: (taskId, attachmentId) => {
    const task = get().tasks.find((t) => t.id === taskId);
    if (!task) return;

    const attachment = task.attachments?.find((a) => a.id === attachmentId);
    const reclaimedBytes = attachment && attachment.source !== 'CLOUD_LINK' ? attachment.fileSize : 0;

    set((s) => ({
      tasks: s.tasks.map((t) =>
      t.id === taskId ?
      {
        ...t,
        attachments: (t.attachments || []).filter((a) => a.id !== attachmentId),
        updatedAt: new Date().toISOString()
      } :
      t
      ),
      organization: {
        ...s.organization,
        storageUsedBytes: Math.max(0, (s.organization.storageUsedBytes || 0) - reclaimedBytes)
      }
    }));

    if (attachment) {
      get().addActivity({
        organizationId: get().organization.id,
        userId: attachment.userId,
        action: 'deleted attachment',
        entityType: 'TASK',
        entityId: taskId,
        entityTitle: `${task.title} (${attachment.fileName})`,
        createdAt: new Date().toISOString()
      });
    }
  },

  fetchOrganization: async (explicitToken) => {
    const org = await authApi.getOrganization(explicitToken);
    if (org && org.id) set({ organization: org });
    return org;
  },

  updateOrganization: (updates) => {
    set((s) => ({ organization: { ...s.organization, ...updates } }));
    authApi.updateOrganization(null, updates).catch(() => {});
  },

  updateOrganizationStoragePlan: (plan) => {
    let limitBytes = 10 * 1024 * 1024 * 1024; // 10 GB
    if (plan === 'PRO') {
      limitBytes = 100 * 1024 * 1024 * 1024; // 100 GB
    } else if (plan === 'ENTERPRISE') {
      limitBytes = 1024 * 1024 * 1024 * 1024; // 1 TB
    }

    set((s) => ({
      organization: {
        ...s.organization,
        storagePlan: plan,
        storageLimitBytes: limitBytes
      }
    }));
    authApi.updateOrganization(null, { storagePlan: plan, storageLimitBytes: limitBytes }).catch(() => {});
  },

  updateStorageCaps: (maxFileSizeBytes, perUserLimitBytes) => {
    set((s) => ({
      organization: {
        ...s.organization,
        maxFileSizeLimitBytes: maxFileSizeBytes,
        perUserStorageLimitBytes: perUserLimitBytes
      }
    }));
    authApi.updateOrganization(null, {
      maxFileSizeLimitBytes: maxFileSizeBytes,
      perUserStorageLimitBytes: perUserLimitBytes
    }).catch(() => {});
  },

  // SPRINT RETROSPECTIVE ACTIONS (PostgreSQL-backed)
  fetchRetrospectiveItems: async (explicitToken, sprintId) => {
    const rows = await authApi.listRetrospectiveItems(explicitToken, sprintId);
    if (Array.isArray(rows)) set({ retrospectiveItems: rows });
    return rows || [];
  },

  getSprintRetrospective: (sprintId) => {
    return get().retrospectives.find((r) => r.sprintId === sprintId);
  },

  getRetrospectiveItems: (sprintId) => {
    return get().retrospectiveItems.filter((i) => i.sprintId === sprintId);
  },

  addRetroItem: (itemData) => {
    const optimisticId = `retro-item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newItem = {
      ...itemData,
      id: optimisticId,
      votes: [],
      createdAt: new Date().toISOString()
    };
    set((state) => ({
      retrospectiveItems: [newItem, ...state.retrospectiveItems]
    }));
    authApi.createRetrospectiveItem(null, itemData).then((saved) => {
      if (saved && saved.id) {
        set((s) => ({
          retrospectiveItems: s.retrospectiveItems.map((i) => (i.id === optimisticId ? saved : i))
        }));
      }
    }).catch(() => {});
    return newItem;
  },

  updateRetroItem: (itemId, content) => {
    set((state) => ({
      retrospectiveItems: state.retrospectiveItems.map((i) =>
      i.id === itemId ? { ...i, content } : i
      )
    }));
    authApi.updateRetrospectiveItem(null, itemId, { content }).catch(() => {});
  },

  deleteRetroItem: (itemId) => {
    set((state) => ({
      retrospectiveItems: state.retrospectiveItems.filter((i) => i.id !== itemId)
    }));
    authApi.deleteRetrospectiveItem(null, itemId).catch(() => {});
  },

  voteRetroItem: (itemId, userId) => {
    let nextVotes = [];
    set((state) => ({
      retrospectiveItems: state.retrospectiveItems.map((i) => {
        if (i.id !== itemId) return i;
        const hasVoted = (i.votes || []).includes(userId);
        nextVotes = hasVoted ? i.votes.filter((id) => id !== userId) : [...(i.votes || []), userId];
        return { ...i, votes: nextVotes };
      })
    }));
    authApi.updateRetrospectiveItem(null, itemId, { votes: nextVotes }).catch(() => {});
  },

  updateRetroActionItem: (itemId, updates) => {
    set((state) => ({
      retrospectiveItems: state.retrospectiveItems.map((i) =>
      i.id === itemId ? { ...i, ...updates } : i
      )
    }));
    authApi.updateRetrospectiveItem(null, itemId, updates).catch(() => {});
  },

  convertRetroActionToTask: (itemId, projectId, title, assigneeId) => {
    const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const project = get().projects.find((p) => p.id === projectId);
    const occupied = new Set(
      get().
      tasks.filter((t) => t.projectId === projectId).
      map((t) => getIssueKey(project, t))
    );
    const newTask = {
      id: taskId,
      issueKey: mintIssueKey(getIssueKeyPrefix(project), occupied, `TASK:${title}`),
      projectId,
      title,
      description: `Created from Iteration Retrospective action item.`,
      type: 'TASK',
      status: 'TODO',
      priority: 'MEDIUM',
      assigneeId,
      createdById: 'u-pm-01',
      tags: ['retrospective', 'action-item'],
      comments: [],
      attachments: [],
      createdAt: now,
      updatedAt: now
    };

    set((state) => ({
      tasks: [newTask, ...state.tasks],
      retrospectiveItems: state.retrospectiveItems.map((i) =>
      i.id === itemId ?
      { ...i, convertedTaskId: taskId, actionItemStatus: 'IN_PROGRESS' } :
      i
      ),
      activities: [
      {
        id: `act-${Date.now()}`,
        organizationId: 'org-001',
        userId: 'u-pm-01',
        projectId,
        action: 'converted retrospective action item to task',
        entityType: 'TASK',
        entityId: taskId,
        entityTitle: title,
        createdAt: now
      },
      ...state.activities]

    }));

    return newTask;
  },

  updateSprintRetrospective: (sprintId, updates) => {
    set((state) => {
      const existing = state.retrospectives.find((r) => r.sprintId === sprintId);
      const now = new Date().toISOString();
      if (existing) {
        return {
          retrospectives: state.retrospectives.map((r) =>
          r.sprintId === sprintId ?
          { ...r, ...updates, updatedAt: now } :
          r
          )
        };
      } else {
        const newRetro = {
          id: `retro-${sprintId}`,
          sprintId,
          projectId: updates.projectId || '',
          status: updates.status || 'DRAFT',
          template: updates.template || 'STANDARD',
          summary: updates.summary || '',
          facilitatorId: updates.facilitatorId || 'u-pm-01',
          conductedDate: updates.conductedDate || now,
          createdAt: now,
          updatedAt: now,
          ...updates
        };
        return {
          retrospectives: [...state.retrospectives, newRetro]
        };
      }
    });
  },

  // CROSS-PROJECT SPRINT LINKS ACTIONS
  linkSprints: (sourceSprintId, targetSprintId, relationship, currentUserId = 'u-pm-01') => {
    const existing = get().sprintLinks.find(
      (l) => l.sourceSprintId === sourceSprintId && l.targetSprintId === targetSprintId
    );
    if (existing) {
      set((state) => ({
        sprintLinks: state.sprintLinks.map((l) =>
        l.id === existing.id ? { ...l, relationship } : l
        )
      }));
      return existing;
    }

    const newLink = {
      id: `slink-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sourceSprintId,
      targetSprintId,
      relationship,
      createdById: currentUserId,
      createdAt: new Date().toISOString()
    };

    const sourceSprint = get().sprints.find((s) => s.id === sourceSprintId);
    const targetSprint = get().sprints.find((s) => s.id === targetSprintId);

    set((state) => ({
      sprintLinks: [newLink, ...state.sprintLinks],
      activities: [
      {
        id: `act-${Date.now()}`,
        organizationId: 'org-001',
        userId: currentUserId,
        action: `linked sprint ${sourceSprint?.name || sourceSprintId} to ${targetSprint?.name || targetSprintId} (${relationship})`,
        entityType: 'SPRINT',
        entityId: sourceSprintId,
        entityTitle: sourceSprint?.name || 'Sprint',
        createdAt: new Date().toISOString()
      },
      ...state.activities]

    }));

    return newLink;
  },

  removeSprintLink: (linkId) => {
    set((state) => ({
      sprintLinks: state.sprintLinks.filter((l) => l.id !== linkId)
    }));
  },

  getSprintLinks: (sprintId) => {
    const { sprintLinks, sprints, projects } = get();
    const results =





    [];

    sprintLinks.forEach((link) => {
      if (link.sourceSprintId === sprintId) {
        const otherSprint = sprints.find((s) => s.id === link.targetSprintId);
        if (otherSprint) {
          const otherProject = projects.find((p) => p.id === otherSprint.projectId) || {
            id: otherSprint.projectId,
            name: 'External Project'
          };

          const isBlocked =
          link.relationship === 'DEPENDS_ON' && otherSprint.status !== 'COMPLETED';

          results.push({
            link,
            otherSprint,
            otherProject,
            direction: 'outgoing',
            isBlocked
          });
        }
      } else if (link.targetSprintId === sprintId) {
        const otherSprint = sprints.find((s) => s.id === link.sourceSprintId);
        if (otherSprint) {
          const otherProject = projects.find((p) => p.id === otherSprint.projectId) || {
            id: otherSprint.projectId,
            name: 'External Project'
          };

          const isBlocked =
          link.relationship === 'BLOCKS' && otherSprint.status !== 'COMPLETED';

          results.push({
            link,
            otherSprint,
            otherProject,
            direction: 'incoming',
            isBlocked
          });
        }
      }
    });

    return results;
  }
}));