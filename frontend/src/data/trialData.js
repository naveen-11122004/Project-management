


























export const TRIAL_STATS = {
  daysTotal: 7,
  daysLeft: 7,
  startedOn: 'Nov 23, 2026',
  expiresOn: 'Nov 30, 2026',
  projectsAllowed: 2,
  projectsUsed: 0,
  totalTasks: 0,
  completedTasks: 0,
  inProgressTasks: 0,
  todoTasks: 0,
  blockedTasks: 0
};

export const TRIAL_STATUS_BREAKDOWN = [];

export const TRIAL_TREND_DATA = [];

export const TRIAL_WORK_ITEMS = [];











export const TRIAL_VS_PRO_FEATURES = [
{ name: 'Projects', category: 'core', icon: 'folder', trial: 'Up to 2 Projects', pro: 'Unlimited', isUnlockedInTrial: true },
{ name: 'Tasks & Bugs', category: 'core', icon: 'edit', trial: 'Basic', pro: 'Unlimited', isUnlockedInTrial: true },
{ name: 'Iterations & Sprints', category: 'agile', icon: 'git-branch', trial: '1 Sprint', pro: 'Multi-Sprint', isUnlockedInTrial: true },
{ name: 'Reports & Velocity', category: 'agile', icon: 'bar-chart', trial: '7-Day', pro: 'Full Velocity', isUnlockedInTrial: true },
{ name: 'Kanban Board', category: 'agile', icon: 'layout', trial: 'Standard', pro: 'Custom WIP', isUnlockedInTrial: true },
{ name: 'Multiple Workspaces', category: 'core', icon: 'folder-plus', trial: false, pro: 'Included', isUnlockedInTrial: false },
{ name: 'Custom Fields', category: 'enterprise', icon: 'settings', trial: false, pro: 'Unlimited', isUnlockedInTrial: false },
{ name: 'User Roles (Admin, PM)', category: 'enterprise', icon: 'users', trial: false, pro: 'Full Access', isUnlockedInTrial: false },
{ name: 'Roadmap & Timeline', category: 'agile', icon: 'calendar', trial: false, pro: 'Included', isUnlockedInTrial: false },
{ name: 'Project Health & Score', category: 'agile', icon: 'sparkles', trial: false, pro: 'Real-time', isUnlockedInTrial: false },
{ name: 'Roles & Permissions', category: 'enterprise', icon: 'shield', trial: false, pro: 'Granular', isUnlockedInTrial: false },
{ name: 'Webhooks & Pipelines', category: 'enterprise', icon: 'plug', trial: false, pro: 'Included', isUnlockedInTrial: false }];


export const TRIAL_FEATURE_ACCESS = [
{ name: 'View projects and tasks', allowed: true, icon: 'folder' },
{ name: 'Create and edit tasks', allowed: true, icon: 'edit' },
{ name: 'Use Iterations & Sprints', allowed: true, icon: 'git-branch' },
{ name: 'Basic reports', allowed: true, icon: 'bar-chart' },
{ name: 'Create multiple projects', allowed: false, icon: 'folder-plus' },
{ name: 'Custom fields & screens', allowed: false, icon: 'settings' },
{ name: 'Advanced reports & CFD', allowed: false, icon: 'file-text' },
{ name: 'Team management & Roles', allowed: false, icon: 'users' },
{ name: 'Cross-project roadmaps', allowed: false, icon: 'calendar' },
{ name: 'Roles & permissions (RBAC)', allowed: false, icon: 'shield' },
{ name: 'CI/CD Webhooks & Pipelines', allowed: false, icon: 'plug' }];