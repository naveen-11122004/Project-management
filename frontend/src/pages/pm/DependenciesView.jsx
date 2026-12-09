import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Link2, ArrowRight, AlertTriangle, Filter, Search, Eye, X,
  GitBranch, ArrowDown, ArrowUp, Minus } from
'lucide-react';
import { useAppStore } from '../../store/appStore';
import { StatusBadge, PriorityBadge } from '../../components/common/Badges';
import { Avatar } from '../../components/common/Avatar';
import { TaskTypeBadge } from '../shared/tasks/TaskTypeBadge';
import { getDueDateLabel, getDueDateClass } from '../../utils/dateUtils';
import { issuePath } from '../../utils/issueUrl';

















export const DependenciesView = ({ projectId }) => {
  const navigate = useNavigate();
  const { tasks, taskDependencies, users, teams, sprints, releases, projects, removeTaskDependency, addTaskDependency } = useAppStore();

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterTeam, setFilterTeam] = useState('ALL');
  const [filterSprint, setFilterSprint] = useState('ALL');
  const [filterRelease, setFilterRelease] = useState('ALL');
  const [filterBlocked, setFilterBlocked] = useState('ALL');
  const [selectedEdge, setSelectedEdge] = useState(null);
  const [viewMode, setViewMode] = useState('list');
  const [showAddDep, setShowAddDep] = useState(false);
  const [addDepFrom, setAddDepFrom] = useState('');
  const [addDepTo, setAddDepTo] = useState('');
  const [addDepType, setAddDepType] = useState('BLOCKS');

  const projectTasks = useMemo(() => tasks.filter((t) => t.projectId === projectId), [tasks, projectId]);
  const projectDeps = useMemo(() => {
    const taskIds = new Set(projectTasks.map((t) => t.id));
    return taskDependencies.filter((d) => taskIds.has(d.taskId) || taskIds.has(d.dependsOnTaskId));
  }, [taskDependencies, projectTasks]);

  const taskMap = useMemo(() => new Map(projectTasks.map((t) => [t.id, t])), [projectTasks]);

  const edges = useMemo(() => {
    return projectDeps.map((dep) => {
      const from = taskMap.get(dep.taskId);
      const to = taskMap.get(dep.dependsOnTaskId);
      if (!from || !to) return null;

      const fromTeam = teams.find((t) => t.id === from.teamId);
      const toTeam = teams.find((t) => t.id === to.teamId);
      const fromSprint = sprints.find((s) => s.id === from.sprintId);
      const toSprint = sprints.find((s) => s.id === to.sprintId);
      const fromRelease = releases.find((r) => r.id === from.releaseId);
      const toRelease = releases.find((r) => r.id === to.releaseId);

      const isBlocked = dep.type === 'BLOCKED_BY' && to.status === 'BLOCKED';
      const isSourceBlocked = dep.type === 'BLOCKS' && from.status === 'BLOCKED';

      return {
        id: dep.id,
        from,
        to,
        type: dep.type,
        crossTeam: from.teamId !== to.teamId && from.teamId && to.teamId,
        crossSprint: from.sprintId !== to.sprintId && from.sprintId && to.sprintId,
        crossRelease: from.releaseId !== to.releaseId && from.releaseId && to.releaseId,
        isBlocked: isBlocked || isSourceBlocked
      };
    }).filter(Boolean);
  }, [projectDeps, taskMap, teams, sprints, releases]);

  const filteredEdges = useMemo(() => {
    return edges.filter((edge) => {
      if (filterType !== 'ALL' && edge.type !== filterType) return false;
      if (filterBlocked === 'BLOCKED' && !edge.isBlocked) return false;
      if (filterBlocked === 'NOT_BLOCKED' && edge.isBlocked) return false;
      if (filterStatus !== 'ALL') {
        if (edge.from.status !== filterStatus && edge.to.status !== filterStatus) return false;
      }
      if (filterTeam !== 'ALL') {
        if (edge.from.teamId !== filterTeam && edge.to.teamId !== filterTeam) return false;
      }
      if (filterSprint !== 'ALL') {
        if (edge.from.sprintId !== filterSprint && edge.to.sprintId !== filterSprint) return false;
      }
      if (filterRelease !== 'ALL') {
        if (edge.from.releaseId !== filterRelease && edge.to.releaseId !== filterRelease) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!edge.from.title.toLowerCase().includes(q) && !edge.to.title.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [edges, filterType, filterStatus, filterTeam, filterSprint, filterRelease, filterBlocked, search]);

  const stats = useMemo(() => {
    const total = edges.length;
    const blocked = edges.filter((e) => e.isBlocked).length;
    const crossTeam = edges.filter((e) => e.crossTeam).length;
    const crossSprint = edges.filter((e) => e.crossSprint).length;
    const crossRelease = edges.filter((e) => e.crossRelease).length;
    const blocks = edges.filter((e) => e.type === 'BLOCKS').length;
    const blockedBy = edges.filter((e) => e.type === 'BLOCKED_BY').length;
    const relatesTo = edges.filter((e) => e.type === 'RELATES_TO').length;
    return { total, blocked, crossTeam, crossSprint, crossRelease, blocks, blockedBy, relatesTo };
  }, [edges]);

  const handleAddDependency = () => {
    if (!addDepFrom || !addDepTo || addDepFrom === addDepTo) return;
    addTaskDependency(addDepFrom, addDepTo, addDepType);
    setShowAddDep(false);
    setAddDepFrom('');
    setAddDepTo('');
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'BLOCKS':return /*#__PURE__*/React.createElement(ArrowRight, { className: "w-3.5 h-3.5 text-[#ef4444]" });
      case 'BLOCKED_BY':return /*#__PURE__*/React.createElement(ArrowDown, { className: "w-3.5 h-3.5 text-[#f59e0b]" });
      case 'RELATES_TO':return /*#__PURE__*/React.createElement(Minus, { className: "w-3.5 h-3.5 text-[#0d9488]" });
      case 'MENTIONED_IN':return /*#__PURE__*/React.createElement(Minus, { className: "w-3.5 h-3.5 text-[#3b82f6]" });
    }
  };

  const getTypeColor = (type) => {
    switch (type) {
      case 'BLOCKS':return 'bg-[#fef2f2] text-[#b91c1c] border border-[#fecaca]';
      case 'BLOCKED_BY':return 'bg-[#fef3c7] text-[#92400e] border border-[#fde68a]';
      case 'RELATES_TO':return 'bg-[#f0fdfa] text-[#0f766e] border border-[#ccfbf1]';
      case 'MENTIONED_IN':return 'bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]';
    }
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-5 animate-fade-in" }, /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-4 gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "card p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-2xl font-bold text-slate-800" }, stats.total), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500 uppercase tracking-wider" }, "Total Dependencies")
    ), /*#__PURE__*/
    React.createElement("div", { className: "card p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-2xl font-bold text-red-600" }, stats.blocked), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500 uppercase tracking-wider" }, "Blocked")
    ), /*#__PURE__*/
    React.createElement("div", { className: "card p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-2xl font-bold text-purple-600" }, stats.crossTeam), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500 uppercase tracking-wider" }, "Cross-Team")
    ), /*#__PURE__*/
    React.createElement("div", { className: "card p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-2xl font-bold text-blue-600" }, stats.crossSprint), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500 uppercase tracking-wider" }, "Cross-Iteration")
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "card p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between gap-3 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Search, { className: "w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" }), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: search,
      onChange: (e) => setSearch(e.target.value),
      placeholder: "Search tasks...",
      className: "input text-xs pl-8 py-1.5 w-48" }
    )
    ), /*#__PURE__*/
    React.createElement("select", { value: filterType, onChange: (e) => setFilterType(e.target.value), className: "select text-xs py-1.5" }, /*#__PURE__*/
    React.createElement("option", { value: "ALL" }, "All Types"), /*#__PURE__*/
    React.createElement("option", { value: "BLOCKS" }, "Blocks"), /*#__PURE__*/
    React.createElement("option", { value: "BLOCKED_BY" }, "Blocked By"), /*#__PURE__*/
    React.createElement("option", { value: "RELATES_TO" }, "Relates To"), /*#__PURE__*/
    React.createElement("option", { value: "MENTIONED_IN" }, "Mentioned In")
    ), /*#__PURE__*/
    React.createElement("select", { value: filterBlocked, onChange: (e) => setFilterBlocked(e.target.value), className: "select text-xs py-1.5" }, /*#__PURE__*/
    React.createElement("option", { value: "ALL" }, "All Status"), /*#__PURE__*/
    React.createElement("option", { value: "BLOCKED" }, "Blocked Only"), /*#__PURE__*/
    React.createElement("option", { value: "NOT_BLOCKED" }, "Not Blocked")
    ), /*#__PURE__*/
    React.createElement("select", { value: filterTeam, onChange: (e) => setFilterTeam(e.target.value), className: "select text-xs py-1.5" }, /*#__PURE__*/
    React.createElement("option", { value: "ALL" }, "All Teams"),
    teams.filter((t) => t.organizationId === 'org-001').map((t) => /*#__PURE__*/
    React.createElement("option", { key: t.id, value: t.id }, t.name)
    )
    ), /*#__PURE__*/
    React.createElement("select", { value: filterSprint, onChange: (e) => setFilterSprint(e.target.value), className: "select text-xs py-1.5" }, /*#__PURE__*/
    React.createElement("option", { value: "ALL" }, "All Iterations"),
    sprints.filter((s) => s.projectId === projectId).map((s) => /*#__PURE__*/
    React.createElement("option", { key: s.id, value: s.id }, s.name)
    )
    ), /*#__PURE__*/
    React.createElement("select", { value: filterRelease, onChange: (e) => setFilterRelease(e.target.value), className: "select text-xs py-1.5" }, /*#__PURE__*/
    React.createElement("option", { value: "ALL" }, "All Releases"),
    releases.filter((r) => r.projectId === projectId).map((r) => /*#__PURE__*/
    React.createElement("option", { key: r.id, value: r.id }, r.name)
    )
    )
    ), /*#__PURE__*/
    React.createElement("button", { onClick: () => setShowAddDep(true), className: "btn-primary btn-xs flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(Link2, { className: "w-3.5 h-3.5" }), " Add Dependency"
    )
    )
    ),


    showAddDep && /*#__PURE__*/
    React.createElement("div", { className: "card p-4 border-2 border-[#ccfbf1] bg-[#f0fdfa]/50 animate-slide-in" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-[#0f766e] mb-3" }, "Add Dependency"), /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-3 gap-3" }, /*#__PURE__*/
    React.createElement("select", { value: addDepFrom, onChange: (e) => setAddDepFrom(e.target.value), className: "input text-xs" }, /*#__PURE__*/
    React.createElement("option", { value: "" }, "Select source task..."),
    projectTasks.map((t) => /*#__PURE__*/
    React.createElement("option", { key: t.id, value: t.id }, t.title)
    )
    ), /*#__PURE__*/
    React.createElement("select", { value: addDepType, onChange: (e) => setAddDepType(e.target.value), className: "input text-xs" }, /*#__PURE__*/
    React.createElement("option", { value: "BLOCKS" }, "Blocks"), /*#__PURE__*/
    React.createElement("option", { value: "BLOCKED_BY" }, "Blocked By"), /*#__PURE__*/
    React.createElement("option", { value: "RELATES_TO" }, "Relates To"), /*#__PURE__*/
    React.createElement("option", { value: "MENTIONED_IN" }, "Mentioned In")
    ), /*#__PURE__*/
    React.createElement("select", { value: addDepTo, onChange: (e) => setAddDepTo(e.target.value), className: "input text-xs" }, /*#__PURE__*/
    React.createElement("option", { value: "" }, "Select target task..."),
    projectTasks.filter((t) => t.id !== addDepFrom).map((t) => /*#__PURE__*/
    React.createElement("option", { key: t.id, value: t.id }, t.title)
    )
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex gap-2 mt-3" }, /*#__PURE__*/
    React.createElement("button", { onClick: () => setShowAddDep(false), className: "btn-secondary btn-xs" }, "Cancel"), /*#__PURE__*/
    React.createElement("button", { onClick: handleAddDependency, className: "btn-primary btn-xs", disabled: !addDepFrom || !addDepTo }, "Add")
    )
    ), /*#__PURE__*/



    React.createElement("div", { className: "card overflow-hidden" }, /*#__PURE__*/
    React.createElement("div", { className: "divide-y divide-slate-100" },
    filteredEdges.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "p-8 text-center" }, /*#__PURE__*/
    React.createElement(Link2, { className: "w-8 h-8 text-slate-300 mx-auto mb-2" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500" }, "No dependencies found")
    ) :

    filteredEdges.map((edge) => /*#__PURE__*/
    React.createElement("div", {
      key: edge.id,
      className: `p-4 hover:bg-[#f8fafc] transition-colors cursor-pointer ${edge.isBlocked ? 'bg-[#fef2f2]/50' : ''}`,
      onClick: () => setSelectedEdge(selectedEdge?.id === edge.id ? null : edge) }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/

    React.createElement("button", {
      onClick: (e) => {e.stopPropagation();navigate(issuePath(edge.from.id));},
      className: "flex items-center gap-2 min-w-0 flex-1 hover:underline" }, /*#__PURE__*/

    React.createElement(TaskTypeBadge, { type: edge.from.type }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-slate-800 truncate" }, edge.from.title), /*#__PURE__*/
    React.createElement(StatusBadge, { status: edge.from.status, resolution: edge.from.resolution })
    ), /*#__PURE__*/


    React.createElement("div", { className: `flex items-center gap-1 px-3 py-1 rounded-full border text-[10px] font-bold ${getTypeColor(edge.type)}` },
    getTypeIcon(edge.type), /*#__PURE__*/
    React.createElement("span", null, edge.type.replace(/_/g, ' '))
    ), /*#__PURE__*/


    React.createElement("button", {
      onClick: (e) => {e.stopPropagation();navigate(issuePath(edge.to.id));},
      className: "flex items-center gap-2 min-w-0 flex-1 hover:underline" }, /*#__PURE__*/

    React.createElement(TaskTypeBadge, { type: edge.to.type }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-slate-800 truncate" }, edge.to.title), /*#__PURE__*/
    React.createElement(StatusBadge, { status: edge.to.status, resolution: edge.to.resolution })
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-1 flex-shrink-0" },
    edge.crossTeam && /*#__PURE__*/
    React.createElement("span", { className: "px-1.5 py-0.5 rounded-lg text-[9px] font-bold bg-[#f3e8ff] text-[#7e22ce] border border-[#e9d5ff]" }, "Cross-Team"),

    edge.crossSprint && /*#__PURE__*/
    React.createElement("span", { className: "px-1.5 py-0.5 rounded-lg text-[9px] font-bold bg-[#cffafe] text-[#0891b2] border border-[#a5f3fc]" }, "Cross-Iteration"),

    edge.crossRelease && /*#__PURE__*/
    React.createElement("span", { className: "px-1.5 py-0.5 rounded-lg text-[9px] font-bold bg-[#d1fae5] text-[#047857] border border-[#a7f3d0]" }, "Cross-Release"),

    edge.isBlocked && /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-4 h-4 text-[#ef4444]" })

    ), /*#__PURE__*/


    React.createElement("button", {
      onClick: (e) => {e.stopPropagation();removeTaskDependency(edge.id);},
      className: "p-1 rounded hover:bg-red-50 text-slate-400 hover:text-red-600" }, /*#__PURE__*/

    React.createElement(X, { className: "w-3.5 h-3.5" })
    )
    )
    )
    )

    )
    )
    ));

};