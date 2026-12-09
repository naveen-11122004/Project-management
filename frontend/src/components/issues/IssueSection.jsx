import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';














/**
 * Collapsible card used by every issue detail panel so Initiative / Feature /
 * Epic pages share one consistent shell.
 */
export const IssueSection = ({
  title,
  icon,
  meta,
  action,
  defaultOpen = true,
  collapsible = true,
  children,
  className = '',
  bodyClassName = '',
  accent = 'default'
}) => {
  const [open, setOpen] = useState(defaultOpen);

  const accentText =
  accent === 'brand' ? 'text-[#0d9488]' : accent === 'accent' ? 'text-[#d97706]' : 'text-[#343A40]';

  return (/*#__PURE__*/
    React.createElement("section", { className: `bg-white rounded-xl border border-slate-200/80 overflow-hidden shadow-2xs hover:shadow-xs hover:border-slate-300 transition-all ${className}` }, /*#__PURE__*/
    React.createElement("div", { className: "px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-2" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => collapsible && setOpen(!open),
      className: `flex items-center gap-2 text-left min-w-0 ${collapsible ? 'hover:opacity-80 cursor-pointer' : 'cursor-default'}` },

    collapsible && (
    open ? /*#__PURE__*/
    React.createElement(ChevronDown, { className: "w-3.5 h-3.5 text-slate-400 flex-shrink-0" }) : /*#__PURE__*/

    React.createElement(ChevronRight, { className: "w-3.5 h-3.5 text-slate-400 flex-shrink-0" })),

    icon && /*#__PURE__*/React.createElement("span", { className: "flex-shrink-0" }, icon), /*#__PURE__*/
    React.createElement("h3", { className: `text-xs font-bold uppercase tracking-wider font-display truncate ${accentText}` },
    title
    ),
    meta && /*#__PURE__*/React.createElement("span", { className: "flex-shrink-0" }, meta)
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2 flex-shrink-0" },
    action,
    collapsible && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setOpen(!open),
      className: "text-[11px] text-slate-400 hover:text-slate-600 font-semibold transition-colors cursor-pointer" },

    open ? 'Collapse' : 'Expand'
    )

    )
    ),

    open && /*#__PURE__*/React.createElement("div", { className: `p-4 ${bodyClassName}` }, children)
    ));

};