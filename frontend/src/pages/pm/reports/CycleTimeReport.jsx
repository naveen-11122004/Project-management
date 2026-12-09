import React, { useMemo } from 'react';
import { Clock } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { useAppStore } from '../../../store/appStore';
import { isCancelledWorkItem } from '../../../utils/roleUtils';





export const CycleTimeReport = ({ projectId }) => {
  const { tasks } = useAppStore();

  const cycleTimeData = useMemo(() => {
    // Cancelled work is dropped: it never completed, so it is not a cycle-time sample.
    const doneTasks = tasks.filter(
      (t) => t.projectId === projectId && t.status === 'DONE' && !isCancelledWorkItem(t) && t.startDate && t.completedAt
    );
    return doneTasks.map((t) => {
      const start = new Date(t.startDate);
      const end = new Date(t.completedAt);
      const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      return { name: t.title.slice(0, 20), days, id: t.id };
    }).slice(0, 15);
  }, [tasks, projectId]);

  const averageCycleTime = useMemo(() => {
    if (cycleTimeData.length === 0) return 0;
    const total = cycleTimeData.reduce((sum, d) => sum + d.days, 0);
    return Math.round(total / cycleTimeData.length * 10) / 10;
  }, [cycleTimeData]);

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-5 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-4" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(Clock, { className: "w-4 h-4 text-blue-600" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-sm font-bold text-slate-800" }, "Cycle Time"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500" }, "Time from start to completion per task")
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-right" }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-slate-800" }, averageCycleTime, "d"), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500" }, "Avg Cycle Time")
    )
    ),
    cycleTimeData.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "h-64 flex items-center justify-center text-slate-400" }, /*#__PURE__*/
    React.createElement("p", { className: "text-xs" }, "No completed tasks with start dates.")
    ) : /*#__PURE__*/

    React.createElement("div", { className: "h-72" }, /*#__PURE__*/
    React.createElement(ResponsiveContainer, { width: "100%", height: "100%" }, /*#__PURE__*/
    React.createElement(BarChart, { data: cycleTimeData, margin: { top: 5, right: 30, left: 0, bottom: 5 } }, /*#__PURE__*/
    React.createElement(CartesianGrid, { strokeDasharray: "3 3", stroke: "#e0e2ec" }), /*#__PURE__*/
    React.createElement(XAxis, { dataKey: "name", tick: { fontSize: 9, fill: '#747775' }, angle: -45, textAnchor: "end", height: 60 }), /*#__PURE__*/
    React.createElement(YAxis, { tick: { fontSize: 10, fill: '#747775' }, label: { value: 'Days', angle: -90, position: 'insideLeft', style: { fontSize: 10, fill: '#747775' } } }), /*#__PURE__*/
    React.createElement(Tooltip, { contentStyle: { fontSize: 12, borderRadius: 12 } }), /*#__PURE__*/
    React.createElement(ReferenceLine, { y: averageCycleTime, stroke: "#1a73e8", strokeDasharray: "5 5", label: { value: `Avg: ${averageCycleTime}d`, position: 'right', style: { fontSize: 10, fill: '#1a73e8' } } }), /*#__PURE__*/
    React.createElement(Bar, { dataKey: "days", fill: "#1a73e8", radius: [4, 4, 0, 0], name: "Days" })
    )
    )
    )

    )
    ));

};