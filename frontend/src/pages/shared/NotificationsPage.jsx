import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell, Check, Mail, FolderKanban, CheckSquare, RefreshCw, Bug,
  AlertTriangle, CalendarRange, Users, Shield, Clock, Filter,
  Settings, MessageSquare } from
'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { formatTimeAgo } from '../../utils/dateUtils';
import { toUrlId, matchId, getProjectUrl } from '../../utils/idUtils';
import { issuePath } from '../../utils/issueUrl';
import { EmptyState } from '../../components/common/EmptyState';


const notifIcon = {
  INVITATION: Mail,
  PROJECT_ASSIGNED: FolderKanban,
  TEAM_ASSIGNED: Users,
  TASK_ASSIGNED: CheckSquare,
  TASK_STATUS_CHANGED: RefreshCw,
  STAGE_CHANGED: RefreshCw,
  SPRINT_STARTED: CalendarRange,
  SPRINT_COMPLETED: CheckSquare,
  BUG_REPORTED: Bug,
  BUG_ASSIGNED: Bug,
  RETEST_REQUIRED: AlertTriangle,
  TASK_DUE_SOON: Clock,
  TASK_OVERDUE: AlertTriangle,
  MEMBER_LOGIN: Users,
  USER_REGISTRATION: Shield,
};

const notifColor = {
  INVITATION: 'text-amber-600 bg-amber-50',
  PROJECT_ASSIGNED: 'text-blue-600 bg-blue-50',
  TEAM_ASSIGNED: 'text-indigo-600 bg-indigo-50',
  TASK_ASSIGNED: 'text-blue-600 bg-blue-50',
  TASK_STATUS_CHANGED: 'text-purple-600 bg-purple-50',
  STAGE_CHANGED: 'text-purple-600 bg-purple-50',
  SPRINT_STARTED: 'text-green-600 bg-green-50',
  SPRINT_COMPLETED: 'text-green-600 bg-green-50',
  BUG_REPORTED: 'text-red-600 bg-red-50',
  BUG_ASSIGNED: 'text-red-600 bg-red-50',
  RETEST_REQUIRED: 'text-orange-600 bg-orange-50',
  TASK_DUE_SOON: 'text-amber-600 bg-amber-50',
  TASK_OVERDUE: 'text-red-600 bg-red-50',
  MEMBER_LOGIN: 'text-teal-600 bg-teal-50',
  USER_REGISTRATION: 'text-indigo-600 bg-indigo-50',
};

const notifPriority = {
  TASK_OVERDUE: 'high',
  BUG_REPORTED: 'high',
  BUG_ASSIGNED: 'high',
  RETEST_REQUIRED: 'high',
  MEMBER_LOGIN: 'high',
  USER_REGISTRATION: 'high',
  TASK_DUE_SOON: 'medium',
  SPRINT_STARTED: 'medium',
  SPRINT_COMPLETED: 'medium',
  TASK_ASSIGNED: 'medium',
  TASK_STATUS_CHANGED: 'low',
  STAGE_CHANGED: 'low',
  PROJECT_ASSIGNED: 'medium',
  TEAM_ASSIGNED: 'medium',
  INVITATION: 'low'
};

const getNavigationPath = (entityType, entityId, projects, role) => {
  if (!entityType || !entityId) return null;
  switch (entityType) {
    case 'TASK':
    case 'BUG':
      return issuePath(entityId);
    case 'PROJECT':{
        const proj = projects?.find((p) => matchId(p.id, entityId));
        return proj ? getProjectUrl(proj, role) : `/pm/projects/${toUrlId(entityId)}`;
      }
    case 'SPRINT':{
        const proj = projects?.find((p) => matchId(p.id, entityId));
        return proj ? `${getProjectUrl(proj, role)}/iterations` : `/pm/projects/${toUrlId(entityId)}/iterations`;
      }
    case 'USER':
      return `/admin/users`;
    default:
      return null;
  }
};

const DEFAULT_PREFS = {
  INVITATION: true,
  PROJECT_ASSIGNED: true,
  TEAM_ASSIGNED: true,
  TASK_ASSIGNED: true,
  TASK_STATUS_CHANGED: true,
  STAGE_CHANGED: true,
  SPRINT_STARTED: true,
  SPRINT_COMPLETED: true,
  BUG_REPORTED: true,
  BUG_ASSIGNED: true,
  RETEST_REQUIRED: true,
  TASK_DUE_SOON: true,
  TASK_OVERDUE: true,
  MEMBER_LOGIN: true,
  USER_REGISTRATION: true,
};

