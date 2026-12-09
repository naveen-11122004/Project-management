import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Plus,
  Layers,
  CheckSquare,
  CornerDownRight,
  FolderKanban,
  Trash2,
  Users,
  ArrowRight,
  Flag,
  GripVertical,
  FolderInput } from
'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { usePlanStore } from '../../store/planStore';
import { EmptyState } from '../../components/common/EmptyState';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { getStatusLabel } from '../../utils/roleUtils';
import { TaskRow } from './tasks/TaskRow';
import { CreateWorkItemModal } from './tasks/CreateWorkItemModal';
import { EditTaskModal } from './tasks/EditTaskModal';
import { DeleteTaskModal } from './tasks/DeleteTaskModal';
import { MoveTaskModal } from './tasks/MoveTaskModal';
import { issuePath } from '../../utils/issueUrl';
import { isValidParentChild, getWorkItemLabel, ROOT_CREATABLE_TYPES } from '../../utils/workItemHierarchy';







// Helper to check if candidateId is self or descendant of parentId
const isDescendantOrSelf = (parentId, candidateId, allTasks) => {
  if (parentId === candidateId) return true;
  const childMap = new Map();
  allTasks.forEach((t) => {
    if (t.parentId) {
      const list = childMap.get(t.parentId) || [];
      list.push(t.id);
      childMap.set(t.parentId, list);
    }
  });

  const queue = [parentId];
  while (queue.length > 0) {
    const curr = queue.shift();
    const children = childMap.get(curr) || [];
    for (const child of children) {
      if (child === candidateId) return true;
      queue.push(child);
    }
  }
  return false;
};

/**
 * Child type produced by dropping `draggedType` inside `targetType`,
 * or null when that placement breaks the work item hierarchy.
 */
const resolveDropInsideType = (
targetType,
draggedType) =>
{
  let childType = draggedType;
  if (targetType === 'EPIC' && childType === 'EPIC') childType = 'TASK';
  if (!isValidParentChild(targetType, childType) && isValidParentChild(targetType, 'SUB-TASK')) {
    childType = 'SUB-TASK';
  }
  return isValidParentChild(targetType, childType) ? childType : null;
};

