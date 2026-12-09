import React, { useMemo } from 'react';
import { Package, CalendarDays, CheckCircle2, CircleDashed } from 'lucide-react';
import { useAppStore } from '../../../store/appStore';
import { formatDate } from '../../../utils/dateUtils';
import { isCancelledWorkItem } from '../../../utils/roleUtils';








const STATUS_CHIP = {
  PLANNING: 'bg-slate-100 text-slate-700',
  IN_PROGRESS: 'bg-blue-100 text-blue-800',
  RELEASED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-gray-200 text-gray-600'
};

const STATUS_LABEL = {
  PLANNING: 'Planning',
  IN_PROGRESS: 'In Progress',
  RELEASED: 'Released',
  CANCELLED: 'Cancelled'
};














export const VersionReport = ({ projectId, sprintId }) => {
  const { releases, tasks, sprints } = useAppStore();

  const selectedSprint = sprintId ? sprints.find((s) => s.id === sprintId) : undefined;

  const rows = useMemo(() => {
    return releases.
    filter((r) => r.projectId === projectId).
    map((release) => {
      // Release scope: its own tasks plus everything under its epics.
      const epicIds = new Set(release.epicIds);
      let members = tasks.filter(
        (t) => t.projectId === projectId && (release.taskIds.includes(t.id) || t.parentId && epicIds.has(t.parentId))
      );
      if (sprintId) members = members.filter((t) => t.sprintId === sprintId);

      const isCancelled = (t) => isCancelledWorkItem(t);
      const done = members.filter((t) => t.status === 'DONE' && !isCancelled(t));
      const cancelled = members.filter(isCancelled);
      const active = members.filter((t) => t.status !== 'DONE');
      const totalPoints = members.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
      const donePoints = done.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
      const completionPct =
      members.length > 0 ?
      Math.round(done.length / members.length * 100) :
      release.progress;

      return {
        release,
        total: members.length,
        done: done.length,
        cancelled: cancelled.length,
        active: active.length,
        remaining: members.length - done.length - cancelled.length,
        totalPoints,
        donePoints,
        completionPct,
        tasks: members
      };
    }).
    sort((a, b) => new Date(a.release.targetDate).getTime() - new Date(b.release.targetDate).getTime());
  }, [releases, tasks, projectId, sprintId]);

  const summary = useMemo(() => {
    const inProgress = rows.filter((r) => r.release.status === 'IN_PROGRESS').length;
    const released = rows.filter((r) => r.release.status === 'RELEASED').length;
    const planning = rows.filter((r) => r.release.status === 'PLANNING').length;
    const openIssues = rows.reduce((sum, r) => sum + r.active, 0);
    return { count: rows.length, inProgress, released, planning, openIssues };
  }, [rows]);

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-5 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-1" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-lg bg-[#e8f0fe] flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(Package, { className: "w-4 h-4 text-[#1a73e8]" })
    ), /*#__PURE__*/
    React.createElement("h2", { className: "text-sm font-bold text-[#1f1f1f] font-display" }, "Version Report")
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#747775]" }, "Release scope, delivery progress and open work",

    selectedSprint ? ` — filtered to ${selectedSprint.name}` : ''
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-right" }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-[#1f1f1f]" }, summary.count), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#747775]" }, "Versions")
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-right" }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-[#1a73e8]" }, summary.inProgress), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#747775]" }, "In Progress")
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-right" }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-emerald-600" }, summary.released), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#747775]" }, "Released")
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-right" }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-amber-600" }, summary.openIssues), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#747775]" }, "Open Work Items")
    )
    )
    ),

    rows.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "h-56 flex flex-col items-center justify-center text-[#747775]" }, /*#__PURE__*/
    React.createElement(Package, { className: "w-8 h-8 mb-2 opacity-40" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs" }, "No versions defined for this project yet."), /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] mt-1" }, "Create a release to track its delivery progress here.")
    ) : /*#__PURE__*/

    React.createElement("div", { className: "space-y-4" },
    rows.map(({ release, total, done, cancelled, active, totalPoints, donePoints, completionPct }) => /*#__PURE__*/
    React.createElement("div", { key: release.id, className: "rounded-xl border border-[#e2e5ea] p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-start justify-between gap-3 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-bold text-[#1f1f1f]" }, release.name), /*#__PURE__*/
    React.createElement("span", { className: "font-mono text-[11px] font-semibold text-[#1a73e8]" }, "v", release.version), /*#__PURE__*/
    React.createElement("span", { className: `px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_CHIP[release.status]}` },
    STATUS_LABEL[release.status]
    )
    ),
    release.description && /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#747775] mt-1" }, release.description), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-3 mt-1.5 text-[11px] text-[#747775]" }, /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(CalendarDays, { className: "w-3.5 h-3.5" }), " ", formatDate(release.startDate), " → ", formatDate(release.targetDate)
    ), /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(CheckCircle2, { className: "w-3.5 h-3.5 text-emerald-600" }), " ", done,
    total > 0 ? ` / ${total}` : '', " done"
    ), /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(CircleDashed, { className: "w-3.5 h-3.5 text-amber-600" }), " ", active, " open"
    ),
    cancelled > 0 && /*#__PURE__*/React.createElement("span", { className: "text-slate-500" }, cancelled, " cancelled"),
    totalPoints > 0 && /*#__PURE__*/React.createElement("span", null, donePoints, "/", totalPoints, " pts")
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-right flex-shrink-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-lg font-bold text-[#1f1f1f]" }, completionPct, "%"), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#747775]" }, "Complete")
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "mt-3 h-2.5 rounded-full bg-[#f1f3f4] overflow-hidden flex" },
    total > 0 ? /*#__PURE__*/
    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement("div", { className: "bg-emerald-500 h-full", style: { width: `${done / total * 100}%` } }), /*#__PURE__*/
    React.createElement("div", { className: "bg-blue-400 h-full", style: { width: `${active / total * 100}%` } }), /*#__PURE__*/
    React.createElement("div", { className: "bg-amber-300 h-full", style: { width: `${(total - done - active - cancelled) / total * 100}%` } }), /*#__PURE__*/
    React.createElement("div", { className: "bg-slate-400 h-full", style: { width: `${cancelled / total * 100}%` } })
    ) : /*#__PURE__*/

    React.createElement("div", { className: "bg-slate-300 h-full", style: { width: `${Math.min(100, release.progress)}%` } })

    ), /*#__PURE__*/
    React.createElement("div", { className: "mt-2 flex items-center gap-3 text-[10px] text-[#747775]" }, /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1" }, /*#__PURE__*/React.createElement("span", { className: "w-2 h-2 rounded-full bg-emerald-500" }), " Done"), /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1" }, /*#__PURE__*/React.createElement("span", { className: "w-2 h-2 rounded-full bg-blue-400" }), " In progress"), /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1" }, /*#__PURE__*/React.createElement("span", { className: "w-2 h-2 rounded-full bg-amber-300" }), " To do"), /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1" }, /*#__PURE__*/React.createElement("span", { className: "w-2 h-2 rounded-full bg-slate-400" }), " Cancelled")
    )
    )
    )
    )

    )
    ));

};