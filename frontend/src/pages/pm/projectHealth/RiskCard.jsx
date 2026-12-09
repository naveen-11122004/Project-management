import React from 'react';
import { AlertTriangle, AlertCircle, Info, AlertOctagon, ArrowRight } from 'lucide-react';
import { ConfidenceIndicator } from './ConfidenceIndicator';


const severityConfig = {
  critical: { icon: AlertOctagon, color: '#dc2626', bg: '#fee2e2', border: '#fecaca', label: 'Critical' },
  high: { icon: AlertTriangle, color: '#d97706', bg: '#fef3c7', border: '#fde68a', label: 'High' },
  medium: { icon: AlertCircle, color: '#2563eb', bg: '#dbeafe', border: '#bfdbfe', label: 'Medium' },
  low: { icon: Info, color: '#6b7280', bg: '#f3f4f6', border: '#e5e7eb', label: 'Low' }
};






export const RiskCard = ({ risk, onAction }) => {
  const config = severityConfig[risk.severity];
  const Icon = config.icon;

  return (/*#__PURE__*/
    React.createElement("div", {
      className: "p-4 rounded-xl border transition-colors hover:shadow-sm",
      style: { backgroundColor: `${config.bg}30`, borderColor: config.border } }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-start gap-3" }, /*#__PURE__*/
    React.createElement("div", {
      className: "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
      style: { backgroundColor: config.bg } }, /*#__PURE__*/

    React.createElement(Icon, { className: "w-4 h-4", style: { color: config.color } })
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-1 flex-wrap" }, /*#__PURE__*/
    React.createElement("h4", { className: "text-xs font-bold", style: { color: config.color } }, risk.title), /*#__PURE__*/
    React.createElement("span", {
      className: "text-[9px] font-bold px-1.5 py-0.5 rounded uppercase",
      style: { color: config.color, backgroundColor: config.bg } },

    config.label
    ), /*#__PURE__*/
    React.createElement(ConfidenceIndicator, { confidence: risk.confidence, compact: true })
    ), /*#__PURE__*/


    React.createElement("div", { className: "space-y-1.5 mt-2" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-1.5" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[9px] font-bold text-[#dc2626] uppercase tracking-wider w-10 flex-shrink-0 pt-0.5" }, "Risk"), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#4b5563] leading-relaxed" }, risk.explanation)
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-1.5" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[9px] font-bold text-[#d97706] uppercase tracking-wider w-10 flex-shrink-0 pt-0.5" }, "Why"), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#6b7280] leading-relaxed" }, risk.whyDetected)
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-1.5" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[9px] font-bold text-[#2563eb] uppercase tracking-wider w-10 flex-shrink-0 pt-0.5" }, "Impact"), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#6b7280] leading-relaxed" }, risk.impact)
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between mt-3 pt-2 border-t border-[#f1f5f9]" }, /*#__PURE__*/
    React.createElement("div", { className: "flex flex-wrap gap-x-3 text-[10px] text-[#9ca3af]" }, /*#__PURE__*/
    React.createElement("span", null, /*#__PURE__*/React.createElement("span", { className: "font-semibold text-[#6b7280]" }, "Affected:"), " ", risk.affectedItem)
    ),
    onAction && /*#__PURE__*/
    React.createElement("button", {
      onClick: () => onAction(risk.actionType, risk.actionTargetId),
      className: "inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg transition-colors",
      style: { color: config.color, backgroundColor: config.bg } },

    risk.suggestedAction.split(' ').slice(0, 4).join(' '), "...", /*#__PURE__*/
    React.createElement(ArrowRight, { className: "w-3 h-3" })
    )

    )
    )
    )
    ));

};