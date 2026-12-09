import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Link2, Search, X } from 'lucide-react';
import { toast } from 'sonner';

import { useAppStore } from '../../store/appStore';
import { RichTextEditor } from '../common/RichTextEditor';
import { StatusBadge } from '../common/Badges';
import { TaskTypeBadge } from '../../pages/shared/tasks/TaskTypeBadge';
import {
  resolveIssueKey,
  resolveTaskByIssueKey,
  searchIssues } from

'../../utils/issueKeyResolver';
import { ISSUE_LINK_TYPE_OPTIONS, ISSUE_LINK_LABEL, isDuplicateLink } from '../../utils/issueLinks';
import { buildProjectTeamMembers } from '../../utils/sprintIssues';








/**
 * Jira-style "Link" dialog — issue-to-issue links only (no Confluence, no web
 * links). One relationship record is created; the other side derives its own
 * label from it, so both pages always agree.
 */
export const LinkIssueDialog = ({ isOpen, onClose, task }) => {
  const { tasks, projects, sprints, taskDependencies, addTaskDependency, teams, users } = useAppStore();

  const mentionableUsers = useMemo(() => {
    const project = projects.find((p) => p.id === task.projectId);
    return project ? buildProjectTeamMembers(project, teams, users) : users;
  }, [projects, teams, users, task.projectId]);

  const [relationship, setRelationship] = useState('BLOCKS');
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [commentHtml, setCommentHtml] = useState('');
  const [error, setError] = useState('');
  const searchRef = useRef(null);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setRelationship('BLOCKS');
      setSelected(null);
      setQuery('');
      setShowResults(false);
      setCommentHtml('');
      setError('');
    }
  }, [isOpen]);

  // Close the result list on outside click
  useEffect(() => {
    if (!isOpen) return;
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setShowResults(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [isOpen]);

  const keyOf = (t) =>
  resolveIssueKey(projects.find((p) => p.id === t.projectId), t);

  // Searches by real issue key OR title across every project — existing tasks
  // plus board issues that were never opened (they are materialised on select).
  const results = useMemo(() => {
    const needle = query.trim();
    return searchIssues(needle).
    sort((a, b) => {
      const sameProject =
      Number(b.projectId === task.projectId) - Number(a.projectId === task.projectId);
      if (sameProject !== 0) return sameProject;
      return a.key.localeCompare(b.key);
    }).
    slice(0, 25);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, task.projectId, tasks, projects, sprints]);

  const selectedKey = selected ? keyOf(selected) : '';

  const selectIssue = (hit) => {
    const target = hit.task || resolveTaskByIssueKey(hit.key)?.task;
    if (!target) {
      setError('That issue could not be found.');
      return;
    }
    setSelected(target);
    setShowResults(false);
    setQuery('');
    setError(target.id === task.id ? 'An issue cannot be linked to itself.' : '');
  };

  const focusSearch = () => {
    setSelected(null);
    setError('');
    setShowResults(true);
    requestAnimationFrame(() => searchRef.current?.focus());
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    let target = selected;
    if (!target && query.trim()) {
      const q = query.trim().toLowerCase();
      const hit =
      results.find(
        (h) => h.key.toLowerCase() === q || h.title.toLowerCase() === q
      ) ||
      results.find(
        (h) => h.key.toLowerCase().includes(q) || h.title.toLowerCase().includes(q)
      ) ||
      results[0];
      if (hit) {
        target = hit.task || resolveTaskByIssueKey(hit.key)?.task || null;
      }
    }

    if (!target) {
      setError('Select an issue to link this issue to.');
      return;
    }
    if (target.id === task.id) {
      setError('An issue cannot be linked to itself.');
      return;
    }
    if (isDuplicateLink(taskDependencies, task.id, target.id, relationship)) {
      setError('This relationship already exists.');
      return;
    }

    const created = addTaskDependency(task.id, target.id, relationship, commentHtml);
    if (!created) {
      setError('This relationship already exists.');
      return;
    }

    toast.success(`Linked ${keyOf(target)} — ${ISSUE_LINK_LABEL[relationship]}`);
    onClose();
  };

  if (!isOpen) return null;

  return (/*#__PURE__*/
    React.createElement("div", {
      className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in",
      onClick: onClose,
      role: "presentation" }, /*#__PURE__*/

    React.createElement("div", {
      className: "w-full max-w-xl bg-white rounded-2xl shadow-modal border border-slate-200 overflow-hidden animate-scale-in",
      onClick: (e) => e.stopPropagation(),
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Link" }, /*#__PURE__*/


    React.createElement("div", { className: "flex items-center justify-between px-6 py-4 border-b border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-200" }, /*#__PURE__*/
    React.createElement(Link2, { className: "w-4 h-4" })
    ), /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-slate-800" }, "Link")
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClose,
      className: "p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer",
      "aria-label": "Close" }, /*#__PURE__*/

    React.createElement(X, { className: "w-5 h-5" })
    )
    ), /*#__PURE__*/

    React.createElement("form", { onSubmit: handleSubmit, className: "p-6 space-y-4" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("span", {
      role: "tab",
      "aria-selected": "true",
      className: "inline-flex items-center rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1 text-xs font-semibold text-blue-600" },
    "Issue"

    )
    ), /*#__PURE__*/

    React.createElement("p", { className: "text-xs text-slate-500" }, "Select an issue to link this issue to"), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-[100px_1fr] items-center gap-2" }, /*#__PURE__*/
    React.createElement("label", { htmlFor: "link-relationship", className: "text-xs font-semibold text-slate-700" }, "This issue"

    ), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement("select", {
      id: "link-relationship",
      value: relationship,
      onChange: (e) => setRelationship(e.target.value),
      className: "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 cursor-pointer appearance-none pr-8" },

    ISSUE_LINK_TYPE_OPTIONS.map((option) => /*#__PURE__*/
    React.createElement("option", { key: option.value, value: option.value },
    option.label
    )
    )
    ), /*#__PURE__*/
    React.createElement(ChevronDown, { className: "w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" })
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-[100px_1fr] items-start gap-2" }, /*#__PURE__*/
    React.createElement("label", { htmlFor: "link-issue-search", className: "text-xs font-semibold text-slate-700 pt-2.5" }, "Issue"

    ), /*#__PURE__*/
    React.createElement("div", { className: "relative min-w-0", ref: wrapRef },
    selected ? /*#__PURE__*/
    React.createElement("div", { className: "rounded-xl border border-slate-200 bg-white px-3 py-1.5 flex items-center justify-between gap-2 shadow-2xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 min-w-0" }, /*#__PURE__*/
    React.createElement(TaskTypeBadge, { type: selected.type, plain: true }), /*#__PURE__*/
    React.createElement("span", { className: "font-mono text-xs font-semibold text-[#0052cc] flex-shrink-0" },
    selectedKey
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs text-slate-700 truncate" }, selected.title)
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        setSelected(null);
        setError('');
        setShowResults(true);
        requestAnimationFrame(() => searchRef.current?.focus());
      },
      className: "p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex-shrink-0 cursor-pointer",
      "aria-label": "Remove selected issue" }, /*#__PURE__*/

    React.createElement(X, { className: "w-3.5 h-3.5" })
    )
    ) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement("input", {
      id: "link-issue-search",
      ref: searchRef,
      value: query,
      onChange: (e) => {
        setQuery(e.target.value);
        setShowResults(true);
        setError('');
      },
      onFocus: () => setShowResults(true),
      placeholder: "Select/search issue",
      className: "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 pr-9",
      autoComplete: "off" }
    ), /*#__PURE__*/
    React.createElement(Search, { className: "w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" })
    ),

    showResults && /*#__PURE__*/
    React.createElement("div", { className: "absolute left-0 right-0 top-full mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg z-30 divide-y divide-slate-100" },
    results.length === 0 ? /*#__PURE__*/
    React.createElement("p", { className: "px-3.5 py-3 text-xs text-slate-500" }, "No work items found.") :

    results.map((hit) => /*#__PURE__*/
    React.createElement("button", {
      key: `${hit.projectId}|${hit.key}`,
      type: "button",
      onClick: () => selectIssue(hit),
      className: "w-full text-left px-3.5 py-2.5 flex items-center gap-2.5 hover:bg-slate-50 transition-colors cursor-pointer" }, /*#__PURE__*/

    React.createElement(TaskTypeBadge, { type: hit.type, plain: true }), /*#__PURE__*/
    React.createElement("span", { className: "font-mono text-xs font-semibold text-[#0052cc] flex-shrink-0" },
    hit.key
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs text-slate-700 truncate flex-1" }, hit.title), /*#__PURE__*/
    React.createElement("span", { className: "flex-shrink-0" }, /*#__PURE__*/
    React.createElement(StatusBadge, { status: hit.status, resolution: hit.resolution })
    )
    )
    )

    )

    )

    )
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: focusSearch,
      className: "text-xs text-blue-600 hover:underline sm:ml-[108px] text-left cursor-pointer inline-block" },
    "or search for an issue"

    ), /*#__PURE__*/


    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", {
      htmlFor: "link-comment",
      className: "block text-xs font-bold uppercase tracking-wider text-slate-700" },
    "COMMENT"

    ), /*#__PURE__*/
    React.createElement("div", { id: "link-comment", className: "rounded-xl border border-slate-200 overflow-hidden bg-white" }, /*#__PURE__*/
    React.createElement(RichTextEditor, {
      content: commentHtml,
      onChange: setCommentHtml,
      placeholder: "Add a comment about this link (optional)...",
      minHeight: "80px",
      mentionableUsers: mentionableUsers }
    )
    )
    ),

    error && /*#__PURE__*/
    React.createElement("p", { className: "text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2" },
    error
    ), /*#__PURE__*/



    React.createElement("div", { className: "flex justify-end items-center gap-2.5 pt-3 border-t border-slate-100" }, /*#__PURE__*/
    React.createElement("button", {
      type: "submit",
      className: "px-5 py-2 rounded-xl text-xs font-medium text-white bg-[#0f766e] hover:bg-[#0d9488] transition-colors cursor-pointer shadow-xs" },
    "Link"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "px-5 py-2 rounded-xl text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer",
      onClick: onClose },
    "Cancel"

    )
    )
    )
    )
    ));

};