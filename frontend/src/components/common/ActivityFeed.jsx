import React from 'react';

import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { Avatar } from './Avatar';
import { formatTimeAgo, formatDate } from '../../utils/dateUtils';
import { FolderKanban, Activity as ActivityIcon } from 'lucide-react';








export const ActivityFeed = ({
  activities,
  limit = 20,
  showDate = true,
  showProjectBadge = true
}) => {
  const { users, projects, tasks, bugs, sprints } = useAppStore();
  const { currentUser } = useAuthStore();

  const displayActivities = activities.slice(0, limit);

  const getUserById = (id) => {
    if (!id) return null;
    let found = users.find((u) => u.id === id || u.employeeId === id);
    if (!found && currentUser && (currentUser.id === id || currentUser.employeeId === id)) {
      found = currentUser;
    }
    return found;
  };

  const getProjectForActivity = (act) => {
    let projId = act.projectId;
    if (!projId) {
      if (act.entityType === 'PROJECT' || act.entityType === 'project') projId = act.entityId;else
      if (act.entityType === 'TASK') projId = tasks.find((t) => t.id === act.entityId)?.projectId;else
      if (act.entityType === 'BUG') projId = bugs.find((b) => b.id === act.entityId)?.projectId;else
      if (act.entityType === 'SPRINT') projId = sprints.find((s) => s.id === act.entityId)?.projectId;
    }
    return projects.find((p) => p.id === projId);
  };

  // Group by date
  const grouped = displayActivities.reduce((acc, act) => {
    const dateKey = formatDate(act.createdAt);
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(act);
    return acc;
  }, {});

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-6 animate-fade-in" },
    Object.entries(grouped).map(([date, acts]) => /*#__PURE__*/
    React.createElement("div", { key: date },
    showDate && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3 mb-4" }, /*#__PURE__*/
    React.createElement("div", { className: "flex-1 h-px bg-[#f1f5f9]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-medium text-[#9ca3af] px-2" }, date), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 h-px bg-[#f1f5f9]" })
    ), /*#__PURE__*/

    React.createElement("div", { className: "space-y-1" },
    acts.map((act) => {
      const user = getUserById(act.userId);
      const project = getProjectForActivity(act);

      let actorName = user?.name;
      let avatarColor = user?.avatarColor;

      if (!actorName) {
        if (project && project.createdByAdminId) {
          const creator = getUserById(project.createdByAdminId);
          actorName = creator?.name || 'Administrator';
          avatarColor = creator?.avatarColor || '#b45309';
        } else if (act.action && (act.action.includes('created project') || act.action === 'PROJECT_CREATED')) {
          actorName = 'Administrator';
          avatarColor = '#b45309';
        } else {
          actorName = 'Administrator';
          avatarColor = '#b45309';
        }
      }

      return (/*#__PURE__*/
        React.createElement("div", { key: act.id, className: "flex items-start gap-3 py-2.5 px-2 rounded-xl hover:bg-slate-50 transition-colors group" },
        React.createElement(Avatar, { name: actorName, color: avatarColor || '#0284c7', size: "sm", className: "mt-0.5 flex-shrink-0" }), /*#__PURE__*/

        React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between gap-2 flex-wrap" }, /*#__PURE__*/
        React.createElement("p", { className: "text-sm text-slate-700 leading-snug" }, /*#__PURE__*/
        React.createElement("span", { className: "font-semibold text-slate-900" }, actorName),
        ' ', act.action, ' ', /*#__PURE__*/
        React.createElement("span", { className: "font-semibold text-brand-700" }, act.entityTitle)
        ),
        showProjectBadge && project && /*#__PURE__*/
        React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold badge-teal flex-shrink-0" }, /*#__PURE__*/
        React.createElement(FolderKanban, { className: "w-3 h-3" }),
        project.name
        )

        ), /*#__PURE__*/
        React.createElement("p", { className: "text-xs text-slate-400 mt-1" }, formatTimeAgo(act.createdAt))
        )
        ));

    })
    )
    )
    ),
    displayActivities.length === 0 && /*#__PURE__*/
    React.createElement("div", { className: "text-center py-10 text-[#9ca3af] text-sm" }, /*#__PURE__*/
    React.createElement(ActivityIcon, { className: "w-8 h-8 mx-auto mb-2 text-[#e2e8f0]" }), "No activity recorded for this criteria"

    )

    ));

};