export const NotificationsPage = () => {
  const navigate = useNavigate();
  const { currentUser, token } = useAuthStore();
  const { notifications, projects, markNotificationRead, markAllNotificationsRead, fetchNotifications } = useAppStore();

  React.useEffect(() => {
    if (fetchNotifications) {
      fetchNotifications(token);
      const timer = setInterval(() => {
        fetchNotifications(token);
      }, 5000);
      return () => clearInterval(timer);
    }
  }, [fetchNotifications, token]);

  const userPreferences = useAppStore((s) => s.userPreferences);
  const setUserPreference = useAppStore((s) => s.setUserPreference);
  const [filterType, setFilterType] = useState('');
  const [filterRead, setFilterRead] = useState('all');
  const [showPrefs, setShowPrefs] = useState(false);
  const [prefs, setPrefs] = useState(() => (userPreferences?.notif_prefs && typeof userPreferences.notif_prefs === 'object' ? userPreferences.notif_prefs : DEFAULT_PREFS));

  useEffect(() => {
    if (userPreferences?.notif_prefs && typeof userPreferences.notif_prefs === 'object') {
      setPrefs(userPreferences.notif_prefs);
    }
  }, [userPreferences?.notif_prefs]);

  const savePrefs = (newPrefs) => {
    setPrefs(newPrefs);
    if (setUserPreference) {
      setUserPreference('notif_prefs', newPrefs);
    }
  };

  const userNotifs = notifications.filter(
    (n) => n.userId === currentUser?.id || (currentUser?.role === 'ADMIN' && (n.userId === 'admin' || n.type === 'MEMBER_LOGIN' || n.type === 'USER_REGISTRATION'))
  );
  const unreadCount = userNotifs.filter((n) => !n.read).length;

  const filteredNotifs = userNotifs.filter((notif) => {
    if (filterType && notif.type !== filterType) return false;
    if (filterRead === 'unread' && notif.read) return false;
    if (filterRead === 'read' && !notif.read) return false;
    if (!prefs[notif.type]) return false;
    return true;
  });

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-6 animate-fade-in w-full" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h1", { className: "page-title" }, "Notifications"), /*#__PURE__*/
    React.createElement("p", { className: "page-subtitle" }, "Stay updated on project assignments, task changes, and bugs")
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("button", {
      className: "btn-secondary btn-sm",
      onClick: () => setShowPrefs(!showPrefs) }, /*#__PURE__*/

    React.createElement(Settings, { className: "w-4 h-4" }), " Preferences"
    ),
    unreadCount > 0 && /*#__PURE__*/
    React.createElement("button", {
      className: "btn-secondary btn-sm",
      onClick: () => currentUser && markAllNotificationsRead(currentUser.id) }, /*#__PURE__*/

    React.createElement(Check, { className: "w-4 h-4" }), " Mark all read"
    )

    )
    ),


    showPrefs && /*#__PURE__*/
    React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-sm font-bold text-slate-800 mb-3 flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Settings, { className: "w-4 h-4" }), " Notification Preferences"
    ), /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-2 md:grid-cols-3 gap-2" },
    Object.keys(prefs).map((type) => {
      const Icon = notifIcon[type] || Bell;
      return (/*#__PURE__*/
        React.createElement("label", { key: type, className: `flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-all ${prefs[type] ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-100 opacity-60'}` }, /*#__PURE__*/
        React.createElement("input", {
          type: "checkbox",
          checked: prefs[type],
          onChange: (e) => savePrefs({ ...prefs, [type]: e.target.checked }),
          className: "w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" }
        ), /*#__PURE__*/
        React.createElement(Icon, { className: `w-4 h-4 ${notifColor[type]?.split(' ')[0] || 'text-slate-500'}` }), /*#__PURE__*/
        React.createElement("span", { className: "text-xs font-medium text-slate-700" }, type.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()))
        ));

    })
    )
    ), /*#__PURE__*/



    React.createElement("div", { className: "flex items-center gap-3 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Filter, { className: "w-4 h-4 text-[#747775]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-bold text-[#747775]" }, "Filter:")
    ), /*#__PURE__*/
    React.createElement("select", {
      value: filterType,
      onChange: (e) => setFilterType(e.target.value),
      className: "select text-xs py-1.5 w-auto min-w-[180px]" }, /*#__PURE__*/

    React.createElement("option", { value: "" }, "All Types"), /*#__PURE__*/
    React.createElement("option", { value: "TASK_ASSIGNED" }, "Task Assigned"), /*#__PURE__*/
    React.createElement("option", { value: "TASK_OVERDUE" }, "Task Overdue"), /*#__PURE__*/
    React.createElement("option", { value: "TASK_DUE_SOON" }, "Task Due Soon"), /*#__PURE__*/
    React.createElement("option", { value: "SPRINT_STARTED" }, "Iteration Started"), /*#__PURE__*/
    React.createElement("option", { value: "SPRINT_COMPLETED" }, "Iteration Completed"), /*#__PURE__*/
    React.createElement("option", { value: "BUG_REPORTED" }, "Bug Reported"), /*#__PURE__*/
    React.createElement("option", { value: "BUG_ASSIGNED" }, "Bug Assigned"), /*#__PURE__*/
    React.createElement("option", { value: "PROJECT_ASSIGNED" }, "Project Assigned"), /*#__PURE__*/
    React.createElement("option", { value: "RETEST_REQUIRED" }, "Retest Required"), /*#__PURE__*/
    React.createElement("option", { value: "TASK_STATUS_CHANGED" }, "Status Changed")
    ), /*#__PURE__*/
    React.createElement("select", {
      value: filterRead,
      onChange: (e) => setFilterRead(e.target.value),
      className: "select text-xs py-1.5 w-auto min-w-[140px]" }, /*#__PURE__*/

    React.createElement("option", { value: "all" }, "All"), /*#__PURE__*/
    React.createElement("option", { value: "unread" }, "Unread"), /*#__PURE__*/
    React.createElement("option", { value: "read" }, "Read")
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs text-[#747775]" },
    filteredNotifs.length, " notification", filteredNotifs.length !== 1 ? 's' : ''
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "card divide-y divide-slate-100 overflow-hidden" },
    filteredNotifs.length === 0 ? /*#__PURE__*/
    React.createElement(EmptyState, { icon: Bell, title: "No notifications", description: "You're all caught up!" }) :

    filteredNotifs.map((notif) => {
      const Icon = notifIcon[notif.type] || Bell;
      const colorCls = notifColor[notif.type] || 'text-slate-600 bg-slate-50';
      const priority = notifPriority[notif.type] || 'low';
      const navPath = getNavigationPath(notif.relatedEntityType, notif.relatedEntityId, projects, currentUser?.role);

      return (/*#__PURE__*/
        React.createElement("div", {
          key: notif.id,
          className: `p-4 flex items-start gap-3 transition-colors cursor-pointer ${
          !notif.read ? 'bg-brand-50/40 font-medium' : 'hover:bg-slate-50'}`,

          onClick: () => {
            markNotificationRead(notif.id, token);
            if (notif.link) {
              navigate(notif.link);
              return;
            }
            if (navPath) navigate(navPath);
          } },

        !notif.read && /*#__PURE__*/React.createElement("div", { className: "w-2.5 h-2.5 rounded-full bg-brand-600 flex-shrink-0 mt-1.5" }), /*#__PURE__*/
        React.createElement("div", { className: `w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${colorCls}` }, /*#__PURE__*/
        React.createElement(Icon, { className: "w-4 h-4" })
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
        React.createElement("span", { className: "text-sm font-semibold text-slate-800" }, notif.title),
        priority === 'high' && /*#__PURE__*/
        React.createElement("span", { className: "text-[9px] font-bold text-red-600 bg-red-100 px-1.5 py-0.5 rounded-full" }, "High"),

        notif.type.includes('MENTION') || notif.type === 'TASK_STATUS_CHANGED' ? /*#__PURE__*/
        React.createElement("span", { className: "text-[9px] font-bold text-blue-600 bg-blue-100 px-1.5 py-0.5 rounded-full flex items-center gap-0.5" }, /*#__PURE__*/
        React.createElement(MessageSquare, { className: "w-2.5 h-2.5" }), " Comment"
        ) :
        null
        ), /*#__PURE__*/
        React.createElement("div", { className: "text-xs text-slate-600 mt-0.5" }, notif.message), /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2 mt-1" }, /*#__PURE__*/
        React.createElement("span", { className: "text-xs text-slate-400" }, formatTimeAgo(notif.createdAt)),
        navPath && /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] text-[#1a73e8] font-semibold hover:underline" }, "View Details →")

        )
        )
        ));

    })

    )
    ));

};