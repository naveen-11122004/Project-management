import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, ArrowUpDown, AlertTriangle, Users, CalendarRange, Clock, MoreVertical, Pencil, Archive, Download } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { ProgressBar } from '../../components/common/ProgressBar';
import { Avatar } from '../../components/common/Avatar';
import { EmptyState } from '../../components/common/EmptyState';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { CreateProjectModal } from '../admin/CreateProjectModal';
import { EditProjectModal } from '../admin/EditProjectModal';
import { ExportProjectModal } from '../../components/projects/ExportProjectModal';
import { FolderKanban } from 'lucide-react';
import { formatDate, isOverdue } from '../../utils/dateUtils';
import { toUrlId, getProjectUrl } from '../../utils/idUtils';
import { canCreateProjects, canManageProjectSettings, canArchiveProjects, isCancelledWorkItem } from '../../utils/roleUtils';
import { computeProjectCardMetrics } from '../../utils/sprintIssues';




const STATUS_FILTERS = [
{ value: 'ALL', label: 'All' },
{ value: 'ACTIVE', label: 'Active' },
{ value: 'PLANNING', label: 'Planning' },
{ value: 'COMPLETED', label: 'Completed' },
{ value: 'ON_HOLD', label: 'On Hold' }];


const SORT_OPTIONS = [
{ value: 'name', label: 'Name' },
{ value: 'progress', label: 'Progress' },
{ value: 'targetDate', label: 'Due Date' },
{ value: 'updatedAt', label: 'Recently Updated' }];


const statusBadgeClass = (status) => {
  switch (status) {
    case 'ACTIVE':return 'badge-green';
    case 'PLANNING':return 'badge-blue';
    case 'COMPLETED':return 'badge-teal';
    case 'ON_HOLD':return 'badge-amber';
    case 'CANCELLED':return 'badge-red';
    default:return 'badge-gray';
  }
};

const ACCENT_COLORS = [
'bg-blue-600',
'bg-teal-600',
'bg-indigo-600',
'bg-amber-500',
'bg-purple-600',
'bg-emerald-600'];


