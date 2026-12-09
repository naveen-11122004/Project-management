import React, { useEffect, useMemo, useState } from 'react';

import { Link2, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../store/appStore';
import { TaskTypeBadge } from '../../pages/shared/tasks/TaskTypeBadge';
import { StatusBadge } from '../common/Badges';
import { IssueSection } from './IssueSection';
import { LinkIssueDialog } from './LinkIssueDialog';
import { resolveIssueKey } from '../../utils/issueKeyResolver';
import {
  ISSUE_LINK_DOT_COLOR,
  ISSUE_LINK_LABEL,
  ISSUE_LINK_TYPE_OPTIONS,
  perspectiveLinkType } from
'../../utils/issueLinks';














/**
 * Jira-style "Related Work Items": one stored relationship per link,
 * rendered from the current issue's point of view (`A blocks B` shows
 * "blocks" on A and "is blocked by" on B).
 */
export const IssueLinks = ({ task, onOpen, defaultOpen = true }) => {
  const { tasks, taskDependencies, projects, rehydrateIssueLinks, removeTaskDependency } =
  useAppStore();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Links created in an earlier session are stored by issue key; re-bind them
  // to the Tasks that exist now (materialising board issues on demand).
  useEffect(() => {
    rehydrateIssueLinks();
  }, [rehydrateIssueLinks, taskDependencies, tasks]);

  const groups = useMemo(() => {
    const byLabel = new Map();

    taskDependencies.forEach((dep) => {
      let target;
      if (dep.taskId === task.id) target = tasks.find((t) => t.id === dep.dependsOnTaskId);else
      if (dep.dependsOnTaskId === task.id) target = tasks.find((t) => t.id === dep.taskId);
      if (!target) return;

      const type = perspectiveLinkType(dep.type, dep.taskId, task.id);
      const label = ISSUE_LINK_LABEL[type];
      const list = byLabel.get(label) || [];
      list.push({ dependencyId: dep.id, target, type });
      byLabel.set(label, list);
    });

    return ISSUE_LINK_TYPE_OPTIONS.filter((option) => byLabel.has(option.label)).map(
      (option) => [option.label, byLabel.get(option.label) || []]
    );
  }, [tasks, taskDependencies, task.id]);

  const total = groups.reduce((sum, [, entries]) => sum + entries.length, 0);

  const keyOf = (target) =>
  resolveIssueKey(projects.find((p) => p.id === target.projectId), target);

  const handleRemove = (dependencyId, targetKey) => {
    removeTaskDependency(dependencyId);
    toast.success(`Removed link to ${targetKey}`);
  };

  return (/*#__PURE__*/
    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(IssueSection, {
      title: "RELATED WORK ITEMS",
      icon: /*#__PURE__*/React.createElement(Link2, { className: "w-3.5 h-3.5 text-[#0d9488]" }),
      meta: /*#__PURE__*/
      React.createElement("span", { className: "fe-meta font-semibold bg-white px-2 py-0.5 rounded-full border border-slate-200" },
      total
      ),

      action: /*#__PURE__*/
      React.createElement("button", {
        type: "button",
        onClick: (e) => {
          e.stopPropagation();
          setIsDialogOpen(true);
        },
        className: "inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-slate-300 shadow-2xs transition-colors cursor-pointer" }, /*#__PURE__*/

      React.createElement(Plus, { className: "w-3.5 h-3.5 text-slate-500" }), /*#__PURE__*/
      React.createElement("span", null, "Add link")
      ),

      defaultOpen: defaultOpen },

    total === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "py-3 flex items-center justify-between text-xs text-slate-500" }, /*#__PURE__*/
    React.createElement("span", null, "No related work items yet.")
    ) : /*#__PURE__*/

    React.createElement("div", { className: "space-y-3" },
    groups.map(([label, entries]) => /*#__PURE__*/
    React.createElement("div", { key: label, className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("h4", { className: "fe-label font-semibold flex items-center gap-1.5 tracking-wide" }, /*#__PURE__*/
    React.createElement("span", {
      className: `w-2 h-2 rounded-full ${ISSUE_LINK_DOT_COLOR[label] || 'bg-slate-400'}` }
    ),
    label
    ), /*#__PURE__*/
    React.createElement("div", { className: "divide-y rounded-lg border overflow-hidden border-slate-200 bg-slate-50/60" },
    entries.map(({ dependencyId, target }) => /*#__PURE__*/
    React.createElement("div", {
      key: dependencyId,
      className: "px-3 py-2 bg-white/70 fe-control flex items-center justify-between gap-2 group hover:bg-slate-50 transition-colors" }, /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => onOpen(target.id),
      className: "flex items-center gap-2 min-w-0 text-left hover:underline hover:decoration-1 hover:underline-offset-2 flex-1" }, /*#__PURE__*/

    React.createElement(TaskTypeBadge, { type: target.type, plain: true }), /*#__PURE__*/
    React.createElement("span", { className: "font-mono font-medium text-[#0052cc] flex-shrink-0" },
    keyOf(target)
    ), /*#__PURE__*/
    React.createElement("span", { className: "font-medium truncate" }, target.title)
    ), /*#__PURE__*/
    React.createElement("span", { className: "flex items-center gap-2 flex-shrink-0" }, /*#__PURE__*/
    React.createElement("span", { className: "text-slate-300", "aria-hidden": "true" }, "="

    ), /*#__PURE__*/
    React.createElement(StatusBadge, { status: target.status, resolution: target.resolution }), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: (e) => {
        e.stopPropagation();
        handleRemove(dependencyId, keyOf(target));
      },
      className: "p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer",
      title: "Remove link",
      "aria-label": `Remove link to ${keyOf(target)}` }, /*#__PURE__*/

    React.createElement(X, { className: "w-3.5 h-3.5" })
    )
    )
    )
    )
    )
    )
    )
    )

    ), /*#__PURE__*/

    React.createElement(LinkIssueDialog, {
      isOpen: isDialogOpen,
      onClose: () => setIsDialogOpen(false),
      task: task }
    )
    ));

};