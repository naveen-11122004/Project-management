import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { Avatar } from '../../components/common/Avatar';
import { RoleBadge, PriorityBadge, StatusBadge } from '../../components/common/Badges';
import { EmptyState } from '../../components/common/EmptyState';
import {
  Users, Search, FolderKanban, AlertTriangle,
  X, BarChart3, MoreVertical, Eye, ClipboardList, ShieldAlert } from
'lucide-react';
import { isOverdue, getDueDateLabel, getDueDateClass } from '../../utils/dateUtils';
import { getProjectUrl } from '../../utils/idUtils';
import { issuePath } from '../../utils/issueUrl';


const CAPACITY = 5;



function getWorkloadLevel(activeCount) {
  if (activeCount > CAPACITY) return 'Overloaded';
  if (activeCount >= Math.ceil(CAPACITY * 0.6)) return 'High';
  return 'Normal';
}

function getWorkloadBarColor(level) {
  if (level === 'Overloaded') return '#ef4444';
  if (level === 'High') return '#f59e0b';
  return '#0d9488';
}

export const TeamPage = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuthStore();
  const { teams, users, tasks, projects } = useAppStore();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [projectFilter, setProjectFilter] = useState('ALL');
  const [workloadFilter, setWorkloadFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedMember, setSelectedMember] = useState(null);
  const [menuOpenId, setMenuOpenId] = useState(null);

  // ADMIN bypasses team membership: every team member in the org is listed.
  const isAdmin = currentUser?.role === 'ADMIN';
  // ADMIN and PROJECT_MANAGER have organization-wide visibility of users/teams;
  // TEAM_LEADER stays scoped to its own team.
  const seeAllUsers = isAdmin || currentUser?.role === 'PROJECT_MANAGER';
  const myTeam = teams.find((t) => t.id === currentUser?.teamId);
  const teamMembers = seeAllUsers ?
  users :
  myTeam ?
  myTeam.memberIds.map((id) => users.find((u) => u.id === id)).filter(Boolean) :
  [];

  const memberData = useMemo(() => {
    return teamMembers.map((member) => {
      const memberTasks = tasks.filter((t) => t.assigneeId === member.id);
      const activeCount = memberTasks.filter((t) => t.status !== 'DONE').length;
      const doneCount = memberTasks.filter((t) => t.status === 'DONE').length;
      const overdueCount = memberTasks.filter((t) => t.status !== 'DONE' && isOverdue(t.dueDate)).length;
      const blockedCount = memberTasks.filter((t) => t.status === 'BLOCKED').length;
      const workloadLevel = getWorkloadLevel(activeCount);
      const workloadPct = Math.min(100, Math.round(activeCount / CAPACITY * 100));
      const assignedProjectIds = [...new Set(memberTasks.map((t) => t.projectId))];
      const assignedProjects = assignedProjectIds.map((pid) => projects.find((p) => p.id === pid)).filter(Boolean);
      const activeTasks = memberTasks.filter((t) => t.status !== 'DONE');
      const completedTasks = memberTasks.filter((t) => t.status === 'DONE');
      const overdueTasks = memberTasks.filter((t) => t.status !== 'DONE' && isOverdue(t.dueDate));
      const blockedTasks = memberTasks.filter((t) => t.status === 'BLOCKED');
      return {
        member, memberTasks, activeCount, doneCount, overdueCount, blockedCount,
        workloadLevel, workloadPct, assignedProjects, assignedProjectIds,
        activeTasks, completedTasks, overdueTasks, blockedTasks
      };
    });
  }, [teamMembers, tasks, projects]);

  const teamSummary = useMemo(() => {
    const totalMembers = memberData.length;
    const activeMembers = memberData.filter((m) => m.activeCount > 0).length;
    const totalOverdue = memberData.reduce((s, m) => s + m.overdueCount, 0);
    const totalBlocked = memberData.reduce((s, m) => s + m.blockedCount, 0);
    const totalActive = memberData.reduce((s, m) => s + m.activeCount, 0);
    const totalDone = memberData.reduce((s, m) => s + m.doneCount, 0);
    const totalTasks = totalActive + totalDone;
    const avgCompletion = totalTasks > 0 ? Math.round(totalDone / totalTasks * 100) : 0;
    const teamWorkload = totalActive;
    return { totalMembers, activeMembers, totalOverdue, totalBlocked, totalActive, totalDone, avgCompletion, teamWorkload };
  }, [memberData]);

  const allProjectIds = useMemo(() => {
    const ids = new Set();
    memberData.forEach((m) => m.assignedProjectIds.forEach((id) => ids.add(id)));
    return [...ids];
  }, [memberData]);

  const filteredMembers = useMemo(() => {
    return memberData.filter((m) => {
      if (search) {
        const q = search.toLowerCase();
        if (!m.member.name.toLowerCase().includes(q) && !m.member.email.toLowerCase().includes(q)) return false;
      }
      if (roleFilter !== 'ALL' && m.member.role !== roleFilter) return false;
      if (projectFilter !== 'ALL' && !m.assignedProjectIds.includes(projectFilter)) return false;
      if (workloadFilter !== 'ALL' && m.workloadLevel !== workloadFilter) return false;
      if (statusFilter === 'overloaded' && m.workloadLevel !== 'Overloaded') return false;
      if (statusFilter === 'has-overdue' && m.overdueCount === 0) return false;
      if (statusFilter === 'available' && m.workloadLevel !== 'Normal') return false;
      return true;
    });
  }, [memberData, search, roleFilter, projectFilter, workloadFilter, statusFilter]);

  const handleCountClick = (member, filterType) => {
    switch (filterType) {
      case 'active':navigate(`/tl/tasks?assignee=${member.id}&status=active`);break;
      case 'done':navigate(`/tl/tasks?assignee=${member.id}&status=DONE`);break;
      case 'overdue':navigate(`/tl/tasks?assignee=${member.id}&overdue=true`);break;
      case 'blocked':navigate(`/tl/tasks?assignee=${member.id}&status=BLOCKED`);break;
    }
  };

  const hasActiveFilters = search || roleFilter !== 'ALL' || projectFilter !== 'ALL' || workloadFilter !== 'ALL' || statusFilter !== 'ALL';

  if (teamMembers.length === 0) {
    return (/*#__PURE__*/
      React.createElement("div", { className: "space-y-6 animate-fade-in" }, /*#__PURE__*/
      React.createElement("div", null, /*#__PURE__*/
      React.createElement("h1", { className: "page-title" }, seeAllUsers ? 'Teams' : myTeam?.name || 'My Team'), /*#__PURE__*/
      React.createElement("p", { className: "page-subtitle" }, "0 active team members")
      ), /*#__PURE__*/
      React.createElement("div", { className: "card" }, /*#__PURE__*/
      React.createElement(EmptyState, { icon: Users, title: "No Team Members", description: seeAllUsers ? "No users found in this organization yet." : myTeam ? "Your team doesn't have any members assigned yet." : "You don't have a team assigned." })
      )
      ));

  }

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-3.5 animate-fade-in" }, /*#__PURE__*/

    React.createElement("div", { className: "flex flex-col md:flex-row md:items-center justify-between gap-2 pb-0.5" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h1", { className: "page-title" }, seeAllUsers ? 'All Teams' : 'Development Team'), /*#__PURE__*/
    React.createElement("p", { className: "page-subtitle" },
    teamMembers.length, " team member", teamMembers.length !== 1 ? 's' : '',
    seeAllUsers ? ' across every team' : ''
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200/90 shadow-2xs text-xs font-semibold flex-wrap" }, /*#__PURE__*/
    React.createElement("span", { className: "text-slate-600" }, /*#__PURE__*/React.createElement("strong", { className: "text-slate-900" }, teamSummary.totalMembers), " Members"), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-300" }, "·"), /*#__PURE__*/
    React.createElement("span", { className: "text-blue-700 font-bold" }, teamSummary.activeMembers, " Active"), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-300" }, "·"), /*#__PURE__*/
    React.createElement("span", { className: "text-emerald-600 font-bold" }, teamSummary.totalDone, " Done"), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-300" }, "·"), /*#__PURE__*/
    React.createElement("span", { className: "text-rose-600 font-bold" }, teamSummary.totalOverdue, " Overdue"), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-300" }, "·"), /*#__PURE__*/
    React.createElement("span", { className: "text-amber-600 font-bold" }, teamSummary.totalBlocked, " Blocked"), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-300" }, "·"), /*#__PURE__*/
    React.createElement("span", { className: "text-indigo-600 font-bold" }, teamSummary.avgCompletion, "% Avg Done")
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "bg-white rounded-xl border border-slate-200 p-2 flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "relative flex-1 min-w-[180px]" }, /*#__PURE__*/
    React.createElement(Search, { className: "absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      placeholder: "Search members...",
      value: search,
      onChange: (e) => setSearch(e.target.value),
      className: "w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d9488]/30 focus:border-[#0d9488] transition-all" }
    )
    ), /*#__PURE__*/
    React.createElement("select", { value: roleFilter, onChange: (e) => setRoleFilter(e.target.value), className: "py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d9488]/30 appearance-none cursor-pointer min-w-[105px]" }, /*#__PURE__*/
    React.createElement("option", { value: "ALL" }, "All Roles"), /*#__PURE__*/
    React.createElement("option", { value: "TEAM_LEADER" }, "Team Leader"), /*#__PURE__*/
    React.createElement("option", { value: "MEMBER" }, "Member"), /*#__PURE__*/
    React.createElement("option", { value: "PROJECT_MANAGER" }, "Project Manager")
    ), /*#__PURE__*/
    React.createElement("select", { value: projectFilter, onChange: (e) => setProjectFilter(e.target.value), className: "py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d9488]/30 appearance-none cursor-pointer min-w-[115px]" }, /*#__PURE__*/
    React.createElement("option", { value: "ALL" }, "All Projects"),
    allProjectIds.map((pid) => {
      const p = projects.find((pr) => pr.id === pid);
      return p ? /*#__PURE__*/React.createElement("option", { key: pid, value: pid }, p.name) : null;
    })
    ), /*#__PURE__*/
    React.createElement("select", { value: workloadFilter, onChange: (e) => setWorkloadFilter(e.target.value), className: "py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d9488]/30 appearance-none cursor-pointer min-w-[115px]" }, /*#__PURE__*/
    React.createElement("option", { value: "ALL" }, "All Workloads"), /*#__PURE__*/
    React.createElement("option", { value: "Normal" }, "Normal"), /*#__PURE__*/
    React.createElement("option", { value: "High" }, "High"), /*#__PURE__*/
    React.createElement("option", { value: "Overloaded" }, "Overloaded")
    ), /*#__PURE__*/
    React.createElement("select", { value: statusFilter, onChange: (e) => setStatusFilter(e.target.value), className: "py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d9488]/30 appearance-none cursor-pointer min-w-[105px]" }, /*#__PURE__*/
    React.createElement("option", { value: "ALL" }, "All Status"), /*#__PURE__*/
    React.createElement("option", { value: "has-overdue" }, "Has Overdue"), /*#__PURE__*/
    React.createElement("option", { value: "overloaded" }, "Overloaded"), /*#__PURE__*/
    React.createElement("option", { value: "available" }, "Available")
    ),
    hasActiveFilters && /*#__PURE__*/
    React.createElement("button", { onClick: () => {setSearch('');setRoleFilter('ALL');setProjectFilter('ALL');setWorkloadFilter('ALL');setStatusFilter('ALL');}, className: "px-2 py-1.5 text-[10px] font-bold text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors" }, "Clear"

    )

    ),


    filteredMembers.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-2xl border border-slate-200 p-6" }, /*#__PURE__*/
    React.createElement(EmptyState, { icon: Users, title: "No members match filters", description: "Try adjusting your search or filters." })
    ) : /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5" },
    filteredMembers.map(({ member, activeCount, doneCount, overdueCount, blockedCount, workloadLevel, workloadPct, assignedProjects }) => {
      const barColor = getWorkloadBarColor(workloadLevel);

      return (/*#__PURE__*/
        React.createElement("div", {
          key: member.id,
          className: "bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xl hover:border-slate-300 transition-all duration-300 p-4 space-y-3.5 flex flex-col justify-between" }, /*#__PURE__*/


        React.createElement("div", { className: "flex items-center justify-between pb-3 border-b border-slate-100 gap-2" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2.5 min-w-0" }, /*#__PURE__*/
        React.createElement(Avatar, { name: member.name, color: member.avatarColor, size: "sm", className: "rounded-xl shadow-xs shrink-0" }), /*#__PURE__*/
        React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5 min-w-0" }, /*#__PURE__*/
        React.createElement("h3", { className: "text-xs font-black text-slate-900 truncate" }, member.name), /*#__PURE__*/
        React.createElement(RoleBadge, { role: member.role, short: true, className: "shrink-0 text-[9px] font-extrabold px-1.5 py-0.2" })
        ), /*#__PURE__*/
        React.createElement("p", { className: "text-[10px] text-slate-400 truncate" }, member.email)
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "flex items-center gap-1.5 shrink-0" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-100" }, /*#__PURE__*/
        React.createElement("div", { className: "relative w-8 h-8 flex items-center justify-center shrink-0" }, /*#__PURE__*/
        React.createElement("svg", { className: "w-8 h-8 -rotate-90 pointer-events-none", viewBox: "0 0 36 36" }, /*#__PURE__*/
        React.createElement("path", {
          className: "text-slate-200",
          strokeWidth: "3",
          stroke: "currentColor",
          fill: "none",
          d: "M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" }
        ),
        workloadPct > 0 && /*#__PURE__*/
        React.createElement("path", {
          strokeWidth: "3",
          strokeDasharray: `${workloadPct}, 100`,
          strokeLinecap: "round",
          stroke: barColor,
          fill: "none",
          d: "M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" }
        )

        ), /*#__PURE__*/
        React.createElement("span", { className: "absolute text-[8px] font-mono font-black", style: { color: barColor } },
        workloadPct, "%"
        )
        ), /*#__PURE__*/
        React.createElement("div", { className: "text-right" }, /*#__PURE__*/
        React.createElement("div", { className: "text-[8px] font-bold text-slate-400 uppercase tracking-wider" }, "Load"), /*#__PURE__*/
        React.createElement("div", { className: "text-[10px] font-black", style: { color: barColor } },
        activeCount, "/", CAPACITY, " ", workloadLevel === 'Normal' ? activeCount === 0 ? 'Free' : 'Normal' : workloadLevel
        )
        )
        ), /*#__PURE__*/

        React.createElement("div", { className: "relative" }, /*#__PURE__*/
        React.createElement("button", {
          onClick: () => setMenuOpenId(menuOpenId === member.id ? null : member.id),
          className: "p-1 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer",
          title: "Actions" }, /*#__PURE__*/

        React.createElement(MoreVertical, { className: "w-3.5 h-3.5" })
        ),
        menuOpenId === member.id && /*#__PURE__*/
        React.createElement("div", { className: "absolute right-0 top-full mt-1 z-50 w-36 bg-white rounded-xl shadow-xl border border-slate-200 py-1 animate-in fade-in" }, /*#__PURE__*/
        React.createElement("button", {
          onClick: () => {setSelectedMember(member);setMenuOpenId(null);},
          className: "w-full flex items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 font-medium" }, /*#__PURE__*/

        React.createElement(Eye, { className: "w-3.5 h-3.5 text-blue-600" }), " View Details"
        ), /*#__PURE__*/
        React.createElement("button", {
          onClick: () => {navigate(`/tl/tasks?assignee=${member.id}`);setMenuOpenId(null);},
          className: "w-full flex items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 font-medium" }, /*#__PURE__*/

        React.createElement(ClipboardList, { className: "w-3.5 h-3.5 text-blue-600" }), " View Tasks"
        )
        )

        )
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "grid grid-cols-4 gap-1.5 text-center" }, /*#__PURE__*/

        React.createElement("button", {
          onClick: () => handleCountClick(member, 'active'),
          className: `py-1.5 px-1 rounded-xl transition-all cursor-pointer ${
          activeCount > 0 ?
          'bg-blue-100/90 hover:bg-blue-100 border border-blue-300 text-blue-900 shadow-2xs' :
          'bg-blue-50/70 hover:bg-blue-100/80 border border-blue-200/80 text-blue-800'}`,

          title: "View active tasks" }, /*#__PURE__*/

        React.createElement("span", { className: "text-xs font-black block text-blue-800" }, activeCount), /*#__PURE__*/
        React.createElement("span", { className: "text-[9px] font-extrabold text-blue-600" }, "Active")
        ), /*#__PURE__*/


        React.createElement("button", {
          onClick: () => handleCountClick(member, 'done'),
          className: `py-1.5 px-1 rounded-xl transition-all cursor-pointer ${
          doneCount > 0 ?
          'bg-emerald-100/90 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 shadow-2xs' :
          'bg-emerald-50/70 hover:bg-emerald-100/80 border border-emerald-200/80 text-emerald-800'}`,

          title: "View completed tasks" }, /*#__PURE__*/

        React.createElement("span", { className: "text-xs font-black block text-emerald-800" }, doneCount), /*#__PURE__*/
        React.createElement("span", { className: "text-[9px] font-extrabold text-emerald-600" }, "Done")
        ), /*#__PURE__*/


        React.createElement("button", {
          onClick: () => handleCountClick(member, 'overdue'),
          className: `py-1.5 px-1 rounded-xl transition-all cursor-pointer ${
          overdueCount > 0 ?
          'bg-rose-100 hover:bg-rose-200 border border-rose-300 text-rose-900 shadow-2xs animate-pulse' :
          'bg-rose-50/50 hover:bg-rose-100/60 border border-rose-100 text-slate-400'}`,

          title: "View overdue tasks" }, /*#__PURE__*/

        React.createElement("span", { className: `text-xs font-bold block ${overdueCount > 0 ? 'text-rose-700 font-black' : 'text-slate-400'}` },
        overdueCount
        ), /*#__PURE__*/
        React.createElement("span", { className: `text-[9px] font-bold ${overdueCount > 0 ? 'text-rose-700 font-extrabold' : 'text-rose-600/70'}` }, "Overdue"

        )
        ), /*#__PURE__*/


        React.createElement("button", {
          onClick: () => handleCountClick(member, 'blocked'),
          className: `py-1.5 px-1 rounded-xl transition-all cursor-pointer ${
          blockedCount > 0 ?
          'bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 shadow-2xs' :
          'bg-amber-50/50 hover:bg-amber-100/60 border border-amber-100 text-slate-400'}`,

          title: "View blocked tasks" }, /*#__PURE__*/

        React.createElement("span", { className: `text-xs font-bold block ${blockedCount > 0 ? 'text-amber-700 font-black' : 'text-slate-400'}` },
        blockedCount
        ), /*#__PURE__*/
        React.createElement("span", { className: `text-[9px] font-bold ${blockedCount > 0 ? 'text-amber-700 font-extrabold' : 'text-amber-600/70'}` }, "Blocked"

        )
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "pt-2 flex items-center justify-between text-xs gap-2" }, /*#__PURE__*/
        React.createElement("div", { className: "min-w-0 flex-1 truncate" },
        overdueCount > 0 ? /*#__PURE__*/
        React.createElement("button", {
          onClick: () => handleCountClick(member, 'overdue'),
          className: "flex items-center gap-1.5 text-[11px] font-extrabold text-rose-600 hover:underline cursor-pointer truncate" }, /*#__PURE__*/

        React.createElement("span", null, "⚠️"), /*#__PURE__*/
        React.createElement("span", { className: "truncate" }, overdueCount, " overdue task", overdueCount !== 1 ? 's' : '')
        ) :
        assignedProjects.length > 0 && assignedProjects[0] ? /*#__PURE__*/
        React.createElement("button", {
          onClick: () => navigate(getProjectUrl(assignedProjects[0], 'TEAM_LEADER')),
          className: "flex items-center gap-1.5 text-[11px] font-bold text-slate-700 hover:text-blue-600 transition-colors cursor-pointer truncate" }, /*#__PURE__*/

        React.createElement("span", { className: "w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" }), /*#__PURE__*/
        React.createElement("span", { className: "truncate" }, assignedProjects[0].name), /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] font-mono text-blue-600 shrink-0 font-extrabold" }, "(", assignedProjects[0].progress, "%)")
        ) : /*#__PURE__*/

        React.createElement("div", { className: "flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 truncate" }, /*#__PURE__*/
        React.createElement("span", { className: "w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse shrink-0" }), /*#__PURE__*/
        React.createElement("span", { className: "truncate" }, "Ready for assignment")
        )

        ), /*#__PURE__*/

        React.createElement("button", {
          onClick: () => setSelectedMember(member),
          className: "px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/90 text-slate-700 hover:text-slate-900 border border-slate-200/90 font-bold text-[11px] transition-all flex items-center gap-1 shrink-0 cursor-pointer" }, /*#__PURE__*/

        React.createElement("span", null, "View Details"), /*#__PURE__*/
        React.createElement("span", { className: "text-slate-400" }, "→")
        )
        )
        ));

    })
    ), /*#__PURE__*/



    React.createElement("div", { className: "bg-white rounded-2xl border border-slate-200/90 p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-3 pb-2 border-b border-slate-100" }, /*#__PURE__*/
    React.createElement(BarChart3, { className: "w-4 h-4 text-[#0d9488]" }), /*#__PURE__*/
    React.createElement("h2", { className: "text-xs font-extrabold text-slate-800" }, "Team Performance Overview")
    ), /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5" },
    [
    { value: teamSummary.totalDone, label: 'Completed', color: '#10b981', bg: '#ecfdf5' },
    { value: teamSummary.totalActive, label: 'In Progress', color: '#3b82f6', bg: '#eff6ff' },
    { value: teamSummary.totalOverdue, label: 'Overdue', color: '#ef4444', bg: '#fef2f2' },
    { value: teamSummary.totalBlocked, label: 'Blocked', color: '#f59e0b', bg: '#fffbeb' },
    { value: `${teamSummary.avgCompletion}%`, label: 'Avg Completion', color: '#0d9488', bg: '#f0fdfa' },
    { value: teamSummary.teamWorkload, label: 'Team Workload', color: '#6366f1', bg: '#eef2ff' }].
    map((s) => /*#__PURE__*/
    React.createElement("div", { key: s.label, className: "p-2.5 rounded-xl text-center", style: { backgroundColor: s.bg } }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-black font-display", style: { color: s.color } }, s.value), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500 font-semibold mt-0.5" }, s.label)
    )
    )
    )
    ),


    selectedMember && (() => {
      const mData = memberData.find((m) => m.member.id === selectedMember.id);
      if (!mData) return null;
      const { member, activeTasks, completedTasks, overdueTasks, blockedTasks, assignedProjects, workloadLevel, workloadPct } = mData;
      const barColor = getWorkloadBarColor(workloadLevel);

      return (/*#__PURE__*/
        React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm", onClick: () => setSelectedMember(null) }, /*#__PURE__*/
        React.createElement("div", { className: "bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[85vh] overflow-y-auto border border-slate-200", onClick: (e) => e.stopPropagation() }, /*#__PURE__*/

        React.createElement("div", { className: "sticky top-0 bg-white z-10 flex items-center justify-between p-5 border-b border-slate-100" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/
        React.createElement(Avatar, { name: member.name, color: member.avatarColor, size: "lg" }), /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("h2", { className: "text-base font-bold text-slate-900" }, member.name), /*#__PURE__*/
        React.createElement("p", { className: "text-xs text-slate-500" }, member.email), /*#__PURE__*/
        React.createElement("div", { className: "mt-1 flex items-center gap-2" }, /*#__PURE__*/
        React.createElement(RoleBadge, { role: member.role }),
        member.jobTitle && /*#__PURE__*/React.createElement("span", { className: "text-[10px] text-slate-400" }, member.jobTitle)
        )
        )
        ), /*#__PURE__*/
        React.createElement("button", { onClick: () => setSelectedMember(null), className: "p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600" }, /*#__PURE__*/
        React.createElement(X, { className: "w-5 h-5" })
        )
        ), /*#__PURE__*/

        React.createElement("div", { className: "p-5 space-y-5" }, /*#__PURE__*/

        React.createElement("div", { className: "grid grid-cols-4 gap-3" },
        [
        { value: activeTasks.length, label: 'Active', color: '#0d9488', bg: '#f0fdfa' },
        { value: completedTasks.length, label: 'Completed', color: '#10b981', bg: '#ecfdf5' },
        { value: overdueTasks.length, label: 'Overdue', color: '#ef4444', bg: '#fef2f2' },
        { value: blockedTasks.length, label: 'Blocked', color: '#eab308', bg: '#fefce8' }].
        map((s) => /*#__PURE__*/
        React.createElement("div", { key: s.label, className: "p-3 rounded-xl text-center", style: { backgroundColor: s.bg } }, /*#__PURE__*/
        React.createElement("div", { className: "text-xl font-bold font-display", style: { color: s.color } }, s.value), /*#__PURE__*/
        React.createElement("div", { className: "text-[10px] text-slate-500 font-medium" }, s.label)
        )
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "p-3 rounded-xl bg-slate-50 border border-slate-100" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between mb-1.5" }, /*#__PURE__*/
        React.createElement("span", { className: "text-xs font-bold text-slate-600" }, "Workload"), /*#__PURE__*/
        React.createElement("span", { className: "text-xs font-bold", style: { color: barColor } }, workloadLevel, " (", activeTasks.length, "/", CAPACITY, " tasks)")
        ), /*#__PURE__*/
        React.createElement("div", { className: "w-full bg-slate-200 rounded-full h-2" }, /*#__PURE__*/
        React.createElement("div", { className: "h-full rounded-full transition-all", style: { width: `${workloadPct}%`, backgroundColor: barColor } })
        )
        ),


        assignedProjects.length > 0 && /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("h3", { className: "text-xs font-bold text-slate-700 mb-2" }, "Assigned Projects"), /*#__PURE__*/
        React.createElement("div", { className: "flex flex-wrap gap-2" },
        assignedProjects.map((p) => p && /*#__PURE__*/
        React.createElement("span", { key: p.id, className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-100 text-[11px] text-slate-600 cursor-pointer hover:bg-slate-100", onClick: () => {setSelectedMember(null);navigate(getProjectUrl(p, 'TEAM_LEADER'));} }, /*#__PURE__*/
        React.createElement("div", { className: "w-1.5 h-1.5 rounded-full", style: { backgroundColor: p.status === 'ACTIVE' ? '#10b981' : '#94a3b8' } }),
        p.name, /*#__PURE__*/
        React.createElement("span", { className: "text-[9px] text-slate-400" }, p.progress, "%")
        )
        )
        )
        ), /*#__PURE__*/



        React.createElement("div", null, /*#__PURE__*/
        React.createElement("h3", { className: "text-xs font-bold text-slate-700 mb-2" }, "Assigned Tasks (", activeTasks.length + completedTasks.length, ")"),
        activeTasks.length + completedTasks.length === 0 ? /*#__PURE__*/
        React.createElement("p", { className: "text-xs text-slate-400 py-3 text-center" }, "No tasks assigned") : /*#__PURE__*/

        React.createElement("div", { className: "border border-slate-100 rounded-xl overflow-hidden" }, /*#__PURE__*/
        React.createElement("table", { className: "w-full text-left" }, /*#__PURE__*/
        React.createElement("thead", null, /*#__PURE__*/
        React.createElement("tr", { className: "bg-slate-50 text-[10px] font-bold text-slate-500 uppercase" }, /*#__PURE__*/
        React.createElement("th", { className: "px-3 py-2" }, "Task"), /*#__PURE__*/
        React.createElement("th", { className: "px-3 py-2" }, "Project"), /*#__PURE__*/
        React.createElement("th", { className: "px-3 py-2" }, "Priority"), /*#__PURE__*/
        React.createElement("th", { className: "px-3 py-2" }, "Status"), /*#__PURE__*/
        React.createElement("th", { className: "px-3 py-2" }, "Due Date")
        )
        ), /*#__PURE__*/
        React.createElement("tbody", { className: "divide-y divide-slate-50 text-[11px]" },
        [...activeTasks, ...completedTasks].slice(0, 10).map((task) => {
          const proj = projects.find((p) => p.id === task.projectId);
          return (/*#__PURE__*/
            React.createElement("tr", { key: task.id, className: "hover:bg-slate-50 cursor-pointer", onClick: () => {setSelectedMember(null);navigate(issuePath(task, '/tl/tasks'));} }, /*#__PURE__*/
            React.createElement("td", { className: "px-3 py-2 font-medium text-slate-800 truncate max-w-[180px]" }, task.title), /*#__PURE__*/
            React.createElement("td", { className: "px-3 py-2 text-slate-500" }, proj?.name || '—'), /*#__PURE__*/
            React.createElement("td", { className: "px-3 py-2" }, /*#__PURE__*/React.createElement(PriorityBadge, { priority: task.priority })), /*#__PURE__*/
            React.createElement("td", { className: "px-3 py-2" }, /*#__PURE__*/React.createElement(StatusBadge, { status: task.status, resolution: task.resolution })), /*#__PURE__*/
            React.createElement("td", { className: `px-3 py-2 ${getDueDateClass(task.dueDate)}` }, getDueDateLabel(task.dueDate))
            ));

        })
        )
        ),
        activeTasks.length + completedTasks.length > 10 && /*#__PURE__*/
        React.createElement("div", { className: "px-3 py-2 text-center border-t border-slate-100" }, /*#__PURE__*/
        React.createElement("button", { onClick: () => {setSelectedMember(null);navigate(`/tl/tasks?assignee=${member.id}`);}, className: "text-[10px] font-semibold text-[#0d9488] hover:text-[#0f766e]" }, "View all ",
        activeTasks.length + completedTasks.length, " tasks →"
        )
        )

        )

        )
        )
        )
        ));

    })()
    ));

};