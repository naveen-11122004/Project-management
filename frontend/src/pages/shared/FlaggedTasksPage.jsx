import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Flag, Bookmark, Search, ArrowUpRight, CheckCircle2,
  AlertTriangle, Clock, Calendar, User as UserIcon, X, Plus,
  Layers, ChevronRight, Edit3, Trash2, Check, RefreshCw,
  FolderKanban, LayoutGrid, List, Tag, ShieldAlert, Sparkles,
  ArrowRight } from
'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { PriorityBadge, StatusBadge } from '../../components/common/Badges';
import { TaskTypeBadge } from './tasks/TaskTypeBadge';
import { Avatar } from '../../components/common/Avatar';
import { issuePath } from '../../utils/issueUrl';
import { formatTimeAgo } from '../../utils/dateUtils';
import { toast } from 'sonner';


export const FlaggedTasksPage = () => {
  const navigate = useNavigate();
  const { tasks, projects, users, toggleTaskFlag } = useAppStore();
  const { currentUser } = useAuthStore();

  // Filters and search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('all');
  const [selectedPriority, setSelectedPriority] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [viewMode, setViewMode] = useState('cards');
  const [sortBy, setSortBy] = useState('recent');

  // Edit Flag Reason modal state
  const [editingTask, setEditingTask] = useState(null);
  const [editReasonText, setEditReasonText] = useState('');

  // Quick Flag Add modal
  const [showAddFlagModal, setShowAddFlagModal] = useState(false);
  const [addSearchTaskQuery, setAddSearchTaskQuery] = useState('');
  const [addFlagReason, setAddFlagReason] = useState('');

  // All flagged tasks
  const flaggedTasks = useMemo(() => {
    return tasks.filter((t) => t.isFlagged);
  }, [tasks]);

  // Filtered flagged tasks
  const filteredTasks = useMemo(() => {
    return flaggedTasks.
    filter((t) => {
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchId = t.id.toLowerCase().includes(q);
        const matchReason = t.flaggedReason?.toLowerCase().includes(q);
        const matchDesc = t.description?.toLowerCase().includes(q);
        if (!matchTitle && !matchId && !matchReason && !matchDesc) return false;
      }

      // Project filter
      if (selectedProjectId !== 'all' && t.projectId !== selectedProjectId) {
        return false;
      }

      // Priority filter
      if (selectedPriority !== 'all' && t.priority !== selectedPriority) {
        return false;
      }

      // Status filter
      if (selectedStatus !== 'all' && t.status !== selectedStatus) {
        return false;
      }

      return true;
    }).
    sort((a, b) => {
      if (sortBy === 'recent') {
        const timeA = a.flaggedAt ? new Date(a.flaggedAt).getTime() : new Date(a.updatedAt || a.createdAt).getTime();
        const timeB = b.flaggedAt ? new Date(b.flaggedAt).getTime() : new Date(b.updatedAt || b.createdAt).getTime();
        return timeB - timeA;
      }
      if (sortBy === 'priority') {
        const priorityWeights = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
        return (priorityWeights[b.priority] || 0) - (priorityWeights[a.priority] || 0);
      }
      if (sortBy === 'due') {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      }
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      return 0;
    });
  }, [flaggedTasks, searchQuery, selectedProjectId, selectedPriority, selectedStatus, sortBy]);

  // Summary Metrics
  const criticalCount = useMemo(() => flaggedTasks.filter((t) => t.priority === 'CRITICAL' || t.priority === 'HIGH').length, [flaggedTasks]);
  const blockedCount = useMemo(() => flaggedTasks.filter((t) => t.status === 'BLOCKED').length, [flaggedTasks]);
  const inProgressCount = useMemo(() => flaggedTasks.filter((t) => t.status === 'IN_PROGRESS' || t.status === 'IN_REVIEW').length, [flaggedTasks]);

  // Navigate to task detail page
  const handleOpenTask = (taskId) => {
    navigate(issuePath(taskId));
  };

  // Unflag / Remove bookmark
  const handleUnflag = (task, e) => {
    if (e) e.stopPropagation();
    toggleTaskFlag(task.id, false, undefined, currentUser?.id);
    toast.success(`Removed flag from "${task.title}"`);
  };

  // Open edit modal
  const handleOpenEditModal = (task, e) => {
    if (e) e.stopPropagation();
    setEditingTask(task);
    setEditReasonText(task.flaggedReason || '');
  };

  // Save updated flag reason
  const handleSaveEditReason = (e) => {
    e.preventDefault();
    if (!editingTask) return;
    toggleTaskFlag(editingTask.id, true, editReasonText.trim() || 'Impediment flagged / Bookmarked', currentUser?.id);
    toast.success('Updated bookmark reference note');
    setEditingTask(null);
  };

  // Unflagged tasks for quick bookmarking
  const unflaggedCandidates = useMemo(() => {
    if (!addSearchTaskQuery.trim()) return [];
    const q = addSearchTaskQuery.toLowerCase().trim();
    return tasks.
    filter((t) => !t.isFlagged).
    filter((t) => t.title.toLowerCase().includes(q) || t.id.toLowerCase().includes(q)).
    slice(0, 8);
  }, [tasks, addSearchTaskQuery]);

  const handleQuickAddFlag = (task) => {
    toggleTaskFlag(task.id, true, addFlagReason.trim() || 'Bookmarked for reference', currentUser?.id);
    toast.success(`Flagged "${task.title}"`);
    setShowAddFlagModal(false);
    setAddSearchTaskQuery('');
    setAddFlagReason('');
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-2.5 animate-fade-in" }, /*#__PURE__*/

    React.createElement("div", { className: "flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-[#e2e5ea]" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("div", { className: "w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center flex-shrink-0 shadow-2xs" }, /*#__PURE__*/
    React.createElement(Flag, { className: "w-3.5 h-3.5 fill-white" })
    ), /*#__PURE__*/
    React.createElement("h1", { className: "text-base sm:text-lg font-bold text-slate-900 tracking-tight font-display" }, "Flagged Tasks & Bookmarks"

    ), /*#__PURE__*/
    React.createElement("span", { className: "px-2 py-0.2 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300" },
    flaggedTasks.length
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "hidden sm:flex items-center gap-1.5 text-xs" }, /*#__PURE__*/
    React.createElement("span", { className: "text-slate-300" }, "|"), /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] font-semibold text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-200" },
    criticalCount, " Critical"
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200" },
    blockedCount, " Impeded"
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200" },
    inProgressCount, " In Progress"
    )
    )
    ), /*#__PURE__*/

    React.createElement("button", {
      onClick: () => setShowAddFlagModal(true),
      className: "btn-primary btn-sm py-1 px-2.5 text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer" }, /*#__PURE__*/

    React.createElement(Plus, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Flag New Task")
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "bg-white rounded-xl p-2 border border-slate-200 shadow-xs flex flex-wrap items-center gap-2" }, /*#__PURE__*/

    React.createElement("div", { className: "relative flex-1 min-w-[170px]" }, /*#__PURE__*/
    React.createElement(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: searchQuery,
      onChange: (e) => setSearchQuery(e.target.value),
      placeholder: "Search flagged tasks...",
      className: "w-full pl-8 pr-6 py-1 rounded-lg border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 transition-all bg-slate-50/50 h-8" }
    ),
    searchQuery && /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setSearchQuery(''),
      className: "absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5" }, /*#__PURE__*/

    React.createElement(X, { className: "w-3 h-3" })
    )

    ), /*#__PURE__*/


    React.createElement("select", {
      value: selectedProjectId,
      onChange: (e) => setSelectedProjectId(e.target.value),
      className: "rounded-lg border border-slate-200 bg-slate-50/50 text-xs h-8 py-0.5 px-2 text-slate-700 focus:outline-none focus:border-teal-500" }, /*#__PURE__*/

    React.createElement("option", { value: "all" }, "All Projects"),
    projects.map((p) => /*#__PURE__*/
    React.createElement("option", { key: p.id, value: p.id },
    p.name
    )
    )
    ), /*#__PURE__*/

    React.createElement("select", {
      value: selectedPriority,
      onChange: (e) => setSelectedPriority(e.target.value),
      className: "rounded-lg border border-slate-200 bg-slate-50/50 text-xs h-8 py-0.5 px-2 text-slate-700 focus:outline-none focus:border-teal-500" }, /*#__PURE__*/

    React.createElement("option", { value: "all" }, "All Priorities"), /*#__PURE__*/
    React.createElement("option", { value: "CRITICAL" }, "Critical"), /*#__PURE__*/
    React.createElement("option", { value: "HIGH" }, "High"), /*#__PURE__*/
    React.createElement("option", { value: "MEDIUM" }, "Medium"), /*#__PURE__*/
    React.createElement("option", { value: "LOW" }, "Low")
    ), /*#__PURE__*/

    React.createElement("select", {
      value: selectedStatus,
      onChange: (e) => setSelectedStatus(e.target.value),
      className: "rounded-lg border border-slate-200 bg-slate-50/50 text-xs h-8 py-0.5 px-2 text-slate-700 focus:outline-none focus:border-teal-500" }, /*#__PURE__*/

    React.createElement("option", { value: "all" }, "All Statuses"), /*#__PURE__*/
    React.createElement("option", { value: "TODO" }, "To Do"), /*#__PURE__*/
    React.createElement("option", { value: "IN_PROGRESS" }, "In Progress"), /*#__PURE__*/
    React.createElement("option", { value: "IN_REVIEW" }, "In Review"), /*#__PURE__*/
    React.createElement("option", { value: "TESTING" }, "Testing"), /*#__PURE__*/
    React.createElement("option", { value: "BLOCKED" }, "Blocked"), /*#__PURE__*/
    React.createElement("option", { value: "DONE" }, "Done")
    ), /*#__PURE__*/

    React.createElement("select", {
      value: sortBy,
      onChange: (e) => setSortBy(e.target.value),
      className: "rounded-lg border border-slate-200 bg-slate-50/50 text-xs h-8 py-0.5 px-2 text-slate-700 focus:outline-none focus:border-teal-500" }, /*#__PURE__*/

    React.createElement("option", { value: "recent" }, "Recently Flagged"), /*#__PURE__*/
    React.createElement("option", { value: "priority" }, "Priority"), /*#__PURE__*/
    React.createElement("option", { value: "due" }, "Due Date"), /*#__PURE__*/
    React.createElement("option", { value: "title" }, "Title (A-Z)")
    ), /*#__PURE__*/


    React.createElement("div", { className: "inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 ml-auto" }, /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setViewMode('cards'),
      className: `p-1 rounded-md transition-all cursor-pointer ${
      viewMode === 'cards' ? 'bg-white shadow-xs text-teal-700' : 'text-slate-500 hover:text-slate-800'}`,

      title: "Cards View" }, /*#__PURE__*/

    React.createElement(LayoutGrid, { className: "w-3.5 h-3.5" })
    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setViewMode('table'),
      className: `p-1 rounded-md transition-all cursor-pointer ${
      viewMode === 'table' ? 'bg-white shadow-xs text-teal-700' : 'text-slate-500 hover:text-slate-800'}`,

      title: "Table View" }, /*#__PURE__*/

    React.createElement(List, { className: "w-3.5 h-3.5" })
    )
    )
    ),


    filteredTasks.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "card p-8 text-center bg-white border border-slate-200" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-2.5 shadow-2xs" }, /*#__PURE__*/
    React.createElement(Bookmark, { className: "w-5 h-5" })
    ), /*#__PURE__*/
    React.createElement("h3", { className: "text-sm font-bold text-slate-800" }, "No flagged tasks found"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 max-w-sm mx-auto mt-0.5 mb-3" },
    searchQuery || selectedProjectId !== 'all' || selectedPriority !== 'all' || selectedStatus !== 'all' ?
    'No bookmarked tasks match your current filters.' :
    'You have not flagged or bookmarked any tasks yet.'
    ),
    searchQuery || selectedProjectId !== 'all' || selectedPriority !== 'all' || selectedStatus !== 'all' ? /*#__PURE__*/
    React.createElement("button", {
      onClick: () => {
        setSearchQuery('');
        setSelectedProjectId('all');
        setSelectedPriority('all');
        setSelectedStatus('all');
      },
      className: "btn-secondary btn-sm py-1 px-2.5 text-xs inline-flex items-center gap-1.5" }, /*#__PURE__*/

    React.createElement(RefreshCw, { className: "w-3 h-3" }), /*#__PURE__*/
    React.createElement("span", null, "Reset Filters")
    ) : /*#__PURE__*/

    React.createElement("button", {
      onClick: () => setShowAddFlagModal(true),
      className: "btn-primary btn-sm py-1 px-2.5 text-xs inline-flex items-center gap-1.5" }, /*#__PURE__*/

    React.createElement(Plus, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Flag a Task")
    )

    ) :
    viewMode === 'cards' ? /*#__PURE__*/
    /* COMPACT CARDS / BOOKMARKS GRID VIEW (2-3+ rows fit on screen) */
    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5" },
    filteredTasks.map((task) => {
      const project = projects.find((p) => p.id === task.projectId);
      const assignee = users.find((u) => u.id === task.assigneeId);

      return (/*#__PURE__*/
        React.createElement("div", {
          key: task.id,
          onClick: () => handleOpenTask(task.id),
          className: "group relative bg-white rounded-xl p-3 border border-[#e2e5ea] hover:border-amber-400 hover:shadow-md transition-all duration-150 flex flex-col justify-between cursor-pointer" }, /*#__PURE__*/

        React.createElement("div", null, /*#__PURE__*/

        React.createElement("div", { className: "flex items-center justify-between gap-1.5 mb-1.5" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1 min-w-0" },
        project && /*#__PURE__*/
        React.createElement("span", { className: "px-1.5 py-0.2 rounded text-[10px] font-bold font-mono bg-indigo-50 text-indigo-700 border border-indigo-200 truncate max-w-[100px]" },
        project.key || project.name
        ), /*#__PURE__*/

        React.createElement("span", { className: "text-[10px] font-mono font-bold text-slate-500" },
        task.id
        )
        ), /*#__PURE__*/

        React.createElement("div", { className: "flex items-center gap-1" }, /*#__PURE__*/
        React.createElement(PriorityBadge, { priority: task.priority }), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: (e) => handleOpenEditModal(task, e),
          className: "p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors",
          title: "Edit reference note" }, /*#__PURE__*/

        React.createElement(Edit3, { className: "w-3 h-3" })
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: (e) => handleUnflag(task, e),
          className: "p-1 rounded text-slate-400 hover:text-amber-700 hover:bg-amber-50 transition-colors",
          title: "Remove flag" }, /*#__PURE__*/

        React.createElement(X, { className: "w-3 h-3" })
        )
        )
        ), /*#__PURE__*/


        React.createElement("h3", { className: "text-xs sm:text-[13px] font-bold text-slate-900 group-hover:text-teal-700 transition-colors line-clamp-1 mb-1.5 leading-snug" },
        task.title
        ), /*#__PURE__*/


        React.createElement("div", { className: "bg-amber-50 rounded-lg py-1 px-2 border border-amber-200/80 mb-2 flex items-center justify-between gap-1.5 text-[11px] text-amber-950" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5 min-w-0 flex-1" }, /*#__PURE__*/
        React.createElement(Flag, { className: "w-3 h-3 text-amber-600 fill-amber-500 flex-shrink-0" }), /*#__PURE__*/
        React.createElement("span", { className: "truncate font-medium", title: task.flaggedReason },
        task.flaggedReason || 'Bookmarked reference'
        )
        ),
        task.flaggedAt && /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] text-amber-700 flex-shrink-0 font-normal" },
        formatTimeAgo(task.flaggedAt)
        )

        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "pt-2 border-t border-slate-100 flex items-center justify-between text-xs gap-2" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1 min-w-0" }, /*#__PURE__*/
        React.createElement(StatusBadge, { status: task.status, resolution: task.resolution }),
        task.type && /*#__PURE__*/React.createElement(TaskTypeBadge, { type: task.type })
        ), /*#__PURE__*/

        React.createElement("div", { className: "flex items-center gap-1.5 flex-shrink-0" },
        assignee ? /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1", title: `Assignee: ${assignee.name}` }, /*#__PURE__*/
        React.createElement(Avatar, { name: assignee.name, color: assignee.avatarColor, size: "xs" }), /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] text-slate-600 truncate max-w-[65px]" },
        assignee.name.split(' ')[0]
        )
        ) : /*#__PURE__*/

        React.createElement("span", { className: "text-[10px] text-slate-400" }, "Unassigned"), /*#__PURE__*/


        React.createElement("div", { className: "w-5 h-5 rounded-md bg-slate-100 group-hover:bg-teal-600 group-hover:text-white text-slate-500 flex items-center justify-center transition-all" }, /*#__PURE__*/
        React.createElement(ArrowUpRight, { className: "w-3 h-3" })
        )
        )
        )
        ));

    })
    ) : /*#__PURE__*/

    /* TABLE VIEW */
    React.createElement("div", { className: "card overflow-hidden bg-white border border-slate-200" }, /*#__PURE__*/
    React.createElement("div", { className: "overflow-x-auto scrollbar-thin" }, /*#__PURE__*/
    React.createElement("table", { className: "w-full text-left text-xs border-collapse" }, /*#__PURE__*/
    React.createElement("thead", null, /*#__PURE__*/
    React.createElement("tr", { className: "bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider" }, /*#__PURE__*/
    React.createElement("th", { className: "py-2.5 px-3" }, "Task"), /*#__PURE__*/
    React.createElement("th", { className: "py-2.5 px-2.5" }, "Project"), /*#__PURE__*/
    React.createElement("th", { className: "py-2.5 px-3" }, "Reference / Flag Reason"), /*#__PURE__*/
    React.createElement("th", { className: "py-2.5 px-2.5" }, "Priority"), /*#__PURE__*/
    React.createElement("th", { className: "py-2.5 px-2.5" }, "Status"), /*#__PURE__*/
    React.createElement("th", { className: "py-2.5 px-2.5" }, "Assignee"), /*#__PURE__*/
    React.createElement("th", { className: "py-2.5 px-2.5" }, "Flagged"), /*#__PURE__*/
    React.createElement("th", { className: "py-2.5 px-2.5 text-right" }, "Actions")
    )
    ), /*#__PURE__*/
    React.createElement("tbody", { className: "divide-y divide-slate-100" },
    filteredTasks.map((task) => {
      const project = projects.find((p) => p.id === task.projectId);
      const assignee = users.find((u) => u.id === task.assigneeId);

      return (/*#__PURE__*/
        React.createElement("tr", {
          key: task.id,
          onClick: () => handleOpenTask(task.id),
          className: "hover:bg-amber-50/40 transition-colors cursor-pointer group" }, /*#__PURE__*/


        React.createElement("td", { className: "py-2 px-3 max-w-[260px]" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
        React.createElement(Flag, { className: "w-3 h-3 text-amber-500 fill-amber-500 flex-shrink-0" }), /*#__PURE__*/
        React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] font-mono font-bold text-slate-500 mr-1" },
        task.id
        ), /*#__PURE__*/
        React.createElement("span", { className: "font-semibold text-slate-900 group-hover:text-teal-700 transition-colors line-clamp-1" },
        task.title
        )
        )
        )
        ), /*#__PURE__*/


        React.createElement("td", { className: "py-2 px-2.5 whitespace-nowrap" },
        project ? /*#__PURE__*/
        React.createElement("span", { className: "px-1.5 py-0.2 rounded text-[10px] font-bold font-mono bg-indigo-50 text-indigo-700 border border-indigo-200" },
        project.key || project.name
        ) : /*#__PURE__*/

        React.createElement("span", { className: "text-slate-400" }, "—")

        ), /*#__PURE__*/


        React.createElement("td", { className: "py-2 px-3 max-w-[220px]" }, /*#__PURE__*/
        React.createElement("p", { className: "text-xs text-amber-900 font-medium truncate", title: task.flaggedReason },
        task.flaggedReason || 'Flagged reference'
        )
        ), /*#__PURE__*/


        React.createElement("td", { className: "py-2 px-2.5 whitespace-nowrap" }, /*#__PURE__*/
        React.createElement(PriorityBadge, { priority: task.priority })
        ), /*#__PURE__*/


        React.createElement("td", { className: "py-2 px-2.5 whitespace-nowrap" }, /*#__PURE__*/
        React.createElement(StatusBadge, { status: task.status, resolution: task.resolution })
        ), /*#__PURE__*/


        React.createElement("td", { className: "py-2 px-2.5 whitespace-nowrap" },
        assignee ? /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1" }, /*#__PURE__*/
        React.createElement(Avatar, { name: assignee.name, color: assignee.avatarColor, size: "xs" }), /*#__PURE__*/
        React.createElement("span", { className: "text-slate-700 text-[11px]" }, assignee.name.split(' ')[0])
        ) : /*#__PURE__*/

        React.createElement("span", { className: "text-slate-400 text-[10px]" }, "Unassigned")

        ), /*#__PURE__*/


        React.createElement("td", { className: "py-2 px-2.5 whitespace-nowrap text-slate-500 text-[10px]" },
        task.flaggedAt ? formatTimeAgo(task.flaggedAt) : 'Recently'
        ), /*#__PURE__*/


        React.createElement("td", { className: "py-2 px-2.5 text-right whitespace-nowrap" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-end gap-1", onClick: (e) => e.stopPropagation() }, /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => handleOpenTask(task.id),
          className: "p-1 rounded bg-slate-100 hover:bg-teal-600 hover:text-white text-slate-600 transition-colors",
          title: "Open Task" }, /*#__PURE__*/

        React.createElement(ArrowUpRight, { className: "w-3 h-3" })
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: (e) => handleOpenEditModal(task, e),
          className: "p-1 rounded hover:bg-slate-200 text-slate-500 transition-colors",
          title: "Edit Note" }, /*#__PURE__*/

        React.createElement(Edit3, { className: "w-3 h-3" })
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: (e) => handleUnflag(task, e),
          className: "p-1 rounded hover:bg-amber-100 text-amber-700 transition-colors",
          title: "Unflag" }, /*#__PURE__*/

        React.createElement(X, { className: "w-3 h-3" })
        )
        )
        )
        ));

    })
    )
    )
    )
    ),



    editingTask && /*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-2xl p-4 max-w-md w-full shadow-2xl border border-slate-200 animate-scale-in" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between pb-2.5 border-b border-slate-100 mb-2.5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Flag, { className: "w-3.5 h-3.5 text-amber-500 fill-amber-500" }), /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-slate-900" }, "Edit Bookmark / Flag Note")
    ), /*#__PURE__*/
    React.createElement("button", { onClick: () => setEditingTask(null), className: "p-1 rounded hover:bg-slate-100 text-slate-400" }, /*#__PURE__*/
    React.createElement(X, { className: "w-3.5 h-3.5" })
    )
    ), /*#__PURE__*/

    React.createElement("form", { onSubmit: handleSaveEditReason, className: "space-y-2.5" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "text-xs font-semibold text-slate-700 block mb-1" }, "Task: ", /*#__PURE__*/
    React.createElement("span", { className: "font-bold text-slate-900" }, editingTask.id, " — ", editingTask.title)
    ), /*#__PURE__*/
    React.createElement("textarea", {
      value: editReasonText,
      onChange: (e) => setEditReasonText(e.target.value),
      placeholder: "Enter reference details, impediment blocker, or bookmark note...",
      className: "input h-20 resize-none text-xs p-2",
      required: true }
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-end gap-2 pt-1" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setEditingTask(null),
      className: "btn-secondary btn-sm py-1 px-2.5 text-xs" },
    "Cancel"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "submit",
      className: "btn-primary btn-sm py-1 px-2.5 text-xs" },
    "Save Note"

    )
    )
    )
    )
    ),



    showAddFlagModal && /*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-2xl p-4 max-w-lg w-full shadow-2xl border border-slate-200 animate-scale-in" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between pb-2.5 border-b border-slate-100 mb-2.5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Plus, { className: "w-3.5 h-3.5 text-teal-600" }), /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-slate-900" }, "Bookmark / Flag a Task")
    ), /*#__PURE__*/
    React.createElement("button", { onClick: () => setShowAddFlagModal(false), className: "p-1 rounded hover:bg-slate-100 text-slate-400" }, /*#__PURE__*/
    React.createElement(X, { className: "w-3.5 h-3.5" })
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "space-y-2.5" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "text-xs font-semibold text-slate-700 block mb-1" }, "Search unflagged task:"

    ), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" }), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: addSearchTaskQuery,
      onChange: (e) => setAddSearchTaskQuery(e.target.value),
      placeholder: "Type task title or task ID (e.g. KEY-001)...",
      className: "input pl-8 text-xs h-8",
      autoFocus: true }
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "text-xs font-semibold text-slate-700 block mb-1" }, "Reference / Flag note (optional):"

    ), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: addFlagReason,
      onChange: (e) => setAddFlagReason(e.target.value),
      placeholder: "E.g. Bookmarked for Q4 iteration review / Waiting for API response",
      className: "input text-xs h-8" }
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "mt-1.5" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1" }, "Select Task (",
    unflaggedCandidates.length, " matches):"
    ), /*#__PURE__*/
    React.createElement("div", { className: "max-h-48 overflow-y-auto space-y-1 border border-slate-100 rounded-xl p-1 bg-slate-50/50" },
    unflaggedCandidates.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "p-3 text-center text-slate-400 text-xs" },
    addSearchTaskQuery ? 'No unflagged tasks found matching query' : 'Type above to search across tasks'
    ) :

    unflaggedCandidates.map((task) => {
      const proj = projects.find((p) => p.id === task.projectId);
      return (/*#__PURE__*/
        React.createElement("div", {
          key: task.id,
          onClick: () => handleQuickAddFlag(task),
          className: "flex items-center justify-between p-1.5 rounded-lg bg-white hover:bg-teal-50 border border-slate-200 hover:border-teal-300 transition-all cursor-pointer group" }, /*#__PURE__*/

        React.createElement("div", { className: "min-w-0 flex-1 pr-2" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1 mb-0.5" }, /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] font-mono font-bold text-slate-500" }, task.id),
        proj && /*#__PURE__*/
        React.createElement("span", { className: "text-[9px] px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 font-mono" },
        proj.name
        ), /*#__PURE__*/

        React.createElement(PriorityBadge, { priority: task.priority })
        ), /*#__PURE__*/
        React.createElement("div", { className: "text-xs font-semibold text-slate-900 group-hover:text-teal-800 truncate" },
        task.title
        )
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          className: "btn-primary btn-sm py-0.5 px-2 text-[11px] flex-shrink-0" }, /*#__PURE__*/

        React.createElement(Flag, { className: "w-3 h-3" }), /*#__PURE__*/
        React.createElement("span", null, "Flag")
        )
        ));

    })

    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex justify-end pt-1" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setShowAddFlagModal(false),
      className: "btn-secondary btn-sm py-1 px-2.5 text-xs" },
    "Close"

    )
    )
    )
    )
    )

    ));

};