import React from 'react';
import { TrendingUp, TrendingDown, Minus, AlertTriangle, CheckCircle } from 'lucide-react';










const statusConfig = {
  healthy: { label: 'Healthy', color: '#059669', ringColor: '#10b981', bg: '#d1fae5' },
  'at-risk': { label: 'At Risk', color: '#d97706', ringColor: '#f59e0b', bg: '#fef3c7' },
  critical: { label: 'Critical', color: '#dc2626', ringColor: '#ef4444', bg: '#fee2e2' }
};

export const ProjectHealthScore = ({
  score, status, trend, mainReasons, positiveSignals
}) => {
  const config = statusConfig[status];
  const circumference = 2 * Math.PI * 54;
  const offset = circumference - score / 100 * circumference;

  return (/*#__PURE__*/
    React.createElement("div", { className: "card p-6 flex flex-col items-center justify-center text-center" }, /*#__PURE__*/
    React.createElement("div", { className: "relative w-32 h-32 mb-3" }, /*#__PURE__*/
    React.createElement("svg", { className: "w-32 h-32 -rotate-90", viewBox: "0 0 120 120" }, /*#__PURE__*/
    React.createElement("circle", { cx: "60", cy: "60", r: "54", fill: "none", stroke: "#f1f5f9", strokeWidth: "8" }), /*#__PURE__*/
    React.createElement("circle", {
      cx: "60", cy: "60", r: "54", fill: "none",
      stroke: config.ringColor,
      strokeWidth: "8",
      strokeLinecap: "round",
      strokeDasharray: circumference,
      strokeDashoffset: offset,
      style: { transition: 'stroke-dashoffset 1s ease-in-out' } }
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "absolute inset-0 flex flex-col items-center justify-center" }, /*#__PURE__*/
    React.createElement("span", { className: "text-3xl font-bold", style: { color: config.color } }, score), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-semibold text-[#9ca3af] uppercase tracking-wider" }, "/ 100")
    )
    ), /*#__PURE__*/
    React.createElement("span", {
      className: "text-sm font-bold px-3 py-1 rounded-lg mb-3",
      style: { color: config.color, backgroundColor: config.bg } },

    config.label
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 mb-4" },
    trend > 0 && /*#__PURE__*/React.createElement(TrendingUp, { className: "w-3.5 h-3.5 text-[#059669]" }),
    trend < 0 && /*#__PURE__*/React.createElement(TrendingDown, { className: "w-3.5 h-3.5 text-[#dc2626]" }),
    trend === 0 && /*#__PURE__*/React.createElement(Minus, { className: "w-3.5 h-3.5 text-[#9ca3af]" }), /*#__PURE__*/
    React.createElement("span", { className: `text-xs font-semibold ${trend > 0 ? 'text-[#059669]' : trend < 0 ? 'text-[#dc2626]' : 'text-[#9ca3af]'}` },
    trend > 0 ? '+' : '', trend, "%"
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "w-full text-left space-y-2" },
    mainReasons.length > 0 && /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1 mb-1" }, /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-3 h-3 text-[#d97706]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[9px] font-bold uppercase tracking-wider text-[#d97706]" }, "Needs Attention")
    ),
    mainReasons.map((f) => /*#__PURE__*/
    React.createElement("div", { key: f.id, className: "flex items-center gap-2 py-0.5" }, /*#__PURE__*/
    React.createElement("div", { className: "w-1.5 h-1.5 rounded-full bg-[#d97706]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#4b5563]" }, /*#__PURE__*/
    React.createElement("span", { className: "font-semibold" }, f.label, ":"), ' ',
    f.status === 'critical' ? 'Critical' : 'At Risk', " (", f.score, ")"
    )
    )
    )
    ),

    positiveSignals.length > 0 && /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1 mb-1" }, /*#__PURE__*/
    React.createElement(CheckCircle, { className: "w-3 h-3 text-[#059669]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[9px] font-bold uppercase tracking-wider text-[#059669]" }, "Positive Signals")
    ),
    positiveSignals.map((f) => /*#__PURE__*/
    React.createElement("div", { key: f.id, className: "flex items-center gap-2 py-0.5" }, /*#__PURE__*/
    React.createElement("div", { className: "w-1.5 h-1.5 rounded-full bg-[#059669]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#4b5563]" }, /*#__PURE__*/
    React.createElement("span", { className: "font-semibold" }, f.label, ":"), " Healthy (", f.score, ")"
    )
    )
    )
    )

    )
    ));

};