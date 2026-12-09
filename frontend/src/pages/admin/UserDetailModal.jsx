import React, { useMemo } from 'react';
import { X, Briefcase, FolderKanban, Mail, Hash, Clock, Shield } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { Avatar } from '../../components/common/Avatar';
import { RoleBadge, UserStatusBadge } from '../../components/common/Badges';
import { getRoleLabel, getUserStatusLabel } from '../../utils/roleUtils';
import { formatDate, formatDateTime } from '../../utils/dateUtils';












const statusStyles = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  INVITATION_PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  INACTIVE: 'bg-slate-100 text-slate-500 border-slate-200'
};

export const UserDetailModal = ({ user, onClose }) => {
  const { projects, tasks, teams } = useAppStore();

  const involvements = useMemo(() => {
    const results = [];
    const seen = new Set();

    // 1. Direct Project Manager assignment
    projects
      .filter((p) => p.projectManagerId === user.id || p.assistantPmId === user.id)
      .forEach((p) => {
        results.push({ project: p, role: 'Project Manager', isPm: true });
        seen.add(p.id);
      });

    // 2. Direct project memberships (project_memberships table)
    projects.forEach((p) => {
      if (!seen.has(p.id) && Array.isArray(p.memberships)) {
        const m = p.memberships.find((mem) => mem.userId === user.id || mem.user?.id === user.id);
        if (m) {
          const roleLabel = m.role === 'PROJECT_MANAGER' ? 'Project Manager' : (m.role || 'Member');
          results.push({ project: p, role: roleLabel, isPm: m.role === 'PROJECT_MANAGER' });
          seen.add(p.id);
        }
      }
    });

    // 3. Team-linked projects
    if (user.teamId) {
      projects
        .filter((p) => !seen.has(p.id) && Array.isArray(p.teamIds) && p.teamIds.includes(user.teamId))
        .forEach((p) => {
          results.push({ project: p, role: 'Member', isPm: false });
          seen.add(p.id);
        });
    }

    // 4. Assigned tasks in project
    const taskProjectIds = new Set(tasks.filter((t) => t.assigneeId === user.id).map((t) => t.projectId));
    projects
      .filter((p) => !seen.has(p.id) && taskProjectIds.has(p.id))
      .forEach((p) => {
        results.push({ project: p, role: 'Contributor', isPm: false });
        seen.add(p.id);
      });

    return results;
  }, [projects, tasks, user.id, user.teamId]);

  const assignedTaskCount = (projectId) =>
  tasks.filter((t) => t.assigneeId === user.id && t.projectId === projectId).length;

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "w-full max-w-lg bg-white rounded-2xl shadow-modal animate-scale-in max-h-[85vh] overflow-hidden flex flex-col" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between px-6 py-4 border-b border-slate-100 flex-shrink-0" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-lg font-bold text-slate-900" }, "User Details"), /*#__PURE__*/
    React.createElement("button", { className: "btn-ghost p-2", onClick: onClose }, /*#__PURE__*/
    React.createElement(X, { className: "w-5 h-5" })
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "overflow-y-auto p-6 space-y-6" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-4" }, /*#__PURE__*/
    React.createElement(Avatar, { name: user.name, color: user.avatarColor, size: "xl", className: "w-16 h-16 text-xl shadow-md" }), /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-base font-bold text-slate-900 truncate" }, user.name), /*#__PURE__*/
    React.createElement("div", { className: "text-xs text-slate-500 flex items-center gap-1 mt-0.5 truncate" }, /*#__PURE__*/
    React.createElement(Mail, { className: "w-3.5 h-3.5 flex-shrink-0" }),
    user.email
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mt-2" }, /*#__PURE__*/
    React.createElement(RoleBadge, { role: user.role }), /*#__PURE__*/
    React.createElement(UserStatusBadge, { status: user.status })
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-2 gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-xl bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(Hash, { className: "w-3 h-3" }), " Employee ID"
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-sm font-medium text-slate-800 mt-1" }, user.employeeId)
    ), /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-xl bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(Briefcase, { className: "w-3 h-3" }), " Job Title"
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-sm font-medium text-slate-800 mt-1" }, user.jobTitle || '—')
    ), /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-xl bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(Clock, { className: "w-3 h-3" }), " Last Active"
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-sm font-medium text-slate-800 mt-1" },
    user.lastActiveAt ? formatDateTime(user.lastActiveAt) : 'Never'
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-xl bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-semibold uppercase tracking-wider text-slate-400" }, "Joined"), /*#__PURE__*/
    React.createElement("div", { className: "text-sm font-medium text-slate-800 mt-1" }, formatDate(user.createdAt))
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: `p-3 rounded-xl border ${statusStyles[user.status] || 'bg-slate-50 border-slate-200'}` }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Shield, { className: "w-4 h-4" }), /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-semibold" }, getUserStatusLabel(user.status))
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs mt-1 opacity-75" },
    user.status === 'ACTIVE' && 'Account is active and fully accessible.',
    user.status === 'INVITATION_PENDING' && 'Invitation sent. Awaiting acceptance.',
    user.status === 'INACTIVE' && 'Account is deactivated. User cannot log in.'
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement(FolderKanban, { className: "w-3.5 h-3.5" }), "Project Involvement"

    ),
    involvements.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "text-sm text-slate-400 py-4 text-center border border-dashed border-slate-200 rounded-xl" }, "Not currently working on any project"

    ) : /*#__PURE__*/

    React.createElement("div", { className: "space-y-2" },
    involvements.map(({ project, role, isPm }) => /*#__PURE__*/
    React.createElement("div", { key: project.id, className: "flex items-center justify-between px-4 py-3 rounded-xl border border-slate-100 hover:bg-slate-50 transition-colors" }, /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5" },
      project.key && React.createElement("span", { className: "font-mono text-[10px] font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200" }, project.key),
      React.createElement("span", { className: "text-sm font-semibold text-slate-800 truncate" }, project.name)
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-xs text-slate-400 mt-0.5" },
    `${assignedTaskCount(project.id)} task(s) assigned • Status: ${project.status}`
    )
    ), /*#__PURE__*/
    React.createElement("span", { className: `text-[11px] font-bold px-2.5 py-1 rounded-full border shadow-2xs ${isPm ? 'bg-teal-50 text-teal-700 border-teal-200' : 'bg-slate-100 text-slate-700 border-slate-200'}` }, role)
    )
    )
    )

    )
    )
    )
    ));

};