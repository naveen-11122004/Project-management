import React, { useState } from 'react';
import {
  AlertTriangle, AlertCircle, Users, Bug, Link2, TrendingUp,
  ChevronDown, ChevronRight, ArrowRight, CheckCircle2,
  Clock, Zap, Shield } from
'lucide-react';






import { isValidDate } from '../../../utils/calculationUtils';






const severityConfig =






{
  critical: {
    color: 'text-red-700',
    bg: 'bg-red-50',
    border: 'border-red-200',
    ring: 'ring-red-200',
    icon: /*#__PURE__*/React.createElement(AlertTriangle, { className: "w-3.5 h-3.5" }),
    label: 'Critical'
  },
  high: {
    color: 'text-orange-700',
    bg: 'bg-orange-50',
    border: 'border-orange-200',
    ring: 'ring-orange-200',
    icon: /*#__PURE__*/React.createElement(AlertCircle, { className: "w-3.5 h-3.5" }),
    label: 'High'
  },
  medium: {
    color: 'text-amber-700',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    ring: 'ring-amber-200',
    icon: /*#__PURE__*/React.createElement(Clock, { className: "w-3.5 h-3.5" }),
    label: 'Medium'
  },
  low: {
    color: 'text-slate-600',
    bg: 'bg-slate-50',
    border: 'border-slate-200',
    ring: 'ring-slate-200',
    icon: /*#__PURE__*/React.createElement(Zap, { className: "w-3.5 h-3.5" }),
    label: 'Low'
  },
  positive: {
    color: 'text-emerald-700',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    ring: 'ring-emerald-200',
    icon: /*#__PURE__*/React.createElement(CheckCircle2, { className: "w-3.5 h-3.5" }),
    label: 'Positive'
  }
};

const typeConfig =


{
  'delivery-signal': {
    icon: /*#__PURE__*/React.createElement(TrendingUp, { className: "w-3 h-3" }),
    label: 'Delivery'
  },
  'risk-escalation': {
    icon: /*#__PURE__*/React.createElement(AlertTriangle, { className: "w-3 h-3" }),
    label: 'Risk'
  },
  'workload-shift': {
    icon: /*#__PURE__*/React.createElement(Users, { className: "w-3 h-3" }),
    label: 'Workload'
  },
  'quality-signal': {
    icon: /*#__PURE__*/React.createElement(Bug, { className: "w-3 h-3" }),
    label: 'Quality'
  },
  'dependency-signal': {
    icon: /*#__PURE__*/React.createElement(Link2, { className: "w-3 h-3" }),
    label: 'Dependency'
  },
  'sprint-outlook': {
    icon: /*#__PURE__*/React.createElement(Clock, { className: "w-3 h-3" }),
    label: 'Iteration'
  },
  'positive-signal': {
    icon: /*#__PURE__*/React.createElement(CheckCircle2, { className: "w-3 h-3" }),
    label: 'Positive'
  }
};

const outlookDisplay = {
  'on-track': { label: 'On Track', color: 'text-emerald-700', bg: 'bg-emerald-100' },
  'watch': { label: 'Watch', color: 'text-amber-700', bg: 'bg-amber-100' },
  'at-risk': { label: 'At Risk', color: 'text-red-700', bg: 'bg-red-100' }
};

