import React from 'react';
import { Zap, ArrowRight, AlertOctagon, AlertTriangle } from 'lucide-react';







export const DoThisFirst = ({ item, onAction }) => {
  if (!item) return null;

  const isCritical = item.severity === 'critical';

  return (/*#__PURE__*/
    React.createElement("div", {
      className: "relative overflow-hidden rounded-2xl p-5 lg:p-6 border-2",
      style: {
        borderColor: isCritical ? '#dc2626' : '#d97706',
        background: isCritical ?
        'linear-gradient(135deg, #fef2f2 0%, #fff1f2 50%, #fef2f2 100%)' :
        'linear-gradient(135deg, #fffbeb 0%, #fef3c7 50%, #fffbeb 100%)'
      } }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-start gap-4" }, /*#__PURE__*/
    React.createElement("div", {
      className: "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0",
      style: { backgroundColor: isCritical ? '#fee2e2' : '#fef3c7' } },

    isCritical ? /*#__PURE__*/
    React.createElement(AlertOctagon, { className: "w-5 h-5 text-[#dc2626]" }) : /*#__PURE__*/

    React.createElement(AlertTriangle, { className: "w-5 h-5 text-[#d97706]" })

    ), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-1" }, /*#__PURE__*/
    React.createElement(Zap, { className: "w-3.5 h-3.5", style: { color: isCritical ? '#dc2626' : '#d97706' } }), /*#__PURE__*/
    React.createElement("span", {
      className: "text-[10px] font-bold uppercase tracking-wider",
      style: { color: isCritical ? '#dc2626' : '#d97706' } },
    "Do This First"

    )
    ), /*#__PURE__*/
    React.createElement("h3", { className: "text-sm font-bold text-[#1a1d23] mb-2 font-display" }, item.title), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-[#6b7280] leading-relaxed mb-3" }, item.reason), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => onAction?.(item.actionType, item.actionTargetId),
      className: "inline-flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-xl transition-colors",
      style: {
        color: isCritical ? '#fff' : '#92400e',
        backgroundColor: isCritical ? '#dc2626' : '#f59e0b'
      } },

    item.actionLabel, /*#__PURE__*/
    React.createElement(ArrowRight, { className: "w-3.5 h-3.5" })
    )
    )
    )
    ));

};