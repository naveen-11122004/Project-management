import React, { useMemo, useState } from 'react';
import {
  X, Flag, CheckCircle, Clock, AlertTriangle, ArrowRight, BarChart3, Target,
  MessageSquareHeart } from
'lucide-react';
import { useAppStore } from '../../store/appStore';
import { StatusBadge } from '../../components/common/Badges';
import { ProgressBar } from '../../components/common/ProgressBar';

import { toast } from 'sonner';








export const SprintCompletionModal = ({
  sprint,
  isOpen,
  onClose,
  onComplete
}) => {
  const { tasks, users, updateSprintStatus, handleIncompleteTasks, addActivity, addNotification } = useAppStore();
  const [selectedAction, setSelectedAction] = useState('MOVE_TO_NEXT_SPRINT');
  const [confirmed, setConfirmed] = useState(false);

  const sprintTasks = useMemo(() => tasks.filter((t) => t.sprintId === sprint.id), [tasks, sprint.id]);
  const doneTasks = sprintTasks.filter((t) => t.status === 'DONE');
  const inProgressTasks = sprintTasks.filter((t) => t.status === 'IN_PROGRESS' || t.status === 'IN_REVIEW' || t.status === 'TESTING');
  const remainingTasks = sprintTasks.filter((t) => t.status === 'TODO');
  const blockedTasks = sprintTasks.filter((t) => t.status === 'BLOCKED');
  const incompleteTasks = sprintTasks.filter((t) => t.status !== 'DONE');

  const totalPoints = sprintTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
  const completedPoints = doneTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
  const totalHours = sprintTasks.reduce((sum, t) => sum + (t.originalEstimate || t.estimatedHours || 0), 0);
  const loggedHours = sprintTasks.reduce((sum, t) => sum + (t.loggedHours || 0), 0);

  const completionPct = sprintTasks.length > 0 ? Math.round(doneTasks.length / sprintTasks.length * 100) : 0;
  const velocity = completedPoints;

  const handleComplete = (startRetro = false) => {
    if (!confirmed) {
      toast.error('Please confirm the iteration completion');
      return;
    }
    handleIncompleteTasks(sprint.id, selectedAction);
    updateSprintStatus(sprint.id, 'COMPLETED');
    addActivity({
      organizationId: 'org-001',
      userId: 'u-pm-01',
      action: 'completed sprint',
      entityType: 'SPRINT',
      entityId: sprint.id,
      entityTitle: sprint.name,
      createdAt: new Date().toISOString()
    });
    toast.success(`"${sprint.name}" completed!`);
    onComplete(selectedAction, startRetro);
    onClose();
  };

  if (!isOpen) return null;

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/50 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-slide-in" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between p-5 border-b border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(Flag, { className: "w-5 h-5 text-green-600" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-base font-bold text-slate-900" }, "Complete Iteration: ", sprint.name), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500" }, sprint.startDate, " - ", sprint.endDate)
    )
    ), /*#__PURE__*/
    React.createElement("button", { onClick: onClose, className: "p-1.5 rounded-lg hover:bg-slate-100 text-slate-400" }, /*#__PURE__*/
    React.createElement(X, { className: "w-5 h-5" })
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "p-5 space-y-5" }, /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-4 gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-slate-50 rounded-xl p-3 text-center" }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-slate-800" }, sprintTasks.length), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500" }, "Total Tasks")
    ), /*#__PURE__*/
    React.createElement("div", { className: "bg-green-50 rounded-xl p-3 text-center" }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-green-700" }, doneTasks.length), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500" }, "Completed")
    ), /*#__PURE__*/
    React.createElement("div", { className: "bg-blue-50 rounded-xl p-3 text-center" }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-blue-700" }, inProgressTasks.length), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500" }, "In Progress")
    ), /*#__PURE__*/
    React.createElement("div", { className: "bg-red-50 rounded-xl p-3 text-center" }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-red-700" }, blockedTasks.length), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500" }, "Blocked")
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-1" }, /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-medium text-slate-600" }, "Completion: ", completionPct, "%"), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-bold text-slate-800" }, doneTasks.length, "/", sprintTasks.length, " tasks")
    ), /*#__PURE__*/
    React.createElement(ProgressBar, { value: completionPct, height: "sm", color: "#34a853" })
    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-2 gap-4" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-blue-50 rounded-xl p-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 mb-1" }, /*#__PURE__*/
    React.createElement(Target, { className: "w-3.5 h-3.5 text-blue-600" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-blue-700 uppercase" }, "Story Points")
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-bold text-blue-900" }, completedPoints, "/", totalPoints), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-blue-600" }, "Velocity: ", velocity)
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "bg-purple-50 rounded-xl p-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 mb-1" }, /*#__PURE__*/
    React.createElement(Clock, { className: "w-3.5 h-3.5 text-purple-600" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-purple-700 uppercase" }, "Hours")
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-bold text-purple-900" }, loggedHours, "h/", totalHours, "h"), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-purple-600" }, totalHours > 0 ? Math.round(loggedHours / totalHours * 100) : 0, "% used")
    )
    )
    ),


    incompleteTasks.length > 0 && /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-3.5 h-3.5 text-amber-500" }), "Incomplete Tasks (",
    incompleteTasks.length, ")"
    ), /*#__PURE__*/
    React.createElement("div", { className: "divide-y divide-slate-100 rounded-xl border border-slate-100 max-h-40 overflow-y-auto" },
    incompleteTasks.map((task) => {
      const assignee = users.find((u) => u.id === task.assigneeId);
      return (/*#__PURE__*/
        React.createElement("div", { key: task.id, className: "px-3 py-2 text-xs flex items-center justify-between" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2 min-w-0" }, /*#__PURE__*/
        React.createElement("span", { className: "font-semibold text-slate-800 truncate" }, task.title), /*#__PURE__*/
        React.createElement(StatusBadge, { status: task.status, resolution: task.resolution })
        ), /*#__PURE__*/
        React.createElement("span", { className: "text-slate-500 flex-shrink-0 ml-2" }, task.storyPoints || 0, " pts")
        ));

    })
    )
    ),



    incompleteTasks.length > 0 && /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-slate-700 mb-2" }, "What to do with incomplete tasks?"), /*#__PURE__*/
    React.createElement("div", { className: "space-y-2" },
    [
    { value: 'MOVE_TO_NEXT_SPRINT', label: 'Move to next iteration', desc: 'Tasks will be automatically assigned to the next planned iteration' },
    { value: 'MOVE_TO_BACKLOG', label: 'Move to work queue', desc: 'Tasks will be moved to the project work queue' },
    { value: 'REMAIN_IN_COMPLETED', label: 'Keep in completed iteration', desc: 'Tasks will remain in this iteration for reference' }].
    map((opt) => /*#__PURE__*/
    React.createElement("label", {
      key: opt.value,
      className: `flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
      selectedAction === opt.value ? 'bg-blue-50 border-blue-300' : 'bg-white border-slate-200 hover:bg-slate-50'}` }, /*#__PURE__*/


    React.createElement("input", {
      type: "radio",
      name: "incompleteAction",
      value: opt.value,
      checked: selectedAction === opt.value,
      onChange: (e) => setSelectedAction(e.target.value),
      className: "mt-0.5 w-4 h-4 text-blue-600" }
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-semibold text-slate-800" }, opt.label), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500" }, opt.desc)
    )
    )
    )
    )
    ), /*#__PURE__*/



    React.createElement("div", { className: "bg-amber-50 border border-amber-200 rounded-xl p-3" }, /*#__PURE__*/
    React.createElement("label", { className: "flex items-center gap-2 cursor-pointer" }, /*#__PURE__*/
    React.createElement("input", {
      type: "checkbox",
      checked: confirmed,
      onChange: (e) => setConfirmed(e.target.checked),
      className: "w-4 h-4 rounded border-amber-300 text-amber-600" }
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-medium text-amber-800" }, "I understand this action will mark the iteration as completed and cannot be undone."

    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex flex-wrap items-center justify-end gap-2 p-5 border-t border-slate-100" }, /*#__PURE__*/
    React.createElement("button", { onClick: onClose, className: "btn-secondary btn-sm" }, "Cancel"), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => handleComplete(false),
      disabled: !confirmed,
      className: `btn-sm text-xs flex items-center gap-1.5 ${confirmed ? 'bg-slate-700 hover:bg-slate-800 text-white' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}` }, /*#__PURE__*/

    React.createElement(Flag, { className: "w-3.5 h-3.5" }), "Complete Iteration"

    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => handleComplete(true),
      disabled: !confirmed,
      className: `btn-sm text-xs flex items-center gap-1.5 font-bold shadow-xs ${confirmed ? 'bg-teal-600 hover:bg-teal-700 text-white' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}` }, /*#__PURE__*/

    React.createElement(MessageSquareHeart, { className: "w-3.5 h-3.5" }), "Complete & Start Retrospective"

    )
    )
    )
    ));

};