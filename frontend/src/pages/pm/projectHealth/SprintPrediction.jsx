import React from 'react';
import { CalendarRange, TrendingUp, TrendingDown } from 'lucide-react';
import { ConfidenceIndicator } from './ConfidenceIndicator';






export const SprintPrediction = ({ prediction }) => {
  const { sprintName, completedTasks, remainingTasks, completionPct, predictedPct, probability, confidence } = prediction;
  const predictedRemaining = Math.max(0, prediction.totalTasks - Math.round(prediction.totalTasks * predictedPct / 100));

  const probabilityColor = probability >= 75 ? '#059669' : probability >= 50 ? '#d97706' : '#dc2626';
  const probabilityBg = probability >= 75 ? '#d1fae5' : probability >= 50 ? '#fef3c7' : '#fee2e2';

  return (/*#__PURE__*/
    React.createElement("div", { className: "card p-6" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-4 pb-3 border-b border-[#f1f5f9]" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-sm font-bold text-[#1a1d23] flex items-center gap-2 font-display" }, /*#__PURE__*/
    React.createElement(CalendarRange, { className: "w-4 h-4 text-[#0d9488]" }), "Iteration Prediction"

    ), /*#__PURE__*/
    React.createElement(ConfidenceIndicator, { confidence: confidence, compact: true })
    ), /*#__PURE__*/

    React.createElement("div", { className: "mb-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-[#1a1d23] mb-1" }, sprintName), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#9ca3af]" },
    completedTasks, " of ", prediction.totalTasks, " tasks completed"
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "relative h-6 bg-[#f1f5f9] rounded-xl overflow-hidden mb-4" }, /*#__PURE__*/
    React.createElement("div", {
      className: "absolute top-0 left-0 h-6 rounded-xl",
      style: { width: `${completionPct}%`, background: 'linear-gradient(90deg, #0d9488, #06b6d4)' } }
    ),
    predictedPct > completionPct && /*#__PURE__*/
    React.createElement("div", {
      className: "absolute top-0 h-6 rounded-xl opacity-20",
      style: {
        left: `${completionPct}%`,
        width: `${predictedPct - completionPct}%`,
        background: 'linear-gradient(90deg, #0d9488, #06b6d4)',
        borderRight: '2px dashed #0d9488'
      } }
    ), /*#__PURE__*/

    React.createElement("div", { className: "absolute inset-0 flex items-center justify-center" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-[#1a1d23] drop-shadow-sm" },
    completionPct, "% complete"
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-3 gap-3 mb-4" }, /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-xl bg-[#f8fafc] border border-[#f1f5f9] text-center" }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-[#059669]" }, completedTasks), /*#__PURE__*/
    React.createElement("div", { className: "text-[9px] font-bold uppercase tracking-wider text-[#9ca3af]" }, "Completed")
    ), /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-xl bg-[#f8fafc] border border-[#f1f5f9] text-center" }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-[#d97706]" }, remainingTasks), /*#__PURE__*/
    React.createElement("div", { className: "text-[9px] font-bold uppercase tracking-wider text-[#9ca3af]" }, "Remaining")
    ), /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-xl bg-[#f8fafc] border border-[#f1f5f9] text-center" }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-[#0d9488]" }, predictedRemaining), /*#__PURE__*/
    React.createElement("div", { className: "text-[9px] font-bold uppercase tracking-wider text-[#9ca3af]" }, "Predicted Left")
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center justify-between p-3 rounded-xl bg-[#f8fafc] border border-[#f1f5f9]" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" },
    predictedPct >= completionPct ? /*#__PURE__*/
    React.createElement(TrendingUp, { className: "w-4 h-4 text-[#059669]" }) : /*#__PURE__*/

    React.createElement(TrendingDown, { className: "w-4 h-4 text-[#dc2626]" }), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold text-[#1a1d23]" }, "Estimated final completion: ",
    predictedPct, "%"
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-[9px] text-[#9ca3af]" }, "Based on current velocity estimate")
    )
    ), /*#__PURE__*/
    React.createElement("div", {
      className: "text-xs font-bold px-3 py-1 rounded-lg",
      style: { color: probabilityColor, backgroundColor: probabilityBg } },

    probability, "% likelihood of finishing"
    )
    )
    ));

};