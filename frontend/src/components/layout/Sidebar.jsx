import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, FolderKanban,
  ListTodo, Bell, Settings,
  Inbox, GitBranch,
  Bug, History, UsersRound, Layers, CheckSquare,
  PanelLeftClose, PanelLeftOpen, HeartPulse, Flag, X, ShieldCheck, SlidersHorizontal,
  Target, Milestone, HelpCircle, Crown, Clock, ArrowUpRight, UserCog, UserCheck, LogOut, CalendarRange } from
'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { usePlanStore } from '../../store/planStore';
import { useOrganizationBranding } from '../../store/adminSettingsStore';
import { useTrialStore } from '../../store/trialStore';
import { UpgradeModal } from '../trial/UpgradeModal';
import { toast } from 'sonner';

import { getRoleLabel, getDashboardPath } from '../../utils/roleUtils';
import { Avatar } from '../common/Avatar';
import { RoleBadge } from '../common/Badges';
import {
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_ICON_ONLY_BELOW,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH } from
'./sidebarWidth';








const getProNavItems = (role, unreadCount, flaggedCount) => {
  const shared = [
  { label: 'Flagged Tasks', path: '/flagged-tasks', icon: Flag, badge: flaggedCount },
  { label: 'Notifications', path: '/notifications', icon: Bell, badge: unreadCount },
  { label: 'My Todo', path: '/my-todo', icon: CheckSquare },
  { label: 'Settings', path: '/settings', icon: Settings }];


  switch (role) {
    case 'ADMIN':
      return [
      { label: 'Dashboard', path: '/admin', icon: LayoutDashboard },
      { label: 'Users', path: '/admin/users', icon: UserCog },
      { label: 'Access Requests', path: '/admin/access-requests', icon: UserCheck },
      { label: 'Roles & Permissions', path: '/admin/roles', icon: ShieldCheck },
      { label: 'Admin Settings', path: '/admin/settings', icon: SlidersHorizontal },
      { label: 'Program Increments', path: '/admin/pis', icon: CalendarRange },
      { label: 'Projects', path: '/admin/projects', icon: FolderKanban },
      { label: 'Teams', path: '/tl/team', icon: Users },
      { label: 'Work Queue', path: '/tl/tasks', icon: Inbox },
      { label: 'Bugs', path: '/tl/bugs', icon: Bug },
      { label: 'Health & Risks', path: '/pm/project-health', icon: HeartPulse },
      { label: 'Initiatives', path: '/pm/initiatives', icon: Target },
      { label: 'Roadmap', path: '/pm/roadmap', icon: Milestone },
      { label: 'Activity', path: '/admin/activity', icon: History },
      ...shared];

    case 'PROJECT_MANAGER':
      return [
      { label: 'Dashboard', path: '/pm', icon: LayoutDashboard },
      { label: 'Users', path: '/admin/users', icon: UserCog },
      { label: 'Access Requests', path: '/access-requests', icon: UserCheck },
      { label: 'My Projects', path: '/pm/projects', icon: FolderKanban },
      { label: 'Teams', path: '/tl/team', icon: Users },
      { label: 'Work Queue', path: '/tl/tasks', icon: Inbox },
      { label: 'Bugs', path: '/tl/bugs', icon: Bug },
      { label: 'Health & Risks', path: '/pm/project-health', icon: HeartPulse },
      { label: 'Initiatives', path: '/pm/initiatives', icon: Target },
      { label: 'Roadmap', path: '/pm/roadmap', icon: Milestone },
      { label: 'Activity', path: '/pm/activity', icon: History },
      ...shared];

    case 'MEMBER':
    default:
      return [
      { label: 'Dashboard', path: '/member', icon: LayoutDashboard },
      { label: 'Access Requests', path: '/access-requests', icon: UserCheck },
      { label: 'My Projects', path: '/member/projects', icon: FolderKanban },
      { label: 'My Tasks', path: '/member/tasks', icon: CheckSquare },
      { label: 'Work Queue', path: '/tl/tasks', icon: Inbox },
      { label: 'Bugs', path: '/member/bugs', icon: Bug },
      { label: 'Activity', path: '/member/activity', icon: History },
      ...shared];

  }
};









