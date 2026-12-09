import React, { useState } from 'react';
import {
  HardDrive, CheckCircle2, AlertTriangle, ShieldCheck, Zap,
  UploadCloud, Link2, Sparkles, TrendingUp, Users, ArrowUpRight,
  Database, Sliders, Check } from
'lucide-react';
import { useAppStore } from '../../../store/appStore';
import { useAuthStore } from '../../../store/authStore';
import { formatBytes } from '../../../utils/storageUtils';
import { Avatar } from '../../../components/common/Avatar';

import { toast } from 'sonner';

export const StorageSettingsTab = () => {
  const { currentUser } = useAuthStore();
  const {
    organization,
    users,
    tasks,
    getOrganizationStorageStats,
    getUserStorageUsed,
    updateOrganizationStoragePlan,
    updateStorageCaps
  } = useAppStore();

  const isAdmin = currentUser?.role === 'ADMIN';
  const orgStats = getOrganizationStorageStats();

  const [selectedPlan, setSelectedPlan] = useState(
    organization.storagePlan || 'STARTER'
  );
  const [maxFileCapMb, setMaxFileCapMb] = useState(
    Math.round(orgStats.maxFileSizeBytes / (1024 * 1024))
  );
  const [userQuotaGb, setUserQuotaGb] = useState(
    Math.round(orgStats.perUserLimitBytes / (1024 * 1024 * 1024))
  );

  // Compute stats across tasks
  const allDirectAttachments = tasks.flatMap((t) =>
  (t.attachments || []).filter((a) => a.source !== 'CLOUD_LINK')
  );
  const allCloudAttachments = tasks.flatMap((t) =>
  (t.attachments || []).filter((a) => a.source === 'CLOUD_LINK')
  );

  // Member storage breakdown
  const memberStorage = users.map((u) => {
    const userFiles = allDirectAttachments.filter((a) => a.userId === u.id);
    const userBytes = getUserStorageUsed(u.id);
    const pct = Math.min(100, Math.round(userBytes / orgStats.perUserLimitBytes * 100));
    return {
      user: u,
      fileCount: userFiles.length,
      usedBytes: userBytes,
      pct
    };
  }).sort((a, b) => b.usedBytes - a.usedBytes);

  const handlePlanChange = (plan) => {
    if (!isAdmin) {
      toast.error('Only Administrators can modify organization billing plans');
      return;
    }
    setSelectedPlan(plan);
    updateOrganizationStoragePlan(plan);
    toast.success(`Organization upgraded to ${plan} Plan!`);
  };

  const handleSaveGuardrails = () => {
    if (!isAdmin) {
      toast.error('Only Administrators can configure storage guardrails');
      return;
    }
    updateStorageCaps(
      maxFileCapMb * 1024 * 1024,
      userQuotaGb * 1024 * 1024 * 1024
    );
    toast.success('Storage guardrails updated successfully');
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-6" }, /*#__PURE__*/

    React.createElement("div", { className: "card p-6 bg-white border border-slate-200/90 shadow-xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100" }, /*#__PURE__*/
    React.createElement(HardDrive, { className: "w-5 h-5" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-slate-900 flex items-center gap-2" }, "Cloud Storage Meter", /*#__PURE__*/

    React.createElement("span", { className: "text-xs font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700" },
    organization.storagePlan || 'STARTER', " TIER"
    )
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500" }, "Decoupled multi-tenant object storage with automated quota protection"

    )
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "text-right" }, /*#__PURE__*/
    React.createElement("span", { className: "text-2xl font-bold text-slate-900 font-display" },
    formatBytes(orgStats.usedBytes)
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs text-slate-400 ml-1" }, "/ ",
    formatBytes(orgStats.limitBytes)
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] text-slate-500" }, orgStats.percent, "% consumed")
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "mt-5 space-y-2" }, /*#__PURE__*/
    React.createElement("div", { className: "w-full h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200/60" }, /*#__PURE__*/
    React.createElement("div", {
      className: `h-full rounded-full transition-all duration-500 ${
      orgStats.percent > 90 ?
      'bg-red-500' :
      orgStats.percent > 70 ?
      'bg-amber-500' :
      'bg-blue-600'}`,

      style: { width: `${Math.max(3, orgStats.percent)}%` } }
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between text-xs text-slate-500 pt-1" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-4" }, /*#__PURE__*/
    React.createElement("span", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement("span", { className: "w-2.5 h-2.5 rounded-full bg-blue-600" }), /*#__PURE__*/
    React.createElement("span", null, "Direct Uploads: ", allDirectAttachments.length, " files")
    ), /*#__PURE__*/
    React.createElement("span", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement("span", { className: "w-2.5 h-2.5 rounded-full bg-purple-500" }), /*#__PURE__*/
    React.createElement("span", null, "Zero-Footprint Links: ", allCloudAttachments.length, " links")
    )
    ), /*#__PURE__*/
    React.createElement("span", null, formatBytes(Math.max(0, orgStats.limitBytes - orgStats.usedBytes)), " free")
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "card p-6 bg-gradient-to-br from-slate-900 to-indigo-950 text-white shadow-md border border-slate-800" }, /*#__PURE__*/
    React.createElement("div", { className: "flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider mb-1" }, /*#__PURE__*/
    React.createElement(Sparkles, { className: "w-4 h-4" }), /*#__PURE__*/
    React.createElement("span", null, "Outcome-Based Pricing Model")
    ), /*#__PURE__*/
    React.createElement("h3", { className: "text-lg font-bold text-white" }, "Unlimited Team Seats • Transparent Storage Packs"

    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-300 max-w-xl mt-1" }, "Legacy enterprise project tools charge $15-$25 per user/month. We charge a flat fee for the organization with unlimited team members. Only add storage capacity as deliverables scale!"

    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "bg-slate-800/80 border border-slate-700 px-3.5 py-2 rounded-xl text-center shrink-0" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] uppercase font-bold text-slate-400 block" }, "Current Billing"), /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-bold text-emerald-400" }, "Flat Organization Rate")
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-4" }, /*#__PURE__*/

    React.createElement("div", {
      onClick: () => handlePlanChange('STARTER'),
      className: `p-4 rounded-xl border transition-all cursor-pointer ${
      selectedPlan === 'STARTER' ?
      'bg-white/10 border-blue-400 ring-2 ring-blue-400/40 shadow-sm' :
      'bg-slate-800/50 border-slate-700/80 hover:bg-slate-800'}` }, /*#__PURE__*/


    React.createElement("div", { className: "flex items-center justify-between mb-2" }, /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-bold text-slate-200" }, "Starter Micro-SaaS"),
    selectedPlan === 'STARTER' && /*#__PURE__*/
    React.createElement("span", { className: "bg-blue-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(Check, { className: "w-3 h-3" }), " Active"
    )

    ), /*#__PURE__*/
    React.createElement("div", { className: "text-xl font-bold text-white mb-1" }, "Free ", /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-normal text-slate-400" }, "/ forever")
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-300 mb-3" }, "10 GB Object Storage • Unlimited Members"), /*#__PURE__*/
    React.createElement("ul", { className: "text-[11px] text-slate-400 space-y-1" }, /*#__PURE__*/
    React.createElement("li", null, "✓ 25 MB max per file"), /*#__PURE__*/
    React.createElement("li", null, "✓ 2 GB quota per user"), /*#__PURE__*/
    React.createElement("li", null, "✓ Direct S3/R2 presigned upload")
    )
    ), /*#__PURE__*/


    React.createElement("div", {
      onClick: () => handlePlanChange('PRO'),
      className: `p-4 rounded-xl border transition-all cursor-pointer ${
      selectedPlan === 'PRO' ?
      'bg-white/10 border-indigo-400 ring-2 ring-indigo-400/40 shadow-sm' :
      'bg-slate-800/50 border-slate-700/80 hover:bg-slate-800'}` }, /*#__PURE__*/


    React.createElement("div", { className: "flex items-center justify-between mb-2" }, /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-bold text-indigo-300" }, "Growth / Pro Pack"),
    selectedPlan === 'PRO' && /*#__PURE__*/
    React.createElement("span", { className: "bg-indigo-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(Check, { className: "w-3 h-3" }), " Active"
    )

    ), /*#__PURE__*/
    React.createElement("div", { className: "text-xl font-bold text-white mb-1" }, "$49 ", /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-normal text-slate-400" }, "/ mo flat")
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-300 mb-3" }, "100 GB Cloud Storage • Unlimited Members"), /*#__PURE__*/
    React.createElement("ul", { className: "text-[11px] text-slate-400 space-y-1" }, /*#__PURE__*/
    React.createElement("li", null, "✓ 50 MB max per file"), /*#__PURE__*/
    React.createElement("li", null, "✓ 10 GB quota per user"), /*#__PURE__*/
    React.createElement("li", null, "✓ Cloudflare R2 zero egress fees")
    )
    ), /*#__PURE__*/


    React.createElement("div", {
      onClick: () => handlePlanChange('ENTERPRISE'),
      className: `p-4 rounded-xl border transition-all cursor-pointer ${
      selectedPlan === 'ENTERPRISE' ?
      'bg-white/10 border-purple-400 ring-2 ring-purple-400/40 shadow-sm' :
      'bg-slate-800/50 border-slate-700/80 hover:bg-slate-800'}` }, /*#__PURE__*/


    React.createElement("div", { className: "flex items-center justify-between mb-2" }, /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-bold text-purple-300" }, "Enterprise Dedicated"),
    selectedPlan === 'ENTERPRISE' && /*#__PURE__*/
    React.createElement("span", { className: "bg-purple-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(Check, { className: "w-3 h-3" }), " Active"
    )

    ), /*#__PURE__*/
    React.createElement("div", { className: "text-xl font-bold text-white mb-1" }, "$199 ", /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-normal text-slate-400" }, "/ mo flat")
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-300 mb-3" }, "1 TB Storage • Dedicated Bucket Partition"), /*#__PURE__*/
    React.createElement("ul", { className: "text-[11px] text-slate-400 space-y-1" }, /*#__PURE__*/
    React.createElement("li", null, "✓ 250 MB max per file"), /*#__PURE__*/
    React.createElement("li", null, "✓ Unlimited personal quotas"), /*#__PURE__*/
    React.createElement("li", null, "✓ Custom S3/AWS IAM integration")
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "card p-6 bg-white border border-slate-200" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-4 pb-3 border-b border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(Sliders, { className: "w-4 h-4" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h4", { className: "text-sm font-bold text-slate-900" }, "Tenant Storage Limits & Guardrails"

    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500" }, "Enforce hard bounds client-side and server-side to protect infrastructure"

    )
    )
    ),
    isAdmin && /*#__PURE__*/
    React.createElement("button", {
      onClick: handleSaveGuardrails,
      className: "btn-primary btn-sm py-1.5 px-3 text-xs" },
    "Save Limits"

    )

    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-5" }, /*#__PURE__*/

    React.createElement("div", { className: "p-4 rounded-xl bg-slate-50 border border-slate-200/80" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-xs font-bold text-slate-800" }, "Max Per-File Size Limit"

    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-mono font-bold text-blue-600" },
    maxFileCapMb, " MB / file"
    )
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mb-3" }, "Uploads larger than this cap are rejected instantly before transferring network data."

    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" },
    [10, 25, 50, 100].map((mb) => /*#__PURE__*/
    React.createElement("button", {
      key: mb,
      type: "button",
      disabled: !isAdmin,
      onClick: () => setMaxFileCapMb(mb),
      className: `flex-1 py-1.5 rounded-lg text-xs font-bold border transition-all ${
      maxFileCapMb === mb ?
      'bg-blue-600 text-white border-blue-600 shadow-xs' :
      'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'}` },


    mb, " MB"
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "p-4 rounded-xl bg-slate-50 border border-slate-200/80" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-xs font-bold text-slate-800" }, "Per-User Storage Quota"

    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-mono font-bold text-indigo-600" },
    userQuotaGb, " GB / person"
    )
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mb-3" }, "Prevents a single rogue team member or runaway upload from exhausting organization capacity."

    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" },
    [1, 2, 5, 10].map((gb) => /*#__PURE__*/
    React.createElement("button", {
      key: gb,
      type: "button",
      disabled: !isAdmin,
      onClick: () => setUserQuotaGb(gb),
      className: `flex-1 py-1.5 rounded-lg text-xs font-bold border transition-all ${
      userQuotaGb === gb ?
      'bg-indigo-600 text-white border-indigo-600 shadow-xs' :
      'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'}` },


    gb, " GB"
    )
    )
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "card overflow-hidden bg-white border border-slate-200" }, /*#__PURE__*/
    React.createElement("div", { className: "p-4 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Users, { className: "w-4 h-4 text-slate-500" }), /*#__PURE__*/
    React.createElement("h4", { className: "text-xs font-bold text-slate-800 uppercase tracking-wider" }, "Member Storage Breakdown (",
    users.length, " members)"
    )
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs text-slate-500" }, "Per-user limit: ", /*#__PURE__*/
    React.createElement("strong", { className: "text-slate-700" }, formatBytes(orgStats.perUserLimitBytes))
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "overflow-x-auto" }, /*#__PURE__*/
    React.createElement("table", { className: "w-full text-left text-xs text-slate-600" }, /*#__PURE__*/
    React.createElement("thead", { className: "bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-[10px] tracking-wider" }, /*#__PURE__*/
    React.createElement("tr", null, /*#__PURE__*/
    React.createElement("th", { className: "py-3 px-4" }, "Member"), /*#__PURE__*/
    React.createElement("th", { className: "py-3 px-4" }, "Role"), /*#__PURE__*/
    React.createElement("th", { className: "py-3 px-4" }, "Direct Files"), /*#__PURE__*/
    React.createElement("th", { className: "py-3 px-4" }, "Storage Used"), /*#__PURE__*/
    React.createElement("th", { className: "py-3 px-4" }, "Quota Utilization"), /*#__PURE__*/
    React.createElement("th", { className: "py-3 px-4 text-right" }, "Status")
    )
    ), /*#__PURE__*/
    React.createElement("tbody", { className: "divide-y divide-slate-100" },
    memberStorage.map(({ user: u, fileCount, usedBytes, pct }) => {
      const isWarning = pct >= 80;
      const isOver = pct >= 100;

      return (/*#__PURE__*/
        React.createElement("tr", { key: u.id, className: "hover:bg-slate-50/70 transition-colors" }, /*#__PURE__*/
        React.createElement("td", { className: "py-3 px-4 font-bold text-slate-900" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2.5" }, /*#__PURE__*/
        React.createElement(Avatar, { name: u.name, color: u.avatarColor, size: "sm" }), /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("div", { className: "text-xs font-bold text-slate-800" }, u.name), /*#__PURE__*/
        React.createElement("div", { className: "text-[11px] text-slate-400" }, u.email)
        )
        )
        ), /*#__PURE__*/
        React.createElement("td", { className: "py-3 px-4" }, /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700" },
        u.role.replace(/_/g, ' ')
        )
        ), /*#__PURE__*/
        React.createElement("td", { className: "py-3 px-4 font-medium" }, fileCount, " files"), /*#__PURE__*/
        React.createElement("td", { className: "py-3 px-4 font-mono font-semibold text-slate-800" },
        formatBytes(usedBytes)
        ), /*#__PURE__*/
        React.createElement("td", { className: "py-3 px-4" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2 max-w-[160px]" }, /*#__PURE__*/
        React.createElement("div", { className: "flex-1 h-2 bg-slate-100 rounded-full overflow-hidden" }, /*#__PURE__*/
        React.createElement("div", {
          className: `h-full rounded-full transition-all ${
          isOver ? 'bg-red-500' : isWarning ? 'bg-amber-500' : 'bg-blue-500'}`,

          style: { width: `${pct}%` } }
        )
        ), /*#__PURE__*/
        React.createElement("span", { className: "text-[11px] font-mono text-slate-500 shrink-0" }, pct, "%")
        )
        ), /*#__PURE__*/
        React.createElement("td", { className: "py-3 px-4 text-right" },
        isOver ? /*#__PURE__*/
        React.createElement("span", { className: "badge-red text-[10px]" }, "Quota Reached") :
        isWarning ? /*#__PURE__*/
        React.createElement("span", { className: "badge-amber text-[10px]" }, "High Usage") : /*#__PURE__*/

        React.createElement("span", { className: "badge-green text-[10px]" }, "Normal")

        )
        ));

    })
    )
    )
    )
    )
    ));

};