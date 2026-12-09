import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, CalendarRange, AlertTriangle, Eye, CheckCircle, MoreVertical, Pencil, Archive, ArchiveRestore, Trash2, ExternalLink, Settings2, Download, ArrowRightLeft } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { ProgressBar } from '../../components/common/ProgressBar';
import { Avatar } from '../../components/common/Avatar';
import { EmptyState } from '../../components/common/EmptyState';
import { DateRangeFilter } from '../../components/common/DateRangeFilter';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EditProjectModal } from './EditProjectModal';
import { ExportProjectModal } from '../../components/projects/ExportProjectModal';
import { TransferProjectPiModal } from '../../components/projects/TransferProjectPiModal';
import { formatDate, isOverdue, isDateInRange } from '../../utils/dateUtils';
import { toUrlId, getProjectUrl } from '../../utils/idUtils';
import { computeProjectCardMetrics } from '../../utils/sprintIssues';


const ACCENT_COLORS = [
'bg-blue-600',
'bg-teal-600',
'bg-indigo-600',
'bg-amber-500',
'bg-purple-600',
'bg-emerald-600'];


export const AdminProjectsPage = () => {
  const navigate = useNavigate();
  const {
    projects, users, tasks, sprints, pis, updateProject, deleteProject,
    fetchProjects, fetchTasks, fetchSprints, fetchUsers, fetchProgramIncrements
  } = useAppStore();
  const [editingProject, setEditingProject] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [exportTarget, setExportTarget] = useState(null);
  const [transferTarget, setTransferTarget] = useState(null);
  const [menuFor, setMenuFor] = useState(null);
  const menuRef = useRef(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [piFilter, setPiFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  useEffect(() => {
    if (fetchProgramIncrements) fetchProgramIncrements();
    if (fetchProjects) fetchProjects();
    if (fetchTasks) fetchTasks();
    if (fetchSprints) fetchSprints();
    if (fetchUsers) fetchUsers();
  }, [fetchProgramIncrements, fetchProjects, fetchTasks, fetchSprints, fetchUsers]);

  // Close the card action menu when clicking anywhere outside of it.
  useEffect(() => {
    if (!menuFor) return;
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuFor(null);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuFor]);

  // Archived projects only surface under the explicit "Archived" filter.
  const filtered = useMemo(() => {
    return projects.filter((p) => {
      const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
      statusFilter === 'ARCHIVED' ?
      p.isArchived === true :
      statusFilter === 'ALL' ?
      !p.isArchived :
      !p.isArchived && p.status === statusFilter;
      const matchesDate = isDateInRange(p.targetDate, fromDate, toDate);
      const matchesPi =
        piFilter === 'ALL'
          ? true
          : piFilter === 'NONE'
            ? !p.piId
            : p.piId === piFilter;
      return matchesSearch && matchesStatus && matchesDate && matchesPi;
    });
  }, [projects, search, statusFilter, piFilter, fromDate, toDate]);

  const handleArchiveToggle = () => {
    if (!archiveTarget) return;
    const next = !archiveTarget.isArchived;
    updateProject(archiveTarget.id, { isArchived: next });
    setArchiveTarget(null);
    setMenuFor(null);
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteProject(deleteTarget.id);
    setDeleteTarget(null);
    setMenuFor(null);
  };

  const statusColors = {
    ACTIVE: 'badge-green',
    PLANNING: 'badge-blue',
    ON_HOLD: 'badge-amber',
    COMPLETED: 'badge-gray',
    CANCELLED: 'badge-red',
    ARCHIVED: 'badge-purple'
  };

  const projectFilterYears = useMemo(() => {
    const yrs = new Set();
    (projects || []).forEach((p) => {
      [p.targetDate, p.startDate, p.createdAt].forEach((d) => {
        if (!d) return;
        const y = new Date(d).getFullYear();
        if (Number.isInteger(y) && y >= 2020 && y <= 2035) yrs.add(y);
      });
    });
    return Array.from(yrs).sort((a, b) => a - b);
  }, [projects]);

  const visibleProjects = projects.filter((p) => !p.isArchived);

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-3.5 animate-fade-in font-sans" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between gap-3 flex-wrap pb-0.5" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("h1", { className: "text-xl sm:text-2xl font-black text-slate-900 tracking-tight" }, "Projects"), /*#__PURE__*/
    React.createElement("span", { className: "px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200" },
    visibleProjects.filter((p) => p.status === 'ACTIVE').length, " Active"
    ),
    projects.filter((p) => p.isArchived).length > 0 && /*#__PURE__*/
    React.createElement("span", { className: "px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200" },
    projects.filter((p) => p.isArchived).length, " Archived"
    )

    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mt-0.5 font-medium" },
    visibleProjects.length, " total projects in this organization"
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2" },
    React.createElement("button", {
      type: "button",
      onClick: () => navigate('/admin/pis'),
      className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold transition cursor-pointer" },
    React.createElement(CalendarRange, { className: "w-3.5 h-3.5 text-teal-600" }),
    React.createElement("span", null, "Manage PIs")
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "relative flex-1 min-w-[200px] max-w-sm" }, /*#__PURE__*/
    React.createElement(Search, { className: "absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      placeholder: "Search projects by name, key, or category...",
      value: search,
      onChange: (e) => setSearch(e.target.value),
      className: "w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500 transition" }
    )
    ), /*#__PURE__*/

    React.createElement("select", {
      value: piFilter,
      onChange: (e) => setPiFilter(e.target.value),
      className: "h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-teal-500"
    },
      React.createElement("option", { value: "ALL" }, "All PIs"),
      [...(pis || [])].sort((a, b) => Number(a.number) - Number(b.number)).map((p) =>
        React.createElement("option", { key: p.id, value: p.id }, `${p.name}${p.durationMonths ? ` (${p.durationMonths}M)` : ''}`)
      ),
      React.createElement("option", { value: "NONE" }, "Unassigned PI")
    ),

    React.createElement(DateRangeFilter, {
      compact: true,
      fromDate: fromDate,
      toDate: toDate,
      onFromDateChange: setFromDate,
      onToDateChange: setToDate,
      onClear: () => {
        setFromDate('');
        setToDate('');
      },
      years: projectFilterYears,
      label: "Target Due" }
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-0.5 bg-slate-100/90 p-0.5 rounded-xl overflow-x-auto no-scrollbar" },
    [
    { id: 'ALL', label: 'All Projects' },
    { id: 'ACTIVE', label: 'Active' },
    { id: 'PLANNING', label: 'Planning' },
    { id: 'ON_HOLD', label: 'On Hold' },
    { id: 'COMPLETED', label: 'Completed' },
    { id: 'CANCELLED', label: 'Cancelled' },
    { id: 'ARCHIVED', label: 'Archived' }].
    map((tab) => /*#__PURE__*/
    React.createElement("button", {
      key: tab.id,
      onClick: () => setStatusFilter(tab.id),
      className: `px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
      statusFilter === tab.id ?
      'bg-white text-teal-700 font-bold shadow-2xs' :
      'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'}` },


    tab.label
    )
    )
    )
    ),


    filtered.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "card" }, /*#__PURE__*/
    React.createElement(EmptyState, projects.length === 0 ? {
      title: "No projects found",
      description: "Projects are created inside Program Increments. Open Program Increments to create one.",
      action: { label: 'Manage PIs', onClick: () => navigate('/admin/pis') } } : {
      title: "No matching projects",
      description: "Try adjusting your search, PI, date range, or status filters." }
    )
    ) : /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 items-stretch" },
    filtered.map((project, idx) => {
      const pm = users.find((u) => u.id === project.projectManagerId);
      const {
        doneTasks,
        totalTasks,
        completionRate,
        activeSprintLabel
      } = computeProjectCardMetrics(project, tasks, sprints);
      const overdue = isOverdue(project.targetDate) && project.status !== 'COMPLETED';
      const accentColor = ACCENT_COLORS[idx % ACCENT_COLORS.length];

      return (/*#__PURE__*/
        React.createElement("div", {
          key: project.id,
          onClick: () => navigate(getProjectUrl(project, 'ADMIN')),
          className: "bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xs hover:border-slate-300 transition-all overflow-hidden flex flex-col justify-between group cursor-pointer" }, /*#__PURE__*/


        React.createElement("div", { className: `h-1.5 w-full ${accentColor}` }), /*#__PURE__*/


        React.createElement("div", { className: "p-4 space-y-3 flex-1" }, /*#__PURE__*/

        React.createElement("div", { className: "flex items-center justify-between gap-2" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5 min-w-0 flex-wrap" },
        project.key && /*#__PURE__*/
        React.createElement("span", { className: "font-mono text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200/80" },
        project.key
        ), /*#__PURE__*/

        (() => {
          const assignedPi = (pis || []).find((p) => p.id === project.piId);
          return assignedPi ? React.createElement("span", {
            className: "text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200"
          }, assignedPi.name) : null;
        })(),

        React.createElement("span", { className: `text-[10px] font-bold px-2 py-0.5 rounded-full ${statusColors[project.status] || 'badge-gray'}` },
        project.status
        ),
        project.isArchived && /*#__PURE__*/React.createElement("span", { className: "badge-purple text-[10px]" }, "ARCHIVED")
        ), /*#__PURE__*/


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
          className: "absolute right-0 top-full mt-1 z-30 w-52 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 animate-scale-in",
          onClick: (e) => e.stopPropagation() }, /*#__PURE__*/

        React.createElement("button", {
          type: "button",
          onClick: () => {
            setMenuFor(null);
            navigate(getProjectUrl(project, 'ADMIN'));
          },
          className: "w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition text-left cursor-pointer" },
        React.createElement(ExternalLink, { className: "w-3.5 h-3.5 text-slate-400" }), " Open Project"
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            setMenuFor(null);
            setEditingProject(project);
          },
          className: "w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition text-left cursor-pointer" }, /*#__PURE__*/

        React.createElement(Pencil, { className: "w-3.5 h-3.5 text-slate-400" }), " Project Settings"
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            setMenuFor(null);
            navigate(`/admin/projects/${project.id}/fields`);
          },
          className: "w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition text-left cursor-pointer" }, /*#__PURE__*/

        React.createElement(Settings2, { className: "w-3.5 h-3.5 text-slate-400" }), " Work Item Fields"
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            setMenuFor(null);
            setExportTarget(project);
          },
          className: "w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 transition text-left cursor-pointer" }, /*#__PURE__*/

        React.createElement(Download, { className: "w-3.5 h-3.5 text-teal-600" }), " Export Project"
        ), /*#__PURE__*/
        project.status !== 'COMPLETED' && React.createElement("button", {
          type: "button",
          onClick: () => {
            setMenuFor(null);
            setTransferTarget(project);
          },
          className: "w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 transition text-left cursor-pointer" },
        React.createElement(ArrowRightLeft, { className: "w-3.5 h-3.5 text-amber-600" }), " Transfer to Next PI"
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            setMenuFor(null);
            setArchiveTarget(project);
          },
          className: "w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition text-left cursor-pointer" },

        project.isArchived ? /*#__PURE__*/
        React.createElement(React.Fragment, null, /*#__PURE__*/
        React.createElement(ArchiveRestore, { className: "w-3.5 h-3.5 text-emerald-600" }), " Restore Project"
        ) : /*#__PURE__*/

        React.createElement(React.Fragment, null, /*#__PURE__*/
        React.createElement(Archive, { className: "w-3.5 h-3.5 text-amber-600" }), " Archive Project"
        )

        ), /*#__PURE__*/
        React.createElement("div", { className: "my-1 h-px bg-slate-100" }), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            setMenuFor(null);
            setDeleteTarget(project);
          },
          className: "w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition text-left cursor-pointer" }, /*#__PURE__*/

        React.createElement(Trash2, { className: "w-3.5 h-3.5" }), " Delete Project"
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
        React.createElement("span", { className: "font-mono font-black text-slate-800" }, completionRate, "%")
        ), /*#__PURE__*/
        React.createElement("div", { className: "w-full h-1.5 bg-slate-200 rounded-full overflow-hidden" }, /*#__PURE__*/
        React.createElement("div", {
          className: `h-full rounded-full ${accentColor} transition-all duration-700`,
          style: { width: `${completionRate}%` } }
        )
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between text-[10px] text-slate-500 pt-0.5" }, /*#__PURE__*/
        React.createElement("span", null, "Tasks: ", /*#__PURE__*/React.createElement("strong", { className: "text-slate-800" }, doneTasks, "/", totalTasks, " Done")), /*#__PURE__*/
        React.createElement("span", null, "Sprint: ", /*#__PURE__*/React.createElement("strong", { className: "text-slate-800" }, activeSprintLabel))
        )
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "px-4 py-2.5 bg-slate-50/60 border-t border-slate-100 flex items-center justify-between text-[11px]" },
        pm ? /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5 min-w-0" }, /*#__PURE__*/
        React.createElement(Avatar, { name: pm.name, color: pm.avatarColor, size: "xs" }), /*#__PURE__*/
        React.createElement("span", { className: "font-semibold text-slate-700 truncate max-w-[120px]" }, pm.name)
        ) : /*#__PURE__*/

        React.createElement("span", { className: "text-slate-400 italic text-[10px]" }, "Unassigned PM"), /*#__PURE__*/


        React.createElement("div", { className: "flex items-center gap-1.5 flex-shrink-0" },
        overdue ? /*#__PURE__*/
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


    editingProject && /*#__PURE__*/React.createElement(EditProjectModal, { project: editingProject, onClose: () => setEditingProject(null) }), /*#__PURE__*/
    React.createElement(ConfirmDialog, {
      isOpen: !!archiveTarget,
      onClose: () => setArchiveTarget(null),
      onConfirm: handleArchiveToggle,
      title: archiveTarget?.isArchived ? 'Restore Project' : 'Archive Project',
      message:
      archiveTarget ?
      archiveTarget.isArchived ?
      `Restore "${archiveTarget.name}"? It will become visible in project lists again.` :
      `Archive "${archiveTarget.name}"? It will be hidden from project lists until restored. Existing work items are kept.` :
      '',

      confirmLabel: archiveTarget?.isArchived ? 'Restore' : 'Archive' }
    ), /*#__PURE__*/
    React.createElement(ConfirmDialog, {
      isOpen: !!deleteTarget,
      onClose: () => setDeleteTarget(null),
      onConfirm: handleDelete,
      title: "Delete Project",
      message:
      deleteTarget ?
      `Permanently delete "${deleteTarget.name}" along with its iterations, releases and work items? This cannot be undone.` :
      '',

      confirmLabel: "Delete Project",
      danger: true }
    ), /*#__PURE__*/
    exportTarget && React.createElement(ExportProjectModal, {
      project: exportTarget,
      tasks: tasks,
      sprints: sprints,
      pis: pis,
      users: users,
      isOpen: !!exportTarget,
      onClose: () => setExportTarget(null)
    }),
    transferTarget && React.createElement(TransferProjectPiModal, {
      project: transferTarget,
      onClose: () => setTransferTarget(null)
    })
    ));

};