const SnapshotHeader = ({ snapshot }) => {
  const outlook = outlookDisplay[snapshot.outlook] ?? outlookDisplay['watch'];
  const highestSev = severityConfig[snapshot.highestSeverity];

  return (/*#__PURE__*/
    React.createElement("div", { className: "card p-4 border border-[#e2e5ea]" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between flex-wrap gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-lg bg-[#f0fdfa] flex items-center justify-center flex-shrink-0" }, /*#__PURE__*/
    React.createElement(Shield, { className: "w-4 h-4 text-[#0d9488]" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-[#1a1d23] font-display" }, "Project Decision Snapshot"), /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-[#9ca3af] mt-0.5" }, "Derived from current project data")
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
    React.createElement("span", { className: `inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${outlook.color} ${outlook.bg}` },
    outlook.label
    ), /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#4b5563] bg-[#f1f5f9]" },
    snapshot.activeSignals, " active signal", snapshot.activeSignals !== 1 ? 's' : ''
    ), /*#__PURE__*/
    React.createElement("span", { className: `inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${highestSev.color} ${highestSev.bg}` }, "Highest: ",
    highestSev.label
    )
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "mt-3 pt-3 border-t border-[#e2e5ea]" }, /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-[#6b7280]" }, /*#__PURE__*/
    React.createElement("span", { className: "font-semibold text-[#4b5563]" }, "Do this first: "),
    snapshot.mostImportantDecision
    )
    )
    ));

};

const TimelineItem =



({ item, onNavigate, isLast }) => {
  const [expanded, setExpanded] = useState(false);
  const sev = severityConfig[item.severity];
  const type = typeConfig[item.type];

  return (/*#__PURE__*/
    React.createElement("div", { className: "relative flex gap-3" }, /*#__PURE__*/

    React.createElement("div", { className: "flex flex-col items-center" }, /*#__PURE__*/
    React.createElement("div", { className: `w-2.5 h-2.5 rounded-full flex-shrink-0 mt-1.5 ring-4 ${sev.ring} ${
      item.isPositive ? 'bg-emerald-400' :
      item.severity === 'critical' ? 'bg-red-500' :
      item.severity === 'high' ? 'bg-orange-500' :
      item.severity === 'medium' ? 'bg-amber-400' :
      'bg-slate-400'}` }
    ),
    !isLast && /*#__PURE__*/React.createElement("div", { className: "w-px flex-1 bg-[#e2e5ea] min-h-[24px]" })
    ), /*#__PURE__*/


    React.createElement("div", { className: `flex-1 mb-4 rounded-xl border ${sev.border} ${sev.bg} overflow-hidden` }, /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setExpanded(!expanded),
      className: "w-full text-left p-3 flex items-start justify-between gap-2 hover:bg-black/[0.02] transition-colors" }, /*#__PURE__*/

    React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-1 flex-wrap" }, /*#__PURE__*/
    React.createElement("span", { className: `inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold ${sev.color} bg-white/60` },
    sev.icon,
    sev.label
    ), /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 text-[9px] text-[#6b7280]" },
    type.icon,
    type.label
    ),
    item.timestamp && isValidDate(item.timestamp) && /*#__PURE__*/
    React.createElement("span", { className: "text-[9px] text-[#9ca3af]" }, "Source: ",
    new Date(item.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    )

    ), /*#__PURE__*/
    React.createElement("h4", { className: "text-[11px] font-bold text-[#1a1d23] leading-tight" }, item.title), /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-[#4b5563] mt-0.5 leading-snug" }, item.summary)
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex-shrink-0 mt-0.5" },
    expanded ? /*#__PURE__*/
    React.createElement(ChevronDown, { className: "w-3.5 h-3.5 text-[#9ca3af]" }) : /*#__PURE__*/
    React.createElement(ChevronRight, { className: "w-3.5 h-3.5 text-[#9ca3af]" })

    )
    ),

    expanded && /*#__PURE__*/
    React.createElement("div", { className: "px-3 pb-3 space-y-2 border-t border-black/[0.04]" }, /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("p", { className: "text-[9px] font-bold text-[#6b7280] uppercase tracking-wider mb-0.5" }, "Evidence"), /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-[#4b5563] leading-snug" }, item.evidence)
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("p", { className: "text-[9px] font-bold text-[#6b7280] uppercase tracking-wider mb-0.5" }, "Impact"), /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-[#4b5563] leading-snug" }, item.impact)
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("p", { className: "text-[9px] font-bold text-[#6b7280] uppercase tracking-wider mb-0.5" }, "Decision"), /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-[#4b5563] leading-snug" }, item.decision)
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("p", { className: "text-[9px] font-bold text-[#6b7280] uppercase tracking-wider mb-0.5" }, "Likely Outcome"), /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-[#4b5563] leading-snug" }, item.likelyOutcome)
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: (e) => {
        e.stopPropagation();
        onNavigate(item.navigationTarget.type, item.navigationTarget.id, item.navigationTarget.tab);
      },
      className: "inline-flex items-center gap-1.5 mt-1 px-2.5 py-1 rounded-lg bg-white/80 border border-[#e2e5ea] text-[10px] font-semibold text-[#0d9488] hover:bg-white transition-colors" },

    item.navigationTarget.type === 'task' ? 'Open Task' :
    item.navigationTarget.type === 'sprint' ? 'Open Iteration' :
    item.navigationTarget.type === 'bug' ? 'View Bugs' :
    item.navigationTarget.type === 'member' ? 'View Team' :
    'Open Project', /*#__PURE__*/
    React.createElement(ArrowRight, { className: "w-3 h-3" })
    )
    )

    )
    ));

};

const EmptyState = () => /*#__PURE__*/
React.createElement("div", { className: "card p-8 text-center border border-[#e2e5ea]" }, /*#__PURE__*/
React.createElement("div", { className: "w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center mx-auto mb-3" }, /*#__PURE__*/
React.createElement(CheckCircle2, { className: "w-5 h-5 text-emerald-500" })
), /*#__PURE__*/
React.createElement("h3", { className: "text-sm font-bold text-[#1a1d23] mb-1 font-display" }, "Project is currently stable"), /*#__PURE__*/
React.createElement("p", { className: "text-xs text-[#6b7280] max-w-sm mx-auto" }, "No significant decision signals were detected from the available project data."

), /*#__PURE__*/
React.createElement("p", { className: "text-[9px] text-[#9ca3af] mt-3 italic" }, "Derived from current project data."

)
);


export const DecisionTimeline = ({ snapshot, onNavigate }) => {
  if (snapshot.items.length === 0) {
    return (/*#__PURE__*/
      React.createElement("div", { className: "space-y-3" }, /*#__PURE__*/
      React.createElement(SnapshotHeader, { snapshot: snapshot }), /*#__PURE__*/
      React.createElement(EmptyState, null)
      ));

  }

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-3" }, /*#__PURE__*/
    React.createElement(SnapshotHeader, { snapshot: snapshot }), /*#__PURE__*/
    React.createElement("div", { className: "card p-4 border border-[#e2e5ea]" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-4" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-[#1a1d23] font-display" }, "Decision Timeline"), /*#__PURE__*/
    React.createElement("span", { className: "text-[9px] text-[#9ca3af] italic" }, "Derived from current project data")
    ), /*#__PURE__*/
    React.createElement("div", { className: "space-y-0" },
    snapshot.items.map((item, idx) => /*#__PURE__*/
    React.createElement(TimelineItem, {
      key: item.id,
      item: item,
      onNavigate: onNavigate,
      isLast: idx === snapshot.items.length - 1 }
    )
    )
    )
    )
    ));

};