export const PMProjectsPage = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuthStore();
  const {
    projects, users, workflows, sprints, teams, tasks, pis, updateProject,
    fetchProjects, fetchTasks, fetchSprints, fetchUsers
  } = useAppStore();

  useEffect(() => {
    if (fetchProjects) fetchProjects();
    if (fetchTasks) fetchTasks();
    if (fetchSprints) fetchSprints();
    if (fetchUsers) fetchUsers();
  }, [fetchProjects, fetchTasks, fetchSprints, fetchUsers]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState('updatedAt');
  const [sortAsc, setSortAsc] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [exportTarget, setExportTarget] = useState(null);
  const [menuFor, setMenuFor] = useState(null);
  const menuRef = useRef(null);

  const role = currentUser?.role;
  // Project administration guards (roleUtils) — Admin & PM may manage projects,
  // Team Leaders and Members are read-only.
  const canCreate = canCreateProjects(role);
  const canEdit = canManageProjectSettings(role);
  const canArchive = canArchiveProjects(role);

  // Close the card action menu when clicking outside of it.
  useEffect(() => {
    if (!menuFor) return;
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuFor(null);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuFor]);

  // ADMIN and PROJECT_MANAGER see every project (Access Any Project);
  // Archived projects stay hidden until they are restored.
  const activeProjects = projects.filter((p) => !p.isArchived);
  const myProjects = activeProjects;

  const handleArchiveToggle = () => {
    if (!archiveTarget) return;
    updateProject(archiveTarget.id, { isArchived: !archiveTarget.isArchived });
    setArchiveTarget(null);
    setMenuFor(null);
  };

  const enriched = useMemo(() => {
    return myProjects.map((project) => {
      const projectTasks = tasks.filter((t) => t.projectId === project.id && !isCancelledWorkItem(t));
      const overdueCount = projectTasks.filter((t) => t.status !== 'DONE' && isOverdue(t.dueDate)).length;
      const metrics = computeProjectCardMetrics(project, tasks, sprints);
      const projectTeams = teams.filter((t) => project.teamIds.includes(t.id));
      const pm = users.find((u) => u.id === project.projectManagerId);
      const workflow = workflows.find((w) => w.id === project.workflowId);
      const currentStage = workflow?.stages.find((s) => s.id === project.currentStageId);
      return {
        ...project,
        ...metrics,
        progress: metrics.completionRate,
        overdueCount,
        projectTeams,
        pm,
        currentStage
      };
    });
  }, [myProjects, tasks, sprints, teams, users, workflows]);

  const filtered = useMemo(() => {
    let result = enriched;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter((p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
    }
    if (statusFilter !== 'ALL') {
      result = result.filter((p) => p.status === statusFilter);
    }
    result = [...result].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'name':cmp = a.name.localeCompare(b.name);break;
        case 'progress':cmp = a.progress - b.progress;break;
        case 'targetDate':cmp = (a.targetDate || '').localeCompare(b.targetDate || '');break;
        case 'updatedAt':cmp = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();break;
      }
      return sortAsc ? cmp : -cmp;
    });
    return result;
  }, [enriched, search, statusFilter, sortKey, sortAsc]);

  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-4 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-start justify-between gap-4 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h1", { className: "page-title" }, "All Projects"), /*#__PURE__*/
    React.createElement("p", { className: "page-subtitle" },
      `${myProjects.length} project${myProjects.length !== 1 ? 's' : ''} across the organization`
    )
    ),
    canCreate && /*#__PURE__*/
    React.createElement("button", { className: "btn-primary", onClick: () => setShowCreate(true) }, /*#__PURE__*/
    React.createElement(Plus, { className: "w-4 h-4" }), "New Project"

    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "flex flex-wrap items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "relative flex-1 min-w-[200px] max-w-md" }, /*#__PURE__*/
    React.createElement(Search, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", { type: "text", placeholder: "Search projects...", value: search,
      onChange: (e) => setSearch(e.target.value), className: "input pl-9 w-full" })
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-1 bg-slate-100 rounded-lg p-0.5" },
    STATUS_FILTERS.map((sf) => /*#__PURE__*/
    React.createElement("button", {
      key: sf.value,
      onClick: () => setStatusFilter(sf.value),
      className: `px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
      statusFilter === sf.value ?
      'bg-white text-slate-800 shadow-sm' :
      'text-slate-500 hover:text-slate-700'}` },


    sf.label
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(ArrowUpDown, { className: "w-3.5 h-3.5 text-slate-400" }), /*#__PURE__*/
    React.createElement("select", {
      value: sortKey,
      onChange: (e) => setSortKey(e.target.value),
      className: "select text-xs py-1.5" },

    SORT_OPTIONS.map((opt) => /*#__PURE__*/
    React.createElement("option", { key: opt.value, value: opt.value }, opt.label)
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setSortAsc(!sortAsc),
      className: "text-xs text-slate-500 hover:text-slate-700 font-medium" },

    sortAsc ? '↑ Asc' : '↓ Desc'
    )
    )
    ),

    filtered.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "card" }, /*#__PURE__*/
    React.createElement(EmptyState, { icon: FolderKanban, title: "No projects found",
      description: search || statusFilter !== 'ALL' ?
      "Try adjusting your filters" :
      "No projects exist in this organization yet." })
    ) : /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 items-stretch" },
    filtered.map((project, idx) => {
      const isProjectOverdue = project.targetDate && isOverdue(project.targetDate) && project.status !== 'COMPLETED';
      const accentColor = ACCENT_COLORS[idx % ACCENT_COLORS.length];

      return (/*#__PURE__*/
        React.createElement("div", {
          key: project.id,
          className: "bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xs hover:border-slate-300 transition-all overflow-hidden flex flex-col justify-between group cursor-pointer",
          onClick: () => navigate(getProjectUrl(project, currentUser?.role)) }, /*#__PURE__*/


        React.createElement("div", { className: `h-1.5 w-full ${accentColor}` }), /*#__PURE__*/


        React.createElement("div", { className: "p-4 space-y-3 flex-1" }, /*#__PURE__*/

        React.createElement("div", { className: "flex items-center justify-between gap-2" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5 min-w-0" },
        project.key && /*#__PURE__*/
        React.createElement("span", { className: "font-mono text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200/80" },
        project.key
        ), /*#__PURE__*/

        React.createElement("span", { className: `text-[10px] font-bold px-2 py-0.5 rounded-full ${statusBadgeClass(project.status)}` },
        project.status.replace('_', ' ')
        )
        ),


        (canEdit || canArchive) && /*#__PURE__*/
        React.createElement("div", { className: "relative flex-shrink-0", ref: menuFor === project.id ? menuRef : undefined }, /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          title: "Project actions",
          "aria-label": "Project actions",
          onClick: (e) => {
            e.stopPropagation();
            setMenuFor(menuFor === project.id ? null : project.id);
          },
          className: "p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer" }, /*#__PURE__*/

        React.createElement(MoreVertical, { className: "w-3.5 h-3.5" })
        ),
        menuFor === project.id && /*#__PURE__*/
        React.createElement("div", {
          className: "absolute right-0 top-full mt-1 z-30 w-48 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 animate-scale-in",
          onClick: (e) => e.stopPropagation() },

        canEdit && /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            setMenuFor(null);
            setEditingProject(project);
          },
          className: "w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition text-left cursor-pointer" },
        React.createElement(Pencil, { className: "w-3.5 h-3.5 text-slate-400" }), " Project Settings"
        ),

        /* Export Project */
        React.createElement("button", {
          type: "button",
          onClick: () => {
            setMenuFor(null);
            setExportTarget(project);
          },
          className: "w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 transition text-left cursor-pointer" }, /*#__PURE__*/

        React.createElement(Download, { className: "w-3.5 h-3.5 text-teal-600" }), " Export Project"
        ),

        canArchive && /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            setMenuFor(null);
            setArchiveTarget(project);
          },
          className: "w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 transition text-left cursor-pointer" }, /*#__PURE__*/

        React.createElement(Archive, { className: "w-3.5 h-3.5 text-amber-600" }), " Archive Project"
        )

        )

        )

        ), /*#__PURE__*/


        React.createElement("div", null, /*#__PURE__*/
        React.createElement("h3", { className: "text-sm font-black text-slate-900 group-hover:text-teal-700 transition leading-snug truncate" },
        project.name
        ), /*#__PURE__*/
        React.createElement("p", { className: "text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed" },
        project.description || 'No project description provided.'
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "p-2.5 rounded-xl bg-slate-50/70 border border-slate-100 space-y-2" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between text-xs" }, /*#__PURE__*/
        React.createElement("span", { className: "text-slate-500 font-medium text-[11px]" }, "Completion Rate"), /*#__PURE__*/
        React.createElement("span", { className: "font-mono font-black text-slate-800" }, project.progress || 0, "%")
        ), /*#__PURE__*/
        React.createElement("div", { className: "w-full h-1.5 bg-slate-200 rounded-full overflow-hidden" }, /*#__PURE__*/
        React.createElement("div", {
          className: `h-full rounded-full ${accentColor} transition-all duration-700`,
          style: { width: `${project.progress || 0}%` } }
        )
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between text-[10px] text-slate-500 pt-0.5" }, /*#__PURE__*/
        React.createElement("span", null, "Stage: ", /*#__PURE__*/React.createElement("strong", { className: "text-slate-800" }, project.currentStage?.name || 'Default')),
        project.overdueCount > 0 ? /*#__PURE__*/
        React.createElement("span", { className: "text-rose-600 font-bold" }, project.overdueCount, " overdue") : /*#__PURE__*/

        React.createElement("span", { className: "text-emerald-600 font-semibold" }, "On track")

        )
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "px-4 py-2.5 bg-slate-50/60 border-t border-slate-100 flex items-center justify-between text-[11px]" },
        project.pm ? /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5 min-w-0" }, /*#__PURE__*/
        React.createElement(Avatar, { name: project.pm.name, color: project.pm.avatarColor, size: "xs" }), /*#__PURE__*/
        React.createElement("span", { className: "font-semibold text-slate-700 truncate max-w-[120px]" }, project.pm.name)
        ) : /*#__PURE__*/

        React.createElement("span", { className: "text-slate-400 italic text-[10px]" }, "Unassigned PM"), /*#__PURE__*/


        React.createElement("div", { className: "flex items-center gap-1.5 flex-shrink-0" },
        isProjectOverdue ? /*#__PURE__*/
        React.createElement("span", { className: "px-2 py-0.5 rounded font-bold text-[10px] bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1" }, /*#__PURE__*/
        React.createElement(AlertTriangle, { className: "w-2.5 h-2.5" }), " Overdue"
        ) :
        project.targetDate ? /*#__PURE__*/
        React.createElement("span", { className: "text-slate-500 font-medium text-[10px] flex items-center gap-1" }, /*#__PURE__*/
        React.createElement(CalendarRange, { className: "w-2.5 h-2.5 text-slate-400" }),
        formatDate(project.targetDate)
        ) : /*#__PURE__*/

        React.createElement("span", { className: "text-slate-400 text-[10px]" }, "Flexible")

        )
        )
        ));

    })
    ),


    showCreate && /*#__PURE__*/React.createElement(CreateProjectModal, { onClose: () => setShowCreate(false) }),
    editingProject && /*#__PURE__*/React.createElement(EditProjectModal, { project: editingProject, onClose: () => setEditingProject(null) }), /*#__PURE__*/
    React.createElement(ConfirmDialog, {
      isOpen: !!archiveTarget,
      onClose: () => setArchiveTarget(null),
      onConfirm: handleArchiveToggle,
      title: "Archive Project",
      message: archiveTarget ? `Archive "${archiveTarget.name}"? It will be hidden from project lists until restored. Existing work items are kept.` : '',
      confirmLabel: "Archive Project" }
    ), /*#__PURE__*/
    exportTarget && React.createElement(ExportProjectModal, {
      project: exportTarget,
      tasks: tasks,
      sprints: sprints,
      pis: pis,
      users: users,
      isOpen: !!exportTarget,
      onClose: () => setExportTarget(null)
    })
    ));

};