import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, FolderKanban, AlertTriangle, ExternalLink, ArrowRight, User
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { Avatar } from '../../components/common/Avatar';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate, isOverdue } from '../../utils/dateUtils';
import { getProjectUrl } from '../../utils/idUtils';
import { getEffectiveProjectRole, isCancelledWorkItem } from '../../utils/roleUtils';
import { computeProjectCardMetrics } from '../../utils/sprintIssues';

const ACCENT_COLORS = [
  'bg-blue-600',
  'bg-teal-600',
  'bg-indigo-600',
  'bg-amber-500',
  'bg-purple-600',
  'bg-emerald-600'
];

const statusColors = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  PLANNING: 'bg-blue-50 text-blue-700 border border-blue-200',
  ON_HOLD: 'bg-amber-50 text-amber-700 border border-amber-200',
  COMPLETED: 'bg-teal-50 text-teal-700 border border-teal-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border border-slate-200',
  ARCHIVED: 'bg-purple-50 text-purple-700 border border-purple-200'
};

export const MemberProjectsPage = () => {
  const navigate = useNavigate();
  const { currentUser, token } = useAuthStore();
  const {
    projects, users, workflows, tasks, teams, sprints,
    fetchProjects, fetchTasks, fetchSprints, fetchUsers
  } = useAppStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    if (fetchProjects) fetchProjects(token);
    if (fetchTasks) fetchTasks(token);
    if (fetchSprints) fetchSprints(token);
    if (fetchUsers) fetchUsers(token);
  }, [fetchProjects, fetchTasks, fetchSprints, fetchUsers, token]);

  // Projects where member has direct membership, assigned tasks, or member's team is assigned.
  // ADMIN and PM roles bypass membership entirely and see every project in the organization.
  const activeProjects = projects.filter((project) => !project.isArchived);
  const memberProjects = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'ADMIN' || currentUser.role === 'PROJECT_MANAGER') {
      return activeProjects;
    }

    const uid = currentUser.id;
    const uemail = currentUser.email?.toLowerCase();

    // Collect all team IDs that this member belongs to
    const userTeamIds = teams
      .filter((t) => (Array.isArray(t.memberIds) && t.memberIds.includes(uid)) || t.teamLeaderId === uid)
      .map((t) => t.id);
    if (currentUser.teamId && !userTeamIds.includes(currentUser.teamId)) {
      userTeamIds.push(currentUser.teamId);
    }

    const filteredProjects = activeProjects.filter((project) => {
      // 1. Direct project membership (from project_memberships table)
      if (
        Array.isArray(project.memberships) &&
        project.memberships.some(
          (m) =>
            m.userId === uid ||
            m.user?.id === uid ||
            (uemail && (m.user?.email?.toLowerCase() === uemail || m.userId?.toLowerCase() === uemail))
        )
      ) {
        return true;
      }

      // 2. Member's team is linked to the project
      if (
        Array.isArray(project.teamIds) &&
        project.teamIds.some((tid) => userTeamIds.includes(tid))
      ) {
        return true;
      }

      // 3. Member has assigned tasks in this project
      const hasAssignedTasks = tasks.some(
        (t) =>
          t.projectId === project.id &&
          (t.assigneeId === uid || (uemail && t.assigneeEmail?.toLowerCase() === uemail))
      );
      if (hasAssignedTasks) return true;

      // 4. Primary PM or Assistant PM
      if (
        project.projectManagerId === uid ||
        (uemail && project.projectManagerId?.toLowerCase() === uemail) ||
        project.assistantPmId === uid ||
        (uemail && project.assistantPmId?.toLowerCase() === uemail)
      ) {
        return true;
      }

      return false;
    });

    const hasAccess =
      currentUser.role === 'ADMIN' ||
      (Array.isArray(currentUser.approvedModules) &&
        currentUser.approvedModules.includes('PROJECT_MANAGEMENT')) ||
      currentUser.hasModuleAccess;

    if (filteredProjects.length === 0 && hasAccess) {
      return activeProjects;
    }

    return filteredProjects;
  }, [activeProjects, currentUser, teams, tasks]);

  const filtered = useMemo(() => {
    return memberProjects.filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.description?.toLowerCase().includes(search.toLowerCase()) ||
        p.key?.toLowerCase().includes(search.toLowerCase());

      if (!matchesSearch) return false;

      if (statusFilter === 'ACTIVE') return p.status === 'ACTIVE';
      if (statusFilter === 'PLANNING') return p.status === 'PLANNING';
      if (statusFilter === 'ON_HOLD') return p.status === 'ON_HOLD';
      if (statusFilter === 'COMPLETED') return p.status === 'COMPLETED';
      return true;
    });
  }, [memberProjects, search, statusFilter]);

  return (
    <div className="space-y-4 animate-fade-in pb-8">
      {/* Page Header (Compact like Admin/PM Projects) */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight font-display">
              Projects
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
              {memberProjects.filter((p) => p.status === 'ACTIVE').length} Active
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            {currentUser?.role === 'ADMIN'
              ? `${memberProjects.length} total projects in this organization`
              : `${memberProjects.length} active projects in your portfolio`}
          </p>
        </div>
      </div>

      {/* Compact Toolbar: Search + Status Tabs */}
      <div className="bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search projects by name, key, or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500 transition"
          />
        </div>

        <div className="flex items-center gap-0.5 bg-slate-100/90 p-0.5 rounded-xl overflow-x-auto no-scrollbar">
          {[
            { id: 'ALL', label: 'All Projects' },
            { id: 'ACTIVE', label: 'Active' },
            { id: 'PLANNING', label: 'Planning' },
            { id: 'ON_HOLD', label: 'On Hold' },
            { id: 'COMPLETED', label: 'Completed' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-white text-teal-700 font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Reduced Size 3-Column Grid Matching Other Pages */}
      {filtered.length === 0 ? (
        <div className="card bg-white rounded-2xl p-8 border border-slate-200/90 text-center">
          <EmptyState
            title="No projects found"
            description="You are currently not assigned to any matching projects."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 items-stretch">
          {filtered.map((project, idx) => {
            const pm = users.find((u) => u.id === project.projectManagerId);
            const {
              doneTasks,
              totalTasks,
              completionRate,
              activeSprintLabel
            } = computeProjectCardMetrics(project, tasks, sprints);
            const overdue = isOverdue(project.targetDate) && project.status !== 'COMPLETED';
            const accentColor = ACCENT_COLORS[idx % ACCENT_COLORS.length];

            // Current member's specific task count in this project
            const myProjectTasks = tasks.filter(
              (t) => t.projectId === project.id && t.assigneeId === currentUser?.id && !isCancelledWorkItem(t)
            );
            const myCompletedTasks = myProjectTasks.filter((t) => t.status === 'DONE').length;

            const myMembership = Array.isArray(project.memberships)
              ? project.memberships.find(
                  (m) =>
                    m.userId === currentUser?.id ||
                    m.user?.id === currentUser?.id ||
                    (currentUser?.email && m.user?.email?.toLowerCase() === currentUser?.email?.toLowerCase())
                )
              : null;

            const effectiveRole = getEffectiveProjectRole(project, currentUser);

            return (
              <div
                key={project.id}
                onClick={() => navigate(getProjectUrl(project, effectiveRole))}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xs hover:border-slate-300 transition-all overflow-hidden flex flex-col justify-between group cursor-pointer"
              >
                {/* Top Colored Accent Stripe */}
                <div className={`h-1.5 w-full ${accentColor}`} />

                {/* Card Body */}
                <div className="p-4 space-y-3 flex-1">
                  {/* Top Key and Status */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      {project.key && (
                        <span className="font-mono text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200/80">
                          {project.key}
                        </span>
                      )}
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${statusColors[project.status] || 'bg-slate-100 text-slate-700'}`}>
                        {project.status}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        effectiveRole === 'PROJECT_MANAGER'
                          ? 'bg-teal-50 text-teal-700 border border-teal-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}>
                        {effectiveRole === 'PROJECT_MANAGER' ? 'Project Manager' : (myMembership?.role || 'Member')}
                      </span>
                    </div>

                    <div className="text-[10px] text-teal-600 font-semibold group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                      <span>Open</span>
                      <ArrowRight className="w-3 h-3" />
                    </div>
                  </div>

                  {/* Title and Description */}
                  <div>
                    <h3 className="text-sm font-black text-slate-900 group-hover:text-teal-700 transition leading-snug truncate">
                      {project.name}
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      {project.description || 'No project description provided.'}
                    </p>
                  </div>

                  {/* Progress & Task Box */}
                  <div className="p-2.5 rounded-xl bg-slate-50/70 border border-slate-100 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium text-[11px]">Completion Rate</span>
                      <span className="font-mono font-black text-slate-800">{completionRate}%</span>
                    </div>

                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${accentColor} transition-all duration-700`}
                        style={{ width: `${completionRate}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5">
                      <span>
                        Tasks: <strong className="text-slate-800">{doneTasks}/{totalTasks} Done</strong>
                        {myProjectTasks.length > 0 && (
                          <span className="ml-1 text-teal-600 font-semibold">
                            (Mine: {myCompletedTasks}/{myProjectTasks.length})
                          </span>
                        )}
                      </span>
                      <span>
                        Sprint: <strong className="text-slate-800">{activeSprintLabel}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Footer: PM info & Overdue Status */}
                <div className="px-4 py-2.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0" title={pm ? `Project Manager: ${pm.name}` : undefined}>
                    <Avatar name={pm?.name || 'Unassigned'} color={pm?.avatarColor} size="xs" />
                    <span className="truncate text-slate-700 font-medium text-[11px]">
                      {pm ? pm.name : 'Unassigned PM'}
                    </span>
                  </div>

                  {overdue ? (
                    <span className="text-[10px] font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                      <AlertTriangle className="w-3 h-3" />
                      <span>Overdue</span>
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400 font-medium shrink-0">
                      Target: {formatDate(project.targetDate)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MemberProjectsPage;
