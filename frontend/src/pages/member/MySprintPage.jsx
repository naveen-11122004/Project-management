import React from 'react';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { ProgressBar } from '../../components/common/ProgressBar';
import { KanbanBoard } from '../shared/KanbanBoard';
import { EmptyState } from '../../components/common/EmptyState';
import { isCancelledWorkItem } from '../../utils/roleUtils';
import { CalendarRange } from 'lucide-react';

export const MySprintPage = () => {
  const { currentUser } = useAuthStore();
  const { sprints, tasks, projects } = useAppStore();

  const activeSprint = sprints.find((s) => s.status === 'ACTIVE');
  // ADMIN bypasses assignee scoping: the board shows every work item in the iteration.
  const sprintTasks = activeSprint ?
  tasks.filter(
    (t) => t.sprintId === activeSprint.id && (currentUser?.role === 'ADMIN' || t.assigneeId === currentUser?.id)
  ) :
  [];
  // Cancelled work leaves the completion ratio: never done, never in scope.
  const scopeTasks = sprintTasks.filter((t) => !isCancelledWorkItem(t));
  const doneCount = scopeTasks.filter((t) => t.status === 'DONE').length;

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-6 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h1", { className: "page-title" }, "Current Iteration"), /*#__PURE__*/
    React.createElement("p", { className: "page-subtitle" }, "Iteration tasks and current board state")
    ),

    !activeSprint ? /*#__PURE__*/
    React.createElement("div", { className: "card p-8" }, /*#__PURE__*/
    React.createElement(EmptyState, { icon: CalendarRange, title: "No live iteration", description: "There is currently no live iteration running." })
    ) : /*#__PURE__*/

    React.createElement("div", { className: "space-y-6" }, /*#__PURE__*/
    React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-lg font-bold text-slate-900" }, activeSprint.name), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mb-3" }, activeSprint.goal), /*#__PURE__*/
    React.createElement(ProgressBar, {
      value: scopeTasks.length > 0 ? Math.round(doneCount / scopeTasks.length * 100) : 0,
      showLabel: true }
    )
    ), /*#__PURE__*/

    React.createElement(KanbanBoard, { taskIds: sprintTasks.map((t) => t.id) })
    )

    ));

};