// ============================================================
// ENUMS
// ============================================================







/**
 * Issue-type-specific workflow statuses for INITIATIVE work items. Linear chain:
 * BACKLOG -> ASSESSMENT -> ON_BOARD -> READY_FOR_DEVELOPMENT -> IN_DEVELOPMENT ->
 * DEVELOPMENT_COMPLETE -> READY_FOR_DEPLOYMENT -> DEPLOYMENT -> VALIDATION -> COMPLETED.
 * ON_HOLD is a temporary side state, never a step in the chain.
 * Every Initiative always starts at BACKLOG when created.
 */
































































































// ============================================================
// CORE ENTITIES
// ============================================================





























































































































/**
 * Per-project field configuration: which standard (native) fields are shown
 * for each work item type, in display order. Keys are stable field keys (see
 * utils/fieldConfiguration STANDARD_FIELD_DEFS), never display labels.
 */






/**
 * Program Increment (PI) — the parent of every iteration. Hierarchy:
 * Project → PI → Iteration (Sprint) → Work Items. Iterations are never
 * standalone project-level entities; each one points at its parent via
 * Sprint.piId.
 */





































// ============================================================
// CROSS-PROJECT SPRINT LINKS
// ============================================================












// ============================================================
// WORK ITEM HIERARCHY & ISSUE DETAIL FIELDS
// ============================================================

/**
 * Canonical FlowExec work item hierarchy (parent -> child):
 *   Initiative -> Feature -> Epic -> Story / Task / Bug -> Sub-task
 */






















/**
 * Optional planning / issue-detail fields used by the Initiative, Feature and
 * Epic detail experience. Frontend-only (no backend persistence).
 */




















































































































































































































































































export const ACTIVITY_TYPE_OPTIONS = [
{ value: 'TASK_CREATED', label: 'Task Created', category: 'Task' },
{ value: 'TASK_UPDATED', label: 'Task Updated', category: 'Task' },
{ value: 'STATUS_CHANGED', label: 'Status Changed', category: 'Task' },
{ value: 'ASSIGNMENT_CHANGED', label: 'Assignment Changed', category: 'Task' },
{ value: 'COMMENT_ADDED', label: 'Comment Added', category: 'Task' },
{ value: 'SPRINT_STARTED', label: 'Iteration Started', category: 'Iteration' },
{ value: 'SPRINT_COMPLETED', label: 'Iteration Completed', category: 'Iteration' },
{ value: 'RELEASE_CREATED', label: 'Release Created', category: 'Release' },
{ value: 'RELEASE_UPDATED', label: 'Release Updated', category: 'Release' },
{ value: 'DEPENDENCY_ADDED', label: 'Dependency Added', category: 'Dependency' },
{ value: 'DEPENDENCY_REMOVED', label: 'Dependency Removed', category: 'Dependency' },
{ value: 'APPROVAL_REQUESTED', label: 'Approval Requested', category: 'Approval' },
{ value: 'APPROVAL_APPROVED', label: 'Approval Approved', category: 'Approval' },
{ value: 'APPROVAL_REJECTED', label: 'Approval Rejected', category: 'Approval' },
{ value: 'USER_CREATED', label: 'User Created', category: 'Team' },
{ value: 'USER_UPDATED', label: 'User Updated', category: 'Team' },
{ value: 'PROJECT_CREATED', label: 'Project Created', category: 'Project' },
{ value: 'PROJECT_UPDATED', label: 'Project Updated', category: 'Project' },
{ value: 'BUG_CREATED', label: 'Bug Created', category: 'Bug' },
{ value: 'BUG_UPDATED', label: 'Bug Updated', category: 'Bug' },
{ value: 'OTHER', label: 'Other', category: 'Other' }];


// ============================================================
// AUTH
// ============================================================



















// ============================================================
// UI HELPERS
// ============================================================





















// ============================================================
// RELEASE MANAGEMENT
// ============================================================


















// ============================================================
// TASK DEPENDENCIES
// ============================================================











// ============================================================
// AUTOMATION RULES
// ============================================================


















// ============================================================
// SPRINT REPORT DATA
// ============================================================

















// ============================================================
// BURNDOWN / BURNUP DATA POINTS
// ============================================================











// ============================================================
// FILTER STATE (Enhanced)
// ============================================================









// ============================================================
// TIME TRACKING
// ============================================================











/**
 * A status as it can appear in a transition record. `CANCELLED` is a real
 * terminal TaskStatus (legacy DONE + resolution CANCELLED issues still map to
 * it for display). The extra custom statuses are Jira-workflow labels that can
 * appear on seeded/demo transition records but are not board columns.
 */






/**
 * One recorded status change of a work item (task / story / epic / ...).
 * Written by the store whenever a status actually changes, and rendered as a
 * record in the issue detail page's Activity → Transitions tab.
 */




















// ============================================================
// CUSTOM FIELDS (issue-level custom details)
// ============================================================

/** Stored value for a custom field: string for most types, array for multi-select, boolean for checkbox. */


/**
 * Admin/PM-defined custom field configuration, scoped to one project.
 * `enabled` is the field's active toggle; `label` is the header shown on the
 * issue (falls back to `name` when unset). `applicableIssueTypes` omitted or
 * empty = applies to every issue type in the project.
 */



















// ============================================================
// SAVED FILTERS
// ============================================================









// ============================================================
// INITIATIVE (above Epic)
// ============================================================
















// ============================================================
// SCENARIO PLANNING
// ============================================================



















// ============================================================
// SPRINT INCOMPLETE TASK CONFIG
// ============================================================







// ============================================================
// AUTOMATION ENGINE
// ============================================================


















// ============================================================
// VELOCITY DATA (Enhanced)
// ============================================================











// ============================================================
// OVERDUE CALCULATION
// ============================================================








// ============================================================
// LIVE TIMER
// ============================================================








// ============================================================
// AUTOMATION LOOP PREVENTION
// ============================================================










// ============================================================
// SPRINT RETROSPECTIVE
// ============================================================


















































export * from './sso';
export * from './chat';