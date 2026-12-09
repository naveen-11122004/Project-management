import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Plus,
  Edit2,
  Trash2,
  CornerDownRight,
  CheckSquare,
  GripVertical,
  FolderInput,
  Flag,
  Pencil,
  Check,
  X,
  MoreVertical,
  ExternalLink } from
'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../../store/appStore';
import { TaskTypeBadge } from './TaskTypeBadge';
import { StatusBadge, PriorityBadge } from '../../../components/common/Badges';
import { Avatar } from '../../../components/common/Avatar';
import { getDueDateLabel, getDueDateClass } from '../../../utils/dateUtils';





























export const TaskRow = ({
  task,
  level,
  hasChildren,
  isExpanded,
  project,
  team,
  assignee,
  childStats,
  isSelected = false,
  onToggleExpand,
  onToggleSelect,
  onAddChild,
  onEdit,
  onDelete,
  onMove,
  onClick,
  isDragging = false,
  dropPosition = null,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop
}) => {
  const normType = String(task.type).toUpperCase().replace('_', '-');
  const isEpic = normType === 'EPIC';
  const isTask = normType === 'TASK' || normType === 'FEATURE' || normType === 'BUG-FIX';
  const isSubTask = normType === 'SUB-TASK' || normType === 'SUBTASK';

  const indentPadding = level === 0 ? 'pl-3' : level === 1 ? 'pl-8' : 'pl-14';

  const { updateTask } = useAppStore();
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [descInput, setDescInput] = useState(task.description || '');

  // Row action menu: the only way to open a row's details (Open) or start the
  // existing move flow (Move Work Item). The row itself no longer navigates.
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState(null);
  const menuWrapRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleDocMouseDown = (e) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const handleScroll = () => setMenuOpen(false);
    document.addEventListener('mousedown', handleDocMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleDocMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!isEditingDesc) {
      setDescInput(task.description || '');
    }
  }, [task.description, isEditingDesc]);

  const handleSaveDesc = () => {
    updateTask(task.id, { description: descInput.trim() });
    setIsEditingDesc(false);
    toast.success(`Description updated for "${task.title}"`);
  };

  const handleCancelDesc = () => {
    setDescInput(task.description || '');
    setIsEditingDesc(false);
  };

  const progressPct =
  childStats && childStats.total > 0 ?
  Math.round(childStats.completed / childStats.total * 100) :
  0;

  return (/*#__PURE__*/
    React.createElement("tr", {
      className: `group hover:bg-[#f8fafd] transition-colors border-b border-slate-100 relative ${
      isEpic ? 'bg-[#fafbff]/60 font-medium' : ''} ${
      isSelected ? 'bg-blue-50/80' : ''} ${isDragging ? 'opacity-30 bg-indigo-50/50' : ''} ${
      dropPosition === 'before' ? 'border-t-2 !border-t-[#0b57d0] bg-[#0b57d0]/5' : ''} ${

      dropPosition === 'after' ? 'border-b-2 !border-b-[#0b57d0] bg-[#0b57d0]/5' : ''} ${

      dropPosition === 'inside' ?
      'bg-indigo-50/80 ring-2 ring-inset ring-[#0b57d0] font-semibold' :
      ''}`,

      onDragOver: (e) => {
        e.preventDefault();
        e.stopPropagation();
        onDragOver?.(e, task);
      },
      onDragLeave: (e) => {
        e.preventDefault();
        e.stopPropagation();
        onDragLeave?.(e, task);
      },
      onDrop: (e) => {
        e.preventDefault();
        e.stopPropagation();
        onDrop?.(e, task);
      } }, /*#__PURE__*/


    React.createElement("td", { className: "px-4 py-3 w-10", onClick: (e) => e.stopPropagation() }, /*#__PURE__*/
    React.createElement("input", {
      type: "checkbox",
      checked: isSelected,
      onChange: onToggleSelect,
      className: "w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer" }
    )
    ), /*#__PURE__*/


    React.createElement("td", { className: `py-3 pr-4 ${indentPadding} min-w-[300px]` }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5" }, /*#__PURE__*/

    React.createElement("div", {
      draggable: true,
      onDragStart: (e) => {
        e.stopPropagation();
        onDragStart?.(e, task);
      },
      onDragEnd: (e) => {
        e.stopPropagation();
        onDragEnd?.(e);
      },
      onClick: (e) => e.stopPropagation(),
      className: "cursor-grab active:cursor-grabbing p-1 -ml-1 text-slate-300 hover:text-slate-600 rounded hover:bg-slate-200/60 transition-colors flex-shrink-0",
      title: "Drag to reorder or nest under an Epic/Task" }, /*#__PURE__*/

    React.createElement(GripVertical, { className: "w-3.5 h-3.5" })
    ),


    level === 1 && /*#__PURE__*/
    React.createElement("span", { className: "text-slate-300 select-none flex-shrink-0 -ml-1 mr-0.5" }, "└─"

    ),

    level === 2 && /*#__PURE__*/
    React.createElement("span", { className: "text-slate-300 select-none flex-shrink-0 -ml-1 mr-0.5" }, "↳"

    ),



    hasChildren ? /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: (e) => {
        e.stopPropagation();
        onToggleExpand();
      },
      className: "w-5 h-5 rounded-md hover:bg-[#e0e2ec] flex items-center justify-center text-slate-500 hover:text-slate-900 transition-colors flex-shrink-0",
      title: isExpanded ? 'Collapse' : 'Expand' },

    isExpanded ? /*#__PURE__*/
    React.createElement(ChevronDown, { className: "w-3.5 h-3.5" }) : /*#__PURE__*/

    React.createElement(ChevronRight, { className: "w-3.5 h-3.5" })

    ) : /*#__PURE__*/

    React.createElement("div", { className: "w-5 h-5 flex-shrink-0" }), /*#__PURE__*/



    React.createElement(TaskTypeBadge, { type: task.type }), /*#__PURE__*/


    React.createElement("div", { className: "min-w-0 flex-1" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
    React.createElement("span", {
      className: `truncate ${
      isEpic ?
      'font-bold text-slate-900 text-xs tracking-tight' :
      isSubTask ?
      'text-slate-700 text-xs' :
      'font-semibold text-slate-800 text-xs'}` },


    task.title
    ),


    task.isFlagged && /*#__PURE__*/
    React.createElement("span", {
      className: "inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[10px] font-bold border border-amber-300 flex-shrink-0",
      title: `Impediment: ${task.flaggedReason || 'Flagged'}` }, /*#__PURE__*/

    React.createElement(Flag, { className: "w-2.5 h-2.5 fill-amber-600 text-amber-600" }), /*#__PURE__*/
    React.createElement("span", null, "Impeded")
    ),



    dropPosition === 'inside' && /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] bg-[#0b57d0] text-white px-1.5 py-0.5 rounded font-bold uppercase tracking-wider animate-pulse" }, "Drop inside as child"

    ),



    childStats && childStats.total > 0 && /*#__PURE__*/
    React.createElement("div", {
      className: "inline-flex items-center gap-1.5 text-[10px] text-slate-500 bg-slate-100/90 px-1.5 py-0.5 rounded",
      title: `${childStats.completed} of ${childStats.total} completed (${progressPct}%)` }, /*#__PURE__*/

    React.createElement("div", { className: "w-10 h-1.5 bg-slate-200 rounded-full overflow-hidden" }, /*#__PURE__*/
    React.createElement("div", {
      className: `h-full transition-all rounded-full ${
      progressPct === 100 ?
      'bg-emerald-500' :
      isEpic ?
      'bg-purple-500' :
      'bg-blue-500'}`,

      style: { width: `${progressPct}%` } }
    )
    ), /*#__PURE__*/
    React.createElement("span", { className: "font-semibold text-[10px]" },
    childStats.completed, "/", childStats.total
    )
    )

    ),


    isEditingDesc ? /*#__PURE__*/
    React.createElement("div", {
      className: "mt-1 flex items-center gap-1.5",
      onClick: (e) => e.stopPropagation() }, /*#__PURE__*/

    React.createElement("input", {
      type: "text",
      value: descInput,
      onChange: (e) => setDescInput(e.target.value),
      onKeyDown: (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleSaveDesc();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          handleCancelDesc();
        }
      },
      autoFocus: true,
      placeholder: "Enter task description...",
      className: "px-2 py-0.5 text-[11px] text-slate-800 bg-white border border-blue-400 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 w-full max-w-sm font-normal" }
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: handleSaveDesc,
      className: "p-1 rounded bg-blue-600 text-white hover:bg-blue-700 shadow-2xs transition-colors flex-shrink-0",
      title: "Save description (Enter)" }, /*#__PURE__*/

    React.createElement(Check, { className: "w-3 h-3" })
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: handleCancelDesc,
      className: "p-1 rounded bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors flex-shrink-0",
      title: "Cancel (Esc)" }, /*#__PURE__*/

    React.createElement(X, { className: "w-3 h-3" })
    )
    ) : /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-1.5 mt-0.5 group/desc" },
    task.description ? /*#__PURE__*/
    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement("p", {
      className: "text-[11px] text-slate-500 line-clamp-1 font-normal tracking-normal cursor-text hover:text-slate-700 transition-colors",
      title: `${task.description} (Click pencil to edit)` },

    task.description
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: (e) => {
        e.stopPropagation();
        setDescInput(task.description || '');
        setIsEditingDesc(true);
      },
      className: "opacity-0 group-hover/desc:opacity-100 p-0.5 rounded hover:bg-slate-200 text-slate-400 hover:text-blue-600 transition-all flex-shrink-0",
      title: "Edit description" }, /*#__PURE__*/

    React.createElement(Pencil, { className: "w-2.5 h-2.5" })
    )
    ) : /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: (e) => {
        e.stopPropagation();
        setDescInput('');
        setIsEditingDesc(true);
      },
      className: "opacity-0 group-hover:opacity-100 text-[10px] text-blue-500 hover:text-blue-700 hover:underline inline-flex items-center gap-1 transition-opacity font-normal",
      title: "Add description" }, /*#__PURE__*/

    React.createElement(Pencil, { className: "w-2.5 h-2.5" }), /*#__PURE__*/
    React.createElement("span", null, "Add description")
    )

    )

    )
    )
    ), /*#__PURE__*/


    React.createElement("td", { className: "px-4 py-3 text-slate-500 text-xs truncate max-w-[140px]" },
    project?.name || '—'
    ), /*#__PURE__*/


    React.createElement("td", { className: "px-4 py-3 text-slate-500 text-xs truncate max-w-[130px]" },
    team?.name || '—'
    ), /*#__PURE__*/


    React.createElement("td", { className: "px-4 py-3" },
    assignee ? /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Avatar, { name: assignee.name, color: assignee.avatarColor, size: "xs" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs text-slate-700 truncate max-w-[120px]" }, assignee.name)
    ) : /*#__PURE__*/

    React.createElement("span", { className: "text-slate-400 italic text-xs" }, "Unassigned")

    ), /*#__PURE__*/


    React.createElement("td", { className: "px-4 py-3" }, /*#__PURE__*/
    React.createElement(PriorityBadge, { priority: task.priority })
    ), /*#__PURE__*/


    React.createElement("td", { className: "px-4 py-3 text-center" },
    task.storyPoints ? /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center justify-center w-7 h-7 rounded-full bg-blue-100 text-blue-700 text-xs font-bold" },
    task.storyPoints
    ) : /*#__PURE__*/

    React.createElement("span", { className: "text-slate-300" }, "—")

    ), /*#__PURE__*/


    React.createElement("td", { className: "px-4 py-3" }, /*#__PURE__*/
    React.createElement(StatusBadge, { status: task.status, resolution: task.resolution })
    ), /*#__PURE__*/


    React.createElement("td", { className: `px-4 py-3 text-xs whitespace-nowrap ${getDueDateClass(task.dueDate)}` },
    getDueDateLabel(task.dueDate)
    ), /*#__PURE__*/


    React.createElement("td", {
      className: "px-3 py-3 text-right whitespace-nowrap",
      onClick: (e) => e.stopPropagation() }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-end gap-1" }, /*#__PURE__*/

    React.createElement("span", { ref: menuWrapRef, className: "relative inline-flex" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: (e) => {
        e.stopPropagation();
        const rect = e.currentTarget.getBoundingClientRect();
        const MENU_W = 176;
        setMenuPos({
          x: Math.max(8, Math.min(rect.right - MENU_W, window.innerWidth - MENU_W - 8)),
          y: Math.min(rect.bottom + 4, window.innerHeight - 88)
        });
        setMenuOpen((o) => !o);
      },
      className: "p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors",
      title: "Row actions",
      "aria-label": `Actions for ${task.title}`,
      "aria-haspopup": "menu",
      "aria-expanded": menuOpen }, /*#__PURE__*/

    React.createElement(MoreVertical, { className: "w-3.5 h-3.5" })
    ),
    menuOpen && menuPos && /*#__PURE__*/
    React.createElement("div", {
      role: "menu",
      className: "fixed z-50 w-44 bg-white rounded-xl shadow-2xl border border-slate-200 py-1.5 animate-scale-in",
      style: { left: menuPos.x, top: menuPos.y },
      onClick: (e) => e.stopPropagation() }, /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      role: "menuitem",
      onClick: () => {
        setMenuOpen(false);
        onClick(task.id);
      },
      className: "w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" }, /*#__PURE__*/

    React.createElement(ExternalLink, { className: "w-3.5 h-3.5 text-slate-500" }), "Open"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      role: "menuitem",
      onClick: () => {
        setMenuOpen(false);
        onMove(task);
      },
      className: "w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" }, /*#__PURE__*/

    React.createElement(FolderInput, { className: "w-3.5 h-3.5 text-slate-500" }), "Move Work Item"

    )
    )

    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-end gap-1 opacity-80 group-hover:opacity-100 transition-opacity" },

    isEpic && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => onAddChild(task),
      className: "inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#e8f0fe] hover:bg-[#d2e3fc] text-[#0b57d0] text-[11px] font-semibold transition-colors shadow-2xs",
      title: "Add Task under this Epic" }, /*#__PURE__*/

    React.createElement(Plus, { className: "w-3 h-3" }), /*#__PURE__*/
    React.createElement("span", null, "Add Task")
    ),


    isTask && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => onAddChild(task),
      className: "inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#ecfeff] hover:bg-[#cffafe] text-[#0891b2] text-[11px] font-semibold transition-colors shadow-2xs",
      title: "Add Sub-task under this Task" }, /*#__PURE__*/

    React.createElement(Plus, { className: "w-3 h-3" }), /*#__PURE__*/
    React.createElement("span", null, "Add Sub-task")
    ), /*#__PURE__*/



    React.createElement("button", {
      type: "button",
      onClick: () => onMove(task),
      className: "p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-[#0b57d0] transition-colors",
      title: "Move work item (change iteration, parent epic, status, or reorder)" }, /*#__PURE__*/

    React.createElement(FolderInput, { className: "w-3.5 h-3.5" })
    ), /*#__PURE__*/


    React.createElement("button", {
      type: "button",
      onClick: () => onEdit(task),
      className: "p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors",
      title: "Edit work item" }, /*#__PURE__*/

    React.createElement(Edit2, { className: "w-3.5 h-3.5" })
    ), /*#__PURE__*/


    React.createElement("button", {
      type: "button",
      onClick: () => onDelete(task),
      className: "p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors",
      title: "Delete work item" }, /*#__PURE__*/

    React.createElement(Trash2, { className: "w-3.5 h-3.5" })
    )
    )
    )
    )
    ));

};