export const Sidebar = ({
  width = SIDEBAR_DEFAULT_WIDTH,
  resizing = false,
  onToggleCollapse,
  onResizeStart,
  onClose
}) => {
  const { currentUser, token } = useAuthStore();
  const { workspace, getStats } = useTrialStore();
  const trialStats = useMemo(() => {
    try {
      if (getStats) return getStats();
    } catch {}
    return { daysTotal: 7, daysLeft: 7, expiresOn: 'Nov 10, 2026' };
  }, [workspace, getStats]);
  const { currentPlan } = usePlanStore();
  const { notifications, projects, tasks, fetchNotifications } = useAppStore();
  const branding = useOrganizationBranding();
  const location = useLocation();
  const navigate = useNavigate();
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  useEffect(() => {
    if (fetchNotifications) {
      fetchNotifications(token);
      const timer = setInterval(() => {
        fetchNotifications(token);
      }, 5000);
      return () => clearInterval(timer);
    }
  }, [fetchNotifications, token]);

  if (!currentUser) return null;

  const currentProject = useMemo(() => {
    const clean = location.pathname.replace(/^\/+|\/+$/g, '');
    const segments = clean.split('/');
    for (const seg of segments) {
      const decoded = decodeURIComponent(seg).toLowerCase();
      const match = (projects || []).find(
        (p) =>
          (p.key && p.key.toLowerCase() === decoded) ||
          (p.id && p.id.toLowerCase() === decoded)
      );
      if (match) return match;
    }
    return null;
  }, [location.pathname, projects]);

  const isProjectActive = useCallback((item) => {
    const isProjectsNav =
      item.label === 'Projects' ||
      item.label === 'My Projects' ||
      item.path.endsWith('/projects');
    if (!isProjectsNav) return false;

    const clean = location.pathname.replace(/^\/+|\/+$/g, '');
    const segments = clean.split('/');

    // If on a dedicated standalone page (access-requests, users, settings, etc.) - never project active
    const nonProjectKeywords = [
      'access-requests',
      'pis',
      'users',
      'roles',
      'settings',
      'bugs',
      'activity',
      'notifications',
      'my-todo',
      'flagged-tasks',
      'team',
      'tasks',
      'roadmap',
      'initiatives',
      'project-health',
    ];

    if (segments.some((seg) => nonProjectKeywords.includes(seg))) {
      return false;
    }

    if (segments.includes('projects') || location.pathname.startsWith(item.path)) return true;

    if (currentProject) return true;

    const [prefix, second] = segments;
    if (!second) return false;

    if (prefix === 'agile') return true;

    return false;
  }, [currentProject, location.pathname]);

  const iconOnly = width <= SIDEBAR_ICON_ONLY_BELOW;

  const unreadCount = notifications.filter(
    (n) => (n.userId === currentUser?.id || (currentUser?.role === 'ADMIN' && (n.userId === 'admin' || n.type === 'MEMBER_LOGIN' || n.type === 'USER_REGISTRATION'))) && !n.read
  ).length;
  const flaggedCount = tasks.filter((t) => t.isFlagged).length;

  const proNavItems = getProNavItems(currentUser.role, unreadCount, flaggedCount);

  const trialNavItems = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Projects', path: '/projects', icon: FolderKanban },
  { label: 'My Tasks', path: '/tasks', icon: CheckSquare },
  { label: 'Iterations', path: '/iterations', icon: GitBranch },
  { label: 'Reports', path: '/reports', icon: History }];


  return (/*#__PURE__*/
    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement("aside", {
      className: `flex flex-col h-full relative flex-shrink-0 bg-white border-r border-slate-200/90 text-slate-700 select-none ${
      resizing ? 'transition-none' : 'transition-[width] duration-300 ease-in-out'}`,

      style: { width: `${width}px` } }, /*#__PURE__*/


    React.createElement("div", { className: `flex-shrink-0 ${iconOnly ? 'px-1.5 py-1.5' : 'px-2.5 pt-1.5 pb-2'}` },
    !iconOnly ? /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-slate-50/90 border border-slate-200/80 hover:border-teal-200 transition-colors" }, /*#__PURE__*/
    React.createElement("div", {
      className: "flex items-center gap-2.5 min-w-0 cursor-pointer group flex-1",
      onClick: () => navigate(currentPlan === 'TRIAL' ? '/dashboard' : getDashboardPath(currentUser.role)) }, /*#__PURE__*/

    React.createElement("img", {
      src: "/limber-lithe-mark.png",
      alt: "Limber Lithe",
      className: "w-8 h-8 rounded-xl object-contain flex-shrink-0 group-hover:scale-105 transition-transform"
    }), /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-extrabold text-slate-900 tracking-tight font-display truncate" }, "Limber Lithe"

    ),
    currentPlan === 'PRO' && /*#__PURE__*/
    React.createElement("span", { className: "px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[9px] font-black uppercase tracking-wider" }, "PRO"

    )

    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-slate-500 font-bold truncate block" },
    currentPlan === 'TRIAL' ? 'Workspace' : getRoleLabel(currentUser.role)
    )
    )
    ),

    onToggleCollapse && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onToggleCollapse,
      className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer flex-shrink-0",
      title: "Collapse sidebar" }, /*#__PURE__*/

    React.createElement(PanelLeftClose, { className: "w-4 h-4" })
    ),


    onClose && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClose,
      className: "p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer flex-shrink-0 lg:hidden",
      title: "Close menu" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )

    ) : /*#__PURE__*/

    React.createElement("div", { className: "flex flex-col items-center py-0.5 gap-1.5" }, /*#__PURE__*/
    React.createElement("img", {
      src: "/limber-lithe-mark.png",
      alt: "Limber Lithe",
      title: "Limber Lithe",
      className: "w-8 h-8 rounded-lg object-contain cursor-pointer hover:scale-105 transition-transform",
      onClick: () => navigate(currentPlan === 'TRIAL' ? '/dashboard' : getDashboardPath(currentUser.role))
    }),

    onToggleCollapse && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onToggleCollapse,
      className: "w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer",
      title: "Expand sidebar" }, /*#__PURE__*/

    React.createElement(PanelLeftOpen, { className: "w-3.5 h-3.5" })
    )

    )

    ), /*#__PURE__*/


    React.createElement("div", { className: `flex-1 overflow-y-auto no-scrollbar py-2 space-y-3 ${iconOnly ? 'px-1' : 'px-3'}` },
    currentPlan === 'TRIAL' ? /*#__PURE__*/
    /* ── FREE TRIAL NAVIGATION ── */
    React.createElement("div", { className: "space-y-4" }, /*#__PURE__*/
    React.createElement("nav", { className: "space-y-1" },
    trialNavItems.map((item) => {
      const Icon = item.icon;
      const isDashboard = item.path === '/dashboard';
      const isProjectsNav = item.label === 'Projects' || item.label === 'My Projects' || item.path.endsWith('/projects');
      const isActive = isDashboard ?
      location.pathname === '/' || location.pathname === '/dashboard' :
      isProjectsNav ?
      isProjectActive(item) :
      location.pathname.startsWith(item.path);

      return (/*#__PURE__*/
        React.createElement(NavLink, {
          key: item.path,
          to: item.path,
          onClick: onClose,
          title: isProjectsNav && currentProject ? `${item.label} (${currentProject.name})` : item.label,
          className: `relative flex items-center transition-all duration-150 ${
          iconOnly ?
          `justify-center w-8 h-8 mx-auto rounded-lg ${
          isActive ?
          'bg-teal-50 text-teal-700 border border-teal-300 font-bold shadow-2xs' :
          'text-slate-500 hover:bg-slate-100 hover:text-slate-900'}` :
          `gap-3 px-3.5 py-2.5 rounded-xl text-xs ${
          isActive ?
          'bg-teal-50/90 text-teal-950 font-bold border-l-4 border-l-teal-700 border-y border-r border-teal-200/90 shadow-2xs' :
          'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent font-semibold'}`}` },

        React.createElement(Icon, { className: `w-4 h-4 flex-shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}` }),
        !iconOnly && React.createElement("span", { className: "truncate" }, item.label),
        !iconOnly && isProjectsNav && currentProject && /*#__PURE__*/
        React.createElement("span", {
          className: `ml-auto flex-shrink-0 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
            isActive ? 'bg-teal-100 text-teal-800 border border-teal-300 shadow-2xs' : 'bg-slate-100 text-slate-700'
          }`,
          title: `Current Project: ${currentProject.name}`
        }, currentProject.key || 'Active')
        ));

    })
    ), /*#__PURE__*/


    React.createElement("div", { className: "space-y-1 pt-3 border-t border-slate-100" },
    !iconOnly && /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-extrabold uppercase tracking-widest text-slate-400 px-3 py-1" }, "Resources"

    ), /*#__PURE__*/

    React.createElement(NavLink, {
      to: "/help",
      onClick: onClose,
      title: "Help & Support",
      className: `relative flex items-center transition-all duration-150 ${
        iconOnly ?
        'justify-center w-8 h-8 mx-auto rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900' :
        'gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-xs text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent'
      }` }, /*#__PURE__*/

    React.createElement(HelpCircle, { className: "w-4 h-4 text-slate-400 shrink-0" }),
    !iconOnly && /*#__PURE__*/React.createElement("span", null, "Help & Support")
    )
    )
    ) : /*#__PURE__*/

    /* ── PRO PACK NAVIGATION ── */
    React.createElement("nav", { className: "space-y-1" },
    !iconOnly && /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-extrabold uppercase tracking-widest text-slate-400 px-3 py-1.5 mb-1" }, "Pro Workspace"

    ),

    proNavItems.map((item) => {
      const Icon = item.icon;
      const isProjectsNav = item.label === 'Projects' || item.label === 'My Projects' || item.path.endsWith('/projects');
      const isActive = isProjectsNav ?
      isProjectActive(item) :
      item.path === '/admin' || item.path === '/pm' || item.path === '/tl' || item.path === '/member' ?
      location.pathname === item.path :
      location.pathname.startsWith(item.path);

      return (/*#__PURE__*/
        React.createElement(NavLink, {
          key: item.path,
          to: item.path,
          onClick: onClose,
          title: isProjectsNav && currentProject ? `${item.label} (${currentProject.name})` : item.label,
          className: `relative flex items-center transition-all duration-150 ${
          iconOnly ?
          `justify-center w-8 h-8 mx-auto rounded-lg ${
          isActive ?
          'bg-teal-50 text-teal-700 border border-teal-300 font-bold shadow-2xs' :
          'text-slate-500 hover:bg-slate-100 hover:text-slate-900'}` :

          `${isActive ? 'nav-item-active' : 'nav-item'}`}` }, /*#__PURE__*/


        React.createElement(Icon, { className: `w-4 h-4 flex-shrink-0 ${isActive ? 'text-teal-700 font-bold' : 'text-slate-400'}` }),

        /* Notification / Flag Badge on Icon in collapsed mode */
        iconOnly && item.badge !== undefined && item.badge > 0 && React.createElement("span", {
          className: "absolute -top-1 -right-1 min-w-[15px] h-3.5 px-0.5 rounded-full bg-teal-600 text-white text-[8.5px] font-bold flex items-center justify-center border border-white shadow-xs pointer-events-none"
        }, item.badge > 9 ? '9+' : item.badge),

        !iconOnly && /*#__PURE__*/
        React.createElement(React.Fragment, null, /*#__PURE__*/
        React.createElement("span", { className: "flex-1 truncate text-xs font-semibold ml-2.5" }, item.label),
        item.badge !== undefined && item.badge > 0 && /*#__PURE__*/
        React.createElement("span", { className: `ml-auto flex-shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold ${
          isActive ? 'bg-teal-600 text-white' : 'bg-teal-50 text-teal-700 border border-teal-200'}` },

        item.badge > 9 ? '9+' : item.badge
        ),
        isProjectsNav && currentProject && /*#__PURE__*/
        React.createElement("span", {
          className: `ml-auto flex-shrink-0 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
            isActive ? 'bg-teal-100 text-teal-800 border border-teal-300 shadow-2xs' : 'bg-slate-100 text-slate-700'
          }`,
          title: `Current Project: ${currentProject.name}`
        }, currentProject.key || 'Active')

        )

        ));

    })
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: `p-3 border-t border-slate-200/80 flex-shrink-0 space-y-2.5 ${iconOnly ? 'p-2 space-y-2' : 'p-3'}` },
    /* Free Trial Countdown Capsule (when on trial) */
    currentPlan === 'TRIAL' && (
    !iconOnly ? /*#__PURE__*/
    React.createElement("div", { className: "bg-gradient-to-br from-teal-50/90 via-emerald-50/40 to-teal-50/20 border border-teal-200/80 rounded-2xl p-3.5 space-y-2.5 shadow-2xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between text-xs font-extrabold text-slate-900" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement(Clock, { className: "w-4 h-4 text-teal-600" }), /*#__PURE__*/
    React.createElement("span", null, trialStats.daysTotal, "-Day Trial")
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-extrabold text-teal-800 bg-teal-100/90 border border-teal-200/70 px-2 py-0.5 rounded-full" },
    trialStats.daysLeft, " days left"
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "w-full h-1.5 bg-teal-100/80 rounded-full overflow-hidden" }, /*#__PURE__*/
    React.createElement("div", {
      className: "h-full bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full transition-all",
      style: { width: `${Math.round((trialStats.daysTotal - trialStats.daysLeft) / trialStats.daysTotal * 100)}%` } }
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-semibold text-slate-500" }, "Expires on ", trialStats.expiresOn), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setUpgradeModalOpen(true),
      className: "w-full py-2 px-3 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs hover:shadow-md" }, /*#__PURE__*/

    React.createElement("span", null, "Upgrade Plan"), /*#__PURE__*/
    React.createElement(ArrowUpRight, { className: "w-3.5 h-3.5" })
    )
    ) : /*#__PURE__*/

    React.createElement("button", {
      onClick: () => setUpgradeModalOpen(true),
      className: "w-10 h-10 mx-auto rounded-xl bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-600 hover:text-white flex items-center justify-center transition-colors cursor-pointer",
      title: "Upgrade Plan" }, /*#__PURE__*/

    React.createElement(Crown, { className: "w-5 h-5" })
    )),


    /* User Status & Logout (available in Free Trial and Pro Pack) */
    !iconOnly ? /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-2xl bg-slate-50 border border-slate-200/80 group" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-2" }, /*#__PURE__*/
    React.createElement(Avatar, { name: currentUser.name, color: currentUser.avatarColor, size: "sm", className: "w-8 h-8 rounded-lg shadow-xs" }), /*#__PURE__*/
    React.createElement("div", { className: "min-w-0 flex-1 cursor-pointer", onClick: () => navigate('/settings'), title: "Go to Settings" }, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-extrabold text-slate-900 truncate hover:text-[#0d9488] transition-colors" }, currentUser.name), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-teal-700 font-bold truncate" }, currentPlan === 'TRIAL' ? "Free Trial Plan" : "Pro Enterprise Plan")
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: (e) => {
        e.stopPropagation();
        setShowLogoutModal(true);
      },
      className: "p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer flex-shrink-0",
      title: "Log out of FlowExec"
    },
      React.createElement(LogOut, { className: "w-4 h-4" })
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between gap-2 text-[10px] text-slate-500 mt-2 pt-2 border-t border-slate-200/60 font-semibold" }, /*#__PURE__*/
    React.createElement("span", { className: "truncate" }, `${projects.filter((p) => !p.isArchived).length} ${projects.filter((p) => !p.isArchived).length === 1 ? 'Project' : 'Projects'}`), /*#__PURE__*/
    React.createElement("span", { className: "truncate flex-shrink-0 text-teal-700 font-extrabold" }, `${tasks.length} ${tasks.length === 1 ? 'Task' : 'Tasks'}`)
    )
    ) : /*#__PURE__*/

    React.createElement("div", {
      className: "relative flex flex-col items-center"
    },
    React.createElement("button", {
      type: "button",
      onClick: () => setUserMenuOpen(!userMenuOpen),
      className: "p-0.5 rounded-lg hover:ring-2 hover:ring-teal-500/50 transition-all cursor-pointer",
      title: `${currentUser.name} (${getRoleLabel(currentUser.role)}) · Click for options`
    },
    React.createElement(Avatar, { name: currentUser.name, color: currentUser.avatarColor, size: "xs", className: "w-7 h-7 rounded-md shadow-2xs" })
    ),
    userMenuOpen && React.createElement(React.Fragment, null,
      React.createElement("div", {
        className: "fixed inset-0 z-40",
        onClick: () => setUserMenuOpen(false)
      }),
      React.createElement("div", {
        className: "absolute left-full bottom-0 ml-2 w-52 bg-white rounded-xl shadow-xl border border-slate-200 p-2 z-50 animate-scale-in text-left"
      },
        React.createElement("div", { className: "px-2.5 py-1.5 border-b border-slate-100 mb-1" },
          React.createElement("div", { className: "text-xs font-bold text-slate-900 truncate" }, currentUser.name),
          React.createElement("div", { className: "text-[10px] text-slate-500 truncate" }, currentUser.email)
        ),
        React.createElement("button", {
          type: "button",
          onClick: () => { setUserMenuOpen(false); navigate('/settings'); },
          className: "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer text-left"
        },
          React.createElement(Settings, { className: "w-3.5 h-3.5 text-slate-500" }),
          React.createElement("span", null, "Account Settings")
        ),
        React.createElement("button", {
          type: "button",
          onClick: () => { setUserMenuOpen(false); setShowLogoutModal(true); },
          className: "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left mt-0.5"
        },
          React.createElement(LogOut, { className: "w-3.5 h-3.5 text-rose-600" }),
          React.createElement("span", null, "Log Out")
        )
      )
    )
    )


    ),


    onResizeStart && /*#__PURE__*/
    React.createElement("div", {
      role: "separator",
      "aria-orientation": "vertical",
      "aria-label": "Resize sidebar",
      "aria-valuemin": SIDEBAR_MIN_WIDTH,
      "aria-valuemax": SIDEBAR_MAX_WIDTH,
      "aria-valuenow": width,
      title: "Drag to resize sidebar",
      tabIndex: 0,
      onPointerDown: onResizeStart,
      className: `hidden lg:block absolute inset-y-0 right-0 w-2 z-40 cursor-col-resize rounded-r-sm transition-colors ${
      resizing ?
      'opacity-100 bg-teal-500/70' :
      'opacity-0 bg-transparent hover:opacity-100 hover:bg-teal-500/50 focus-visible:opacity-100 focus-visible:bg-teal-500/50 focus:outline-none'}` }

    )

    ), /*#__PURE__*/

    React.createElement(UpgradeModal, {
      isOpen: upgradeModalOpen,
      onClose: () => setUpgradeModalOpen(false) }
    ),

    React.createElement(LogoutConfirmModal, {
      isOpen: showLogoutModal,
      onClose: () => setShowLogoutModal(false)
    })
    ));

};

