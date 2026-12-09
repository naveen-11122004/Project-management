import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Search, Bell, ChevronDown, LogOut, Settings, User, Menu, X,
  Grid, LayoutDashboard, CalendarRange, FolderKanban, CheckSquare,
  UsersRound, Bug, Activity, ListTodo, Plus, Sparkles, Crown,
  ExternalLink, ShieldCheck, Check, Layers, Command, ClipboardList, Flag,
  UserCog, History, Users } from
'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { useOrganizationBranding } from '../../store/adminSettingsStore';
import { usePlanStore } from '../../store/planStore';
import { PlanToggle } from './PlanToggle';
import { UpgradeModal } from '../trial/UpgradeModal';
import { Avatar } from '../common/Avatar';
import { getRoleLabel, getDashboardPath } from '../../utils/roleUtils';
import { formatTimeAgo } from '../../utils/dateUtils';
import { getProjectUrl } from '../../utils/idUtils';
import { issuePath } from '../../utils/issueUrl';
import { demoCredentials } from '../../data/mockData';
import { toast } from 'sonner';






export const Topbar = ({ onMenuToggle, sidebarOpen }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, logout, login, token } = useAuthStore();
  const { notifications, markNotificationRead, markAllNotificationsRead, fetchNotifications, users, projects, tasks } = useAppStore();
  const branding = useOrganizationBranding();

  const [showNotifs, setShowNotifs] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showAppLauncher, setShowAppLauncher] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const { currentPlan } = usePlanStore();

  const userDisplayName = currentUser?.name === 'Trial Explorer' ? 'Alex Taylor' : currentUser?.name || 'User';
  const userFirstName = userDisplayName.split(' ')[0];

  // Search bar is always visible across all views including Iterations
  const hideGlobalSearch = false;

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const appLauncherRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (fetchNotifications) {
      fetchNotifications(token);
      const timer = setInterval(() => {
        fetchNotifications(token);
      }, 10000);
      return () => clearInterval(timer);
    }
  }, [fetchNotifications, token]);

  const userNotifs = notifications.
  filter((n) => n.userId === currentUser?.id || (currentUser?.role === 'ADMIN' && (n.userId === 'admin' || n.type === 'MEMBER_LOGIN' || n.type === 'USER_REGISTRATION'))).
  sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).
  slice(0, 10);
  const unreadCount = userNotifs.filter((n) => !n.read).length;

  const closeAllDropdowns = useCallback(() => {
    setShowNotifs(false);
    setShowProfile(false);
    setShowAppLauncher(false);
    setShowSearch(false);
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      const target = e.target;
      if (notifRef.current && !notifRef.current.contains(target)) setShowNotifs(false);
      if (profileRef.current && !profileRef.current.contains(target)) setShowProfile(false);
      if (appLauncherRef.current && !appLauncherRef.current.contains(target)) setShowAppLauncher(false);
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeAllDropdowns();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setShowSearch(true);
      }
    };

    document.addEventListener('mousedown', handleClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [closeAllDropdowns]);

  const handleLogout = async () => {
    closeAllDropdowns();
    try {
      await logout();
    } catch {}
    window.location.href = '/login';
  };

  const searchResults = searchQuery.length > 1 ? [
  ...projects.filter((p) => p.name.toLowerCase().includes(searchQuery.toLowerCase())).slice(0, 3).map((p) => ({
    type: 'Project',
    title: p.name,
    id: p.id,
    url: getProjectUrl(p, currentUser?.role)
  })),
  ...tasks.filter((t) => t.title.toLowerCase().includes(searchQuery.toLowerCase())).slice(0, 4).map((t) => ({
    type: 'Task',
    title: t.title,
    id: t.id,
    url: issuePath(t)
  })),
  ...users.filter((u) => u.name.toLowerCase().includes(searchQuery.toLowerCase())).slice(0, 3).map((u) => ({
    type: 'User',
    title: u.name,
    id: u.id,
    url: currentUser?.role === 'ADMIN' || currentUser?.role === 'PROJECT_MANAGER' ?
    '/admin/users' :
    '/member/projects'
  }))] :
  [];

  const platformApps = [
  { label: 'Dashboard', path: currentUser ? getDashboardPath(currentUser.role) : '/', icon: LayoutDashboard, color: '#0d9488', bg: '#ccfbf1' },
  { label: 'Kanban Board', path: currentUser?.role === 'ADMIN' ? '/admin' : currentUser?.role === 'MEMBER' ? '/member' : '/pm', icon: FolderKanban, color: '#6366f1', bg: '#e0e7ff' },
  ...(currentUser?.role === 'ADMIN' ?
  [
  { label: 'Users', path: '/admin/users', icon: UserCog, color: '#7c3aed', bg: '#f3e8ff' },
  { label: 'Roles & Permissions', path: '/admin/roles', icon: ShieldCheck, color: '#4338ca', bg: '#e0e7ff' },
  { label: 'All Projects', path: '/admin/projects', icon: FolderKanban, color: '#2563eb', bg: '#dbeafe' }] :

  currentUser?.role === 'PROJECT_MANAGER' ?
  [
  { label: 'Users', path: '/admin/users', icon: UserCog, color: '#7c3aed', bg: '#f3e8ff' }] :

  []),
  { label: 'Flagged Tasks', path: '/flagged-tasks', icon: Flag, color: '#f59e0b', bg: '#fef3c7' },
  { label: 'My Todo', path: '/my-todo', icon: CheckSquare, color: '#f59e0b', bg: '#fef3c7' },
  ...(currentUser?.role !== 'MEMBER' ?
  [{ label: 'Team', path: '/tl/team', icon: Users, color: '#0d9488', bg: '#ccfbf1' }] :
  []),
  { label: 'Bugs', path: currentUser?.role === 'MEMBER' ? '/member/bugs' : '/tl/bugs', icon: Bug, color: '#ef4444', bg: '#fee2e2' },
  { label: 'Activity', path: currentUser?.role === 'ADMIN' ? '/admin/activity' : currentUser?.role === 'PROJECT_MANAGER' ? '/pm/activity' : currentUser?.role === 'MEMBER' ? '/member/activity' : '/tl/activity', icon: History, color: '#10b981', bg: '#d1fae5' },
  { label: 'Notifications', path: '/notifications', icon: Bell, color: '#f59e0b', bg: '#fef3c7' },
  { label: 'Settings', path: '/settings', icon: Settings, color: '#64748b', bg: '#f1f5f9' }];


  if (!currentUser) return null;

  return (/*#__PURE__*/
    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement("header", { className: "h-16 flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 bg-white border-b border-[#e0e2ec] flex-shrink-0 z-30 sticky top-0" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2.5 lg:hidden" }, /*#__PURE__*/
    React.createElement("button", {
      className: "p-1.5 rounded-lg text-[#4b5563] hover:bg-[#f1f5f9] active:bg-[#e2e8f0] transition-colors cursor-pointer",
      onClick: onMenuToggle,
      "aria-label": "Toggle mobile menu" },

    sidebarOpen ? /*#__PURE__*/React.createElement(X, { className: "w-5 h-5" }) : /*#__PURE__*/React.createElement(Menu, { className: "w-5 h-5" })
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2 cursor-pointer group", onClick: () => navigate(getDashboardPath(currentUser.role)) },
    React.createElement("img", {
      src: branding.logoUrl || "/limber-lithe-mark.png",
      alt: branding.name || "Limber Lithe",
      title: branding.name || "Limber Lithe",
      className: "w-7 h-7 rounded-lg object-contain shadow-xs flex-shrink-0 group-hover:scale-105 transition-transform" }
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-baseline gap-1.5" }, /*#__PURE__*/
    React.createElement("span", { className: "font-bold text-[#1a1d23] text-sm tracking-tight font-display" }, "Limber Lithe"),
    currentPlan === 'PRO' && /*#__PURE__*/
    React.createElement("span", { className: "text-[9.5px] font-extrabold text-amber-700 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded-md hidden sm:inline-block" }, "PRO"

    )

    )
    )
    ),


    React.createElement("div", { className: "flex-1 max-w-xl relative hidden md:block ml-1 sm:ml-2" }, /*#__PURE__*/
    React.createElement("div", { className: "search-pill group" }, /*#__PURE__*/
    React.createElement(Search, { className: "w-4 h-4 text-[#9ca3af] flex-shrink-0 group-focus-within:text-[#0d9488]" }), /*#__PURE__*/
    React.createElement("input", {
      ref: searchInputRef,
      type: "text",
      placeholder: "Search projects, tasks, members...",
      value: searchQuery,
      onChange: (e) => setSearchQuery(e.target.value),
      onFocus: () => setShowSearch(true),
      className: "w-full bg-transparent text-sm text-[#1a1d23] placeholder:text-[#9ca3af] focus:outline-none" }
    ),
    searchQuery ? /*#__PURE__*/
    React.createElement("button", {
      className: "p-1 rounded-lg hover:bg-[#e2e8f0] text-[#9ca3af]",
      onClick: () => setSearchQuery('') }, /*#__PURE__*/

    React.createElement(X, { className: "w-3.5 h-3.5" })
    ) : /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-1 text-[10px] text-[#9ca3af] font-medium bg-[#f1f5f9] px-1.5 py-0.5 rounded-md border border-[#e2e8f0]" }, /*#__PURE__*/
    React.createElement(Command, { className: "w-3 h-3" }), /*#__PURE__*/
    React.createElement("span", null, "K")
    )

    ),

    showSearch && searchResults.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "absolute top-full mt-2 w-full bg-white border border-[#e2e5ea] rounded-2xl shadow-modal z-50 overflow-hidden animate-scale-in" }, /*#__PURE__*/
    React.createElement("div", { className: "p-3 border-b border-[#f1f5f9]" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold uppercase tracking-widest text-[#9ca3af]" }, "Results")
    ),
    searchResults.map((r, i) => /*#__PURE__*/
    React.createElement("div", {
      key: i,
      className: "flex items-center gap-3 px-4 py-2.5 hover:bg-[#f8fafc] cursor-pointer border-b border-[#f1f5f9] last:border-0 transition-colors",
      onMouseDown: () => {
        navigate(r.url);
        setShowSearch(false);
        setSearchQuery('');
      } }, /*#__PURE__*/

    React.createElement("span", { className: `badge text-[10px] ${r.type === 'Project' ? 'badge-teal' : r.type === 'Task' ? 'badge-amber' : 'badge-blue'}` },

    r.type
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-medium text-[#1a1d23] truncate flex-1" }, r.title), /*#__PURE__*/
    React.createElement(ExternalLink, { className: "w-3.5 h-3.5 text-[#9ca3af]" })
    )
    )
    )

    ), /*#__PURE__*/



    React.createElement("div", { className: "flex items-center gap-2 lg:gap-3" }, /*#__PURE__*/
    React.createElement("button", {
      className: "hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f0fdfa] hover:bg-[#ccfbf1] text-[#0d9488] text-xs font-semibold transition-all border border-[#ccfbf1]",
      onClick: () => navigate('/my-todo'),
      title: "Quick Add" }, /*#__PURE__*/

    React.createElement(Plus, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Quick Add")
    ), /*#__PURE__*/


    React.createElement("div", { className: "relative", ref: appLauncherRef }, /*#__PURE__*/
    React.createElement("button", {
      className: `p-2.5 rounded-xl transition-colors ${showAppLauncher ? 'bg-[#f0fdfa] text-[#0d9488]' : 'text-[#4b5563] hover:bg-[#f1f5f9]'}`,
      onClick: () => {setShowAppLauncher(!showAppLauncher);setShowNotifs(false);setShowProfile(false);},
      title: "Platform Apps" }, /*#__PURE__*/

    React.createElement(Grid, { className: "w-5 h-5" })
    ),

    showAppLauncher && /*#__PURE__*/
    React.createElement("div", { className: "absolute right-0 top-full mt-2 w-72 sm:w-80 bg-white border border-[#e0e2ec] rounded-3xl shadow-modal z-50 p-4 animate-scale-in" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between pb-3 mb-2 border-b border-[#f1f3f4] px-1" }, /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-bold uppercase tracking-wider text-[#444746]" }, "FlowExec Platform Suite"), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#0d9488] bg-[#ccfbf1] px-2 py-0.5 rounded-full font-semibold" }, "Apps Suite")
    ), /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-3 gap-2" },
    platformApps.map((app, i) => {
      const Icon = app.icon;
      return (/*#__PURE__*/
        React.createElement("button", {
          key: i,
          className: "flex flex-col items-center justify-center p-3 rounded-2xl hover:bg-[#f0f4f9] active:bg-[#e8f0fe] transition-all group",
          onClick: () => {
            navigate(app.path);
            setShowAppLauncher(false);
          } }, /*#__PURE__*/

        React.createElement("div", { className: "w-10 h-10 rounded-2xl flex items-center justify-center mb-1.5 shadow-xs transition-transform group-hover:scale-105", style: { backgroundColor: app.bg } }, /*#__PURE__*/
        React.createElement(Icon, { className: "w-5 h-5", style: { color: app.color } })
        ), /*#__PURE__*/
        React.createElement("span", { className: "text-[11px] font-medium text-[#1f1f1f] text-center truncate max-w-full" }, app.label)
        ));

    })
    )
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "relative z-50", ref: notifRef }, /*#__PURE__*/
    React.createElement("button", {
      className: `p-2.5 rounded-xl transition-colors relative cursor-pointer ${showNotifs ? 'bg-[#f0fdfa] text-[#0d9488]' : 'text-[#4b5563] hover:bg-[#f1f5f9]'}`,
      onClick: () => {setShowNotifs(!showNotifs);setShowProfile(false);setShowAppLauncher(false);},
      "aria-label": "Notifications" }, /*#__PURE__*/

    React.createElement(Bell, { className: "w-5 h-5 pointer-events-none" }),
    unreadCount > 0 && /*#__PURE__*/
    React.createElement("span", { className: "absolute top-1 right-1 w-4 h-4 bg-[#ef4444] rounded-full text-white text-[9px] flex items-center justify-center font-bold shadow-sm pointer-events-none" },
    unreadCount > 9 ? '9+' : unreadCount
    )

    ),

    showNotifs && /*#__PURE__*/
    React.createElement("div", { className: "absolute right-0 top-full mt-2 w-80 sm:w-96 bg-white border border-[#e0e2ec] rounded-3xl shadow-modal z-50 overflow-hidden animate-scale-in" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between px-5 py-4 border-b border-[#f1f3f4]" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-sm font-bold text-[#1a1d23]" }, "Notifications"),
    unreadCount > 0 && /*#__PURE__*/
    React.createElement("span", { className: "badge-red text-[10px] px-2 py-0.5" }, unreadCount, " new")

    ),
    unreadCount > 0 && /*#__PURE__*/
    React.createElement("button", {
      className: "text-xs text-[#0d9488] hover:text-[#0f766e] font-semibold",
      onClick: () => markAllNotificationsRead(currentUser.id) },
    "Mark all read"

    )

    ), /*#__PURE__*/
    React.createElement("div", { className: "max-h-80 overflow-y-auto scrollbar-thin" },
    userNotifs.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "py-10 text-center text-sm text-[#9ca3af]" }, /*#__PURE__*/
    React.createElement(Bell, { className: "w-8 h-8 mx-auto mb-2 text-[#e2e8f0]" }), "No unread notifications"

    ) :

    userNotifs.map((notif) => /*#__PURE__*/
    React.createElement("div", {
      key: notif.id,
      className: `px-5 py-3 border-b border-[#f1f5f9] cursor-pointer hover:bg-[#f8fafc] transition-colors ${!notif.read ? 'bg-[#f0fdfa]/50' : ''}`,
      onClick: () => {
        markNotificationRead(notif.id, token);
        if (notif.link) {
          navigate(notif.link);
          setShowNotifs(false);
        }
      } }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-start gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: `w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${!notif.read ? 'bg-[#0d9488]' : 'bg-transparent'}` }), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-semibold text-[#1a1d23]" }, notif.title), /*#__PURE__*/
    React.createElement("div", { className: "text-xs text-[#4b5563] mt-0.5 leading-relaxed" }, notif.message), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#9ca3af] mt-1" }, formatTimeAgo(notif.createdAt))
    )
    )
    )
    )

    ), /*#__PURE__*/
    React.createElement("div", { className: "p-3 bg-[#f8fafc] border-t border-[#f1f5f9]" }, /*#__PURE__*/
    React.createElement("button", {
      className: "w-full py-2 rounded-xl text-xs font-semibold text-[#0d9488] hover:bg-[#f0fdfa] text-center transition-colors",
      onClick: () => {navigate('/notifications');setShowNotifs(false);} },
    "View all notifications →"

    )
    )
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "relative z-50", ref: profileRef }, /*#__PURE__*/
    React.createElement("button", {
      className: `flex items-center gap-2 p-1.5 rounded-xl transition-all cursor-pointer ${showProfile ? 'bg-[#f1f5f9] border border-[#e2e8f0]' : 'hover:bg-[#f1f5f9] border border-transparent hover:border-[#e2e8f0]'}`,
      onClick: () => {setShowProfile(!showProfile);setShowNotifs(false);setShowAppLauncher(false);},
      "aria-label": "Profile menu",
      "aria-expanded": showProfile }, /*#__PURE__*/

    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Avatar, { name: userDisplayName, color: currentUser.avatarColor, size: "sm" }), /*#__PURE__*/
    React.createElement("div", { className: "absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#10b981] border-2 border-white pointer-events-none" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "hidden lg:block text-left pointer-events-none" }, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-[#1a1d23] leading-tight" }, userFirstName), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#9ca3af] leading-tight" }, getRoleLabel(currentUser.role))
    ), /*#__PURE__*/
    React.createElement(ChevronDown, { className: `w-3.5 h-3.5 text-[#9ca3af] hidden lg:block transition-transform duration-200 pointer-events-none ${showProfile ? 'rotate-180' : ''}` })
    ),

    showProfile && /*#__PURE__*/
    React.createElement("div", { className: "absolute right-0 top-full mt-2 w-80 bg-white border border-[#e0e2ec] rounded-3xl shadow-modal z-50 overflow-hidden animate-scale-in p-4" }, /*#__PURE__*/

    React.createElement("div", { className: "text-center pb-4 border-b border-[#f1f3f4]" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] font-semibold text-[#747775] mb-3" }, "Enterprise Account"), /*#__PURE__*/
    React.createElement("div", { className: "w-16 h-16 mx-auto mb-2 relative" }, /*#__PURE__*/
    React.createElement(Avatar, { name: userDisplayName, color: currentUser.avatarColor, size: "xl", className: "w-16 h-16 text-xl shadow-md" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-sm font-bold text-[#1f1f1f]" }, userDisplayName), /*#__PURE__*/
    React.createElement("div", { className: "text-xs text-[#747775]" }, currentUser.email), /*#__PURE__*/
    React.createElement("div", { className: "mt-2 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#ccfbf1] text-[#0d9488] text-xs font-semibold" }, /*#__PURE__*/
    React.createElement(ShieldCheck, { className: "w-3.5 h-3.5" }),
    getRoleLabel(currentUser.role), " · ", currentUser.employeeId
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "pt-2 space-y-1" }, /*#__PURE__*/
    React.createElement("button", {
      className: "w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-[#444746] hover:bg-[#f0f4f9] transition-colors cursor-pointer",
      onClick: () => {navigate('/settings');setShowProfile(false);} }, /*#__PURE__*/

    React.createElement(Settings, { className: "w-4 h-4 text-[#747775]" }), "Organization Settings"

    ), /*#__PURE__*/
    React.createElement("button", {
      className: "w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer",
      onClick: handleLogout }, /*#__PURE__*/

    React.createElement(LogOut, { className: "w-4 h-4 text-rose-600" }), "Sign Out of FlowExec"

    )
    )
    )

    )
    )
    ), /*#__PURE__*/

    React.createElement(UpgradeModal, {
      isOpen: upgradeModalOpen,
      onClose: () => setUpgradeModalOpen(false) }
    )
    ));

};