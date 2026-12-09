import React from 'react';
import { ArrowUpRight, ArrowDownRight, Minus, GitCompare } from 'lucide-react';






const directionConfig = {
  improved: { icon: ArrowUpRight, color: '#059669', bg: '#d1fae5' },
  declined: { icon: ArrowDownRight, color: '#dc2626', bg: '#fee2e2' },
  unchanged: { icon: Minus, color: '#6b7280', bg: '#f3f4f6' }
};

export const WhatChanged = ({ changes }) => {
  return (/*#__PURE__*/
    React.createElement("div", { className: "card p-6" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-4 pb-3 border-b border-[#f1f5f9]" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-sm font-bold text-[#1a1d23] flex items-center gap-2 font-display" }, /*#__PURE__*/
    React.createElement(GitCompare, { className: "w-4 h-4 text-[#0d9488]" }), "What Changed"

    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-semibold text-[#9ca3af]" }, "Estimated changes")
    ),

    changes.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "text-center py-8 text-[#9ca3af]" }, /*#__PURE__*/
    React.createElement(GitCompare, { className: "w-8 h-8 mx-auto mb-2 opacity-30" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs" }, "No changes detected")
    ) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement("div", { className: "space-y-2" },
    changes.map((change) => {
      const cfg = directionConfig[change.direction];
      const Icon = cfg.icon;
      return (/*#__PURE__*/
        React.createElement("div", {
          key: change.id,
          className: "flex items-center gap-3 p-2.5 rounded-xl bg-[#f8fafc] border border-[#f1f5f9]" }, /*#__PURE__*/

        React.createElement("div", {
          className: "w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0",
          style: { backgroundColor: cfg.bg } }, /*#__PURE__*/

        React.createElement(Icon, { className: "w-3.5 h-3.5", style: { color: cfg.color } })
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
        React.createElement("span", { className: "text-[11px] font-semibold text-[#1a1d23]" }, change.label)
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5 text-[10px] flex-shrink-0" }, /*#__PURE__*/
        React.createElement("span", { className: "text-[#9ca3af]" }, change.previousValue), /*#__PURE__*/
        React.createElement("span", { className: "text-[#d1d5db]" }, "→"), /*#__PURE__*/
        React.createElement("span", { className: "font-bold", style: { color: cfg.color } }, change.currentValue)
        )
        ));

    })
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-[9px] text-[#9ca3af] italic mt-3 text-center" }, "Previous values are estimated from current factor trends. No historical data is stored."

    )
    )

    ));

};