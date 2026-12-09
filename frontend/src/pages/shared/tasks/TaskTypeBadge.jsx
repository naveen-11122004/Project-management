import React from 'react';
import { Layers, CornerDownRight, Compass, Blocks } from 'lucide-react';

import { getWorkItemLabel } from '../../../utils/workItemHierarchy';
import { StoryTaskIcon } from '../../../components/common/StoryTaskIcon';
import { StoryIcon } from '../../../components/common/StoryIcon';
import { BugIssueIcon } from '../../../components/common/BugIssueIcon';









const STYLES = {
  INITIATIVE: {
    className: 'bg-[#fffbeb] text-[#b45309] border border-[#fde68a]',
    icon: /*#__PURE__*/React.createElement(Compass, { className: "w-3 h-3 text-[#b45309] flex-shrink-0" }),
    title: 'Initiative (Top-level planning item)'
  },
  FEATURE: {
    className: 'bg-[#f0fdfa] text-[#0f766e] border border-[#99f6e4]',
    icon: /*#__PURE__*/React.createElement(Blocks, { className: "w-3 h-3 text-[#0d9488] flex-shrink-0" }),
    title: 'Feature (Owned by an Initiative)'
  },
  EPIC: {
    className: 'bg-[#f3e8ff] text-[#7c3aed] border border-[#e9d5ff]',
    icon: /*#__PURE__*/React.createElement(Layers, { className: "w-3 h-3 text-[#7c3aed] flex-shrink-0" }),
    title: 'Epic (Owned by a Feature)'
  },
  STORY: {
    className: 'bg-[#d1fae5] text-[#047857] border border-[#a7f3d0]',
    icon: /*#__PURE__*/React.createElement(StoryIcon, { className: "w-3 h-3 flex-shrink-0" }),
    title: 'Story (Delivery work under an Epic)'
  },
  'SUB-TASK': {
    className: 'bg-[#ecfeff] text-[#0891b2] border border-[#cffafe]',
    icon: /*#__PURE__*/React.createElement(CornerDownRight, { className: "w-3 h-3 text-[#0891b2] flex-shrink-0" }),
    title: 'Sub-task (Child item of a Task)'
  },
  SUBTASK: {
    className: 'bg-[#ecfeff] text-[#0891b2] border border-[#cffafe]',
    icon: /*#__PURE__*/React.createElement(CornerDownRight, { className: "w-3 h-3 text-[#0891b2] flex-shrink-0" }),
    title: 'Sub-task (Child item of a Task)'
  },
  BUG: {
    className: 'bg-[#fee2e2] text-[#b91c1c] border border-[#fecaca]',
    icon: /*#__PURE__*/React.createElement(BugIssueIcon, { className: "w-3 h-3 flex-shrink-0" }),
    title: 'Bug'
  },
  'BUG-FIX': {
    className: 'bg-[#fee2e2] text-[#b91c1c] border border-[#fecaca]',
    icon: /*#__PURE__*/React.createElement(BugIssueIcon, { className: "w-3 h-3 flex-shrink-0" }),
    title: 'Bug Fix'
  },
  TASK: {
    className: 'bg-[#e8f0fe] text-[#1a73e8] border border-[#d2e3fc]',
    icon: /*#__PURE__*/React.createElement(StoryTaskIcon, { className: "w-3 h-3 flex-shrink-0" }),
    title: 'Task (Standard work item)'
  }
};

export const TaskTypeBadge = ({ type, className = '', showIconOnly = false, plain = false }) => {
  const normType = String(type).toUpperCase().replace(/_/g, '-');
  const style = STYLES[normType] || STYLES.TASK;

  if (plain) {
    return (/*#__PURE__*/
      React.createElement("span", {
        className: `inline-flex items-center text-[10px] font-bold tracking-wider text-[color:var(--work-item-text)] ${className}`,
        title: style.title },

      getWorkItemLabel(type)
      ));

  }

  return (/*#__PURE__*/
    React.createElement("span", {
      className: `inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase ${style.className} ${className}`,
      title: style.title },

    style.icon,
    !showIconOnly && /*#__PURE__*/React.createElement("span", null, showIconOnly ? '' : getWorkItemLabel(type))
    ));

};