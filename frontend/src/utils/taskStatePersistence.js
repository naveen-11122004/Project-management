










/**
 * localStorage bridge so work-item changes made through the Details page —
 * assignee, status (with its transition history) and comments — plus the
 * activity log survive a page refresh, exactly like the existing custom-field
 * and field-configuration bridges (the app store itself resets to seed data on
 * reload).
 *
 * Frontend-only persistence — no backend is involved. DOCUMENTED MULTI-USER
 * LIMITATION: this storage is per-browser, so only the browser that made a
 * change sees it after a refresh; another user/machine starts from seed data.
 * Task creation/deletion is not part of this snapshot either — only the
 * mutable state listed in `PersistedTaskState` is replayed onto the seed.
 */
const STORAGE_KEY = 'flowexec-task-state-v1';

/** Mutable per-task state that must survive a refresh. */




















/** Extract the persisted slice of one task (all tracked fields always present). */
const taskSlice = (task) => ({
  assigneeId: task.assigneeId ?? null,
  status: task.status,
  resolution: task.resolution ?? null,
  resolvedAt: task.resolvedAt ?? null,
  completedAt: task.completedAt ?? null,
  initiativePreviousStatus: task.initiativePreviousStatus ?? null,
  comments: task.comments ?? [],
  statusTransitions: task.statusTransitions ?? [],
  updatedAt: task.updatedAt ?? null
});

/** Read the persisted snapshot, or null when absent/unreadable. */
export const readTaskStateSnapshot = () => {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
};

/** Serialize every task's mutable slice + the activity log into JSON. */
export const serializeTaskStateSnapshot = (tasks, activities) => {
  const slices = {};
  tasks.forEach((task) => {
    slices[task.id] = taskSlice(task);
  });
  return JSON.stringify({ tasks: slices, activities });
};

/** Write the snapshot; silently no-ops when storage is unavailable. */
const writeSnapshot = (serialized) => {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, serialized);
  } catch {

    /* quota exceeded / storage unavailable — state stays in-memory */}
};

let lastSerialized = null;

/**
 * Store hook: serialize the mutable task state + activity log and write to
 * localStorage, deduplicated so unchanged state never hits storage.
 */
export const persistTaskState = (tasks, activities) => {
  try {
    const next = serializeTaskStateSnapshot(tasks, activities);
    if (next === lastSerialized) return;
    lastSerialized = next;
    writeSnapshot(next);
  } catch {

    /* serialization failure — ignore */}
};

/**
 * Hydrate seed tasks (and the seed activity log) from a persisted snapshot.
 * Presence-checked field by field so a partial/older snapshot can never wipe
 * a value it does not carry (e.g. a pre-assignee snapshot must not unassign);
 * `null` stored for a nullable field explicitly means "cleared". Task ids the
 * seed no longer contains are ignored.
 */
export const purgeLegacyPersistedData = () => {
  try {
    if (typeof globalThis.localStorage === 'undefined') return;
    // Never leave legacy app-data keys in browser localStorage; only auth-storage
    // and optional active trial sandbox keys remain in browser storage.
    const exactKeys = new Set([
      'flowexec-task-state-v1',
      'flowexec-custom-tasks-v1',
      'flowexec_task_dependencies_v1',
      'flowexec_program_increments_v1',
      'flowexec-custom-fields-v1',
      'flowexec_issue_links_v1',
      'flowexec-project-field-config-v1',
      'flowexec_project_identity_v1',
      'flowexec_active_timer',
      'flowexec-chat-store',
      'flowexec-admin-settings',
      'flowexec-plan-mode',
      'flowexec_purged_all_demo_data_v2',
      'flowexec_show_quick_filter_bar',
      'flowexec_iterations_sidebar_collapsed',
      'flowexec_workspace_header_collapsed',
      'notif_prefs',
      'sidebar_width_v5',
    ]);

    const keysToRemove = [];
    for (let i = globalThis.localStorage.length - 1; i >= 0; i--) {
      const k = globalThis.localStorage.key(i);
      if (!k) continue;
      if (
        exactKeys.has(k) ||
        k.startsWith('flowexec-') ||
        k.startsWith('flowexec_') ||
        k.startsWith('pm_tabs_prefs_')
      ) {
        keysToRemove.push(k);
      }
    }

    keysToRemove.forEach((k) => globalThis.localStorage.removeItem(k));
  } catch (e) {
    /* ignore */
  }
};

purgeLegacyPersistedData();

export const applyTaskStateSnapshot = (
seedTasks,
snapshot) =>
{
  if (!snapshot || !snapshot.tasks && !Array.isArray(snapshot.activities)) {
    return { tasks: seedTasks, activities: [] };
  }
  const slices = snapshot.tasks ?? {};

  const tasks = seedTasks.map((task) => {
    const state = slices[task.id];
    if (!state) return task;

    const next = { ...task };
    if ('assigneeId' in state) next.assigneeId = state.assigneeId ?? undefined;
    if (typeof state.status === 'string' && state.status) next.status = state.status;
    if ('resolution' in state) next.resolution = state.resolution ?? undefined;
    if ('resolvedAt' in state) next.resolvedAt = state.resolvedAt ?? undefined;
    if ('completedAt' in state) next.completedAt = state.completedAt ?? undefined;
    if ('initiativePreviousStatus' in state) {
      next.initiativePreviousStatus = state.initiativePreviousStatus ?? undefined;
    }
    if (Array.isArray(state.comments)) next.comments = state.comments;
    if (Array.isArray(state.statusTransitions)) next.statusTransitions = state.statusTransitions;
    if ('updatedAt' in state && state.updatedAt) next.updatedAt = state.updatedAt;
    return next;
  });

  const cleanActivities = Array.isArray(snapshot.activities)
    ? snapshot.activities.filter((a) => !a.action?.toLowerCase().includes('sprint') && a.entityType !== 'SPRINT')
    : [];

  return {
    tasks,
    activities: cleanActivities
  };
};

const CUSTOM_TASKS_KEY = 'flowexec-custom-tasks-v1';
const TASK_DEPENDENCIES_KEY = 'flowexec_task_dependencies_v1';

export const readPersistedCustomTasks = () => {
  try {
    const raw = globalThis.localStorage?.getItem(CUSTOM_TASKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const blockedTitles = [
      'search & discovery',
      'search & discovery delivery',
      'product search algolia indexing & autocomplete suggestions',
      'shopping cart redis caching & guest session merge on login',
      'aaa',
      'e'
    ];
    return parsed.filter((t) => !blockedTitles.includes((t.title || '').trim().toLowerCase()));
  } catch {
    return [];
  }
};

export const persistCustomTasks = (tasks, seedIds) => {
  try {
    const custom = tasks.filter((t) => !seedIds.has(t.id));
    globalThis.localStorage?.setItem(CUSTOM_TASKS_KEY, JSON.stringify(custom));
  } catch {

    /* quota exceeded / storage unavailable */}
};

export const readPersistedTaskDependencies = () => {
  try {
    const raw = globalThis.localStorage?.getItem(TASK_DEPENDENCIES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

export const persistTaskDependencies = (deps) => {
  try {
    globalThis.localStorage?.setItem(TASK_DEPENDENCIES_KEY, JSON.stringify(deps));
  } catch {

    /* quota exceeded / storage unavailable */}
};