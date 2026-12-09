import React, { useMemo } from 'react';
import { FileText, Target, Calendar, CheckCircle2, Clock, AlertTriangle, ListTodo, TrendingUp, TrendingDown, PlusCircle, MinusCircle, Gauge } from 'lucide-react';
import { useAppStore } from '../../../store/appStore';
import { ProgressBar } from '../../../components/common/ProgressBar';
import { formatDate } from '../../../utils/dateUtils';
import { collectSprintWorkItems } from '../../../utils/sprintIssues';
import { isCancelledWorkItem } from '../../../utils/roleUtils';
import { BurndownPlot, buildBurndownSeries, burndownScope } from './BurndownChart';
















const SPRINT_STATUS_BADGE = {
  PLANNED: 'bg-slate-100 text-slate-700',
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  COMPLETED: 'bg-blue-100 text-blue-800'
};

export const SprintReport = ({ projectId, sprintId, sprintOptions, onSprintChange }) => {
  const { sprints, users } = useAppStore();
  const sprint = sprints.find((s) => s.id === sprintId);

  // Store tasks + seed board issues, so a seed-only iteration reports real numbers.
  const sprintTasks = useMemo(
    () => sprint ? collectSprintWorkItems({ sprintId: sprint.id, projectId }) : [],
    [sprint, projectId]
  );
  const chartData = useMemo(
    () => sprint ? buildBurndownSeries(sprint, burndownScope(sprintTasks)) : [],
    [sprint, sprintTasks]
  );

  const isCancelled = (t) => isCancelledWorkItem(t);
  const completedTasks = sprintTasks.filter((t) => t.status === 'DONE' && !isCancelled(t));
  const cancelledTasks = sprintTasks.filter(isCancelled);
  const inProgressTasks = sprintTasks.filter((t) =>
  t.status === 'IN_PROGRESS' || t.status === 'IN_REVIEW' || t.status === 'TESTING' || t.status === 'BUG_FIX'
  );
  const remainingTasks = sprintTasks.filter((t) =>
  t.status === 'TODO' || t.status === 'BLOCKED' || t.status === 'RETEST'
  );
  const blockedTasks = sprintTasks.filter((t) => t.status === 'BLOCKED');

  const totalEstimated = sprintTasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0);
  const totalActual = sprintTasks.reduce((sum, t) => sum + (t.actualHours || 0), 0);
  const completedPoints = completedTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
  const completionPct = sprintTasks.length > 0 ? Math.round(completedTasks.length / sprintTasks.length * 100) : 0;

  if (!sprint) {
    return (/*#__PURE__*/
      React.createElement("div", { className: "card p-8 text-center" }, /*#__PURE__*/
      React.createElement(FileText, { className: "w-12 h-12 text-slate-300 mx-auto mb-3" }), /*#__PURE__*/
      React.createElement("h3", { className: "text-sm font-bold text-slate-600" }, "Iteration not found"), /*#__PURE__*/
      React.createElement("p", { className: "text-xs text-slate-400 mt-1" }, "Select an iteration to view its report.")
      ));

  }

  const startDate = new Date(sprint.startDate);
  const endDate = new Date(sprint.endDate);
  const today = new Date();
  const totalDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const daysElapsed = Math.min(totalDays, Math.max(0, Math.ceil((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))));
  const daysRemaining = Math.max(0, totalDays - daysElapsed);
  // "planned" marks dates that have not happened yet (or that the sprint is
  // still awaiting), exactly like Jira's sprint report.
  const startPlanned = startDate.getTime() > today.getTime();
  const endPlanned = endDate.getTime() > today.getTime() || sprint.status !== 'COMPLETED';
  const ownerName = users.find((u) => u.id === sprint.createdById)?.name || 'Unknown';
  // Scope added during the sprint (created after the sprint started) and
  // scope removed from it (cancelled/descoped work), both derived from state.
  const addedTasks = sprintTasks.filter(
    (t) => new Date(t.createdAt).getTime() > startDate.getTime()
  );
  const removedTasks = cancelledTasks;

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-5 animate-fade-in" }, /*#__PURE__*/

    React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-start justify-between gap-4 flex-wrap mb-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-2" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-lg bg-[#e8f0fe] flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(FileText, { className: "w-4 h-4 text-[#1a73e8]" })
    ), /*#__PURE__*/
    React.createElement("h2", { className: "text-lg font-bold text-[#1f1f1f] font-display" }, "Iteration Report"), /*#__PURE__*/
    React.createElement("span", { className: `px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${SPRINT_STATUS_BADGE[sprint.status]}` },
    sprint.status
    )
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#747775]" },
    sprint.name, " — ", formatDate(sprint.startDate), " to ", formatDate(sprint.endDate)
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" },
    sprintOptions && onSprintChange && /*#__PURE__*/
    React.createElement("select", {
      "aria-label": "Select iteration for this report",
      value: sprint.id,
      onChange: (e) => onSprintChange(e.target.value),
      className: "input text-xs py-1.5" },

    sprintOptions.map((option) => /*#__PURE__*/
    React.createElement("option", { key: option.id, value: option.id },
    option.name, " (", option.status, ")"
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "text-right" }, /*#__PURE__*/
    React.createElement("div", { className: "text-2xl font-bold text-[#1f1f1f]" }, completionPct, "%"), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#747775] uppercase tracking-wider" }, "Complete")
    )
    )
    ), /*#__PURE__*/

    React.createElement(ProgressBar, { value: completionPct, height: "lg", color: "#1a73e8" }), /*#__PURE__*/


    React.createElement("div", { className: "flex flex-wrap items-center gap-x-6 gap-y-1.5 mt-4 text-xs text-[#747775]" }, /*#__PURE__*/
    React.createElement("span", null, /*#__PURE__*/
    React.createElement("strong", { className: "text-[#1f1f1f]" }, "Started:"), ' ',
    formatDate(sprint.startDate), startPlanned ? ' (planned)' : ''
    ), /*#__PURE__*/
    React.createElement("span", null, /*#__PURE__*/
    React.createElement("strong", { className: "text-[#1f1f1f]" }, "Ended:"), ' ',
    formatDate(sprint.endDate), endPlanned ? ' (planned)' : ''
    ), /*#__PURE__*/
    React.createElement("span", null, /*#__PURE__*/
    React.createElement("strong", { className: "text-[#1f1f1f]" }, "By:"), " ", ownerName
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-2 md:grid-cols-4 gap-3 mt-4" }, /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-xl bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-1" }, /*#__PURE__*/
    React.createElement(Calendar, { className: "w-3.5 h-3.5 text-[#747775]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#747775] uppercase tracking-wider" }, "Duration")
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-sm font-bold text-[#1f1f1f]" }, totalDays, " days"), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#747775]" }, daysElapsed, " elapsed, ", daysRemaining, " remaining")
    ), /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-xl bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-1" }, /*#__PURE__*/
    React.createElement(Target, { className: "w-3.5 h-3.5 text-[#1a73e8]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#747775] uppercase tracking-wider" }, "Iteration Goal")
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-semibold text-[#1f1f1f] line-clamp-2" }, sprint.goal || 'No goal set')
    ), /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-xl bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-1" }, /*#__PURE__*/
    React.createElement(Clock, { className: "w-3.5 h-3.5 text-[#d97706]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#747775] uppercase tracking-wider" }, "Hours")
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-sm font-bold text-[#1f1f1f]" }, totalActual, "h / ", totalEstimated, "h"), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#747775]" }, "actual / estimated")
    ), /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-xl bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-1" }, /*#__PURE__*/
    React.createElement(ListTodo, { className: "w-3.5 h-3.5 text-[#059669]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#747775] uppercase tracking-wider" }, "Tasks")
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-sm font-bold text-[#1f1f1f]" }, sprintTasks.length, " total"), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#747775]" }, completedTasks.length, " completed")
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-4" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-sm font-bold text-[#1f1f1f] flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(TrendingDown, { className: "w-4 h-4 text-[#1a73e8]" }), "Burn Down"

    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3 text-xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement("div", { className: "w-3 h-0.5 bg-[#1a73e8]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[#747775]" }, "Ideal")
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement("div", { className: "w-3 h-0.5 bg-[#ea4335]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[#747775]" }, "Actual")
    )
    )
    ), /*#__PURE__*/
    React.createElement(BurndownPlot, { chartData: chartData })
    ), /*#__PURE__*/


    React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-sm font-bold text-[#1f1f1f] mb-4 flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(TrendingUp, { className: "w-4 h-4 text-[#1a73e8]" }), "Summary for Project Manager"

    ), /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-4" }, /*#__PURE__*/
    React.createElement("div", { className: "space-y-3" }, /*#__PURE__*/
    React.createElement("h4", { className: "text-xs font-bold text-[#747775] uppercase tracking-wider" }, "Work Summary"), /*#__PURE__*/
    React.createElement("div", { className: "space-y-2" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between p-2.5 rounded-lg bg-emerald-50 border border-emerald-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(CheckCircle2, { className: "w-4 h-4 text-emerald-600" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-emerald-800" }, "Completed")
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-bold text-emerald-900" }, completedTasks.length, " tasks")
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between p-2.5 rounded-lg bg-blue-50 border border-blue-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Clock, { className: "w-4 h-4 text-blue-600" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-blue-800" }, "In Progress")
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-bold text-blue-900" }, inProgressTasks.length, " tasks")
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between p-2.5 rounded-lg bg-amber-50 border border-amber-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(ListTodo, { className: "w-4 h-4 text-amber-600" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-amber-800" }, "Remaining")
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-bold text-amber-900" }, remainingTasks.length, " tasks")
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between p-2.5 rounded-lg bg-violet-50 border border-violet-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(PlusCircle, { className: "w-4 h-4 text-violet-600" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-violet-800" }, "Added")
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-bold text-violet-900" }, addedTasks.length, " tasks")
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(MinusCircle, { className: "w-4 h-4 text-slate-500" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-slate-600" }, "Removed / scope changes")
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-bold text-slate-700" },
    removedTasks.length, " tasks",
    removedTasks.length > 0 && /*#__PURE__*/
    React.createElement("span", { className: "ml-1 text-[10px] font-medium" }, "cancelled from scope")

    )
    ),
    blockedTasks.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between p-2.5 rounded-lg bg-red-50 border border-red-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-4 h-4 text-red-600" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-red-800" }, "Blocked")
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-bold text-red-900" }, blockedTasks.length, " tasks")
    )

    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "space-y-3" }, /*#__PURE__*/
    React.createElement("h4", { className: "text-xs font-bold text-[#747775] uppercase tracking-wider" }, "Velocity Indicators"), /*#__PURE__*/
    React.createElement("div", { className: "space-y-2" }, /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-lg bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "text-xs text-[#747775] mb-1" }, "Completion Rate"), /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-[#1f1f1f]" }, completionPct, "%"), /*#__PURE__*/
    React.createElement(ProgressBar, { value: completionPct, height: "sm", color: "#1a73e8" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-lg bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "text-xs text-[#747775] mb-1" }, "Planned vs Completed"), /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-[#1f1f1f]" },
    completedTasks.length, " / ", sprintTasks.length
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#747775]" }, "completed / planned")
    ), /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-lg bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-1" }, /*#__PURE__*/
    React.createElement("div", { className: "text-xs text-[#747775]" }, "Velocity"), /*#__PURE__*/
    React.createElement(Gauge, { className: "w-3.5 h-3.5 text-[#747775]" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-[#1f1f1f]" }, completedPoints, " pts"), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#747775]" }, "story points completed this iteration")
    )
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-sm font-bold text-[#1f1f1f] mb-4" }, "Task Breakdown"),
    sprintTasks.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "text-center py-8 text-[#747775]" }, /*#__PURE__*/
    React.createElement(ListTodo, { className: "w-8 h-8 mx-auto mb-2 opacity-40" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs" }, "No tasks in this iteration yet.")
    ) : /*#__PURE__*/

    React.createElement("div", { className: "overflow-x-auto" }, /*#__PURE__*/
    React.createElement("table", { className: "w-full text-xs" }, /*#__PURE__*/
    React.createElement("thead", null, /*#__PURE__*/
    React.createElement("tr", { className: "border-b border-[#e0e2ec]" }, /*#__PURE__*/
    React.createElement("th", { className: "text-left py-2 px-3 font-bold text-[#747775]" }, "Task"), /*#__PURE__*/
    React.createElement("th", { className: "text-left py-2 px-3 font-bold text-[#747775]" }, "Status"), /*#__PURE__*/
    React.createElement("th", { className: "text-left py-2 px-3 font-bold text-[#747775]" }, "Priority"), /*#__PURE__*/
    React.createElement("th", { className: "text-right py-2 px-3 font-bold text-[#747775]" }, "Est."), /*#__PURE__*/
    React.createElement("th", { className: "text-right py-2 px-3 font-bold text-[#747775]" }, "Actual")
    )
    ), /*#__PURE__*/
    React.createElement("tbody", null,
    sprintTasks.map((task) => /*#__PURE__*/
    React.createElement("tr", { key: task.id, className: "border-b border-[#f1f3f4] hover:bg-[#f8fafd]" }, /*#__PURE__*/
    React.createElement("td", { className: "py-2 px-3" }, /*#__PURE__*/
    React.createElement("div", { className: "font-semibold text-[#1f1f1f] truncate max-w-[250px]" }, task.title), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#747775]" }, task.issueKey || task.id)
    ), /*#__PURE__*/
    React.createElement("td", { className: "py-2 px-3" }, /*#__PURE__*/
    React.createElement("span", { className: `px-2 py-0.5 rounded-full text-[10px] font-bold ${
      isCancelled(task) ? 'bg-slate-200 text-slate-600' :
      task.status === 'DONE' ? 'bg-emerald-100 text-emerald-800' :
      task.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-800' :
      task.status === 'BLOCKED' ? 'bg-red-100 text-red-800' :
      'bg-slate-100 text-slate-800'}` },

    isCancelled(task) ? 'CANCELLED' : task.status.replace(/_/g, ' ')
    )
    ), /*#__PURE__*/
    React.createElement("td", { className: "py-2 px-3" }, /*#__PURE__*/
    React.createElement("span", { className: `px-2 py-0.5 rounded-full text-[10px] font-bold ${
      task.priority === 'CRITICAL' ? 'bg-red-100 text-red-800' :
      task.priority === 'HIGH' ? 'bg-orange-100 text-orange-800' :
      task.priority === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800' :
      'bg-green-100 text-green-800'}` },

    task.priority
    )
    ), /*#__PURE__*/
    React.createElement("td", { className: "py-2 px-3 text-right text-[#747775]" }, task.estimatedHours || '-', "h"), /*#__PURE__*/
    React.createElement("td", { className: "py-2 px-3 text-right text-[#747775]" }, task.actualHours || '-', "h")
    )
    )
    )
    )
    )

    )
    ));

};