export const TasksListPage = ({ projectId, showBacklogOnly = false }) => {
  const navigate = useNavigate();
  const {
    tasks, projects, users, teams, deleteTask, reorderTasks, moveTask,
    bulkSelectedTaskIds, toggleBulkSelect, selectAllTasks, clearBulkSelection,
    bulkUpdateStatus, bulkUpdatePriority, bulkAssignUser, bulkAssignTeam,
    bulkMoveSprint, bulkDeleteTasks, sprints
  } = useAppStore();
  const { currentUser } = useAuthStore();
  const { currentPlan } = usePlanStore();

  // Filter & Search states
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [epicFilter, setEpicFilter] = useState('ALL');
  const [assigneeFilter, setAssigneeFilter] = useState('ALL');
  const [teamFilter, setTeamFilter] = useState('ALL');
  const [dueDateFilter, setDueDateFilter] = useState('ALL');

  // Expand / Collapse state (Set of expanded task/epic IDs)
  const [expandedIds, setExpandedIds] = useState(new Set());

  // Modal states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createModalType, setCreateModalType] = useState('TASK');
  const [createModalParentId, setCreateModalParentId] = useState('');

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingTask, setDeletingTask] = useState(null);

  // Bulk action states
  const [showBulkActions, setShowBulkActions] = useState(false);
  const [bulkActionType, setBulkActionType] = useState(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [movingTask, setMovingTask] = useState(null);

  // Drag & Drop state
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverTargetId, setDragOverTargetId] = useState(null);
  const [dragOverPosition, setDragOverPosition] = useState(null);

  // Filter tasks by project if scoped
  const baseTasks = useMemo(() => {
    let list = projectId ? tasks.filter((t) => t.projectId === projectId) : tasks;
    // MEMBER scope: in Pro plan, the organization-wide Work Queue only contains work
    // assigned to the member (or to their team).
    // In TRIAL plan (or if the member has no assigned tasks yet), show all tasks so the user can explore everything!
    if (!projectId && currentUser?.role === 'MEMBER' && currentPlan !== 'TRIAL') {
      const myWork = list.filter(
        (t) => t.assigneeId === currentUser.id || !!currentUser.teamId && t.teamId === currentUser.teamId
      );
      if (myWork.length > 0) {
        list = myWork;
      }
    }
    if (showBacklogOnly) {
      list = list.filter((t) => !t.sprintId);
    }
    return list;
  }, [tasks, projectId, showBacklogOnly, currentUser, currentPlan]);

  // Maps for fast lookups
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);

  // Available epics for filter dropdown
  const availableEpics = useMemo(() => {
    return baseTasks.filter((t) => t.type === 'EPIC');
  }, [baseTasks]);

  // Initialize all Epics and Tasks as expanded on first load
  useEffect(() => {
    const initialExpanded = new Set();
    baseTasks.forEach((t) => {
      if (t.type === 'EPIC' || t.type === 'TASK' || t.type === 'FEATURE') {
        initialExpanded.add(t.id);
      }
    });
    setExpandedIds(initialExpanded);
  }, [projectId]);

  // Toggle expand for a specific row
  const handleToggleExpand = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Check if a single item directly matches the active filters
  const doesItemMatchFilters = (item) => {
    // Search match
    if (search.trim()) {
      const q = search.toLowerCase();
      const titleMatch = item.title.toLowerCase().includes(q);
      const descMatch = (item.description || '').toLowerCase().includes(q);
      const assigneeName = item.assigneeId ? userMap.get(item.assigneeId)?.name.toLowerCase() : '';
      const assigneeMatch = assigneeName ? assigneeName.includes(q) : false;
      if (!titleMatch && !descMatch && !assigneeMatch) return false;
    }

    // Status filter
    if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;

    // Priority filter
    if (priorityFilter !== 'ALL' && item.priority !== priorityFilter) return false;

    // Type filter
    if (typeFilter !== 'ALL') {
      const norm = String(item.type).toUpperCase().replace('_', '-');
      if (typeFilter === 'EPIC' && norm !== 'EPIC') return false;
      if (typeFilter === 'SUB-TASK' && norm !== 'SUB-TASK' && norm !== 'SUBTASK') return false;
      if (typeFilter === 'TASK' && norm !== 'TASK' && norm !== 'FEATURE' && norm !== 'BUG-FIX') return false;
    }

    // Assignee filter
    if (assigneeFilter !== 'ALL' && item.assigneeId !== assigneeFilter) return false;

    // Team filter
    if (teamFilter !== 'ALL' && item.teamId !== teamFilter) return false;

    // Due date filter
    if (dueDateFilter !== 'ALL') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (dueDateFilter === 'OVERDUE') {
        if (!item.dueDate || new Date(item.dueDate) >= today || item.status === 'DONE') return false;
      } else if (dueDateFilter === 'TODAY') {
        if (!item.dueDate) return false;
        const due = new Date(item.dueDate);
        if (due.toDateString() !== today.toDateString()) return false;
      } else if (dueDateFilter === 'WEEK') {
        if (!item.dueDate) return false;
        const due = new Date(item.dueDate);
        const weekFromNow = new Date(today);
        weekFromNow.setDate(weekFromNow.getDate() + 7);
        if (due > weekFromNow || due < today) return false;
      } else if (dueDateFilter === 'NONE') {
        if (item.dueDate) return false;
      }
    }

    return true;
  };

  // Group items by hierarchy
  const hierarchyData = useMemo(() => {
    const allEpics = baseTasks.filter((t) => t.type === 'EPIC');
    const epicIds = new Set(allEpics.map((e) => e.id));

    // Tasks whose parent is an Epic
    const tasksByEpicId = new Map();
    // Sub-tasks whose parent is a Task
    const subTasksByTaskId = new Map();
    // Standalone tasks (no parent, or parent isn't an epic)
    const standaloneTasks = [];
    // Standalone sub-tasks (if parent task missing)
    const orphanSubtasks = [];

    const taskMap = new Map(baseTasks.map((t) => [t.id, t]));

    baseTasks.forEach((t) => {
      const norm = String(t.type).toUpperCase().replace('_', '-');
      if (norm === 'EPIC') return;

      if (norm === 'SUB-TASK' || norm === 'SUBTASK') {
        if (t.parentId && taskMap.has(t.parentId)) {
          const list = subTasksByTaskId.get(t.parentId) || [];
          list.push(t);
          subTasksByTaskId.set(t.parentId, list);
        } else {
          orphanSubtasks.push(t);
        }
      } else {
        // Standard Task / Feature / Bug
        if (t.parentId && epicIds.has(t.parentId)) {
          const list = tasksByEpicId.get(t.parentId) || [];
          list.push(t);
          tasksByEpicId.set(t.parentId, list);
        } else {
          standaloneTasks.push(t);
        }
      }
    });

    return {
      allEpics,
      tasksByEpicId,
      subTasksByTaskId,
      standaloneTasks,
      orphanSubtasks
    };
  }, [baseTasks]);

  // Filtered tree generation
  const filteredHierarchy = useMemo(() => {
    const { allEpics, tasksByEpicId, subTasksByTaskId, standaloneTasks } = hierarchyData;

    // Filter by Epic dropdown if selected
    const selectedEpics =
    epicFilter === 'ALL' ? allEpics : allEpics.filter((e) => e.id === epicFilter);

    // Build visible tree elements
    const visibleEpics = selectedEpics.map((epic) => {
      const epicTasks = tasksByEpicId.get(epic.id) || [];
      const matchingTasks = epicTasks.map((task) => {
        const subtasks = subTasksByTaskId.get(task.id) || [];
        const matchingSubtasks = subtasks.filter(doesItemMatchFilters);
        const taskMatches = doesItemMatchFilters(task);

        return {
          task,
          subtasks,
          matchingSubtasks,
          isTaskOrSubtaskMatch: taskMatches || matchingSubtasks.length > 0
        };
      });

      const hasMatchingChildTasks = matchingTasks.some((t) => t.isTaskOrSubtaskMatch);
      const epicMatches = doesItemMatchFilters(epic);

      return {
        epic,
        tasks: matchingTasks,
        isEpicOrChildMatch: epicMatches || hasMatchingChildTasks
      };
    });

    // Standalone tasks filter
    const visibleStandaloneTasks = (epicFilter === 'ALL' ? standaloneTasks : []).map((task) => {
      const subtasks = hierarchyData.subTasksByTaskId.get(task.id) || [];
      const matchingSubtasks = subtasks.filter(doesItemMatchFilters);
      const taskMatches = doesItemMatchFilters(task);

      return {
        task,
        subtasks,
        matchingSubtasks,
        isTaskOrSubtaskMatch: taskMatches || matchingSubtasks.length > 0
      };
    });

    return {
      visibleEpics: visibleEpics.filter((e) => e.isEpicOrChildMatch),
      visibleStandaloneTasks: visibleStandaloneTasks.filter((t) => t.isTaskOrSubtaskMatch)
    };
  }, [hierarchyData, doesItemMatchFilters, epicFilter]);

  // Handlers for Add / Edit / Delete / Move
  const handleOpenAddModal = (type = 'TASK', parentId = '') => {
    setCreateModalType(type);
    setCreateModalParentId(parentId);
    setIsCreateModalOpen(true);
  };

  const handleAddChild = (parentTask) => {
    const norm = String(parentTask.type).toUpperCase().replace('_', '-');
    if (norm === 'EPIC') {
      handleOpenAddModal('TASK', parentTask.id);
    } else {
      handleOpenAddModal('SUB-TASK', parentTask.id);
    }
  };

  const handleEditTask = (task) => {
    setEditingTask(task);
    setIsEditModalOpen(true);
  };

  const handleDeleteTask = (task) => {
    setDeletingTask(task);
    setIsDeleteModalOpen(true);
  };

  const handleBulkStatusChange = (status) => {
    const { updated, refused } = bulkUpdateStatus(status);
    if (updated > 0) {
      toast.success(`${updated} task${updated === 1 ? '' : 's'} updated to ${getStatusLabel(status)}`);
    }
    if (refused > 0) {
      toast.error(
        `${refused} Initiative${refused === 1 ? '' : 's'} could not move to ${getStatusLabel(status)} — Initiatives advance one step at a time through their workflow.`
      );
    }
    setBulkActionType(null);
  };

  const handleBulkPriorityChange = (priority) => {
    bulkUpdatePriority(priority);
    toast.success(`${bulkSelectedTaskIds.length} tasks updated to ${priority} priority`);
    setBulkActionType(null);
  };

  const handleBulkAssignUser = (userId) => {
    bulkAssignUser(userId);
    toast.success(`${bulkSelectedTaskIds.length} tasks reassigned`);
    setBulkActionType(null);
  };

  const handleBulkMoveSprint = (sprintId) => {
    bulkMoveSprint(sprintId);
    toast.success(`${bulkSelectedTaskIds.length} tasks moved to ${sprintId ? 'new iteration' : 'work queue'}`);
    setBulkActionType(null);
  };

  const handleBulkDelete = () => {
    setConfirmBulkDelete(true);
  };

  const confirmBulkDeleteAction = () => {
    bulkDeleteTasks();
    toast.success(`${bulkSelectedTaskIds.length} tasks deleted`);
    setBulkActionType(null);
    setConfirmBulkDelete(false);
  };

  const handleSelectAll = () => {
    const epicIds = filteredHierarchy.visibleEpics.flatMap(({ epic, tasks: epicTasks }) => {
      const ids = [epic.id];
      epicTasks.forEach(({ task, subtasks }) => {
        ids.push(task.id);
        subtasks.forEach((s) => ids.push(s.id));
      });
      return ids;
    });
    const standaloneIds = filteredHierarchy.visibleStandaloneTasks.flatMap(({ task, subtasks }) => {
      const ids = [task.id];
      subtasks.forEach((s) => ids.push(s.id));
      return ids;
    });
    const allVisibleIds = [...epicIds, ...standaloneIds];
    if (bulkSelectedTaskIds.length === allVisibleIds.length) {
      clearBulkSelection();
    } else {
      selectAllTasks(allVisibleIds);
    }
  };

  const handleOpenMoveModal = (task) => {
    setMovingTask(task);
    setIsMoveModalOpen(true);
  };

  const handleConfirmDelete = () => {
    if (!deletingTask) return;
    deleteTask(deletingTask.id, true);
    toast.success(`${deletingTask.type} and its child items were deleted`);
    setIsDeleteModalOpen(false);
    setDeletingTask(null);
  };

  // Drag and Drop handlers
  const handleDragStart = (e, task) => {
    setDraggedTaskId(task.id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', task.id);
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverTargetId(null);
    setDragOverPosition(null);
  };

  const handleDragOver = (e, targetTask) => {
    if (!draggedTaskId || draggedTaskId === targetTask.id) return;

    // Prevent dragging a parent into its own children or itself
    if (isDescendantOrSelf(draggedTaskId, targetTask.id, tasks)) {
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const relativeY = (e.clientY - rect.top) / rect.height;

    const dragged = tasks.find((t) => t.id === draggedTaskId);
    const canHaveChildren = !!dragged && resolveDropInsideType(targetTask.type, dragged.type) !== null;

    let position;
    if (canHaveChildren) {
      if (relativeY < 0.25) {
        position = 'before';
      } else if (relativeY > 0.75) {
        position = 'after';
      } else {
        position = 'inside';
      }
    } else {
      position = relativeY < 0.5 ? 'before' : 'after';
    }

    setDragOverTargetId(targetTask.id);
    setDragOverPosition(position);
  };

  const handleDragLeave = (e, targetTask) => {
    const relatedTarget = e.relatedTarget;
    if (!e.currentTarget.contains(relatedTarget)) {
      if (dragOverTargetId === targetTask.id) {
        setDragOverTargetId(null);
        setDragOverPosition(null);
      }
    }
  };

  const handleDrop = (e, targetTask) => {
    if (!draggedTaskId || draggedTaskId === targetTask.id || !dragOverPosition) {
      handleDragEnd();
      return;
    }

    const draggedTask = tasks.find((t) => t.id === draggedTaskId);
    if (!draggedTask) {
      handleDragEnd();
      return;
    }

    if (isDescendantOrSelf(draggedTaskId, targetTask.id, tasks)) {
      toast.error('Cannot move a work item into its own descendants');
      handleDragEnd();
      return;
    }

    if (dragOverPosition === 'inside') {
      // Enforce Initiative > Feature > Epic > Story/Task/Bug > Sub-task.
      const childType = resolveDropInsideType(targetTask.type, draggedTask.type);
      if (!childType) {
        toast.error(
          `A ${getWorkItemLabel(draggedTask.type)} cannot be placed under a ${getWorkItemLabel(targetTask.type)}`
        );
        handleDragEnd();
        return;
      }

      moveTask(
        draggedTask.id,
        {
          parentId: targetTask.id,
          projectId: targetTask.projectId,
          type: childType
        },
        currentUser?.id
      );
      reorderTasks(draggedTask.id, targetTask.id, 'after');
      setExpandedIds((prev) => new Set(prev).add(targetTask.id));
      toast.success(
        childType === 'SUB-TASK' ?
        `Moved "${draggedTask.title}" as sub-task of "${targetTask.title}"` :
        `Moved "${draggedTask.title}" under ${getWorkItemLabel(targetTask.type)} "${targetTask.title}"`
      );
    } else {
      // Reorder before or after - the item keeps the target's parent.
      const newParent = targetTask.parentId ?
      tasks.find((t) => t.id === targetTask.parentId) :
      undefined;
      const allowed = newParent ?
      isValidParentChild(newParent.type, draggedTask.type) :
      ROOT_CREATABLE_TYPES.includes(draggedTask.type);

      if (!allowed) {
        toast.error(
          newParent ?
          `A ${getWorkItemLabel(draggedTask.type)} cannot be placed under a ${getWorkItemLabel(newParent.type)}` :
          `A ${getWorkItemLabel(draggedTask.type)} cannot live at the top level of the hierarchy`
        );
        handleDragEnd();
        return;
      }

      moveTask(
        draggedTask.id,
        {
          parentId: targetTask.parentId,
          projectId: targetTask.projectId
        },
        currentUser?.id
      );
      reorderTasks(draggedTask.id, targetTask.id, dragOverPosition);
      toast.success(`Moved "${draggedTask.title}" ${dragOverPosition} "${targetTask.title}"`);
    }

    handleDragEnd();
  };

  const totalVisibleCount =
  filteredHierarchy.visibleEpics.length +
  filteredHierarchy.visibleEpics.reduce(
    (acc, e) =>
    acc +
    e.tasks.length +
    e.tasks.reduce((subAcc, t) => subAcc + t.matchingSubtasks.length, 0),
    0
  ) +
  filteredHierarchy.visibleStandaloneTasks.length;

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-4 animate-fade-in" }, /*#__PURE__*/

    React.createElement("div", { className: "card p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 flex-wrap bg-white shadow-xs rounded-2xl border border-slate-200" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5 flex-1 flex-wrap" }, /*#__PURE__*/

    React.createElement("div", { className: "relative flex-1 min-w-[200px]" }, /*#__PURE__*/
    React.createElement(Search, { className: "absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      placeholder: "Search epics, tasks, sub-tasks, assignees...",
      value: search,
      onChange: (e) => setSearch(e.target.value),
      className: "input pl-10 text-xs py-2 w-full" }
    )
    ), /*#__PURE__*/


    React.createElement("select", {
      value: typeFilter,
      onChange: (e) => setTypeFilter(e.target.value),
      className: "select text-xs w-auto py-2" }, /*#__PURE__*/

    React.createElement("option", { value: "ALL" }, "All Types"), /*#__PURE__*/
    React.createElement("option", { value: "EPIC" }, "⚡ Epics"), /*#__PURE__*/
    React.createElement("option", { value: "TASK" }, "✓ Tasks"), /*#__PURE__*/
    React.createElement("option", { value: "SUB-TASK" }, "↳ Sub-tasks")
    ),


    availableEpics.length > 0 && /*#__PURE__*/
    React.createElement("select", {
      value: epicFilter,
      onChange: (e) => setEpicFilter(e.target.value),
      className: "select text-xs w-auto py-2 max-w-[180px]" }, /*#__PURE__*/

    React.createElement("option", { value: "ALL" }, "All Epics"),
    availableEpics.map((epic) => /*#__PURE__*/
    React.createElement("option", { key: epic.id, value: epic.id },
    epic.title
    )
    )
    ), /*#__PURE__*/



    React.createElement("select", {
      value: statusFilter,
      onChange: (e) => setStatusFilter(e.target.value),
      className: "select text-xs w-auto py-2" }, /*#__PURE__*/

    React.createElement("option", { value: "ALL" }, "All Statuses"),
    ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'TESTING', 'BUG_FIX', 'RETEST', 'BLOCKED', 'DONE'].map((s) => /*#__PURE__*/
    React.createElement("option", { key: s, value: s },
    getStatusLabel(s)
    )
    )
    ), /*#__PURE__*/


    React.createElement("select", {
      value: priorityFilter,
      onChange: (e) => setPriorityFilter(e.target.value),
      className: "select text-xs w-auto py-2" }, /*#__PURE__*/

    React.createElement("option", { value: "ALL" }, "All Priorities"), /*#__PURE__*/
    React.createElement("option", { value: "LOW" }, "Low"), /*#__PURE__*/
    React.createElement("option", { value: "MEDIUM" }, "Medium"), /*#__PURE__*/
    React.createElement("option", { value: "HIGH" }, "High"), /*#__PURE__*/
    React.createElement("option", { value: "CRITICAL" }, "Critical")
    ), /*#__PURE__*/


    React.createElement("select", {
      value: assigneeFilter,
      onChange: (e) => setAssigneeFilter(e.target.value),
      className: "select text-xs w-auto py-2 max-w-[160px]" }, /*#__PURE__*/

    React.createElement("option", { value: "ALL" }, "All Assignees"),
    users.filter((u) => baseTasks.some((t) => t.assigneeId === u.id)).map((u) => /*#__PURE__*/
    React.createElement("option", { key: u.id, value: u.id }, u.name)
    )
    ), /*#__PURE__*/


    React.createElement("select", {
      value: teamFilter,
      onChange: (e) => setTeamFilter(e.target.value),
      className: "select text-xs w-auto py-2 max-w-[160px]" }, /*#__PURE__*/

    React.createElement("option", { value: "ALL" }, "All Teams"),
    teams.filter((t) => baseTasks.some((task) => task.teamId === t.id)).map((t) => /*#__PURE__*/
    React.createElement("option", { key: t.id, value: t.id }, t.name)
    )
    ), /*#__PURE__*/


    React.createElement("select", {
      value: dueDateFilter,
      onChange: (e) => setDueDateFilter(e.target.value),
      className: "select text-xs w-auto py-2" }, /*#__PURE__*/

    React.createElement("option", { value: "ALL" }, "All Due Dates"), /*#__PURE__*/
    React.createElement("option", { value: "OVERDUE" }, "Overdue"), /*#__PURE__*/
    React.createElement("option", { value: "TODAY" }, "Due Today"), /*#__PURE__*/
    React.createElement("option", { value: "WEEK" }, "Due This Week"), /*#__PURE__*/
    React.createElement("option", { value: "NONE" }, "No Due Date")
    ),


    (search || statusFilter !== 'ALL' || priorityFilter !== 'ALL' || typeFilter !== 'ALL' || epicFilter !== 'ALL' || assigneeFilter !== 'ALL' || teamFilter !== 'ALL' || dueDateFilter !== 'ALL') && /*#__PURE__*/
    React.createElement("button", {
      onClick: () => {
        setSearch('');
        setStatusFilter('ALL');
        setPriorityFilter('ALL');
        setTypeFilter('ALL');
        setEpicFilter('ALL');
        setAssigneeFilter('ALL');
        setTeamFilter('ALL');
        setDueDateFilter('ALL');
      },
      className: "text-xs text-red-500 hover:text-red-700 font-semibold px-2 py-1 rounded-lg hover:bg-red-50" },
    "Clear Filters"

    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-2 justify-end" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => handleOpenAddModal('TASK'),
      className: "btn-primary btn-sm flex items-center justify-center gap-1.5 shadow-xs" }, /*#__PURE__*/

    React.createElement(Plus, { className: "w-4 h-4" }), /*#__PURE__*/
    React.createElement("span", null, "Add Task")
    )
    )
    ),


    bulkSelectedTaskIds.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-center gap-3 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(CheckSquare, { className: "w-4 h-4 text-blue-600" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-blue-800" },
    bulkSelectedTaskIds.length, " selected"
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
    React.createElement("select", {
      onChange: (e) => {
        if (e.target.value) handleBulkStatusChange(e.target.value);
        e.target.value = '';
      },
      defaultValue: "",
      className: "text-xs border border-blue-300 rounded-lg px-2 py-1.5 bg-white" }, /*#__PURE__*/

    React.createElement("option", { value: "", disabled: true }, "Change Status"),
    ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'TESTING', 'BUG_FIX', 'RETEST', 'BLOCKED', 'DONE'].map((s) => /*#__PURE__*/
    React.createElement("option", { key: s, value: s }, getStatusLabel(s))
    )
    ), /*#__PURE__*/
    React.createElement("select", {
      onChange: (e) => {
        if (e.target.value) handleBulkPriorityChange(e.target.value);
        e.target.value = '';
      },
      defaultValue: "",
      className: "text-xs border border-blue-300 rounded-lg px-2 py-1.5 bg-white" }, /*#__PURE__*/

    React.createElement("option", { value: "", disabled: true }, "Change Priority"), /*#__PURE__*/
    React.createElement("option", { value: "LOW" }, "Low"), /*#__PURE__*/
    React.createElement("option", { value: "MEDIUM" }, "Medium"), /*#__PURE__*/
    React.createElement("option", { value: "HIGH" }, "High"), /*#__PURE__*/
    React.createElement("option", { value: "CRITICAL" }, "Critical")
    ), /*#__PURE__*/
    React.createElement("select", {
      onChange: (e) => {
        handleBulkMoveSprint(e.target.value === 'backlog' ? undefined : e.target.value || undefined);
        e.target.value = '';
      },
      defaultValue: "",
      className: "text-xs border border-blue-300 rounded-lg px-2 py-1.5 bg-white" }, /*#__PURE__*/

    React.createElement("option", { value: "", disabled: true }, "Move to Iteration"), /*#__PURE__*/
    React.createElement("option", { value: "backlog" }, "Work Queue"),
    sprints.filter((s) => s.status !== 'COMPLETED').map((s) => /*#__PURE__*/
    React.createElement("option", { key: s.id, value: s.id }, s.name)
    )
    ), /*#__PURE__*/
    React.createElement("select", {
      onChange: (e) => {
        if (e.target.value) handleBulkAssignUser(e.target.value);
        e.target.value = '';
      },
      defaultValue: "",
      className: "text-xs border border-blue-300 rounded-lg px-2 py-1.5 bg-white max-w-[140px]" }, /*#__PURE__*/

    React.createElement("option", { value: "", disabled: true }, "Assign To"),
    users.filter((u) => u.status === 'ACTIVE').map((u) => /*#__PURE__*/
    React.createElement("option", { key: u.id, value: u.id }, u.name)
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: handleBulkDelete,
      className: "flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100" }, /*#__PURE__*/

    React.createElement(Trash2, { className: "w-3.5 h-3.5" }), "Delete"

    )
    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: clearBulkSelection,
      className: "ml-auto text-xs text-blue-600 hover:text-blue-800 font-medium" },
    "Clear"

    )
    ), /*#__PURE__*/



    React.createElement("div", { className: "px-4 py-2 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl flex items-center justify-between text-xs text-blue-900 shadow-2xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(GripVertical, { className: "w-4 h-4 text-[#0b57d0] flex-shrink-0" }), /*#__PURE__*/
    React.createElement("span", null, /*#__PURE__*/
    React.createElement("strong", { className: "text-[#0b57d0]" }, "Movable Tasks:"), " Drag using the grip handle to reorder or drop inside an Epic/Task to nest it. Or click the ", /*#__PURE__*/React.createElement(FolderInput, { className: "w-3.5 h-3.5 inline mx-0.5 text-blue-600" }), " icon to move between iterations, projects, or statuses."
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "card bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden" },
    totalVisibleCount === 0 ? /*#__PURE__*/
    React.createElement(EmptyState, {
      title: "No tasks found",
      description: "Try adjusting your search, filters, or create an Epic or Task to get started." }
    ) : /*#__PURE__*/

    React.createElement("div", { className: "overflow-x-auto" }, /*#__PURE__*/
    React.createElement("table", { className: "w-full text-left border-collapse" }, /*#__PURE__*/
    React.createElement("thead", null, /*#__PURE__*/
    React.createElement("tr", { className: "border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider" }, /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-3 w-10" }, /*#__PURE__*/
    React.createElement("input", {
      type: "checkbox",
      checked: bulkSelectedTaskIds.length > 0 && bulkSelectedTaskIds.length === filteredHierarchy.visibleEpics.flatMap(({ epic, tasks: epicTasks }) => {
        const ids = [epic.id];
        epicTasks.forEach(({ task, subtasks }) => {ids.push(task.id);subtasks.forEach((s) => ids.push(s.id));});
        return ids;
      }).length,
      onChange: handleSelectAll,
      className: "w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer" }
    )
    ), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-3 min-w-[280px]" }, "Work Item & Hierarchy"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-3" }, "Project"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-3" }, "Team"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-3" }, "Assignee"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-3" }, "Priority"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-3" }, "Points"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-3" }, "Status"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-3" }, "Due Date"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-3 text-right" }, "Actions")
    )
    ), /*#__PURE__*/
    React.createElement("tbody", { className: "divide-y divide-slate-100 text-xs" },

    filteredHierarchy.visibleEpics.map(({ epic, tasks: epicTasks }) => {
      const isEpicExpanded = expandedIds.has(epic.id);

      // Calculate Epic child stats
      const epicTotalTasks = epicTasks.length;
      const epicCompletedTasks = epicTasks.filter(
        (t) => t.task.status === 'DONE'
      ).length;

      return (/*#__PURE__*/
        React.createElement(React.Fragment, { key: epic.id }, /*#__PURE__*/

        React.createElement(TaskRow, {
          task: epic,
          level: 0,
          hasChildren: epicTasks.length > 0,
          isExpanded: isEpicExpanded,
          project: projectMap.get(epic.projectId),
          team: epic.teamId ? teamMap.get(epic.teamId) : undefined,
          assignee: epic.assigneeId ? userMap.get(epic.assigneeId) : undefined,
          childStats: { total: epicTotalTasks, completed: epicCompletedTasks },
          isSelected: bulkSelectedTaskIds.includes(epic.id),
          onToggleExpand: () => handleToggleExpand(epic.id),
          onToggleSelect: () => toggleBulkSelect(epic.id),
          onAddChild: handleAddChild,
          onEdit: handleEditTask,
          onDelete: handleDeleteTask,
          onMove: handleOpenMoveModal,
          onClick: (id) => navigate(issuePath(id)),
          isDragging: draggedTaskId === epic.id,
          dropPosition: dragOverTargetId === epic.id ? dragOverPosition : null,
          onDragStart: handleDragStart,
          onDragEnd: handleDragEnd,
          onDragOver: handleDragOver,
          onDragLeave: handleDragLeave,
          onDrop: handleDrop }
        ),


        isEpicExpanded &&
        epicTasks.map(({ task, subtasks, matchingSubtasks }) => {
          const isTaskExpanded = expandedIds.has(task.id);
          const taskTotalSubtasks = subtasks.length;
          const taskCompletedSubtasks = subtasks.filter(
            (s) => s.status === 'DONE'
          ).length;

          return (/*#__PURE__*/
            React.createElement(React.Fragment, { key: task.id }, /*#__PURE__*/
            React.createElement(TaskRow, {
              task: task,
              level: 1,
              hasChildren: subtasks.length > 0,
              isExpanded: isTaskExpanded,
              project: projectMap.get(task.projectId),
              team: task.teamId ? teamMap.get(task.teamId) : undefined,
              assignee:
              task.assigneeId ? userMap.get(task.assigneeId) : undefined,

              childStats: {
                total: taskTotalSubtasks,
                completed: taskCompletedSubtasks
              },
              isSelected: bulkSelectedTaskIds.includes(task.id),
              onToggleExpand: () => handleToggleExpand(task.id),
              onToggleSelect: () => toggleBulkSelect(task.id),
              onAddChild: handleAddChild,
              onEdit: handleEditTask,
              onDelete: handleDeleteTask,
              onMove: handleOpenMoveModal,
              onClick: (id) => navigate(issuePath(id)),
              isDragging: draggedTaskId === task.id,
              dropPosition: dragOverTargetId === task.id ? dragOverPosition : null,
              onDragStart: handleDragStart,
              onDragEnd: handleDragEnd,
              onDragOver: handleDragOver,
              onDragLeave: handleDragLeave,
              onDrop: handleDrop }
            ),


            isTaskExpanded &&
            matchingSubtasks.map((subtask) => /*#__PURE__*/
            React.createElement(TaskRow, {
              key: subtask.id,
              task: subtask,
              level: 2,
              hasChildren: false,
              isExpanded: false,
              project: projectMap.get(subtask.projectId),
              team:
              subtask.teamId ?
              teamMap.get(subtask.teamId) :
              undefined,

              assignee:
              subtask.assigneeId ?
              userMap.get(subtask.assigneeId) :
              undefined,

              isSelected: bulkSelectedTaskIds.includes(subtask.id),
              onToggleSelect: () => toggleBulkSelect(subtask.id),
              onToggleExpand: () => {},
              onAddChild: () => {},
              onEdit: handleEditTask,
              onDelete: handleDeleteTask,
              onMove: handleOpenMoveModal,
              onClick: (id) => navigate(issuePath(id)),
              isDragging: draggedTaskId === subtask.id,
              dropPosition: dragOverTargetId === subtask.id ? dragOverPosition : null,
              onDragStart: handleDragStart,
              onDragEnd: handleDragEnd,
              onDragOver: handleDragOver,
              onDragLeave: handleDragLeave,
              onDrop: handleDrop }
            )
            )
            ));

        })
        ));

    }),


    filteredHierarchy.visibleStandaloneTasks.map(
      ({ task, subtasks, matchingSubtasks }) => {
        const isTaskExpanded = expandedIds.has(task.id);
        const taskTotalSubtasks = subtasks.length;
        const taskCompletedSubtasks = subtasks.filter(
          (s) => s.status === 'DONE'
        ).length;

        return (/*#__PURE__*/
          React.createElement(React.Fragment, { key: task.id }, /*#__PURE__*/
          React.createElement(TaskRow, {
            task: task,
            level: 0,
            hasChildren: subtasks.length > 0,
            isExpanded: isTaskExpanded,
            project: projectMap.get(task.projectId),
            team: task.teamId ? teamMap.get(task.teamId) : undefined,
            assignee:
            task.assigneeId ? userMap.get(task.assigneeId) : undefined,

            childStats: {
              total: taskTotalSubtasks,
              completed: taskCompletedSubtasks
            },
            isSelected: bulkSelectedTaskIds.includes(task.id),
            onToggleExpand: () => handleToggleExpand(task.id),
            onToggleSelect: () => toggleBulkSelect(task.id),
            onAddChild: handleAddChild,
            onEdit: handleEditTask,
            onDelete: handleDeleteTask,
            onMove: handleOpenMoveModal,
            onClick: (id) => navigate(issuePath(id)),
            isDragging: draggedTaskId === task.id,
            dropPosition: dragOverTargetId === task.id ? dragOverPosition : null,
            onDragStart: handleDragStart,
            onDragEnd: handleDragEnd,
            onDragOver: handleDragOver,
            onDragLeave: handleDragLeave,
            onDrop: handleDrop }
          ),


          isTaskExpanded &&
          matchingSubtasks.map((subtask) => /*#__PURE__*/
          React.createElement(TaskRow, {
            key: subtask.id,
            task: subtask,
            level: 1,
            hasChildren: false,
            isExpanded: false,
            project: projectMap.get(subtask.projectId),
            team:
            subtask.teamId ? teamMap.get(subtask.teamId) : undefined,

            assignee:
            subtask.assigneeId ?
            userMap.get(subtask.assigneeId) :
            undefined,

            isSelected: bulkSelectedTaskIds.includes(subtask.id),
            onToggleSelect: () => toggleBulkSelect(subtask.id),
            onToggleExpand: () => {},
            onAddChild: () => {},
            onEdit: handleEditTask,
            onDelete: handleDeleteTask,
            onMove: handleOpenMoveModal,
            onClick: (id) => navigate(issuePath(id)),
            isDragging: draggedTaskId === subtask.id,
            dropPosition: dragOverTargetId === subtask.id ? dragOverPosition : null,
            onDragStart: handleDragStart,
            onDragEnd: handleDragEnd,
            onDragOver: handleDragOver,
            onDragLeave: handleDragLeave,
            onDrop: handleDrop }
          )
          )
          ));

      }
    )
    )
    )
    )

    ), /*#__PURE__*/


    React.createElement(CreateWorkItemModal, {
      isOpen: isCreateModalOpen,
      projectId: projectId,
      initialType: createModalType,
      initialParentId: createModalParentId,
      onClose: () => setIsCreateModalOpen(false) }
    ), /*#__PURE__*/


    React.createElement(EditTaskModal, {
      isOpen: isEditModalOpen,
      task: editingTask,
      onClose: () => {
        setIsEditModalOpen(false);
        setEditingTask(null);
      } }
    ), /*#__PURE__*/


    React.createElement(MoveTaskModal, {
      isOpen: isMoveModalOpen,
      task: movingTask,
      onClose: () => {
        setIsMoveModalOpen(false);
        setMovingTask(null);
      } }
    ), /*#__PURE__*/


    React.createElement(DeleteTaskModal, {
      isOpen: isDeleteModalOpen,
      task: deletingTask,
      onClose: () => {
        setIsDeleteModalOpen(false);
        setDeletingTask(null);
      },
      onConfirm: handleConfirmDelete }
    ), /*#__PURE__*/

    React.createElement(ConfirmDialog, {
      isOpen: confirmBulkDelete,
      onClose: () => setConfirmBulkDelete(false),
      onConfirm: confirmBulkDeleteAction,
      title: "Delete Tasks",
      message: `Are you sure you want to delete ${bulkSelectedTaskIds.length} selected tasks? This action cannot be undone.`,
      confirmLabel: "Delete",
      danger: true }
    )
    ));

};