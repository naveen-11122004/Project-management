/**
 * FlowExec In-App Notification Persistence and Reconciler.
 *
 * Bridges notifications across page reloads and user sessions using localStorage,
 * and dynamically reconciles authoritative assignment notifications (project,
 * task, bug, and admin onboarding) for real Microsoft Entra authenticated users.
 */

const NOTIFICATIONS_STORAGE_KEY = 'flowexec-notifications-v2';
const READ_IDS_STORAGE_KEY = 'flowexec-notifications-read-v2';

/**
 * Robust matcher checking whether a notification belongs to the given user.
 * Supports UUID, work email, employee ID, and admin role assignments.
 */
export const isNotificationForUser = (notif, user) => {
  if (!notif || !user) return false;

  const notifUserId = String(notif.userId || '').toLowerCase().trim();
  const userId = String(user.id || '').toLowerCase().trim();
  const userEmail = String(user.email || '').toLowerCase().trim();
  const employeeId = String(user.employeeId || '').toLowerCase().trim();

  // 1. Direct match on user UUID
  if (notifUserId && (notifUserId === userId || notif.userId === user.id)) {
    return true;
  }

  // 2. Direct match on work email
  if (userEmail && notifUserId === userEmail) {
    return true;
  }

  // 3. Direct match on employee ID (e.g. EMP-1282)
  if (employeeId && notifUserId === employeeId) {
    return true;
  }

  // 4. Multiple target user IDs array
  if (Array.isArray(notif.targetUserIds)) {
    if (
      notif.targetUserIds.includes(user.id) ||
      (userEmail && notif.targetUserIds.some((id) => String(id).toLowerCase() === userEmail)) ||
      (employeeId && notif.targetUserIds.includes(user.employeeId))
    ) {
      return true;
    }
  }

  // 5. Admin / System role broadcasts
  if (
    user.role === 'ADMIN' &&
    (notifUserId === 'u-admin-01' ||
      notifUserId === 'admin' ||
      notif.targetRole === 'ADMIN' ||
      notif.type === 'INVITATION' ||
      notif.type === 'USER_REGISTRATION')
  ) {
    return true;
  }

  return false;
};

