import React from 'react';

import { ReportsPage } from './reports/ReportsPage';





export const IterationReportsPage = ({ project }) => {
  return (/*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0 pt-1 flex flex-col" }, /*#__PURE__*/
    React.createElement("div", { className: "flex-shrink-0 pb-3 flex items-start justify-between gap-3 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-base font-bold text-[#1f1f1f]" }, "Iteration Reports"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#6b778c] mt-0.5 truncate" },
    project.name, " · iteration summary, progress, burndown, velocity and workload"
    )
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
    React.createElement(ReportsPage, { projectId: project.id })
    )
    ));

};