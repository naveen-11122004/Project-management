import React, { useState, useEffect } from 'react';
import { X, Save, Edit3 } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../../store/appStore';
import { useAuthStore } from '../../../store/authStore';
import { TaskTypeBadge } from './TaskTypeBadge';
import { getStatusLabel, isCancelledWorkItem } from '../../../utils/roleUtils';
import { getAllowedInitiativeTransitions } from '../../../utils/initiativeWorkflow';

import {
  getIssueCustomFields,
  customFieldValueForDraft,
  validateCustomFieldValues,
  fieldLabel } from
'../../../utils/customFields';
import { isStandardFieldShown } from '../../../utils/fieldConfiguration';
import { CustomFieldValueInput } from '../../../components/issues/CustomFieldValueInput';







export const EditTaskModal = ({ isOpen, task, onClose }) => {
  const { users, teams, updateTask, projects, customFieldDefinitions } = useAppStore();
  const { currentUser } = useAuthStore();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [teamId, setTeamId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [status, setStatus] = useState('TODO');
  const [dueDate, setDueDate] = useState('');
  const [customValues, setCustomValues] = useState({});

  useEffect(() => {
    if (task && isOpen) {
      setTitle(task.title || '');
      setDescription(task.description || '');
      setTeamId(task.teamId || '');
      setAssigneeId(task.assigneeId || '');
      setPriority(task.priority || 'MEDIUM');
      setStatus(task.status || 'TODO');
      setDueDate(task.dueDate ? task.dueDate.split('T')[0] : '');
      setCustomValues({ ...(task.customFieldValues || {}) });
    }
  }, [task, isOpen]);

  if (!isOpen || !task) return null;

  const taskCancelled = isCancelledWorkItem(task);
  // Initiatives offer only the transitions the centralised workflow allows —
  // never a raw status picker, and never an illegal move (the store re-checks).
  const isInitiative = task.type === 'INITIATIVE';
  const initiativeTransitions = isInitiative ?
  getAllowedInitiativeTransitions(task.status, task.initiativePreviousStatus) :
  [];

  const taskProject = projects.find((p) => p.id === task.projectId);
  const showField = (key) => isStandardFieldShown(taskProject, task.type, key);

  // Enabled custom fields configured for this project + work item type.
  const applicableCustomFields = getIssueCustomFields(customFieldDefinitions, {
    projectId: task.projectId,
    type: task.type
  }).filter((f) => f.enabled);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Please enter a title');
      return;
    }

    // Enforce required custom fields before save (untouched fields keep their
    // configured default via customFieldValueForDraft).
    const cfValues = {};
    applicableCustomFields.forEach((f) => {
      cfValues[f.id] = customValues[f.id] ?? customFieldValueForDraft(f);
    });
    const cfErrors = validateCustomFieldValues(applicableCustomFields, cfValues);
    if (cfErrors.length > 0) {
      toast.error(cfErrors[0]);
      return;
    }

    const res = updateTask(task.id, {
      title: title.trim(),
      description: showField('description') ? description.trim() : task.description,
      teamId: showField('team') ? teamId || undefined : task.teamId,
      assigneeId: showField('assignee') ? assigneeId || undefined : task.assigneeId,
      priority: showField('priority') ? priority : task.priority,
      status,
      dueDate: showField('dueDate') && dueDate ? new Date(dueDate).toISOString() : task.dueDate,
      // Merge, never replace: values stored for fields that are currently
      // disabled or belong to another type stay on the work item untouched.
      customFieldValues: { ...(task.customFieldValues || {}), ...cfValues }
    }, currentUser?.id || '');

    if (!res.ok) {
      toast.error(res.reason || 'That status change is not allowed.');
      return;
    }

    toast.success(`${task.type} "${title.trim()}" updated successfully!`);
    onClose();
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 bg-[#001d35]/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", {
      className: "bg-white rounded-3xl border border-[#e0e2ec] shadow-modal w-full max-w-lg overflow-hidden animate-scale-in",
      onClick: (e) => e.stopPropagation() }, /*#__PURE__*/


    React.createElement("div", { className: "flex items-center justify-between px-6 py-4 border-b border-[#f1f3f4] bg-[#f8fafd]" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-xl bg-[#e8f0fe] text-[#1a73e8] flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(Edit3, { className: "w-4 h-4" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-[#1f1f1f] font-display" }, "Edit Work Item"), /*#__PURE__*/
    React.createElement(TaskTypeBadge, { type: task.type })
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#747775]" }, "Update item details and assignment")
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClose,
      className: "p-1.5 rounded-full hover:bg-[#e0e2ec] text-[#747775] transition-colors" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )
    ), /*#__PURE__*/


    React.createElement("form", { onSubmit: handleSubmit, className: "p-6 space-y-4 text-xs" }, /*#__PURE__*/

    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Title ", /*#__PURE__*/
    React.createElement("span", { className: "text-[#d93025]" }, "*")
    ), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      required: true,
      value: title,
      onChange: (e) => setTitle(e.target.value),
      className: "w-full px-3 py-2.5 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-sm font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }
    )
    ),


    showField('description') && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Description"), /*#__PURE__*/
    React.createElement("textarea", {
      rows: 2,
      value: description,
      onChange: (e) => setDescription(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8] resize-none" }
    )
    ),



    showField('team') && task.type !== 'EPIC' && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Team"), /*#__PURE__*/
    React.createElement("select", {
      value: teamId,
      onChange: (e) => setTeamId(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }, /*#__PURE__*/

    React.createElement("option", { value: "" }, "No team assigned"),
    teams.map((tm) => /*#__PURE__*/
    React.createElement("option", { key: tm.id, value: tm.id },
    tm.name
    )
    )
    )
    ), /*#__PURE__*/



    React.createElement("div", { className: "grid grid-cols-2 gap-3" },
    showField('dueDate') && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Due Date"), /*#__PURE__*/
    React.createElement("input", {
      type: "date",
      value: dueDate,
      onChange: (e) => setDueDate(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }
    )
    ),


    showField('priority') && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Priority"), /*#__PURE__*/
    React.createElement("select", {
      value: priority,
      onChange: (e) => setPriority(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }, /*#__PURE__*/

    React.createElement("option", { value: "LOW" }, "Low"), /*#__PURE__*/
    React.createElement("option", { value: "MEDIUM" }, "Medium"), /*#__PURE__*/
    React.createElement("option", { value: "HIGH" }, "High"), /*#__PURE__*/
    React.createElement("option", { value: "CRITICAL" }, "Critical")
    )
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-2 gap-3" },
    showField('assignee') && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Assignee"), /*#__PURE__*/
    React.createElement("select", {
      value: assigneeId,
      onChange: (e) => setAssigneeId(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }, /*#__PURE__*/

    React.createElement("option", { value: "" }, "Unassigned"),
    users.filter((u) => {
      const isSystemAdmin =
        u.role === 'ADMIN' ||
        u.role?.toUpperCase() === 'ADMIN' ||
        (u.name || '').trim().toLowerCase() === 'administrator' ||
        (u.name || '').trim().toLowerCase() === 'admin' ||
        (u.email || '').toLowerCase().startsWith('admin@');
      return !isSystemAdmin;
    }).map((u) => /*#__PURE__*/
    React.createElement("option", { key: u.id, value: u.id },
    u.name, " (", u.role, ")"
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Status"), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement("select", {
      value: status,
      onChange: (e) => setStatus(e.target.value),
      disabled: taskCancelled,
      "aria-label": "Status",
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8] disabled:opacity-60 disabled:cursor-not-allowed" },

    isInitiative ? /*#__PURE__*/
    /* Only the current stage plus the workflow's valid transitions. */
    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement("option", { value: task.status },
    task.status === 'ON_HOLD' ? 'On Hold' : getStatusLabel(task.status)
    ),
    initiativeTransitions.map((to) => /*#__PURE__*/
    React.createElement("option", { key: to, value: to },
    task.status === 'ON_HOLD' ? `Resume to ${getStatusLabel(to)}` : getStatusLabel(to)
    )
    )
    ) :
    taskCancelled ? /*#__PURE__*/
    /* Cancelled (real status or legacy DONE + resolution): the edit dialog
       never shows it as Done; status changes go through the transition UI. */
    React.createElement("option", { value: task.status }, "Cancelled") : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement("option", { value: "TODO" }, "To Do"), /*#__PURE__*/
    React.createElement("option", { value: "IN_PROGRESS" }, "In Progress"), /*#__PURE__*/
    React.createElement("option", { value: "IN_REVIEW" }, "In Review"), /*#__PURE__*/
    React.createElement("option", { value: "TESTING" }, "Testing"), /*#__PURE__*/
    React.createElement("option", { value: "DONE" }, "Done"), /*#__PURE__*/
    React.createElement("option", { value: "CANCELLED" }, "Cancelled")
    )

    )
    ),
    isInitiative && /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-[#9aa0a6]" }, "Only valid Initiative workflow moves are listed."

    )

    )
    ),


    applicableCustomFields.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "space-y-3 pt-1 border-t border-[#f1f3f4]" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Custom Fields"

    ),
    applicableCustomFields.map((field) => /*#__PURE__*/
    React.createElement("div", { key: field.id, className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-semibold text-[#444746]" },
    fieldLabel(field),
    field.required && /*#__PURE__*/React.createElement("span", { className: "text-[#d93025]" }, " *")
    ), /*#__PURE__*/
    React.createElement(CustomFieldValueInput, {
      field: field,
      value: customValues[field.id] ?? customFieldValueForDraft(field),
      onChange: (v) => setCustomValues((prev) => ({ ...prev, [field.id]: v })),
      users: users }
    )
    )
    )
    ), /*#__PURE__*/



    React.createElement("div", { className: "pt-4 border-t border-[#f1f3f4] flex items-center justify-end gap-2.5" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClose,
      className: "px-4 py-2 rounded-full border border-[#e0e2ec] hover:bg-[#f0f4f9] text-xs font-semibold text-[#444746] transition-colors" },
    "Cancel"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "submit",
      className: "px-5 py-2 rounded-full bg-[#1a73e8] hover:bg-[#0b57d0] text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors" }, /*#__PURE__*/

    React.createElement(Save, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Save Changes")
    )
    )
    )
    )
    ));

};