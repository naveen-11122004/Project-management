import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Check,
  Minus,
  Users,
  FolderKanban,
  ListTodo,
  Zap,
  ChevronDown,
  Lock,
  Search,
  X,
  UserCheck } from
'lucide-react';
import { useAppStore } from '../../store/appStore';
import { RoleBadge } from '../../components/common/Badges';
import {
  isAdmin,
  canManageUsers,
  canCreateUsers,
  canCreateProjects,
  canManageProjectSettings,
  canManageProjectMembers,
  canManageProjectRoles,
  canArchiveProjects,
  canViewAllProjects,
  canViewAllTeams,
  canViewAllUsers,
  canViewAllReports,
  canViewAuditLogs,
  canManageOrganization,
  canAccessAnyProject,
  canAssignTasks,
  canManageSprint } from
'../../utils/roleUtils';


const ROLES = ['ADMIN', 'PROJECT_MANAGER', 'MEMBER'];















const ROLE_META =


{
  ADMIN: {
    scope: 'UNRESTRICTED',
    blurb: 'Unrestricted full system, organization, project & work management access',
    tagBg: 'bg-teal-50',
    tagText: 'text-teal-700 border-teal-200',
    borderColor: 'border-[#0d9488]'
  },
  PROJECT_MANAGER: {
    scope: 'PROJECT SCOPED',
    blurb: 'Full control over assigned and open projects, team assignments, and execution',
    tagBg: 'bg-blue-50',
    tagText: 'text-blue-700 border-blue-200',
    borderColor: 'border-blue-500'
  },
  MEMBER: {
    scope: 'ASSIGNED WORK SCOPED',
    blurb: 'Individual contributor access to view projects and execute assigned work',
    tagBg: 'bg-slate-100',
    tagText: 'text-slate-600 border-slate-200',
    borderColor: 'border-slate-400'
  }
};

const GROUPS = [
{
  id: 'system',
  title: 'System Capabilities',
  icon: ShieldCheck,
  note: 'Admin-only system configuration · user management cascades by role hierarchy',
  rows: [
  { id: 'sys-dashboard', label: 'System Dashboard', check: (r) => isAdmin(r) },
  { id: 'sys-users', label: 'User Management', check: canManageUsers },
  { id: 'sys-roles', label: 'Role & Permission Management', check: (r) => isAdmin(r) },
  { id: 'sys-settings', label: 'System Settings & SSO', check: (r) => isAdmin(r) },
  { id: 'sys-org', label: 'Organization Configuration', check: canManageOrganization },
  { id: 'sys-audit', label: 'Organization-wide Activity & Audit Logs', check: canViewAuditLogs }]

},
{
  id: 'organization',
  title: 'Organization Capabilities',
  icon: Users,
  note: 'Visibility across teams, projects and people · Organization settings are restricted to Admin',
  rows: [
  { id: 'org-projects', label: 'View All Projects', check: canViewAllProjects },
  { id: 'org-teams', label: 'View All Teams', check: canViewAllTeams },
  { id: 'org-users', label: 'View All Users', check: canViewAllUsers },
  { id: 'org-settings', label: 'Organization Settings', check: canManageOrganization },
  { id: 'org-open', label: 'Access Any Project', check: canAccessAnyProject },
  { id: 'org-reporting', label: 'Organization-level Reporting', check: canViewAllReports }]

},
{
  id: 'project',
  title: 'Project Governance',
  icon: FolderKanban,
  note: 'Admin & PM create and configure projects · TL manages team members · Member read-only',
  rows: [
  { id: 'prj-view', label: 'View Project', check: () => true },
  { id: 'prj-create', label: 'Create Project', check: canCreateProjects },
  { id: 'prj-edit', label: 'Edit Project & Settings', check: canManageProjectSettings },
  { id: 'prj-archive', label: 'Archive / Restore Project', check: canArchiveProjects },
  { id: 'prj-settings', label: 'Project Settings', check: canManageProjectSettings },
  { id: 'prj-members', label: 'Manage Project Members', check: canManageProjectMembers },
  { id: 'prj-roles', label: 'Manage Project Roles', check: canManageProjectRoles },
  { id: 'prj-work-items', label: 'Project Work Items', check: () => true },
  { id: 'prj-iterations', label: 'Project Iterations & Sprints', check: () => true },
  { id: 'prj-roadmap', label: 'Project Roadmap', check: () => true },
  { id: 'prj-reports', label: 'Project Reports & Velocity', check: () => true },
  { id: 'prj-health', label: 'Project Health & Risks', check: () => true },
  { id: 'prj-activity', label: 'Project Activity & History', check: () => true }]

},
{
  id: 'work',
  title: 'Work Management',
  icon: ListTodo,
  note: 'Task lifecycles, assignments, sprints, dependencies and bug tracking',
  rows: [
  { id: 'wi-create', label: 'Create Work Item', check: () => true },
  { id: 'wi-edit', label: 'Edit Work Item', check: () => true },
  { id: 'wi-delete', label: 'Delete Work Item', check: () => true },
  { id: 'wi-assign', label: 'Assign / Reassign Work', check: canAssignTasks },
  { id: 'wi-priority', label: 'Change Priority', check: () => true },
  { id: 'wi-status', label: 'Change Status', check: () => true },
  { id: 'wi-tags', label: 'Manage Labels / Tags', check: () => true },
  { id: 'wi-deps', label: 'Manage Dependencies', check: () => true },
  { id: 'wi-iterations', label: 'Manage Iterations', check: canManageSprint },
  { id: 'wi-bugs', label: 'Manage Bugs', check: () => true },
  { id: 'wi-queue', label: 'View Work Queue', check: () => true }]

}];


