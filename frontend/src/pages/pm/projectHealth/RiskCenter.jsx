import React, { useState } from 'react';
import { ShieldAlert, Filter } from 'lucide-react';
import { RiskCard } from './RiskCard';







const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };

export const RiskCenter = ({ risks, onAction }) => {
  const [filter, setFilter] = useState('all');

  const filtered = filter === 'all' ?
  [...risks].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]) :
  risks.filter((r) => r.severity === filter).sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  const counts = {
    critical: risks.filter((r) => r.severity === 'critical').length,
    high: risks.filter((r) => r.severity === 'high').length,
    medium: risks.filter((r) => r.severity === 'medium').length,
    low: risks.filter((r) => r.severity === 'low').length
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "card p-6" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-4 pb-3 border-b border-[#f1f5f9]" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-sm font-bold text-[#1a1d23] flex items-center gap-2 font-display" }, /*#__PURE__*/
    React.createElement(ShieldAlert, { className: "w-4 h-4 text-[#ef4444]" }), "Risk → Impact → Action", /*#__PURE__*/

    React.createElement("span", { className: "text-[10px] font-bold text-[#9ca3af] bg-[#f1f5f9] px-2 py-0.5 rounded-lg ml-1" },
    risks.length, " detected"
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(Filter, { className: "w-3 h-3 text-[#9ca3af]" }),
    ['all', 'critical', 'high', 'medium', 'low'].map((f) => /*#__PURE__*/
    React.createElement("button", {
      key: f,
      onClick: () => setFilter(f),
      className: `text-[10px] font-semibold px-2 py-1 rounded-lg transition-colors ${
      filter === f ?
      'bg-[#0d9488] text-white' :
      'text-[#6b7280] hover:bg-[#f1f5f9]'}` },


    f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1),
    f !== 'all' && counts[f] > 0 && /*#__PURE__*/
    React.createElement("span", { className: "ml-1" }, counts[f])

    )
    )
    )
    ),
    filtered.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "text-center py-8 text-[#9ca3af]" }, /*#__PURE__*/
    React.createElement(ShieldAlert, { className: "w-8 h-8 mx-auto mb-2 opacity-30" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs" }, "No ", filter !== 'all' ? filter : '', " risks detected")
    ) : /*#__PURE__*/

    React.createElement("div", { className: "space-y-3" },
    filtered.map((risk) => /*#__PURE__*/
    React.createElement(RiskCard, { key: risk.id, risk: risk, onAction: onAction })
    )
    )

    ));

};