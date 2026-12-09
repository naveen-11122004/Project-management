import React from 'react';
import { Lightbulb, ArrowRight } from 'lucide-react';













export const RecommendationSection = ({ recommendations, onAction }) => {
  return (/*#__PURE__*/
    React.createElement("div", { className: "card p-6" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-4 pb-3 border-b border-[#f1f5f9]" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-sm font-bold text-[#1a1d23] flex items-center gap-2 font-display" }, /*#__PURE__*/
    React.createElement(Lightbulb, { className: "w-4 h-4 text-[#f59e0b]" }), "Recommended Actions"

    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-semibold text-[#9ca3af]" }, recommendations.length, " actions")
    ),

    recommendations.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "text-center py-8 text-[#9ca3af]" }, /*#__PURE__*/
    React.createElement(Lightbulb, { className: "w-8 h-8 mx-auto mb-2 opacity-30" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs" }, "No recommendations at this time")
    ) : /*#__PURE__*/

    React.createElement("div", { className: "space-y-3" },
    recommendations.map((rec) => /*#__PURE__*/
    React.createElement("div", {
      key: rec.id,
      className: "p-4 rounded-xl bg-[#fffbeb] border border-[#fde68a] hover:border-[#fbbf24] transition-colors" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-start gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-lg bg-[#fef3c7] flex items-center justify-center flex-shrink-0" }, /*#__PURE__*/
    React.createElement(Lightbulb, { className: "w-4 h-4 text-[#d97706]" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-[#92400e] mb-2 leading-relaxed" }, /*#__PURE__*/
    React.createElement("span", { className: "font-bold" }, "Reason:"), " ", rec.reason
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-[#a16207] mb-3" }, /*#__PURE__*/
    React.createElement("span", { className: "font-bold" }, "Expected impact:"), " ", rec.expectedImpact
    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => onAction?.(rec.id),
      className: "inline-flex items-center gap-1.5 text-[10px] font-bold text-[#92400e] bg-[#fde68a] hover:bg-[#fcd34d] px-3 py-1.5 rounded-lg transition-colors" },

    rec.actionLabel, /*#__PURE__*/
    React.createElement(ArrowRight, { className: "w-3 h-3" })
    )
    )
    )
    )
    )
    )

    ));

};