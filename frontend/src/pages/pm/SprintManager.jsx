import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus, CalendarRange, CheckCircle2, Clock, Play, Flag, Target,
  GripVertical, ChevronDown, ChevronUp, CheckSquare,
  Sparkles, ArrowRight, Filter, AlertCircle, CheckCircle, ListTodo,
  User as UserIcon, Calendar, X, Check, ArrowUpRight, UserPlus, Users,
  MessageSquareHeart, Link2, GitBranch, AlertTriangle,
  BarChart3, FileText, TrendingDown, Zap, ListTree } from
'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { ProgressBar } from '../../components/common/ProgressBar';
import { SprintStatusBadge, PriorityBadge } from '../../components/common/Badges';
import { Avatar } from '../../components/common/Avatar';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate, formatShortDate } from '../../utils/dateUtils';
import { matchId, getProjectUrl, toUrlId } from '../../utils/idUtils';
import { getIssueKeyPrefix } from '../../utils/projectIdentity';
import { issuePath } from '../../utils/issueUrl';
import { isCancelledWorkItem, canManageSprint, canCreatePI } from '../../utils/roleUtils';
import { hasValidIterationDates } from '../../utils/programIncrement';

import { toast } from 'sonner';
import { SprintCompletionModal } from './SprintCompletionModal';
import { SprintRetrospectiveModal } from './SprintRetrospectiveModal';
import { SprintLinkModal } from './SprintLinkModal';
import { CreateIterationModal } from './CreateIterationModal';
import { CreatePIModal } from './CreatePIModal';
import { IterationsOverviewTab } from './IterationsOverviewTab';
import { SprintKanbanBoard } from './SprintKanbanBoard';
import {
  sortProjectSprints,
  buildProjectTeamMembers,
  buildSprintIssuesMap,
  buildSprintBoardTasks } from
'../../utils/sprintIssues';
import { groupSprintsByPi, sortProjectPis } from '../../utils/programIncrement';








