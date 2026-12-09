import React from 'react';
import { HardDrive, AlertTriangle, Info } from 'lucide-react';
import { formatFileSize } from '../../utils/fileConfig';
import { getStorageUsageWarningLevel } from '../../utils/fileConfig';








export const StorageUsageBar = ({ usage, showLabels = true, showDemoBadge = true }) => {
  const userPct = Math.min(100, Math.round(usage.usedBytes / usage.quotaBytes * 100));
  const projectPct = Math.min(100, Math.round(usage.projectUsedBytes / usage.projectQuotaBytes * 100));
  const userLevel = getStorageUsageWarningLevel(usage.usedBytes, usage.quotaBytes);
  const projectLevel = getStorageUsageWarningLevel(usage.projectUsedBytes, usage.projectQuotaBytes);

  const getBarColor = (level) => {
    if (level === 'exceeded') return 'bg-red-500';
    if (level === 'warning') return 'bg-amber-500';
    return 'bg-[#0d9488]';
  };

  const getTextColor = (level) => {
    if (level === 'exceeded') return 'text-red-600';
    if (level === 'warning') return 'text-amber-600';
    return 'text-slate-600';
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-3" },
    showDemoBadge && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 px-2 py-1 rounded-md bg-amber-50 border border-amber-200" }, /*#__PURE__*/
    React.createElement(Info, { className: "w-3 h-3 text-amber-500" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-medium text-amber-700" }, "Demo data — storage values are simulated")
    ), /*#__PURE__*/



    React.createElement("div", null,
    showLabels && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-1.5" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(HardDrive, { className: "w-3 h-3" }), " Your Storage"
    ), /*#__PURE__*/
    React.createElement("span", { className: `text-[11px] font-semibold ${getTextColor(userLevel)}` },
    formatFileSize(usage.usedBytes), " / ", formatFileSize(usage.quotaBytes)
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "w-full bg-slate-100 rounded-full h-2 overflow-hidden" }, /*#__PURE__*/
    React.createElement("div", {
      className: `h-full rounded-full transition-all duration-500 ${getBarColor(userLevel)}`,
      style: { width: `${userPct}%` } }
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mt-1" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-slate-400" }, userPct, "% used"),
    userLevel === 'warning' && /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-amber-600 flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-3 h-3" }), " Nearing limit"
    ),

    userLevel === 'exceeded' && /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-red-600 flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-3 h-3" }), " Quota exceeded"
    )

    )
    ), /*#__PURE__*/


    React.createElement("div", null,
    showLabels && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-1.5" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] font-semibold text-slate-500 uppercase tracking-wider" }, "Project Storage"

    ), /*#__PURE__*/
    React.createElement("span", { className: `text-[11px] font-semibold ${getTextColor(projectLevel)}` },
    formatFileSize(usage.projectUsedBytes), " / ", formatFileSize(usage.projectQuotaBytes)
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "w-full bg-slate-100 rounded-full h-2 overflow-hidden" }, /*#__PURE__*/
    React.createElement("div", {
      className: `h-full rounded-full transition-all duration-500 ${getBarColor(projectLevel)}`,
      style: { width: `${projectPct}%` } }
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mt-1" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-slate-400" }, projectPct, "% used"),
    projectLevel === 'warning' && /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-amber-600 flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-3 h-3" }), " Nearing limit"
    ),

    projectLevel === 'exceeded' && /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-red-600 flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-3 h-3" }), " Quota exceeded"
    )

    )
    )
    ));

};