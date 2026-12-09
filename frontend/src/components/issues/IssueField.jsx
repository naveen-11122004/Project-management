import React from 'react';
import { Pencil } from 'lucide-react';
















/**
 * Single label/value row used inside `IssueDetailsSection`.
 * Falls back to an em dash when no value is provided.
 * With `onEdit`, the value cell becomes a click-to-edit target (inline editor
 * only — never a page/modal form).
 */
export const IssueField = ({
  label,
  children,
  stacked = false,
  editing = false,
  onEdit
}) => {
  const hasValue = children !== undefined && children !== null && children !== false;

  const inner = /*#__PURE__*/
  React.createElement("span", { className: "flex items-start gap-1 min-w-0" }, /*#__PURE__*/
  React.createElement("span", { className: "min-w-0 flex-1 break-words" },
  hasValue ? children : /*#__PURE__*/React.createElement("span", { className: "text-xs text-slate-400 font-normal" }, "—")
  ),
  onEdit && /*#__PURE__*/
  React.createElement(Pencil, {
    className: "w-3 h-3 mt-0.5 flex-shrink-0 text-slate-400 opacity-0 group-hover/if:opacity-100 focus:opacity-100 transition-opacity",
    "aria-hidden": "true" }
  )

  );


  const cellClassName = `fe-value min-w-0 break-words flex-1 rounded-md -mx-1 px-1 py-0.5 transition-colors text-left ${
  onEdit ? 'cursor-pointer hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/40 focus-visible:bg-slate-100' : ''}`;


  return (/*#__PURE__*/
    React.createElement("div", { className: `flex gap-1.5 min-w-0 group/if ${stacked ? 'flex-col gap-0.5' : 'items-start'}` }, /*#__PURE__*/
    React.createElement("span", { className: "w-32 sm:w-36 flex-shrink-0 fe-label" },
    label
    ),
    editing ? /*#__PURE__*/
    React.createElement("span", { className: "leading-5 min-w-0 flex-1" }, children) :
    onEdit ? /*#__PURE__*/
    // Edit affordance rendered as a real button so the row is reachable
    // and activatable with the keyboard (Tab + Enter/Space), not only by
    // mouse. `children` for an editable row must not contain buttons.
    React.createElement("button", {
      type: "button",
      onClick: onEdit,
      title: `Edit ${label}`,
      "aria-label": `Edit ${label}`,
      className: cellClassName },

    inner
    ) : /*#__PURE__*/

    React.createElement("span", { className: cellClassName }, inner)

    ));

};






/** Compact chip list for multi-value fields (labels, versions, components, CIs). */
export const IssueChips = ({ values, mono = false }) => {
  if (!values || values.length === 0)
  return /*#__PURE__*/React.createElement("span", { className: "text-xs text-slate-400 font-normal" }, "—");

  return (/*#__PURE__*/
    React.createElement("span", { className: "flex flex-wrap gap-1.5" },
    values.map((value) => /*#__PURE__*/
    React.createElement("span", {
      key: value,
      className: `inline-flex items-center px-2 py-0.5 rounded-md bg-[#f1f5f9] border border-[#e2e8f0] fe-value ${
      mono ? 'font-mono' : ''}` },


    value
    )
    )
    ));

};