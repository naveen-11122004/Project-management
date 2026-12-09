import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useAppStore } from '../../../store/appStore';
import { TaskTypeBadge } from './TaskTypeBadge';









export const DeleteTaskModal = ({
  isOpen,
  task,
  onClose,
  onConfirm
}) => {
  const { tasks } = useAppStore();

  if (!isOpen || !task) return null;

  // Calculate children impact
  const directChildren = tasks.filter((t) => t.parentId === task.id);
  const childIds = new Set(directChildren.map((t) => t.id));
  const grandChildren = tasks.filter((t) => t.parentId && childIds.has(t.parentId));

  const totalDescendants = directChildren.length + grandChildren.length;

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 bg-[#001d35]/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", {
      className: "bg-white rounded-3xl border border-[#e0e2ec] shadow-modal w-full max-w-md overflow-hidden animate-scale-in",
      onClick: (e) => e.stopPropagation() }, /*#__PURE__*/


    React.createElement("div", { className: "flex items-center justify-between px-6 py-4 border-b border-[#f1f3f4] bg-[#fdf2f2]" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-xl bg-[#fee2e2] text-[#dc2626] flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-4 h-4" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-[#b91c1c] font-display" }, "Delete Work Item"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#747775]" }, "Confirm cascading removal")
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClose,
      className: "p-1.5 rounded-full hover:bg-[#fee2e2] text-[#747775] transition-colors" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "p-6 space-y-4 text-xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 p-3 rounded-2xl bg-[#f8fafd] border border-[#e0e2ec]" }, /*#__PURE__*/
    React.createElement(TaskTypeBadge, { type: task.type }), /*#__PURE__*/
    React.createElement("span", { className: "font-bold text-[#1f1f1f] truncate" }, task.title)
    ),

    totalDescendants > 0 ? /*#__PURE__*/
    React.createElement("div", { className: "p-4 rounded-2xl bg-[#fff8e1] border border-[#ffe082] text-[#b45309] space-y-2" }, /*#__PURE__*/
    React.createElement("p", { className: "font-bold text-xs flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-4 h-4 text-[#b45309] flex-shrink-0" }), /*#__PURE__*/
    React.createElement("span", null, "Cascade deletion warning")
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs leading-relaxed" }, "Deleting this ",
    task.type.toLowerCase(), " will also permanently delete", ' ', /*#__PURE__*/
    React.createElement("strong", { className: "font-bold text-[#92400e]" }, directChildren.length, " child ", directChildren.length === 1 ? 'item' : 'items'),
    grandChildren.length > 0 && /*#__PURE__*/
    React.createElement("span", null, " and ", /*#__PURE__*/React.createElement("strong", { className: "font-bold text-[#92400e]" }, grandChildren.length, " sub-items")),
    ". This action cannot be undone."

    )
    ) : /*#__PURE__*/

    React.createElement("p", { className: "text-[#444746] text-xs" }, "Are you sure you want to delete this ",
    task.type.toLowerCase(), "? This action cannot be undone."
    ), /*#__PURE__*/



    React.createElement("div", { className: "pt-3 border-t border-[#f1f3f4] flex items-center justify-end gap-2.5" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClose,
      className: "px-4 py-2 rounded-full border border-[#e0e2ec] hover:bg-[#f0f4f9] text-xs font-semibold text-[#444746] transition-colors" },
    "Cancel"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onConfirm,
      className: "px-5 py-2 rounded-full bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors" }, /*#__PURE__*/

    React.createElement(Trash2, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Delete ", totalDescendants > 0 ? `(${totalDescendants + 1} items)` : 'Item')
    )
    )
    )
    )
    ));

};