/* ---------- Logout Confirmation Modal ---------- */

const LogoutConfirmModal = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { currentUser, logout } = useAuthStore();
  const [loggingOut, setLoggingOut] = useState(false);

  if (!isOpen || !currentUser) return null;

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } catch {}
    setLoggingOut(false);
    onClose();
    toast.success('You have been logged out successfully.');
    window.location.href = '/login';
  };

  return createPortal(
    React.createElement("div", { className: "fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in" }, /*#__PURE__*/
      React.createElement("div", {
        className: "fixed inset-0",
        onClick: loggingOut ? undefined : onClose,
        "aria-hidden": "true"
      }), /*#__PURE__*/
      React.createElement("div", { className: "relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-5 animate-scale-in z-10" }, /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: onClose,
          disabled: loggingOut,
          className: "absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-50 cursor-pointer",
          title: "Close"
        }, /*#__PURE__*/
          React.createElement(X, { className: "w-4 h-4" })
        ), /*#__PURE__*/

        React.createElement("div", { className: "flex items-start gap-4" }, /*#__PURE__*/
          React.createElement("div", { className: "w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0 shadow-2xs" }, /*#__PURE__*/
            React.createElement(LogOut, { className: "w-6 h-6" })
          ), /*#__PURE__*/
          React.createElement("div", { className: "flex-1 min-w-0 pr-6" }, /*#__PURE__*/
            React.createElement("h3", { className: "text-lg font-bold text-slate-900" }, "Log out of FlowExec?"), /*#__PURE__*/
            React.createElement("p", { className: "text-xs text-slate-500 mt-1 leading-relaxed" },
              "Are you sure you want to end your current session? You will need to sign in again to access your projects and workspaces."
            )
          )
        ), /*#__PURE__*/

        React.createElement("div", { className: "p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-3" }, /*#__PURE__*/
          React.createElement(Avatar, { name: currentUser.name, color: currentUser.avatarColor, size: "md", className: "w-10 h-10 shadow-xs" }), /*#__PURE__*/
          React.createElement("div", { className: "min-w-0 flex-1" }, /*#__PURE__*/
            React.createElement("div", { className: "text-sm font-bold text-slate-900 truncate" }, currentUser.name), /*#__PURE__*/
            React.createElement("div", { className: "text-xs text-slate-500 truncate" }, currentUser.email)
          ), /*#__PURE__*/
          React.createElement(RoleBadge, { role: currentUser.role })
        ), /*#__PURE__*/

        React.createElement("div", { className: "flex items-center justify-end gap-3 pt-2 border-t border-slate-100" }, /*#__PURE__*/
          React.createElement("button", {
            type: "button",
            onClick: onClose,
            disabled: loggingOut,
            className: "px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
          }, "Cancel"), /*#__PURE__*/
          React.createElement("button", {
            type: "button",
            onClick: handleConfirmLogout,
            disabled: loggingOut,
            className: "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 transition-all shadow-xs hover:shadow-md cursor-pointer disabled:opacity-60"
          },
            loggingOut ? [/*#__PURE__*/
              React.createElement("div", { key: "sp", className: "w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" }), /*#__PURE__*/
              React.createElement("span", { key: "tx" }, "Signing out...")
            ] : [/*#__PURE__*/
              React.createElement(LogOut, { key: "ic", className: "w-3.5 h-3.5" }), /*#__PURE__*/
              React.createElement("span", { key: "tx" }, "Yes, Sign Out")
            ]
          )
        )
      )
    ),
    document.body
  );
};