/** Read the set of read notification IDs from localStorage */
export const readReadNotificationIds = () => {
  try {
    const raw = globalThis.localStorage?.getItem(READ_IDS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
};

/** Persist read notification IDs to localStorage */
export const persistReadNotificationIds = (readIdsSet) => {
  try {
    const list = Array.from(readIdsSet);
    globalThis.localStorage?.setItem(READ_IDS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore storage quota errors */
  }
};

/** Read persisted notification snapshot from localStorage */
export const readNotificationSnapshot = () => {
  try {
    const raw = globalThis.localStorage?.getItem(NOTIFICATIONS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

/** Persist notification list to localStorage */
export const persistNotificationSnapshot = (notifications) => {
  try {
    if (!Array.isArray(notifications)) return;
    // Keep most recent 200 notifications to prevent storage bloat
    const trimmed = notifications.slice(0, 200);
    globalThis.localStorage?.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    /* ignore storage quota errors */
  }
};

/**
 * Reconciles real project, membership, and task notifications for the current authenticated user.
 * Guarantees that assigned Project Managers and Members always see their active assignment notifications.
 */
export const reconcileUserNotifications = (user, projects = [], tasks = [], bugs = [], existingNotifications = []) => {
  if (!user) return existingNotifications;

  const readIds = readReadNotificationIds();
  const existingMap = new Map();
  existingNotifications.forEach((n) => {
    existingMap.set(n.id, n);
    if (n.read) {
      readIds.add(n.id);
    }
  });

  const generated = [];
  const uid = user.id;
  const uemail = user.email?.toLowerCase();

  // 1. Projects where user is the primary Project Manager
  projects.forEach((proj) => {
    const isPm =
      proj.projectManagerId === uid ||
      (uemail && proj.projectManagerId?.toLowerCase() === uemail);

    if (isPm) {
      const notifId = `notif-pm-${proj.id}-${uid}`;
      if (!existingMap.has(notifId)) {
        generated.push({
          id: notifId,
          userId: uid,
          type: 'PROJECT_ASSIGNED',
          title: 'Project Assigned',
          message: `You have been assigned as Project Manager for "${proj.name}" by Administrator.`,
          read: readIds.has(notifId),
          relatedEntityId: proj.id,
          relatedEntityType: 'PROJECT',
          createdAt: proj.createdAt || new Date().toISOString(),
        });
      }
    }

    // 2. Projects where user is Assistant PM
    const isApm =
      proj.assistantPmId === uid ||
      (uemail && proj.assistantPmId?.toLowerCase() === uemail);

    if (isApm) {
      const notifId = `notif-apm-${proj.id}-${uid}`;
      if (!existingMap.has(notifId)) {
        generated.push({
          id: notifId,
          userId: uid,
          type: 'PROJECT_ASSIGNED',
          title: 'Assistant PM Assigned',
          message: `You have been appointed Assistant Project Manager for "${proj.name}".`,
          read: readIds.has(notifId),
          relatedEntityId: proj.id,
          relatedEntityType: 'PROJECT',
          createdAt: proj.createdAt || new Date().toISOString(),
        });
      }
    }

    // 3. Projects where user is directly added as Member in memberships
    if (Array.isArray(proj.memberships)) {
      const memberEntry = proj.memberships.find(
        (m) =>
          m.userId === uid ||
          m.user?.id === uid ||
          (uemail && (m.user?.email?.toLowerCase() === uemail || m.userId?.toLowerCase() === uemail))
      );

      if (memberEntry && memberEntry.role === 'MEMBER') {
        const notifId = `notif-mem-${proj.id}-${uid}`;
        if (!existingMap.has(notifId)) {
          generated.push({
            id: notifId,
            userId: uid,
            type: 'PROJECT_ASSIGNED',
            title: 'Added to Project',
            message: `You have been added to project "${proj.name}" as Member.`,
            read: readIds.has(notifId),
            relatedEntityId: proj.id,
            relatedEntityType: 'PROJECT',
            createdAt: memberEntry.assignedAt || proj.createdAt || new Date().toISOString(),
          });
        }
      }
    }
  });

  // 4. Tasks assigned to the user
  tasks.forEach((task) => {
    const isAssignee =
      task.assigneeId === uid ||
      (uemail && task.assigneeId?.toLowerCase() === uemail);

    if (isAssignee) {
      const notifId = `notif-task-${task.id}-${uid}`;
      if (!existingMap.has(notifId)) {
        const proj = projects.find((p) => p.id === task.projectId);
        generated.push({
          id: notifId,
          userId: uid,
          type: 'TASK_ASSIGNED',
          title: 'Task Assigned to You',
          message: `Task assigned: "${task.title}"${proj ? ` in ${proj.name}` : ''}.`,
          read: readIds.has(notifId),
          relatedEntityId: task.id,
          relatedEntityType: 'TASK',
          createdAt: task.createdAt || new Date().toISOString(),
        });
      }
    }
  });

  // 5. Bugs assigned to the user
  bugs.forEach((bug) => {
    const isAssignee =
      bug.assigneeId === uid ||
      (uemail && bug.assigneeId?.toLowerCase() === uemail);

    if (isAssignee) {
      const notifId = `notif-bug-${bug.id}-${uid}`;
      if (!existingMap.has(notifId)) {
        generated.push({
          id: notifId,
          userId: uid,
          type: 'BUG_ASSIGNED',
          title: 'Bug Assigned to You',
          message: `Bug assigned: "${bug.title}".`,
          read: readIds.has(notifId),
          relatedEntityId: bug.id,
          relatedEntityType: 'BUG',
          createdAt: bug.createdAt || new Date().toISOString(),
        });
      }
    }
  });

  // Combine and sort by createdAt descending
  const combined = [...generated, ...existingNotifications].map((n) => ({
    ...n,
    read: readIds.has(n.id) ? true : !!n.read,
  }));

  // Deduplicate by ID
  const seen = new Set();
  const deduped = [];
  for (const item of combined) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      deduped.push(item);
    }
  }

  deduped.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  persistNotificationSnapshot(deduped);
  return deduped;
};