const ADMIN_ACTIONS = [
{ id: 'act-user-create', label: 'Create User', check: canCreateUsers },
{ id: 'act-user-edit', label: 'Edit User', check: canManageUsers },
{ id: 'act-user-status', label: 'Activate / Deactivate User', check: canManageUsers },
{ id: 'act-user-invite', label: 'Invite User', check: canCreateUsers },
{ id: 'act-user-role', label: 'Change User Role', check: canManageUsers },
{ id: 'act-project', label: 'Create / Edit / Archive Project', check: canCreateProjects },
{ id: 'act-teams', label: 'Manage Teams', check: (r) => isAdmin(r) },
{ id: 'act-permissions', label: 'Manage Permissions', check: (r) => isAdmin(r) },
{ id: 'act-audit', label: 'View Audit Logs', check: canViewAuditLogs }];


const MATRIX_ROWS = GROUPS.flatMap((g) => g.rows);

const countGranted = (rows, role) =>
rows.filter((row) => row.check(role)).length;

export const RolesPermissionsPage = () => {
  const { users } = useAppStore();
  const [selectedRole, setSelectedRole] = useState('ADMIN');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openSections, setOpenSections] = useState({
    system: true,
    organization: true,
    project: true,
    work: true,
    actions: true
  });

  const roleCounts = useMemo(() => {
    const counts = { ADMIN: 0, PROJECT_MANAGER: 0, MEMBER: 0 };
    users.forEach((u) => {
      if (counts[u.role] !== undefined) counts[u.role] += 1;
    });
    return counts;
  }, [users]);

  // Assigned users for selected role
  const assignedUsers = useMemo(
    () => users.filter((u) => u.role === selectedRole),
    [users, selectedRole]
  );

  const toggleSection = (id) =>
  setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));

  const activeMeta = ROLE_META[selectedRole];
  const totalGranted = countGranted(MATRIX_ROWS, selectedRole);
  const totalCoveragePct = Math.round(totalGranted / MATRIX_ROWS.length * 100);

  // Filter capability groups
  const filteredGroups = useMemo(() => {
    return GROUPS.map((group) => {
      let rows = group.rows;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        rows = rows.filter((r) => r.label.toLowerCase().includes(q));
      }
      return { ...group, rows };
    }).filter((group) => {
      if (selectedCategory !== 'all' && group.id !== selectedCategory) return false;
      return group.rows.length > 0;
    });
  }, [selectedCategory, searchQuery]);

  // Filter admin actions
  const filteredAdminActions = useMemo(() => {
    if (selectedCategory !== 'all' && selectedCategory !== 'actions') return [];
    if (!searchQuery.trim()) return ADMIN_ACTIONS;
    const q = searchQuery.toLowerCase().trim();
    return ADMIN_ACTIONS.filter((a) => a.label.toLowerCase().includes(q));
  }, [selectedCategory, searchQuery]);

  // Helper for badge label
  const getPermissionBadge = (allowed, role) => {
    if (!allowed) {
      if (role !== 'ADMIN') {
        return (/*#__PURE__*/
          React.createElement("span", { className: "inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded shrink-0" }, /*#__PURE__*/
          React.createElement(Minus, { className: "w-3 h-3 text-slate-400" }), /*#__PURE__*/
          React.createElement("span", null, "Restricted")
          ));

      }
      return (/*#__PURE__*/
        React.createElement("span", { className: "inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded shrink-0" }, /*#__PURE__*/
        React.createElement(Minus, { className: "w-3 h-3 text-slate-400" }), /*#__PURE__*/
        React.createElement("span", null, "Not Available")
        ));

    }

    if (role === 'ADMIN') {
      return (/*#__PURE__*/
        React.createElement("span", { className: "inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0" }, /*#__PURE__*/
        React.createElement(Check, { className: "w-3 h-3 text-emerald-600" }), /*#__PURE__*/
        React.createElement("span", null, "Full Access")
        ));

    }

    if (role === 'PROJECT_MANAGER') {
      return (/*#__PURE__*/
        React.createElement("span", { className: "inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0" }, /*#__PURE__*/
        React.createElement(Check, { className: "w-3 h-3 text-emerald-600" }), /*#__PURE__*/
        React.createElement("span", null, "Project Scoped")
        ));

    }

    return (/*#__PURE__*/
      React.createElement("span", { className: "inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0" }, /*#__PURE__*/
      React.createElement(Check, { className: "w-3 h-3 text-emerald-600" }), /*#__PURE__*/
      React.createElement("span", null, "Assigned Work")
      ));

  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-3.5 animate-fade-in pb-10" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-start justify-between gap-3 flex-wrap pb-1 border-b border-slate-200/80" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("h1", { className: "text-xl font-black text-slate-900 tracking-tight" }, "Roles & Permissions"), /*#__PURE__*/
    React.createElement("span", { className: "px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0d9488]/10 text-[#0d9488] border border-[#0d9488]/20" }, "Role-Based Access Control"

    )
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mt-0.5" }, "Manage access scopes, module capabilities, and user assignments across FlowExec."

    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("div", { className: "hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600" }, /*#__PURE__*/
    React.createElement(Users, { className: "w-3.5 h-3.5 text-slate-400" }), /*#__PURE__*/
    React.createElement("span", null, "Total: ", /*#__PURE__*/
    React.createElement("strong", { className: "text-slate-800" }, users.length), " Users"
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d9488]/10 border border-[#0d9488]/25 text-[#0d9488] text-xs font-bold" }, /*#__PURE__*/
    React.createElement(ShieldCheck, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "ADMIN = Full Access")
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start" }, /*#__PURE__*/


    React.createElement("div", { className: "lg:col-span-4 space-y-3" }, /*#__PURE__*/


    React.createElement("div", { className: "bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2" }, /*#__PURE__*/
    React.createElement("span", null, "System Roles (", ROLES.length, ")"), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#0d9488] font-semibold lowercase" }, "click to inspect")
    ), /*#__PURE__*/

    React.createElement("div", { className: "space-y-1.5" },
    ROLES.map((role) => {
      const isSelected = selectedRole === role;
      const meta = ROLE_META[role];
      const count = roleCounts[role];
      const granted = countGranted(MATRIX_ROWS, role);
      const pct = Math.round(granted / MATRIX_ROWS.length * 100);

      return (/*#__PURE__*/
        React.createElement("button", {
          key: role,
          type: "button",
          onClick: () => setSelectedRole(role),
          className: `w-full text-left p-2.5 rounded-xl border transition-all ${
          isSelected ?
          'border-[#0d9488] ring-2 ring-[#0d9488]/15 bg-gradient-to-r from-[#0d9488]/[0.06] via-white to-white shadow-2xs' :
          'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/70'}` }, /*#__PURE__*/


        React.createElement("div", { className: "flex items-center justify-between gap-2" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
        React.createElement("span", {
          className: `w-2 h-2 rounded-full ${
          isSelected ? 'bg-[#0d9488]' : 'bg-slate-300'}` }

        ), /*#__PURE__*/
        React.createElement(RoleBadge, { role: role })
        ), /*#__PURE__*/
        React.createElement("span", { className: "text-xs font-bold text-slate-800" },
        count, ' ', /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] font-medium text-slate-400" }, "user",
        count !== 1 ? 's' : ''
        )
        )
        ), /*#__PURE__*/

        React.createElement("div", { className: "mt-1.5 flex items-center justify-between gap-2" }, /*#__PURE__*/
        React.createElement("span", {
          className: `text-[9px] font-bold tracking-wider px-1.5 py-0.5 rounded border ${meta.tagBg} ${meta.tagText}` },

        meta.scope
        ), /*#__PURE__*/
        React.createElement("span", { className: "text-[11px] font-mono font-bold text-slate-700" },
        pct, "%"
        )
        ), /*#__PURE__*/

        React.createElement("div", { className: "mt-2 w-full bg-slate-100 rounded-full h-1.5 overflow-hidden" }, /*#__PURE__*/
        React.createElement("div", {
          className: `h-full rounded-full transition-all duration-300 ${
          role === 'ADMIN' ?
          'bg-[#0d9488]' :
          role === 'PROJECT_MANAGER' ?
          'bg-blue-500' :
          'bg-slate-400'}`,

          style: { width: `${pct}%` } }
        )
        )
        ));

    })
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2" }, /*#__PURE__*/
    React.createElement("span", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement(UserCheck, { className: "w-3.5 h-3.5 text-[#0d9488]" }), "Assigned Users (",
    assignedUsers.length, ")"
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-slate-400 capitalize" }, selectedRole.toLowerCase())
    ),

    assignedUsers.length === 0 ? /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-400 py-3 text-center" }, "No users currently assigned to this role.") : /*#__PURE__*/

    React.createElement("div", { className: "space-y-1 max-h-[220px] overflow-y-auto pr-1" },
    assignedUsers.map((user) => {
      const initials = user.name ?
      user.name.
      split(' ').
      map((n) => n[0]).
      slice(0, 2).
      join('').
      toUpperCase() :
      'U';

      return (/*#__PURE__*/
        React.createElement("div", {
          key: user.id,
          className: "flex items-center justify-between p-1.5 rounded-lg hover:bg-slate-50/80 transition-colors text-xs" }, /*#__PURE__*/

        React.createElement("div", { className: "flex items-center gap-2 min-w-0" }, /*#__PURE__*/
        React.createElement("span", { className: "w-6 h-6 rounded-full bg-slate-100 border border-slate-200/80 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0" },
        initials
        ), /*#__PURE__*/
        React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
        React.createElement("p", { className: "font-semibold text-slate-800 text-[11px] truncate leading-tight" },
        user.name
        ), /*#__PURE__*/
        React.createElement("p", { className: "text-[10px] text-slate-400 truncate leading-tight" },
        user.email
        )
        )
        ), /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] font-medium text-slate-400 shrink-0 ml-1" },
        user.jobTitle || user.status || 'Active'
        )
        ));

    })
    )

    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "lg:col-span-8 space-y-3" }, /*#__PURE__*/


    React.createElement("div", { className: "bg-white rounded-xl border border-slate-200/90 shadow-2xs p-3 space-y-2.5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between gap-3 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 min-w-0" }, /*#__PURE__*/
    React.createElement(RoleBadge, { role: selectedRole }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-bold text-slate-800" }, "Capabilities & Access Rules"

    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] font-mono font-bold text-[#0d9488] bg-[#0d9488]/10 px-2 py-0.5 rounded" },
    totalGranted, " / ", MATRIX_ROWS.length, " Granted (", totalCoveragePct, "%)"
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "relative min-w-[200px] flex-1 sm:flex-initial" }, /*#__PURE__*/
    React.createElement(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" }), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: searchQuery,
      onChange: (e) => setSearchQuery(e.target.value),
      placeholder: "Filter 36 capabilities...",
      className: "w-full pl-8 pr-7 py-1 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0d9488]" }
    ),
    searchQuery && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setSearchQuery(''),
      className: "absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" }, /*#__PURE__*/

    React.createElement(X, { className: "w-3.5 h-3.5" })
    )

    )
    ), /*#__PURE__*/


    React.createElement("p", { className: "text-xs text-slate-500 bg-slate-50/80 px-2.5 py-1.5 rounded-lg border border-slate-100 leading-relaxed" }, /*#__PURE__*/
    React.createElement("strong", { className: "text-slate-700" }, activeMeta.scope, ":"), " ", activeMeta.blurb, "."
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-100 text-xs" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setSelectedCategory('all'),
      className: `px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
      selectedCategory === 'all' ?
      'bg-[#0d9488] text-white shadow-2xs' :
      'text-slate-600 bg-slate-100 hover:bg-slate-200'}` },

    "All Modules (",
    MATRIX_ROWS.length, ")"
    ),
    GROUPS.map((g) => {
      const grantedInGroup = countGranted(g.rows, selectedRole);
      const isActive = selectedCategory === g.id;
      return (/*#__PURE__*/
        React.createElement("button", {
          key: g.id,
          type: "button",
          onClick: () => setSelectedCategory(g.id),
          className: `px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors flex items-center gap-1.5 ${
          isActive ?
          'bg-[#0d9488] text-white shadow-2xs font-bold' :
          'text-slate-600 bg-slate-100 hover:bg-slate-200'}` }, /*#__PURE__*/


        React.createElement("span", null, g.title.split(' ')[0]), /*#__PURE__*/
        React.createElement("span", {
          className: `text-[10px] px-1 py-0.2 rounded font-mono ${
          isActive ? 'bg-teal-900/40 text-teal-100' : 'bg-slate-200/80 text-slate-600'}` },


        grantedInGroup, "/", g.rows.length
        )
        ));

    }),
    selectedRole === 'ADMIN' && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setSelectedCategory('actions'),
      className: `px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors flex items-center gap-1.5 ${
      selectedCategory === 'actions' ?
      'bg-[#0d9488] text-white shadow-2xs font-bold' :
      'text-slate-600 bg-slate-100 hover:bg-slate-200'}` }, /*#__PURE__*/


    React.createElement("span", null, "Admin Actions"), /*#__PURE__*/
    React.createElement("span", {
      className: `text-[10px] px-1 py-0.2 rounded font-mono ${
      selectedCategory === 'actions' ?
      'bg-teal-900/40 text-teal-100' :
      'bg-slate-200/80 text-slate-600'}` },


    ADMIN_ACTIONS.length
    )
    )

    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "space-y-3" },
    filteredGroups.map((group) => {
      const Icon = group.icon;
      const isOpen = openSections[group.id] !== false;
      const grantedInGroup = countGranted(group.rows, selectedRole);
      const allGranted = grantedInGroup === group.rows.length;

      return (/*#__PURE__*/
        React.createElement("div", {
          key: group.id,
          className: "bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden" }, /*#__PURE__*/


        React.createElement("div", { className: "px-3.5 py-2.5 bg-slate-50/90 border-b border-slate-200/80 flex items-center justify-between gap-2" }, /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => toggleSection(group.id),
          className: "flex items-center gap-2 text-left flex-1 min-w-0" }, /*#__PURE__*/

        React.createElement("span", { className: "w-5 h-5 rounded-md bg-[#0d9488]/10 text-[#0d9488] flex items-center justify-center shrink-0" }, /*#__PURE__*/
        React.createElement(Icon, { className: "w-3.5 h-3.5" })
        ), /*#__PURE__*/
        React.createElement("span", { className: "text-xs font-bold text-slate-800 truncate" },
        group.title
        ), /*#__PURE__*/
        React.createElement("span", {
          className: `text-[10px] font-bold px-1.5 py-0.2 rounded font-mono border ${
          allGranted ?
          'bg-emerald-50 text-emerald-700 border-emerald-200' :
          grantedInGroup > 0 ?
          'bg-amber-50 text-amber-700 border-amber-200' :
          'bg-slate-100 text-slate-500 border-slate-200'}` },


        grantedInGroup, " of ", group.rows.length, " Granted"
        )
        ), /*#__PURE__*/

        React.createElement("div", { className: "flex items-center gap-2 shrink-0" }, /*#__PURE__*/
        React.createElement("span", { className: "hidden sm:inline text-[10px] text-slate-400 truncate max-w-[220px]" },
        group.note
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => toggleSection(group.id),
          className: "p-1 text-slate-400 hover:text-slate-600 rounded",
          "aria-label": "Toggle section" }, /*#__PURE__*/

        React.createElement(ChevronDown, {
          className: `w-3.5 h-3.5 transition-transform duration-200 ${
          isOpen ? 'rotate-180' : ''}` }

        )
        )
        )
        ),


        isOpen && /*#__PURE__*/
        React.createElement("div", { className: "p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs" },
        group.rows.map((row) => {
          const allowed = row.check(selectedRole);
          return (/*#__PURE__*/
            React.createElement("div", {
              key: row.id,
              className: `p-2 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
              allowed ?
              'bg-white border-slate-100 hover:border-slate-200' :
              'bg-slate-50/50 border-slate-100/80 opacity-75'}` }, /*#__PURE__*/


            React.createElement("span", {
              className: `font-medium truncate ${
              allowed ? 'text-slate-800' : 'text-slate-500'}` },


            row.label
            ),
            getPermissionBadge(allowed, selectedRole)
            ));

        })
        )

        ));

    }),


    (selectedRole === 'ADMIN' || selectedCategory === 'actions') &&
    filteredAdminActions.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden" }, /*#__PURE__*/
    React.createElement("div", { className: "px-3.5 py-2.5 bg-slate-50/90 border-b border-slate-200/80 flex items-center justify-between gap-2" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => toggleSection('actions'),
      className: "flex items-center gap-2 text-left flex-1 min-w-0" }, /*#__PURE__*/

    React.createElement("span", { className: "w-5 h-5 rounded-md bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0" }, /*#__PURE__*/
    React.createElement(Zap, { className: "w-3.5 h-3.5" })
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-bold text-slate-800" }, "Admin Actions"), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold px-1.5 py-0.2 rounded font-mono bg-emerald-50 text-emerald-700 border border-emerald-200" },
    filteredAdminActions.length, " Operations"
    )
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => toggleSection('actions'),
      className: "p-1 text-slate-400 hover:text-slate-600 rounded",
      "aria-label": "Toggle admin actions" }, /*#__PURE__*/

    React.createElement(ChevronDown, {
      className: `w-3.5 h-3.5 transition-transform duration-200 ${
      openSections.actions !== false ? 'rotate-180' : ''}` }

    )
    )
    ),

    openSections.actions !== false && /*#__PURE__*/
    React.createElement("div", { className: "p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs" },
    filteredAdminActions.map((action) => {
      const allowed = action.check(selectedRole);
      return (/*#__PURE__*/
        React.createElement("div", {
          key: action.id,
          className: `p-2 rounded-lg border flex items-center justify-between gap-2 ${
          allowed ?
          'bg-white border-slate-100 hover:border-slate-200' :
          'bg-slate-50/50 border-slate-100/80 opacity-75'}` }, /*#__PURE__*/


        React.createElement("span", {
          className: `font-medium truncate ${
          allowed ? 'text-slate-800' : 'text-slate-500'}` },


        action.label
        ),
        getPermissionBadge(allowed, selectedRole)
        ));

    })
    )

    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3 flex-wrap text-[11px] text-slate-500" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 text-slate-600 font-medium" }, /*#__PURE__*/
    React.createElement(Lock, { className: "w-3.5 h-3.5 text-[#0d9488]" }), /*#__PURE__*/
    React.createElement("span", null, "Admin bypasses project membership & work restrictions everywhere.")
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3 text-[10px]" }, /*#__PURE__*/
    React.createElement("span", { className: "flex items-center gap-1 font-semibold text-emerald-700" }, /*#__PURE__*/
    React.createElement(Check, { className: "w-3 h-3 text-emerald-600" }), " Allowed in Scope"
    ), /*#__PURE__*/
    React.createElement("span", { className: "flex items-center gap-1 font-semibold text-slate-400" }, /*#__PURE__*/
    React.createElement(Minus, { className: "w-3 h-3 text-slate-400" }), " Restricted"
    )
    )
    )

    )

    )
    ));

};