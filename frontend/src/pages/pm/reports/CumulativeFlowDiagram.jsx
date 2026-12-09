import React, { useMemo } from 'react';
import { Activity } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useAppStore } from '../../../store/appStore';
import { collectSprintWorkItems } from '../../../utils/sprintIssues';
import { isCancelledWorkItem } from '../../../utils/roleUtils';





export const CumulativeFlowDiagram = ({ projectId }) => {
  const { tasks, sprints } = useAppStore();

  const projectSprints = useMemo(() => {
    return sprints.
    filter((s) => s.projectId === projectId && s.status === 'COMPLETED').
    sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
  }, [sprints, projectId]);

  const chartData = useMemo(() => {
    if (projectSprints.length === 0) return [];
    return projectSprints.map((sprint) => {
      const sprintTasks = collectSprintWorkItems({ sprintId: sprint.id, projectId });
      const isCancelled = (t) =>
      isCancelledWorkItem(t);
      const todo = sprintTasks.filter((t) => t.status === 'TODO').length;
      const inProgress = sprintTasks.filter((t) =>
      t.status === 'IN_PROGRESS' || t.status === 'IN_REVIEW' || t.status === 'TESTING' ||
      t.status === 'BUG_FIX' || t.status === 'RETEST'
      ).length;
      const blocked = sprintTasks.filter((t) => t.status === 'BLOCKED').length;
      const done = sprintTasks.filter((t) => t.status === 'DONE' && !isCancelled(t)).length;
      // Cancelled gets its own band: it is a terminal outcome, not Done.
      const cancelled = sprintTasks.filter(isCancelled).length;
      return {
        name: sprint.name,
        'To Do': todo,
        'In Progress': inProgress,
        'Blocked': blocked,
        'Done': done,
        'Cancelled': cancelled
      };
    });
  }, [projectSprints, tasks, projectId]);

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-5 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-4" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(Activity, { className: "w-4 h-4 text-purple-600" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-sm font-bold text-slate-800" }, "Cumulative Flow Diagram"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500" }, "Work item status distribution over time")
    )
    ),
    chartData.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "h-64 flex items-center justify-center text-slate-400" }, /*#__PURE__*/
    React.createElement("p", { className: "text-xs" }, "No completed iterations to display.")
    ) : /*#__PURE__*/

    React.createElement("div", { className: "h-72" }, /*#__PURE__*/
    React.createElement(ResponsiveContainer, { width: "100%", height: "100%" }, /*#__PURE__*/
    React.createElement(AreaChart, { data: chartData, margin: { top: 10, right: 30, left: 0, bottom: 0 } }, /*#__PURE__*/
    React.createElement(CartesianGrid, { strokeDasharray: "3 3", stroke: "#e0e2ec" }), /*#__PURE__*/
    React.createElement(XAxis, { dataKey: "name", tick: { fontSize: 10, fill: '#747775' } }), /*#__PURE__*/
    React.createElement(YAxis, { tick: { fontSize: 10, fill: '#747775' } }), /*#__PURE__*/
    React.createElement(Tooltip, { contentStyle: { fontSize: 12, borderRadius: 12 } }), /*#__PURE__*/
    React.createElement(Legend, { wrapperStyle: { fontSize: 11 } }), /*#__PURE__*/
    React.createElement(Area, { type: "monotone", dataKey: "To Do", stackId: "1", stroke: "#747775", fill: "#e0e2ec" }), /*#__PURE__*/
    React.createElement(Area, { type: "monotone", dataKey: "In Progress", stackId: "1", stroke: "#1a73e8", fill: "#d2e3fc" }), /*#__PURE__*/
    React.createElement(Area, { type: "monotone", dataKey: "Blocked", stackId: "1", stroke: "#d93025", fill: "#f8d7da" }), /*#__PURE__*/
    React.createElement(Area, { type: "monotone", dataKey: "Done", stackId: "1", stroke: "#34a853", fill: "#ceead6" }), /*#__PURE__*/
    React.createElement(Area, { type: "monotone", dataKey: "Cancelled", stackId: "1", stroke: "#9aa0a6", fill: "#dadce0" })
    )
    )
    )

    )
    ));

};