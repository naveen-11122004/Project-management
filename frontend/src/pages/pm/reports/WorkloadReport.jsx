import React, { useMemo } from 'react';
import { Users } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useAppStore } from '../../../store/appStore';





export const WorkloadReport = ({ projectId }) => {
  const { tasks, users, teams } = useAppStore();

  const workloadData = useMemo(() => {
    const activeTasks = tasks.filter(
      (t) => t.projectId === projectId && t.status !== 'DONE' && t.assigneeId
    );

    const userWorkload = new Map();

    activeTasks.forEach((t) => {
      if (!t.assigneeId) return;
      const user = users.find((u) => u.id === t.assigneeId);
      if (!user) return;
      const existing = userWorkload.get(t.assigneeId) || { name: user.name, tasks: 0, storyPoints: 0, hours: 0 };
      existing.tasks += 1;
      existing.storyPoints += t.storyPoints || 0;
      existing.hours += t.remainingEstimate || t.estimatedHours || 0;
      userWorkload.set(t.assigneeId, existing);
    });

    return Array.from(userWorkload.values()).
    sort((a, b) => b.tasks - a.tasks).
    slice(0, 10);
  }, [tasks, users, projectId]);

  const totalPoints = useMemo(() => workloadData.reduce((sum, w) => sum + w.storyPoints, 0), [workloadData]);
  const totalHours = useMemo(() => workloadData.reduce((sum, w) => sum + w.hours, 0), [workloadData]);

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-5 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-4" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(Users, { className: "w-4 h-4 text-green-600" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-sm font-bold text-slate-800" }, "Team Workload"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500" }, "Active work distribution by assignee")
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex gap-4 text-right" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-slate-800" }, totalPoints), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500" }, "Total Points")
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-slate-800" }, totalHours, "h"), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500" }, "Total Hours")
    )
    )
    ),
    workloadData.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "h-64 flex items-center justify-center text-slate-400" }, /*#__PURE__*/
    React.createElement("p", { className: "text-xs" }, "No active tasks with assignees.")
    ) : /*#__PURE__*/

    React.createElement("div", { className: "h-72" }, /*#__PURE__*/
    React.createElement(ResponsiveContainer, { width: "100%", height: "100%" }, /*#__PURE__*/
    React.createElement(BarChart, { data: workloadData, margin: { top: 5, right: 30, left: 0, bottom: 5 } }, /*#__PURE__*/
    React.createElement(CartesianGrid, { strokeDasharray: "3 3", stroke: "#e0e2ec" }), /*#__PURE__*/
    React.createElement(XAxis, { dataKey: "name", tick: { fontSize: 10, fill: '#747775' } }), /*#__PURE__*/
    React.createElement(YAxis, { tick: { fontSize: 10, fill: '#747775' } }), /*#__PURE__*/
    React.createElement(Tooltip, { contentStyle: { fontSize: 12, borderRadius: 12 } }), /*#__PURE__*/
    React.createElement(Legend, { wrapperStyle: { fontSize: 11 } }), /*#__PURE__*/
    React.createElement(Bar, { dataKey: "tasks", fill: "#1a73e8", name: "Tasks", radius: [4, 4, 0, 0] }), /*#__PURE__*/
    React.createElement(Bar, { dataKey: "storyPoints", fill: "#34a853", name: "Story Points", radius: [4, 4, 0, 0] })
    )
    )
    )

    )
    ));

};