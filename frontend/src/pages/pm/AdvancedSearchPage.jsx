import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, Filter, Bookmark, BookmarkCheck, Trash2, Plus, X,
  Save, Star, ChevronDown, ChevronRight, SlidersHorizontal, ArrowRight } from
'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { StatusBadge, PriorityBadge } from '../../components/common/Badges';
import { Avatar } from '../../components/common/Avatar';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { TaskTypeBadge } from '../shared/tasks/TaskTypeBadge';
import { getDueDateLabel, getDueDateClass } from '../../utils/dateUtils';
import { getStatusLabel } from '../../utils/roleUtils';
import { issuePath } from '../../utils/issueUrl';
import { toast } from 'sonner';






const FILTER_CHIPS = [
{ key: 'status', label: 'Status' },
{ key: 'priority', label: 'Priority' },
{ key: 'assigneeId', label: 'Assignee' },
{ key: 'teamId', label: 'Team' },
{ key: 'sprintId', label: 'Iteration' },
{ key: 'releaseId', label: 'Release' },
{ key: 'type', label: 'Type' },
{ key: 'dueDate', label: 'Due Date' },
{ key: 'overdue', label: 'Overdue' },
{ key: 'blocked', label: 'Blocked' }];


export const AdvancedSearchPage = ({ projectId }) => {
  const navigate = useNavigate();
  const { tasks, users, teams, sprints, releases, projects, savedFilters, saveFilter, deleteFilter, searchTasks, bulkSelectedTaskIds, toggleBulkSelect, clearBulkSelection, bulkUpdateStatus, bulkUpdatePriority, bulkDeleteTasks } = useAppStore();
  const { currentUser } = useAuthStore();

  const [filters, setFilters] = useState({});
  const [filterName, setFilterName] = useState('');
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [expandedSaved, setExpandedSaved] = useState(false);
  const [activeFilterTab, setActiveFilterTab] = useState('all');
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [confirmDeleteFilter, setConfirmDeleteFilter] = useState(null);

  const projectTasks = useMemo(() => tasks.filter((t) => t.projectId === projectId), [tasks, projectId]);
  const results = useMemo(() => searchTasks(projectId, filters), [searchTasks, projectId, filters]);
  const projectSavedFilters = savedFilters.filter((f) => f.userId === currentUser?.id);

  const updateFilter = (updates) => {
    setFilters((prev) => ({ ...prev, ...updates }));
  };

  const clearFilters = () => {
    setFilters({});
  };

  const handleSaveFilter = () => {
    if (!filterName.trim()) return;
    saveFilter({ userId: currentUser?.id || '', name: filterName, filters });
    setShowSaveDialog(false);
    setFilterName('');
  };

  const handleApplySavedFilter = (savedFilter) => {
    setFilters(savedFilter.filters);
  };

  const hasActiveFilters = Object.values(filters).some((v) => v !== undefined && v !== '' && v !== false);

  const activeFilterCount = Object.values(filters).filter((v) => v !== undefined && v !== '' && v !== false).length;

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-5 animate-fade-in" }, /*#__PURE__*/

    React.createElement("div", { className: "card p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-xl bg-[#6366f1] flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(Search, { className: "w-5 h-5 text-white" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-sm font-bold text-[#1a1d23]" }, "Query Builder"), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-[#9ca3af]" }, "Visually construct queries to find work items")
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 text-[10px] text-[#9ca3af]" }, /*#__PURE__*/
    React.createElement("span", { className: "w-2 h-2 rounded-full bg-[#0d9488]" }), /*#__PURE__*/
    React.createElement("span", null, results.length, " results")
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "card p-5" }, /*#__PURE__*/

    React.createElement("div", { className: "relative mb-4" }, /*#__PURE__*/
    React.createElement(Search, { className: "w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#9ca3af]" }), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: filters.search || '',
      onChange: (e) => updateFilter({ search: e.target.value }),
      placeholder: "Search by title, description, or ID...",
      className: "input pl-9 text-xs" }
    )
    ),


    hasActiveFilters && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-4 flex-wrap" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider" }, "Active Filters:"),
    filters.status && /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#0d9488]/10 text-[#0d9488] text-[10px] font-semibold" }, "Status: ",
    filters.status, " ", /*#__PURE__*/React.createElement("button", { onClick: () => updateFilter({ status: undefined }) }, /*#__PURE__*/React.createElement(X, { className: "w-2.5 h-2.5" }))
    ),

    filters.priority && /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#ef4444]/10 text-[#ef4444] text-[10px] font-semibold" }, "Priority: ",
    filters.priority, " ", /*#__PURE__*/React.createElement("button", { onClick: () => updateFilter({ priority: undefined }) }, /*#__PURE__*/React.createElement(X, { className: "w-2.5 h-2.5" }))
    ),

    filters.assigneeId && /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#6366f1]/10 text-[#6366f1] text-[10px] font-semibold" }, "Assignee: ",
    users.find((u) => u.id === filters.assigneeId)?.name || filters.assigneeId, " ", /*#__PURE__*/React.createElement("button", { onClick: () => updateFilter({ assigneeId: undefined }) }, /*#__PURE__*/React.createElement(X, { className: "w-2.5 h-2.5" }))
    ),

    filters.teamId && /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#8b5cf6]/10 text-[#8b5cf6] text-[10px] font-semibold" }, "Team: ",
    teams.find((t) => t.id === filters.teamId)?.name || filters.teamId, " ", /*#__PURE__*/React.createElement("button", { onClick: () => updateFilter({ teamId: undefined }) }, /*#__PURE__*/React.createElement(X, { className: "w-2.5 h-2.5" }))
    ),

    filters.sprintId && /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#f59e0b]/10 text-[#f59e0b] text-[10px] font-semibold" }, "Iteration: ",
    sprints.find((s) => s.id === filters.sprintId)?.name || filters.sprintId, " ", /*#__PURE__*/React.createElement("button", { onClick: () => updateFilter({ sprintId: undefined }) }, /*#__PURE__*/React.createElement(X, { className: "w-2.5 h-2.5" }))
    ),

    filters.releaseId && /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#10b981]/10 text-[#10b981] text-[10px] font-semibold" }, "Release: ",
    releases.find((r) => r.id === filters.releaseId)?.name || filters.releaseId, " ", /*#__PURE__*/React.createElement("button", { onClick: () => updateFilter({ releaseId: undefined }) }, /*#__PURE__*/React.createElement(X, { className: "w-2.5 h-2.5" }))
    ),

    filters.overdue && /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#ef4444]/10 text-[#ef4444] text-[10px] font-semibold" }, "Overdue Only ", /*#__PURE__*/
    React.createElement("button", { onClick: () => updateFilter({ overdue: undefined }) }, /*#__PURE__*/React.createElement(X, { className: "w-2.5 h-2.5" }))
    ),

    filters.blocked && /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#f59e0b]/10 text-[#f59e0b] text-[10px] font-semibold" }, "Blocked Only ", /*#__PURE__*/
    React.createElement("button", { onClick: () => updateFilter({ blocked: undefined }) }, /*#__PURE__*/React.createElement(X, { className: "w-2.5 h-2.5" }))
    ), /*#__PURE__*/

    React.createElement("button", { onClick: clearFilters, className: "text-[10px] text-[#ef4444] font-semibold hover:underline ml-1" }, "Clear All")
    ), /*#__PURE__*/



    React.createElement("div", { className: "grid grid-cols-4 gap-2 mb-4" }, /*#__PURE__*/
    React.createElement("select", { value: filters.status || '', onChange: (e) => updateFilter({ status: e.target.value || undefined }), className: "input text-xs py-1.5" }, /*#__PURE__*/
    React.createElement("option", { value: "" }, "All Status"),
    ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'TESTING', 'BUG_FIX', 'RETEST', 'BLOCKED', 'DONE'].map((s) => /*#__PURE__*/
    React.createElement("option", { key: s, value: s }, s.replace(/_/g, ' '))
    )
    ), /*#__PURE__*/
    React.createElement("select", { value: filters.priority || '', onChange: (e) => updateFilter({ priority: e.target.value || undefined }), className: "input text-xs py-1.5" }, /*#__PURE__*/
    React.createElement("option", { value: "" }, "All Priority"),
    ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => /*#__PURE__*/
    React.createElement("option", { key: p, value: p }, p)
    )
    ), /*#__PURE__*/
    React.createElement("select", { value: filters.assigneeId || '', onChange: (e) => updateFilter({ assigneeId: e.target.value || undefined }), className: "input text-xs py-1.5" }, /*#__PURE__*/
    React.createElement("option", { value: "" }, "All Assignees"),
    users.filter((u) => u.status === 'ACTIVE').map((u) => /*#__PURE__*/
    React.createElement("option", { key: u.id, value: u.id }, u.name)
    )
    ), /*#__PURE__*/
    React.createElement("select", { value: filters.teamId || '', onChange: (e) => updateFilter({ teamId: e.target.value || undefined }), className: "input text-xs py-1.5" }, /*#__PURE__*/
    React.createElement("option", { value: "" }, "All Teams"),
    teams.map((t) => /*#__PURE__*/
    React.createElement("option", { key: t.id, value: t.id }, t.name)
    )
    ), /*#__PURE__*/
    React.createElement("select", { value: filters.sprintId || '', onChange: (e) => updateFilter({ sprintId: e.target.value || undefined }), className: "input text-xs py-1.5" }, /*#__PURE__*/
    React.createElement("option", { value: "" }, "All Iterations"),
    sprints.filter((s) => s.projectId === projectId).map((s) => /*#__PURE__*/
    React.createElement("option", { key: s.id, value: s.id }, s.name)
    )
    ), /*#__PURE__*/
    React.createElement("select", { value: filters.releaseId || '', onChange: (e) => updateFilter({ releaseId: e.target.value || undefined }), className: "input text-xs py-1.5" }, /*#__PURE__*/
    React.createElement("option", { value: "" }, "All Releases"),
    releases.filter((r) => r.projectId === projectId).map((r) => /*#__PURE__*/
    React.createElement("option", { key: r.id, value: r.id }, r.name)
    )
    ), /*#__PURE__*/
    React.createElement("select", { value: filters.epicId || '', onChange: (e) => updateFilter({ epicId: e.target.value || undefined }), className: "input text-xs py-1.5" }, /*#__PURE__*/
    React.createElement("option", { value: "" }, "All Epics"),
    projectTasks.filter((t) => t.type === 'EPIC').map((e) => /*#__PURE__*/
    React.createElement("option", { key: e.id, value: e.id }, e.title)
    )
    ), /*#__PURE__*/
    React.createElement("input", { type: "date", value: filters.dueDate || '', onChange: (e) => updateFilter({ dueDate: e.target.value || undefined }), className: "input text-xs py-1.5" })
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-4 mb-4" }, /*#__PURE__*/
    React.createElement("label", { className: "flex items-center gap-1.5 text-xs text-[#6b7280] cursor-pointer" }, /*#__PURE__*/
    React.createElement("input", { type: "checkbox", checked: filters.overdue || false, onChange: (e) => updateFilter({ overdue: e.target.checked || undefined }), className: "w-3.5 h-3.5 rounded border-[#d1d5db]" }), /*#__PURE__*/
    React.createElement("span", { className: "px-1.5 py-0.5 rounded bg-[#ef4444]/10 text-[#ef4444] text-[10px] font-bold" }, "Overdue"), " Only"
    ), /*#__PURE__*/
    React.createElement("label", { className: "flex items-center gap-1.5 text-xs text-[#6b7280] cursor-pointer" }, /*#__PURE__*/
    React.createElement("input", { type: "checkbox", checked: filters.blocked || false, onChange: (e) => updateFilter({ blocked: e.target.checked || undefined }), className: "w-3.5 h-3.5 rounded border-[#d1d5db]" }), /*#__PURE__*/
    React.createElement("span", { className: "px-1.5 py-0.5 rounded bg-[#f59e0b]/10 text-[#f59e0b] text-[10px] font-bold" }, "Blocked"), " Only"
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center justify-between pt-3 border-t border-[#f1f3f4]" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" },
    hasActiveFilters && /*#__PURE__*/
    React.createElement("button", { onClick: () => setShowSaveDialog(true), className: "text-xs text-[#0d9488] hover:underline flex items-center gap-1 font-semibold" }, /*#__PURE__*/
    React.createElement(Save, { className: "w-3 h-3" }), " Save Query"
    )

    ),
    bulkSelectedTaskIds.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 text-xs" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[#0d9488] font-semibold" }, bulkSelectedTaskIds.length, " selected"), /*#__PURE__*/
    React.createElement("select", {
      onChange: (e) => {
        if (!e.target.value) return;
        const next = e.target.value;
        const { updated, refused } = bulkUpdateStatus(next);
        if (updated > 0) {
          toast.success(`${updated} item${updated === 1 ? '' : 's'} updated to ${getStatusLabel(next)}`);
        }
        if (refused > 0) {
          toast.error(
            `${refused} Initiative${refused === 1 ? '' : 's'} could not move to ${getStatusLabel(next)} — Initiatives advance one step at a time through their workflow.`
          );
        }
        e.target.value = '';
      },
      defaultValue: "",
      className: "input text-xs py-1 w-28" }, /*#__PURE__*/

    React.createElement("option", { value: "", disabled: true }, "Status"),
    ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'TESTING', 'DONE'].map((s) => /*#__PURE__*/
    React.createElement("option", { key: s, value: s }, s.replace(/_/g, ' '))
    )
    ), /*#__PURE__*/
    React.createElement("button", { onClick: () => setConfirmBulkDelete(true), className: "text-[#ef4444] hover:underline" }, "Delete"), /*#__PURE__*/
    React.createElement("button", { onClick: clearBulkSelection, className: "text-[#9ca3af] hover:underline" }, "Clear")
    )

    )
    ),


    showSaveDialog && /*#__PURE__*/
    React.createElement("div", { className: "card p-4 border-2 border-[#0d9488]/30 bg-[#f0fdfa] animate-slide-in" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-[#0d9488] mb-2" }, "Save Current Query"), /*#__PURE__*/
    React.createElement("div", { className: "flex gap-2" }, /*#__PURE__*/
    React.createElement("input", { type: "text", value: filterName, onChange: (e) => setFilterName(e.target.value), placeholder: "Query name...", className: "input text-xs flex-1" }), /*#__PURE__*/
    React.createElement("button", { onClick: handleSaveFilter, className: "btn-primary btn-xs", disabled: !filterName.trim() }, "Save"), /*#__PURE__*/
    React.createElement("button", { onClick: () => setShowSaveDialog(false), className: "btn-secondary btn-xs" }, "Cancel")
    )
    ),



    projectSavedFilters.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "card p-4" }, /*#__PURE__*/
    React.createElement("button", { onClick: () => setExpandedSaved(!expandedSaved), className: "flex items-center gap-2 text-xs font-bold text-[#1a1d23]" },
    expandedSaved ? /*#__PURE__*/React.createElement(ChevronDown, { className: "w-3.5 h-3.5" }) : /*#__PURE__*/React.createElement(ChevronRight, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement(Bookmark, { className: "w-3.5 h-3.5 text-[#f59e0b]" }), "Saved Queries (",
    projectSavedFilters.length, ")"
    ),
    expandedSaved && /*#__PURE__*/
    React.createElement("div", { className: "mt-2 space-y-1" },
    projectSavedFilters.map((sf) => /*#__PURE__*/
    React.createElement("div", { key: sf.id, className: "flex items-center justify-between p-2 rounded-lg hover:bg-[#f8f9fb]" }, /*#__PURE__*/
    React.createElement("button", { onClick: () => handleApplySavedFilter(sf), className: "text-xs text-[#0d9488] hover:underline font-medium" },
    sf.name
    ), /*#__PURE__*/
    React.createElement("button", { onClick: () => setConfirmDeleteFilter({ id: sf.id, name: sf.name }), className: "p-1 text-[#9ca3af] hover:text-[#ef4444]" }, /*#__PURE__*/
    React.createElement(Trash2, { className: "w-3 h-3" })
    )
    )
    )
    )

    ), /*#__PURE__*/



    React.createElement("div", { className: "card overflow-hidden" }, /*#__PURE__*/
    React.createElement("div", { className: "p-4 border-b border-[#f1f3f4] flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-[#1a1d23]" }, "Results (", results.length, ")"), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 text-[10px] text-[#9ca3af]" }, /*#__PURE__*/
    React.createElement(SlidersHorizontal, { className: "w-3 h-3" }), /*#__PURE__*/
    React.createElement("span", null, activeFilterCount, " filter", activeFilterCount !== 1 ? 's' : '', " applied")
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "overflow-x-auto" }, /*#__PURE__*/
    React.createElement("table", { className: "w-full text-left" }, /*#__PURE__*/
    React.createElement("thead", null, /*#__PURE__*/
    React.createElement("tr", { className: "border-b border-[#e2e5ea] bg-[#f8f9fb] text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider" }, /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-2.5 w-10" }, /*#__PURE__*/
    React.createElement("input", { type: "checkbox", onChange: () => {
        const allIds = results.map((r) => r.id);
        if (bulkSelectedTaskIds.length === allIds.length) clearBulkSelection();else
        useAppStore.getState().selectAllTasks(allIds);
      }, checked: results.length > 0 && bulkSelectedTaskIds.length === results.length, className: "w-3.5 h-3.5" })
    ), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-2.5" }, "Type"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-2.5 min-w-[250px]" }, "Title"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-2.5" }, "Status"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-2.5" }, "Priority"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-2.5" }, "Assignee"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-2.5" }, "Iteration"), /*#__PURE__*/
    React.createElement("th", { className: "px-4 py-2.5" }, "Due")
    )
    ), /*#__PURE__*/
    React.createElement("tbody", { className: "divide-y divide-[#f1f3f4] text-xs" },
    results.length === 0 ? /*#__PURE__*/
    React.createElement("tr", null, /*#__PURE__*/
    React.createElement("td", { colSpan: 8, className: "px-4 py-8 text-center text-[#9ca3af]" }, /*#__PURE__*/
    React.createElement("div", { className: "w-12 h-12 rounded-2xl bg-[#6366f1]/10 flex items-center justify-center mx-auto mb-3" }, /*#__PURE__*/
    React.createElement(Search, { className: "w-6 h-6 text-[#6366f1]" })
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs font-bold text-[#1a1d23]" }, "No results found"), /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-[#9ca3af] mt-1" }, "Try adjusting your query filters")
    )
    ) :

    results.map((task) => {
      const assignee = users.find((u) => u.id === task.assigneeId);
      const sprint = sprints.find((s) => s.id === task.sprintId);
      return (/*#__PURE__*/
        React.createElement("tr", { key: task.id, className: "hover:bg-[#f8f9fb] cursor-pointer transition-colors", onClick: () => navigate(issuePath(task)) }, /*#__PURE__*/
        React.createElement("td", { className: "px-4 py-2.5", onClick: (e) => e.stopPropagation() }, /*#__PURE__*/
        React.createElement("input", { type: "checkbox", checked: bulkSelectedTaskIds.includes(task.id), onChange: () => toggleBulkSelect(task.id), className: "w-3.5 h-3.5" })
        ), /*#__PURE__*/
        React.createElement("td", { className: "px-4 py-2.5" }, /*#__PURE__*/React.createElement(TaskTypeBadge, { type: task.type })), /*#__PURE__*/
        React.createElement("td", { className: "px-4 py-2.5 font-semibold text-[#1a1d23] truncate" }, task.title), /*#__PURE__*/
        React.createElement("td", { className: "px-4 py-2.5" }, /*#__PURE__*/React.createElement(StatusBadge, { status: task.status, resolution: task.resolution })), /*#__PURE__*/
        React.createElement("td", { className: "px-4 py-2.5" }, /*#__PURE__*/React.createElement(PriorityBadge, { priority: task.priority })), /*#__PURE__*/
        React.createElement("td", { className: "px-4 py-2.5" },
        assignee ? /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
        React.createElement(Avatar, { name: assignee.name, color: assignee.avatarColor, size: "xs" }), /*#__PURE__*/
        React.createElement("span", { className: "truncate max-w-[80px]" }, assignee.name.split(' ')[0])
        ) : /*#__PURE__*/
        React.createElement("span", { className: "text-[#9ca3af]" }, "—")
        ), /*#__PURE__*/
        React.createElement("td", { className: "px-4 py-2.5 text-[#6b7280]" }, sprint?.name || '—'), /*#__PURE__*/
        React.createElement("td", { className: `px-4 py-2.5 ${getDueDateClass(task.dueDate)}` }, getDueDateLabel(task.dueDate))
        ));

    })

    )
    )
    )
    ), /*#__PURE__*/

    React.createElement(ConfirmDialog, {
      isOpen: confirmBulkDelete,
      onClose: () => setConfirmBulkDelete(false),
      onConfirm: () => {
        bulkDeleteTasks();
        setConfirmBulkDelete(false);
      },
      title: "Delete Tasks",
      message: `Are you sure you want to delete ${bulkSelectedTaskIds.length} selected tasks? This action cannot be undone.`,
      confirmLabel: "Delete",
      danger: true }
    ), /*#__PURE__*/
    React.createElement(ConfirmDialog, {
      isOpen: !!confirmDeleteFilter,
      onClose: () => setConfirmDeleteFilter(null),
      onConfirm: () => {
        if (confirmDeleteFilter) {
          deleteFilter(confirmDeleteFilter.id);
        }
        setConfirmDeleteFilter(null);
      },
      title: "Delete Saved Query",
      message: `Are you sure you want to delete "${confirmDeleteFilter?.name}"?`,
      confirmLabel: "Delete",
      danger: true }
    )
    ));

};