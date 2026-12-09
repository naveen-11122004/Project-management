import React from 'react';
import { TrendingUp, AlertTriangle, AlertOctagon, CheckCircle } from 'lucide-react';








const outlookConfig =





{
  'on-track': {
    icon: CheckCircle,
    color: '#059669',
    bg: '#d1fae5',
    border: '#a7f3d0',
    label: 'On Track'
  },
  watch: {
    icon: AlertTriangle,
    color: '#d97706',
    bg: '#fef3c7',
    border: '#fde68a',
    label: 'Watch'
  },
  'at-risk': {
    icon: AlertOctagon,
    color: '#dc2626',
    bg: '#fee2e2',
    border: '#fecaca',
    label: 'At Risk'
  }
};

export const ProjectOutlook = ({ outlook, reason, signalCount }) => {
  const config = outlookConfig[outlook];
  const Icon = config.icon;

  return (/*#__PURE__*/
    React.createElement("div", {
      className: "rounded-xl border p-4",
      style: { backgroundColor: `${config.bg}40`, borderColor: config.border } }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-start gap-3" }, /*#__PURE__*/
    React.createElement("div", {
      className: "w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0",
      style: { backgroundColor: config.bg } }, /*#__PURE__*/

    React.createElement(Icon, { className: "w-5 h-5", style: { color: config.color } })
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-1" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-sm font-bold text-[#1a1d23]" }, "Project Outlook"), /*#__PURE__*/
    React.createElement("span", {
      className: "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide",
      style: { color: config.color, backgroundColor: config.bg } },

    config.label
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#9ca3af]" },
    signalCount, " predictive signal", signalCount !== 1 ? 's' : ''
    )
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-[#4b5563] leading-relaxed" }, reason)
    )
    )
    ));

};