export const SprintManager = ({ projectId, initialSubView = 'overview', embedded = false }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const paramSubView = searchParams.get('subView');
  const {
    sprints,
    tasks,
    users,
    teams,
    projects,
    retrospectiveItems,
    sprintLinks,
    issueStatusOverrides,
    issueResolutions,
    issueAssigneeOverrides,
    getSprintLinks,
    pis,
    updateSprintStatus,
    updateTask,
    updateTaskStatus,
    createTask,
    assignSprintTeamLeader,
    addSprintMember,
    removeSprintMember,
    assignTask,
    updateSprintGoal
  } = useAppStore();
  const { currentUser } = useAuthStore();
  const canManage = canManageSprint(currentUser?.role);
  const canCreatePiAction = canCreatePI(currentUser?.role);

  const [showCreateSprint, setShowCreateSprint] = useState(false);
  const [showCreatePIModal, setShowCreatePIModal] = useState(false);
  const [createIterationPiId, setCreateIterationPiId] = useState(undefined);
  const [subView] = useState(paramSubView || initialSubView);
  const [editingGoalSprintId, setEditingGoalSprintId] = useState(null);
  const [goalEditValue, setGoalEditValue] = useState('');

  // Quick Task Create State
  const [quickTaskSprintId, setQuickTaskSprintId] = useState(null);
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskPriority, setQuickTaskPriority] = useState('MEDIUM');

  // Expanded sprints tracker (all expanded by default)
  const [expandedSprints, setExpandedSprints] = useState({});

  // Drag and Drop active highlight state
  const [draggingTaskId, setDraggingTaskId] = useState(null);

  // Show backlog drawer toggle
  const [showBacklog, setShowBacklog] = useState(false);

  // TL Assignment state
  const [assigningTlSprintId, setAssigningTlSprintId] = useState(null);

  // Member Assignment state (for TL view)
  const [showMemberModal, setShowMemberModal] = useState(null);

  // Task Member Assignment state (for TL view - per task)
  const [assigningTaskId, setAssigningTaskId] = useState(null);
  const [completingSprint, setCompletingSprint] = useState(null);
  const [selectedRetroSprint, setSelectedRetroSprint] = useState(null);
  const [linkingSprint, setLinkingSprint] = useState(null);
  const [reportsMenuSprintId, setReportsMenuSprintId] = useState(null);
  const [startBlockedSprint, setStartBlockedSprint] = useState(null);
  const assignMenuRef = useRef(null);

  // Close assignment dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (assignMenuRef.current && !assignMenuRef.current.contains(event.target)) {
        setAssigningTaskId(null);
      }
    };
    if (assigningTaskId) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [assigningTaskId]);

  const projectSprints = sprints.
  filter((s) => s.projectId === projectId && !s.isArchived).
  sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Project → PI → Iteration: parent PIs and the PI-grouped iteration list.
  const projectPis = useMemo(() => sortProjectPis(pis, projectId), [pis, projectId]);
  const iterationGroups = useMemo(
    () => groupSprintsByPi(projectSprints, pis, projectId),
    [projectSprints, pis, projectId]
  );

  // Work Queue tasks (tasks for this project not assigned to any sprint)
  const backlogTasks = tasks.filter((t) => t.projectId === projectId && !t.sprintId);

  // Seed issues are the shared sprint content the Live Iteration page renders. The
  // Iteration Board synthesises them into transient cards so both boards show the same
  // work items and the same status / resolution state.
  const projectRecord = projects.find((p) => p.id === projectId);
  const projectKey = getIssueKeyPrefix(projectRecord) || 'PRJ';
  const projectTeamMembers = useMemo(
    () => buildProjectTeamMembers(projectRecord, teams, users),
    [projectRecord, teams, users]
  );
  const seedIssuesBySprint = useMemo(
    () =>
    buildSprintIssuesMap({
      tasks,
      users,
      project: projectRecord,
      projectId,
      projectKey,
      projectTeamMembers,
      projectSprints: sortProjectSprints(sprints, projectId),
      pis
    }),
    [tasks, users, projectRecord, projectId, projectKey, projectTeamMembers, sprints, pis]
  );

  const isExpanded = (sprintId) => {
    return expandedSprints[sprintId] !== undefined ? expandedSprints[sprintId] : true;
  };

  const toggleExpand = (sprintId) => {
    setExpandedSprints((prev) => ({
      ...prev,
      [sprintId]: !isExpanded(sprintId)
    }));
  };

  // Dynamic Column Status conversion helper for cards
  const getTaskColumnBadge = (task) => {
    // Cancelled is a real status (legacy DONE + resolution maps here too).
    if (isCancelledWorkItem(task)) {
      return {
        text: 'Cancelled',
        className: 'bg-slate-100 text-slate-600 border border-slate-300 font-bold',
        dotClass: 'bg-slate-400'
      };
    }
    if (task.status === 'DONE') {
      return {
        text: 'Done',
        className: 'bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold',
        dotClass: 'bg-emerald-600'
      };
    }
    if (
    task.status === 'IN_PROGRESS' ||
    task.status === 'IN_REVIEW' ||
    task.status === 'TESTING' ||
    task.status === 'BUG_FIX')
    {
      return {
        text: 'In-Progress',
        className: 'bg-blue-100 text-blue-800 border border-blue-300 font-bold',
        dotClass: 'bg-blue-600 animate-pulse'
      };
    }
    return {
      text: 'Remaining',
      className: 'bg-amber-100 text-amber-800 border border-amber-300 font-bold',
      dotClass: 'bg-amber-600'
    };
  };

  // Open the shared PI-aware Create Iteration modal (Project → PI → Iteration),
  // optionally preselecting the PI whose group "+ Add Iteration" was clicked.
  const openCreateIteration = (piId) => {
    if (!canManage) {
      toast.error('Only Administrators, Project Managers, and Team Leaders can create iterations.');
      return;
    }
    setCreateIterationPiId(piId);
    setShowCreateSprint(true);
  };

  // Quick task creation inside a sprint
  const handleQuickCreateTask = (sprintId) => {
    if (!quickTaskTitle.trim()) return;

    createTask({
      projectId,
      sprintId,
      title: quickTaskTitle.trim(),
      description: `Task for iteration`,
      type: 'TASK',
      status: 'TODO',
      priority: quickTaskPriority,
      createdById: currentUser?.id || undefined,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    });

    toast.success(`Task "${quickTaskTitle}" added to iteration`);
    setQuickTaskTitle('');
    setQuickTaskSprintId(null);
  };

  // HTML5 Drag and Drop handlers (Project Work Queue drawer drag source only —
  // the Live Iteration board itself owns its drag/drop in SprintKanbanBoard)
  const handleDragStart = (e, taskId, sprintId) => {
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.setData('application/json', JSON.stringify({ taskId, sprintId }));
    e.dataTransfer.effectAllowed = 'move';
    setDraggingTaskId(taskId);
  };

  const handleDragEnd = () => {
    setDraggingTaskId(null);
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-3 animate-fade-in" },
    !embedded && /*#__PURE__*/
    /* Standalone header — no secondary view switcher; the primary module
       navigation owns Iterations / Live Iteration / Iteration Board / Reports */
    React.createElement("div", { className: "flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-2 border-b border-[#e0e2ec]" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-lg font-bold text-[#1f1f1f] tracking-tight font-display flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(CalendarRange, { className: "w-5 h-5 text-[#1a73e8]" }), "Iteration Management & Task Board"

    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#747775] mt-0.5" },
    subView === 'board' ?
    'Tasks in Total dynamically convert their status (In-Progress, Remaining, Done) when dragged into any column.' :
    'Plan iterations, scope work and track cadence for this project.'
    )
    ),

    subView === 'board' && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" },
    backlogTasks.length > 0 && /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setShowBacklog(!showBacklog),
      className: `btn-secondary btn-sm ${showBacklog ? 'bg-[#e8f0fe] text-[#1a73e8] border-[#1a73e8]' : ''}` }, /*#__PURE__*/

    React.createElement(ListTodo, { className: "w-4 h-4" }), /*#__PURE__*/
    React.createElement("span", null, "Project Work Queue (", backlogTasks.length, ")")
    ), /*#__PURE__*/


    canCreatePiAction && React.createElement("button", { className: "btn-secondary btn-sm shadow-sm", onClick: () => setShowCreatePIModal(true) }, /*#__PURE__*/
    React.createElement(ListTree, { className: "w-4 h-4" }), /*#__PURE__*/
    React.createElement("span", null, "Create PI")
    ), /*#__PURE__*/

    canManage && React.createElement("button", { className: "btn-primary btn-sm shadow-sm", onClick: () => openCreateIteration() }, /*#__PURE__*/
    React.createElement(Plus, { className: "w-4 h-4" }), /*#__PURE__*/
    React.createElement("span", null, "Create Iteration")
    )
    )

    ),


    subView === 'overview' && /*#__PURE__*/
    React.createElement(IterationsOverviewTab, { projectId: projectId }),


    subView === 'board' && /*#__PURE__*/
    React.createElement(React.Fragment, null,


    showBacklog && backlogTasks.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-2xl p-4 border-2 border-dashed border-[#1a73e8] shadow-xs animate-slide-in" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Sparkles, { className: "w-4 h-4 text-[#1a73e8]" }), /*#__PURE__*/
    React.createElement("h4", { className: "text-xs font-bold uppercase tracking-wider text-[#1f1f1f]" }, "Unassigned Project Work Queue — Drag tasks into Total, In-Progress, Remaining, or Done"

    )
    ), /*#__PURE__*/
    React.createElement("button", { className: "btn-ghost p-1 text-slate-400 hover:text-slate-600", onClick: () => setShowBacklog(false) }, /*#__PURE__*/
    React.createElement(X, { className: "w-4 h-4" })
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex gap-3 overflow-x-auto pb-2 scrollbar-thin" },
    backlogTasks.map((task) => {
      const assignee = users.find((u) => u.id === task.assigneeId);
      const statusBadge = getTaskColumnBadge(task);
      return (/*#__PURE__*/
        React.createElement("div", {
          key: `backlog-${task.id}`,
          draggable: true,
          onDragStart: (e) => handleDragStart(e, task.id),
          onDragEnd: handleDragEnd,
          className: "w-64 flex-shrink-0 bg-[#f8fafd] rounded-xl p-3 border border-[#e0e2ec] shadow-2xs hover:shadow-md hover:border-[#1a73e8] cursor-grab active:cursor-grabbing transition-all" }, /*#__PURE__*/

        React.createElement("div", { className: "flex items-center justify-between gap-1.5 mb-1.5" }, /*#__PURE__*/
        React.createElement("span", {
          onClick: (e) => {
            e.stopPropagation();
            navigate(issuePath(task));
          },
          className: "text-[10px] font-bold text-[#747775] hover:text-[#1a73e8] hover:underline cursor-pointer transition-colors",
          title: "Click to open task page" },

        task.id
        ), /*#__PURE__*/
        React.createElement(PriorityBadge, { priority: task.priority })
        ), /*#__PURE__*/
        React.createElement("h5", {
          onClick: (e) => {
            e.stopPropagation();
            navigate(issuePath(task));
          },
          className: "text-xs font-bold text-[#1f1f1f] line-clamp-1 mb-1 cursor-pointer hover:text-[#1a73e8] transition-colors",
          title: "Click to open task page" },

        task.title
        ),
        task.description && /*#__PURE__*/
        React.createElement("p", { className: "text-[10px] text-slate-500 line-clamp-1 mb-2 leading-tight", title: task.description },
        task.description
        ), /*#__PURE__*/

        React.createElement("div", { className: "flex items-center justify-between text-[11px] text-[#747775] pt-1.5 border-t border-[#e0e2ec]" }, /*#__PURE__*/
        React.createElement("span", { className: `px-2 py-0.5 rounded-full text-[10px] flex items-center gap-1 ${statusBadge.className}` }, /*#__PURE__*/
        React.createElement("span", { className: `w-1.5 h-1.5 rounded-full ${statusBadge.dotClass}` }),
        statusBadge.text
        ),
        assignee && /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1" }, /*#__PURE__*/
        React.createElement(Avatar, { name: assignee.name, color: assignee.avatarColor, size: "xs" }), /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] truncate max-w-[70px]" }, assignee.name.split(' ')[0])
        )

        )
        ));

    })
    )
    ), /*#__PURE__*/



    React.createElement(CreateIterationModal, {
      projectId: projectId,
      isOpen: showCreateSprint,
      initialPiId: createIterationPiId,
      onClose: () => setShowCreateSprint(false) }
    ), /*#__PURE__*/


    React.createElement(CreatePIModal, {
      projectId: projectId,
      isOpen: showCreatePIModal,
      onClose: () => setShowCreatePIModal(false) }
    ),


    projectSprints.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-3xl p-8 border border-[#e0e2ec]" }, /*#__PURE__*/
    React.createElement(EmptyState, {
      icon: projectPis.length === 0 ? ListTree : CalendarRange,
      title: projectPis.length === 0 ? 'No PI Configured' : 'No Iterations Configured',
      description:
      projectPis.length === 0 ?
      'Create a PI first — iterations are generated inside a PI and numbered from it (PI 30 → 30.1, 30.2 …).' :
      `Create your first iteration of ${projectPis[0]?.name} to organize work items into Total, Executing, Queued, and Delivered boards.`,

      action:
      projectPis.length === 0 ? (
      canCreatePiAction ?
      { label: 'Create First PI', onClick: () => setShowCreatePIModal(true) } :
      undefined
      ) : (
      canManage ?
      { label: 'Create First Iteration', onClick: () => openCreateIteration(projectPis[0]?.id) } :
      undefined
      ) }

    )
    ) : /*#__PURE__*/

    React.createElement("div", { className: "space-y-6" },
    iterationGroups.map((group) => {
      const piObj = projectPis.find((p) => p.id === group.piId || p.number === group.number);
      return /*#__PURE__*/React.createElement("div", { key: group.key, className: "space-y-3" }, /*#__PURE__*/

      React.createElement("div", { className: "flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#f0fdfa] border border-[#ccfbf1] flex-wrap" }, /*#__PURE__*/
      React.createElement("div", { className: "flex items-center gap-2 min-w-0 flex-wrap" }, /*#__PURE__*/
      React.createElement("span", { className: "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#0d9488] text-white text-[11px] font-bold" }, /*#__PURE__*/
      React.createElement(ListTree, { className: "w-3 h-3" }),
      group.label
      ), /*#__PURE__*/
      piObj?.title && React.createElement("span", { className: "text-xs font-bold text-slate-800 truncate max-w-[200px]" }, piObj.title),
      piObj?.startDate && piObj?.endDate && React.createElement("span", { className: "text-[11px] font-mono text-slate-500" }, `(${formatDate(piObj.startDate)} → ${formatDate(piObj.endDate)})`),
      React.createElement("span", { className: "text-[11px] font-semibold text-[#0f766e]" },
      group.sprints.length, " iteration", group.sprints.length === 1 ? '' : 's'
      )
      ), /*#__PURE__*/
      canManage && React.createElement("button", {
        onClick: () =>
        openCreateIteration(
          group.piId || projectPis.find((p) => p.number === group.number)?.id
        ),

        className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold text-[#0f766e] bg-white hover:bg-[#ccfbf1] border border-[#99f6e4] transition-colors cursor-pointer" }, /*#__PURE__*/

      React.createElement(Plus, { className: "w-3 h-3" }), " Add Iteration"
      )
      ), /*#__PURE__*/
      React.createElement("div", { className: "space-y-6" },
      group.sprints.length === 0 ? React.createElement("div", {
        className: "p-6 rounded-2xl bg-white border border-dashed border-teal-200 text-center text-xs text-slate-500 flex flex-col items-center justify-center gap-2"
      },
        React.createElement("span", { className: "font-medium text-slate-600" }, `No iterations configured in ${group.label} yet.`),
        canManage && React.createElement("button", {
          type: "button",
          onClick: () => openCreateIteration(group.piId || projectPis.find((p) => p.number === group.number)?.id),
          className: "inline-flex items-center gap-1 text-xs font-bold text-[#0d9488] hover:underline cursor-pointer"
        }, React.createElement(Plus, { className: "w-3 h-3" }), `+ Add First Iteration to ${group.label}`)
      ) :
      group.sprints.map((sprint) => {
      const sprintTasks = tasks.filter((t) => t.sprintId === sprint.id);
      const boardTasks = [
      ...sprintTasks,
      ...buildSprintBoardTasks({
        issues: seedIssuesBySprint[sprint.id] || [],
        storeTasks: sprintTasks,
        projectId,
        sprintId: sprint.id,
        users,
        issueStatusOverrides,
        issueResolutions,
        issueAssigneeOverrides
      })];

      const doneTasks = sprintTasks.filter((t) => t.status === 'DONE');
      const inProgTasks = sprintTasks.filter((t) =>
      t.status === 'IN_PROGRESS' || t.status === 'IN_REVIEW' || t.status === 'TESTING' || t.status === 'BUG_FIX'
      );
      const remainingTasks = sprintTasks.filter((t) =>
      t.status === 'TODO' || t.status === 'BLOCKED' || t.status === 'RETEST'
      );
      const blockedTasks = sprintTasks.filter((t) => t.status === 'BLOCKED');
      const progress = sprintTasks.length > 0 ? Math.round(doneTasks.length / sprintTasks.length * 100) : 0;
      const expanded = isExpanded(sprint.id);

      return (/*#__PURE__*/
        React.createElement("div", {
          key: sprint.id,
          className: "bg-white rounded-3xl border border-[#e0e2ec] shadow-2xs overflow-hidden transition-all" }, /*#__PURE__*/


        React.createElement("div", { className: "p-5 bg-white border-b border-[#f1f3f4]" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-start justify-between gap-4 flex-wrap mb-3" }, /*#__PURE__*/
        React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2.5 mb-1.5 flex-wrap" }, /*#__PURE__*/
        React.createElement("button", {
          onClick: () => toggleExpand(sprint.id),
          className: "flex items-center gap-1.5 text-base font-bold text-[#1f1f1f] hover:text-[#1a73e8] transition-colors font-display" },

        expanded ? /*#__PURE__*/React.createElement(ChevronUp, { className: "w-4 h-4 text-[#747775]" }) : /*#__PURE__*/React.createElement(ChevronDown, { className: "w-4 h-4 text-[#747775]" }),
        sprint.name
        ), /*#__PURE__*/
        React.createElement(SprintStatusBadge, { status: sprint.status }), /*#__PURE__*/
        React.createElement("span", { className: "text-xs text-[#747775] flex items-center gap-1" }, /*#__PURE__*/
        React.createElement(Clock, { className: "w-3.5 h-3.5" }),
        formatDate(sprint.startDate), " → ", formatDate(sprint.endDate)
        )
        ),

        sprint.goal && /*#__PURE__*/
        React.createElement("p", { className: "text-xs text-[#444746] flex items-center gap-1.5" }, /*#__PURE__*/
        React.createElement(Target, { className: "w-3.5 h-3.5 text-[#1a73e8] flex-shrink-0" }), /*#__PURE__*/
        React.createElement("span", { className: "truncate" }, sprint.goal)
        ),



        sprint.teamLeaderId && /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5 mt-1.5 text-xs text-[#444746]" }, /*#__PURE__*/
        React.createElement(UserPlus, { className: "w-3.5 h-3.5 text-[#34a853] flex-shrink-0" }), /*#__PURE__*/
        React.createElement("span", null, "Team Leader: "),
        (() => {
          const tl = users.find((u) => u.id === sprint.teamLeaderId);
          return tl ? /*#__PURE__*/
          React.createElement("span", { className: "flex items-center gap-1" }, /*#__PURE__*/
          React.createElement(Avatar, { name: tl.name, color: tl.avatarColor, size: "xs" }), /*#__PURE__*/
          React.createElement("span", { className: "font-semibold" }, tl.name)
          ) : /*#__PURE__*/

          React.createElement("span", { className: "text-slate-400" }, "Unknown");

        })()
        ),



        sprint.memberIds && sprint.memberIds.length > 0 && /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5 mt-1 text-xs text-[#444746]" }, /*#__PURE__*/
        React.createElement(Users, { className: "w-3.5 h-3.5 text-[#1a73e8] flex-shrink-0" }), /*#__PURE__*/
        React.createElement("span", null, sprint.memberIds.length, " member", sprint.memberIds.length !== 1 ? 's' : '', " assigned")
        ),



        (() => {
          const links = getSprintLinks(sprint.id);
          if (links.length === 0) return null;
          return (/*#__PURE__*/
            React.createElement("div", { className: "flex items-center gap-2 mt-2 flex-wrap text-xs" }, /*#__PURE__*/
            React.createElement("span", { className: "text-[11px] font-bold text-slate-600 flex items-center gap-1" }, /*#__PURE__*/
            React.createElement(Link2, { className: "w-3 h-3 text-indigo-600" }), "Cross-Project Links:"

            ),
            links.map((item) => /*#__PURE__*/
            React.createElement("button", {
              key: item.link.id,
              type: "button",
              onClick: () => setLinkingSprint(sprint),
              className: `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold border transition-all ${
              item.isBlocked ?
              'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100 shadow-2xs' :
              'bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100 shadow-2xs'}`,

              title: `Click to manage links. Project: ${item.otherProject.name} — ${item.otherSprint.name}` }, /*#__PURE__*/

            React.createElement("span", { className: "font-bold text-slate-800" }, "[", item.otherProject.name, "]"), /*#__PURE__*/
            React.createElement("span", null, item.otherSprint.name), /*#__PURE__*/
            React.createElement(SprintStatusBadge, { status: item.otherSprint.status }),
            item.isBlocked && /*#__PURE__*/
            React.createElement("span", { className: "text-amber-700 font-bold ml-0.5 flex items-center gap-0.5" }, /*#__PURE__*/
            React.createElement(AlertTriangle, { className: "w-2.5 h-2.5" }), "Prerequisite Unmet"

            )

            )
            )
            ));

        })()
        ), /*#__PURE__*/


        React.createElement("div", { className: "flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
        React.createElement("button", {
          className: "btn-secondary btn-sm text-xs",
          onClick: () => {
            setQuickTaskSprintId(quickTaskSprintId === sprint.id ? null : sprint.id);
          } }, /*#__PURE__*/

        React.createElement(Plus, { className: "w-3.5 h-3.5 text-[#1a73e8]" }), /*#__PURE__*/
        React.createElement("span", null, "Add Task")
        ), /*#__PURE__*/


        React.createElement("button", {
          className: "btn-secondary btn-sm text-xs",
          onClick: () => {
            setEditingGoalSprintId(editingGoalSprintId === sprint.id ? null : sprint.id);
            setGoalEditValue(sprint.goal);
          } }, /*#__PURE__*/

        React.createElement(Target, { className: "w-3.5 h-3.5 text-[#747775]" }), /*#__PURE__*/
        React.createElement("span", null, "Edit Goal")
        ),


        (currentUser?.role === 'PROJECT_MANAGER' || currentUser?.role === 'ADMIN') && /*#__PURE__*/
        React.createElement("div", { className: "relative" }, /*#__PURE__*/
        React.createElement("button", {
          className: `btn-secondary btn-sm text-xs ${sprint.teamLeaderId ? 'border-[#34a853] text-[#137333]' : ''}`,
          onClick: () => setAssigningTlSprintId(assigningTlSprintId === sprint.id ? null : sprint.id) }, /*#__PURE__*/

        React.createElement(UserPlus, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
        React.createElement("span", null, sprint.teamLeaderId ? 'Change TL' : 'Assign TL')
        ),
        assigningTlSprintId === sprint.id && /*#__PURE__*/
        React.createElement("div", { className: "absolute right-0 top-full mt-1 z-50 w-72 bg-white rounded-xl shadow-2xl border border-slate-200 py-2 animate-scale-in" }, /*#__PURE__*/
        React.createElement("div", { className: "px-3 py-2 border-b border-slate-100" }, /*#__PURE__*/
        React.createElement("span", { className: "text-xs font-bold text-slate-800" }, "Assign Team Leader")
        ), /*#__PURE__*/
        React.createElement("div", { className: "max-h-60 overflow-y-auto" },
        users.
        filter((u) => u.role === 'TEAM_LEADER' && u.status === 'ACTIVE').
        map((tl) => /*#__PURE__*/
        React.createElement("button", {
          key: tl.id,
          type: "button",
          onClick: () => {
            assignSprintTeamLeader(sprint.id, tl.id);
            setAssigningTlSprintId(null);
            toast.success(`Assigned ${tl.name} as Team Leader`);
          },
          className: `w-full flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50 transition-colors text-left ${
          sprint.teamLeaderId === tl.id ? 'bg-blue-50' : ''}` }, /*#__PURE__*/


        React.createElement(Avatar, { name: tl.name, color: tl.avatarColor, size: "sm" }), /*#__PURE__*/
        React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
        React.createElement("div", { className: "text-xs font-bold text-slate-900" }, tl.name), /*#__PURE__*/
        React.createElement("div", { className: "text-[10px] text-slate-500" }, tl.email)
        ),
        sprint.teamLeaderId === tl.id && /*#__PURE__*/
        React.createElement(Check, { className: "w-4 h-4 text-blue-600" })

        )
        )
        )
        )

        ),



        (currentUser?.role === 'PROJECT_MANAGER' ||
        currentUser?.role === 'ADMIN') && /*#__PURE__*/
        React.createElement("button", {
          className: "btn-secondary btn-sm text-xs",
          onClick: () => setShowMemberModal(showMemberModal === sprint.id ? null : sprint.id) }, /*#__PURE__*/

        React.createElement(Users, { className: "w-3.5 h-3.5 text-[#1a73e8]" }), /*#__PURE__*/
        React.createElement("span", null, "Add Team Members")
        ), /*#__PURE__*/



        React.createElement("button", {
          className: "btn-secondary btn-sm text-xs flex items-center gap-1.5 text-slate-700 hover:bg-slate-50",
          onClick: () => setLinkingSprint(sprint),
          title: "Link with iterations from other projects" }, /*#__PURE__*/

        React.createElement(Link2, { className: "w-3.5 h-3.5 text-indigo-600" }), /*#__PURE__*/
        React.createElement("span", null, "Link Iteration"),
        (() => {
          const links = getSprintLinks(sprint.id);
          return links.length > 0 ? /*#__PURE__*/
          React.createElement("span", { className: "px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200" },
          links.length
          ) :
          null;
        })()
        ),

        sprint.status === 'PLANNED' && /*#__PURE__*/
        React.createElement("button", {
          className: "btn-primary btn-sm text-xs flex items-center gap-1.5",
          onClick: () => {
            if (!hasValidIterationDates(sprint)) {
              toast.error('Please set Start Date and End Date (End Date after Start Date) before starting this iteration');
              return;
            }
            const links = getSprintLinks(sprint.id);
            const blockedDeps = links.filter((l) => l.isBlocked);
            if (blockedDeps.length > 0) {
              setStartBlockedSprint({ sprint, blockingLinks: blockedDeps });
            } else {
              updateSprintStatus(sprint.id, 'ACTIVE');
              toast.success(`"${sprint.name}" is now Active!`);
            }
          } }, /*#__PURE__*/

        React.createElement(Play, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
        React.createElement("span", null, "Start Iteration")
        ),


        sprint.status === 'ACTIVE' && /*#__PURE__*/
        React.createElement("button", {
          className: "btn-secondary btn-sm text-xs text-[#137333] border-[#ceead6] hover:bg-[#e6f4ea]",
          onClick: () => setCompletingSprint(sprint) }, /*#__PURE__*/

        React.createElement(Flag, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
        React.createElement("span", null, "Complete Iteration")
        ), /*#__PURE__*/



        React.createElement("button", {
          className: `btn-secondary btn-sm text-xs flex items-center gap-1.5 transition-all ${
          sprint.status === 'COMPLETED' ?
          'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100 shadow-2xs font-semibold' :
          'text-slate-700 hover:bg-slate-50'}`,

          onClick: () => setSelectedRetroSprint(sprint),
          title: "Open Iteration Retrospective ceremony board" }, /*#__PURE__*/

        React.createElement(MessageSquareHeart, { className: `w-3.5 h-3.5 ${sprint.status === 'COMPLETED' ? 'text-purple-600' : 'text-teal-600'}` }), /*#__PURE__*/
        React.createElement("span", null, "Retrospective"),
        (() => {
          const count = retrospectiveItems.filter((i) => i.sprintId === sprint.id).length;
          return count > 0 ? /*#__PURE__*/
          React.createElement("span", { className: `px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
            sprint.status === 'COMPLETED' ? 'bg-purple-200 text-purple-900' : 'bg-slate-200 text-slate-800'}` },

          count
          ) :
          null;
        })()
        ), /*#__PURE__*/


        React.createElement("button", {
          className: "btn-secondary btn-sm text-xs flex items-center gap-1 text-slate-600 hover:text-slate-900",
          onClick: () => {
            const project = projects.find((p) => matchId(p.id, projectId));
            const url = project ?
            `${getProjectUrl(project, 'PROJECT_MANAGER')}/sprints/${toUrlId(sprint.id)}` :
            `/pm/projects/${toUrlId(projectId)}/sprints/${toUrlId(sprint.id)}`;
            navigate(url);
          },
          title: "View Iteration Details & Task Decisions" }, /*#__PURE__*/

        React.createElement(ArrowUpRight, { className: "w-3.5 h-3.5 text-slate-400" }), /*#__PURE__*/
        React.createElement("span", null, "Details")
        ), /*#__PURE__*/


        React.createElement("div", { className: "relative" }, /*#__PURE__*/
        React.createElement("button", {
          className: "btn-secondary btn-sm text-xs flex items-center gap-1.5 text-slate-600 hover:text-slate-900",
          onClick: () => setReportsMenuSprintId(reportsMenuSprintId === sprint.id ? null : sprint.id),
          title: "View iteration analytics & reports" }, /*#__PURE__*/

        React.createElement(BarChart3, { className: "w-3.5 h-3.5 text-indigo-600" }), /*#__PURE__*/
        React.createElement("span", null, "Reports"), /*#__PURE__*/
        React.createElement(ChevronDown, { className: "w-3 h-3 text-slate-400" })
        ),

        reportsMenuSprintId === sprint.id && /*#__PURE__*/
        React.createElement("div", { className: "absolute right-0 top-full mt-1 z-50 w-52 bg-white rounded-xl shadow-2xl border border-slate-200 py-1.5 animate-scale-in text-xs" },
        [
        { view: 'sprint-report', label: 'Iteration Report', icon: FileText, color: 'text-teal-600' },
        { view: 'burndown', label: 'Burndown Chart', icon: TrendingDown, color: 'text-indigo-600' },
        { view: 'velocity', label: 'Velocity Report', icon: Zap, color: 'text-amber-600' },
        { view: 'cfd', label: 'Cumulative Flow', icon: GitBranch, color: 'text-purple-600' }].
        map(({ view, label, icon: Icon, color }) => /*#__PURE__*/
        React.createElement("button", {
          key: view,
          type: "button",
          onClick: () => {
            setReportsMenuSprintId(null);
            const project = projects.find((p) => matchId(p.id, projectId));
            const base = project ? getProjectUrl(project, currentUser?.role) : `/pm/projects/${toUrlId(projectId)}`;
            navigate(`${base}?tab=insights&sprintId=${encodeURIComponent(sprint.id)}&view=${view}`);
          },
          className: "w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center gap-2 text-slate-700 transition-colors" }, /*#__PURE__*/

        React.createElement(Icon, { className: `w-3.5 h-3.5 ${color}` }), /*#__PURE__*/
        React.createElement("span", null, label)
        )
        )
        )

        )
        )
        ),


        (currentUser?.role === 'PROJECT_MANAGER' ||
        currentUser?.role === 'ADMIN') && (!sprint.memberIds || sprint.memberIds.length === 0) && /*#__PURE__*/
        React.createElement("div", { className: "mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs text-amber-800" }, /*#__PURE__*/
        React.createElement(AlertCircle, { className: "w-4 h-4 flex-shrink-0" }), /*#__PURE__*/
        React.createElement("span", null, "No team members assigned to this iteration yet. Click ", /*#__PURE__*/React.createElement("strong", null, "\"Add Team Members\""), " to add members before assigning tasks.")
        ), /*#__PURE__*/



        React.createElement("div", { className: "flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1" }, /*#__PURE__*/
        React.createElement("div", { className: "flex-1 max-w-md" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between text-[11px] font-semibold text-[#747775] mb-1" }, /*#__PURE__*/
        React.createElement("span", null, "Iteration Completion"), /*#__PURE__*/
        React.createElement("span", { className: "text-[#1f1f1f]" }, progress, "%")
        ), /*#__PURE__*/
        React.createElement(ProgressBar, { value: progress, height: "sm", color: "#1a73e8" })
        ), /*#__PURE__*/


        React.createElement("div", { className: "flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
        React.createElement("div", { className: "px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700" }, "Total: ", /*#__PURE__*/
        React.createElement("span", { className: "text-slate-900 ml-0.5" }, sprintTasks.length)
        ), /*#__PURE__*/
        React.createElement("div", { className: "px-2.5 py-1 rounded-xl bg-blue-50 border border-blue-200 text-[11px] font-bold text-blue-700" }, "In-Progress: ", /*#__PURE__*/
        React.createElement("span", { className: "text-blue-900 ml-0.5" }, inProgTasks.length)
        ), /*#__PURE__*/
        React.createElement("div", { className: "px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-700" }, "Remaining: ", /*#__PURE__*/
        React.createElement("span", { className: "text-amber-900 ml-0.5" }, remainingTasks.length)
        ), /*#__PURE__*/
        React.createElement("div", { className: "px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700" }, "Done: ", /*#__PURE__*/
        React.createElement("span", { className: "text-emerald-900 ml-0.5" }, doneTasks.length)
        ),
        blockedTasks.length > 0 && /*#__PURE__*/
        React.createElement("div", { className: "px-2.5 py-1 rounded-xl bg-red-50 border border-red-200 text-[11px] font-bold text-red-700" }, "Blocked: ", /*#__PURE__*/
        React.createElement("span", { className: "text-red-900 ml-0.5" }, blockedTasks.length)
        ),


        sprintTasks.some((t) => t.storyPoints) && /*#__PURE__*/
        React.createElement(React.Fragment, null, /*#__PURE__*/
        React.createElement("div", { className: "px-2.5 py-1 rounded-xl bg-purple-50 border border-purple-200 text-[11px] font-bold text-purple-700" }, "Points: ", /*#__PURE__*/
        React.createElement("span", { className: "text-purple-900 ml-0.5" }, sprintTasks.filter((t) => t.status === 'DONE').reduce((sum, t) => sum + (t.storyPoints || 0), 0), "/", sprintTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0))
        ),
        sprint.status === 'COMPLETED' && /*#__PURE__*/
        React.createElement("div", { className: "px-2.5 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-700" }, "Velocity: ", /*#__PURE__*/
        React.createElement("span", { className: "text-indigo-900 ml-0.5" }, sprintTasks.filter((t) => t.status === 'DONE').reduce((sum, t) => sum + (t.storyPoints || 0), 0))
        )

        )

        )
        ),


        quickTaskSprintId === sprint.id && /*#__PURE__*/
        React.createElement("div", { className: "mt-4 p-3.5 rounded-2xl bg-[#f8fafd] border border-[#e0e2ec] animate-slide-in" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between mb-2" }, /*#__PURE__*/
        React.createElement("span", { className: "text-xs font-bold text-[#1f1f1f]" }, "Quick Add Task to ", sprint.name), /*#__PURE__*/
        React.createElement("button", { className: "btn-ghost p-1 text-slate-400", onClick: () => setQuickTaskSprintId(null) }, /*#__PURE__*/
        React.createElement(X, { className: "w-3.5 h-3.5" })
        )
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex flex-col sm:flex-row items-stretch sm:items-center gap-2" }, /*#__PURE__*/
        React.createElement("input", {
          type: "text",
          value: quickTaskTitle,
          onChange: (e) => setQuickTaskTitle(e.target.value),
          onKeyDown: (e) => {if (e.key === 'Enter') handleQuickCreateTask(sprint.id);},
          placeholder: "Task title (e.g. Implement OAuth login provider)",
          className: "input flex-1 py-1.5 text-xs",
          autoFocus: true }
        ), /*#__PURE__*/
        React.createElement("select", {
          value: quickTaskPriority,
          onChange: (e) => setQuickTaskPriority(e.target.value),
          className: "select sm:w-32 py-1.5 text-xs" }, /*#__PURE__*/

        React.createElement("option", { value: "LOW" }, "Low"), /*#__PURE__*/
        React.createElement("option", { value: "MEDIUM" }, "Medium"), /*#__PURE__*/
        React.createElement("option", { value: "HIGH" }, "High"), /*#__PURE__*/
        React.createElement("option", { value: "CRITICAL" }, "Critical")
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => handleQuickCreateTask(sprint.id),
          className: "btn-primary btn-sm text-xs justify-center" }, /*#__PURE__*/

        React.createElement(Plus, { className: "w-3.5 h-3.5" }), " Add Task"
        )
        )
        ),



        editingGoalSprintId === sprint.id && /*#__PURE__*/
        React.createElement("div", { className: "mt-4 p-3.5 rounded-2xl bg-[#f8fafd] border border-[#e0e2ec] animate-slide-in" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between mb-2" }, /*#__PURE__*/
        React.createElement("span", { className: "text-xs font-bold text-[#1f1f1f] flex items-center gap-1.5" }, /*#__PURE__*/
        React.createElement(Target, { className: "w-3.5 h-3.5 text-[#1a73e8]" }), "Edit Iteration Goal"

        ), /*#__PURE__*/
        React.createElement("button", { className: "btn-ghost p-1 text-slate-400", onClick: () => setEditingGoalSprintId(null) }, /*#__PURE__*/
        React.createElement(X, { className: "w-3.5 h-3.5" })
        )
        ), /*#__PURE__*/
        React.createElement("textarea", {
          value: goalEditValue,
          onChange: (e) => setGoalEditValue(e.target.value),
          placeholder: "Enter iteration goal...",
          className: "input resize-none h-16 text-xs mb-2" }
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex gap-2" }, /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          className: "btn-secondary btn-sm text-xs",
          onClick: () => setEditingGoalSprintId(null) },
        "Cancel"

        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          className: "btn-primary btn-sm text-xs",
          onClick: () => {
            updateSprintGoal(sprint.id, goalEditValue);
            setEditingGoalSprintId(null);
            toast.success('Iteration goal updated');
          } }, /*#__PURE__*/

        React.createElement(Check, { className: "w-3.5 h-3.5" }), " Save Goal"
        )
        )
        )



        ),





        expanded && /*#__PURE__*/
        React.createElement(SprintKanbanBoard, { projectId: projectId, sprint: sprint, sprintTasks: boardTasks })

        ));

    })
    )
    )
    })
    ),



    showMemberModal && (() => {
      const sprint = sprints.find((s) => s.id === showMemberModal);
      if (!sprint) return null;
      const assignedMembers = sprint.memberIds || [];
      const allMembers = users.filter((u) => u.role === 'MEMBER' && u.status === 'ACTIVE');
      const availableMembers = allMembers.filter((m) => !assignedMembers.includes(m.id));

      return (/*#__PURE__*/
        React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in" }, /*#__PURE__*/
        React.createElement("div", { className: "w-full max-w-md bg-white rounded-2xl shadow-modal animate-scale-in max-h-[80vh] overflow-hidden flex flex-col" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between px-5 py-4 border-b border-slate-100" }, /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("h2", { className: "text-base font-bold text-slate-900" }, "Team Members"), /*#__PURE__*/
        React.createElement("p", { className: "text-xs text-slate-500 mt-0.5" }, sprint.name)
        ), /*#__PURE__*/
        React.createElement("button", { className: "btn-ghost p-2", onClick: () => setShowMemberModal(null) }, /*#__PURE__*/
        React.createElement(X, { className: "w-4 h-4" })
        )
        ), /*#__PURE__*/

        React.createElement("div", { className: "flex-1 overflow-y-auto p-5 space-y-4" },

        assignedMembers.length > 0 && /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("h3", { className: "text-xs font-bold text-slate-600 uppercase tracking-wider mb-2" }, "Assigned (",
        assignedMembers.length, ")"
        ), /*#__PURE__*/
        React.createElement("div", { className: "space-y-2" },
        assignedMembers.map((memberId) => {
          const member = users.find((u) => u.id === memberId);
          if (!member) return null;
          return (/*#__PURE__*/
            React.createElement("div", { key: memberId, className: "flex items-center gap-3 p-2.5 rounded-lg bg-blue-50 border border-blue-100" }, /*#__PURE__*/
            React.createElement(Avatar, { name: member.name, color: member.avatarColor, size: "sm" }), /*#__PURE__*/
            React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
            React.createElement("div", { className: "text-xs font-bold text-slate-900" }, member.name), /*#__PURE__*/
            React.createElement("div", { className: "text-[10px] text-slate-500" }, member.email)
            ), /*#__PURE__*/
            React.createElement("button", {
              onClick: () => {
                removeSprintMember(sprint.id, memberId);
                toast.success(`Removed ${member.name} from iteration`);
              },
              className: "text-xs text-red-500 hover:text-red-700 font-semibold" },
            "Remove"

            )
            ));

        })
        )
        ), /*#__PURE__*/



        React.createElement("div", null, /*#__PURE__*/
        React.createElement("h3", { className: "text-xs font-bold text-slate-600 uppercase tracking-wider mb-2" },
        assignedMembers.length > 0 ? 'Add More Members' : 'Available Members'
        ),
        availableMembers.length === 0 ? /*#__PURE__*/
        React.createElement("p", { className: "text-xs text-slate-400 italic" }, "All members are already assigned") : /*#__PURE__*/

        React.createElement("div", { className: "space-y-2" },
        availableMembers.map((member) => /*#__PURE__*/
        React.createElement("button", {
          key: member.id,
          type: "button",
          onClick: () => {
            addSprintMember(sprint.id, member.id);
            toast.success(`Added ${member.name} to iteration`);
          },
          className: "w-full flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 hover:border-blue-300 transition-colors text-left" }, /*#__PURE__*/

        React.createElement(Avatar, { name: member.name, color: member.avatarColor, size: "sm" }), /*#__PURE__*/
        React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
        React.createElement("div", { className: "text-xs font-bold text-slate-900" }, member.name), /*#__PURE__*/
        React.createElement("div", { className: "text-[10px] text-slate-500" }, member.email)
        ), /*#__PURE__*/
        React.createElement(Plus, { className: "w-4 h-4 text-slate-400" })
        )
        )
        )

        )
        ), /*#__PURE__*/

        React.createElement("div", { className: "px-5 py-3 border-t border-slate-100 bg-slate-50" }, /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          className: "btn-primary w-full justify-center text-sm",
          onClick: () => setShowMemberModal(null) },
        "Done"

        )
        )
        )
        ));

    })(),


    completingSprint && /*#__PURE__*/
    React.createElement(SprintCompletionModal, {
      sprint: completingSprint,
      isOpen: true,
      onClose: () => setCompletingSprint(null),
      onComplete: (_action, startRetro) => {
        const sprintCopy = completingSprint;
        setCompletingSprint(null);
        if (startRetro && sprintCopy) {
          setSelectedRetroSprint(sprintCopy);
        }
      } }
    ),



    selectedRetroSprint && /*#__PURE__*/
    React.createElement(SprintRetrospectiveModal, {
      sprint: selectedRetroSprint,
      isOpen: true,
      onClose: () => setSelectedRetroSprint(null) }
    ),



    linkingSprint && /*#__PURE__*/
    React.createElement(SprintLinkModal, {
      sprint: linkingSprint,
      isOpen: true,
      onClose: () => setLinkingSprint(null) }
    ),



    startBlockedSprint && /*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs animate-fade-in p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 animate-scale-in" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0" }, /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-5 h-5" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-slate-900" }, "Upstream Dependency Unfinished"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500" }, "Cross-project prerequisite warning")
    )
    ), /*#__PURE__*/

    React.createElement("p", { className: "text-xs text-slate-700 leading-relaxed" }, /*#__PURE__*/
    React.createElement("strong", null, "\"", startBlockedSprint.sprint.name, "\""), " depends on prerequisite iteration(s) in other projects that are not marked as completed yet:"
    ), /*#__PURE__*/

    React.createElement("div", { className: "space-y-2 max-h-48 overflow-y-auto" },
    startBlockedSprint.blockingLinks.map((item) => /*#__PURE__*/
    React.createElement("div", {
      key: item.link.id,
      className: "p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs flex items-center justify-between gap-2" }, /*#__PURE__*/

    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "font-bold text-slate-900 truncate" },
    item.otherProject.name
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] text-slate-600 truncate" },
    item.otherSprint.name
    )
    ), /*#__PURE__*/
    React.createElement(SprintStatusBadge, { status: item.otherSprint.status })
    )
    )
    ), /*#__PURE__*/

    React.createElement("p", { className: "text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-200" }, "Starting this iteration now might cause your team to get blocked by unfinished external dependencies."

    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-end gap-2 pt-2 border-t border-slate-100" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "btn-secondary btn-sm text-xs",
      onClick: () => setStartBlockedSprint(null) },
    "Wait & Cancel"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "btn-primary btn-sm text-xs bg-amber-600 hover:bg-amber-700",
      onClick: () => {
        if (!hasValidIterationDates(startBlockedSprint.sprint)) {
          toast.error('Please set Start Date and End Date before starting this iteration');
          return;
        }
        updateSprintStatus(startBlockedSprint.sprint.id, 'ACTIVE');
        toast.warning(`Started "${startBlockedSprint.sprint.name}" despite open dependencies.`);
        setStartBlockedSprint(null);
      } },
    "Start Anyway (Override)"

    )
    )
    )
    )

    )

    ));

};