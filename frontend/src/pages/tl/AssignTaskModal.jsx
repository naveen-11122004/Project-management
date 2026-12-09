import React, { useState } from 'react';
import { X, ClipboardList } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { SearchableUserSelect } from '../../components/common/SearchableUserSelect';

import { toast } from 'sonner';







export const AssignTaskModal = ({ onClose, defaultProjectId, sprintMemberIds }) => {
  const { projects, sprints, users, teams, createTask, workflows } = useAppStore();
  const { currentUser } = useAuthStore();

  const myTeam = teams.find((t) => t.id === currentUser?.teamId);

  const [form, setForm] = useState({
    projectId: defaultProjectId || projects[0]?.id || '',
    sprintId: '',
    stageId: '',
    assigneeId: '',
    title: '',
    description: '',
    priority: 'MEDIUM',
    type: 'FEATURE',
    dueDate: '',
    estimatedHours: 8
  });

  const selectedProject = projects.find((p) => p.id === form.projectId);
  const projectSprints = sprints.filter((s) => s.projectId === form.projectId && s.status !== 'COMPLETED');
  const projectWorkflow = workflows.find((w) => w.id === selectedProject?.workflowId);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;

    createTask({
      projectId: form.projectId,
      sprintId: form.sprintId || undefined,
      stageId: form.stageId || selectedProject?.currentStageId,
      teamId: myTeam?.id,
      teamLeaderId: currentUser?.id,
      assigneeId: form.assigneeId || undefined,
      createdById: currentUser?.id || '',
      title: form.title,
      description: form.description,
      type: form.type,
      status: form.assigneeId ? 'IN_PROGRESS' : 'TODO',
      priority: form.priority,
      dueDate: form.dueDate || undefined,
      estimatedHours: Number(form.estimatedHours)
    });

    const assignee = users.find((u) => u.id === form.assigneeId);
    toast.success(assignee ? `Task assigned to ${assignee.name}` : 'Task created');
    onClose();
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "w-full max-w-lg bg-white rounded-2xl shadow-modal animate-scale-in max-h-[90vh] overflow-y-auto scrollbar-thin" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-lg font-bold text-slate-900" }, "Assign Work"), /*#__PURE__*/
    React.createElement("p", { className: "text-sm text-slate-500 mt-0.5" }, "Assign a task to a team member")
    ), /*#__PURE__*/
    React.createElement("button", { className: "btn-ghost p-2", onClick: onClose }, /*#__PURE__*/
    React.createElement(X, { className: "w-5 h-5" })
    )
    ), /*#__PURE__*/

    React.createElement("form", { onSubmit: handleSubmit, className: "p-6 space-y-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Project"), /*#__PURE__*/
    React.createElement("select", {
      value: form.projectId,
      onChange: (e) => setForm({ ...form, projectId: e.target.value, sprintId: '', stageId: '' }),
      className: "select",
      required: true },

    projects.map((p) => /*#__PURE__*/
    React.createElement("option", { key: p.id, value: p.id }, p.name)
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-2 gap-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Iteration ", /*#__PURE__*/React.createElement("span", { className: "text-slate-400 font-normal" }, "(optional)")), /*#__PURE__*/
    React.createElement("select", {
      value: form.sprintId,
      onChange: (e) => setForm({ ...form, sprintId: e.target.value }),
      className: "select" }, /*#__PURE__*/

    React.createElement("option", { value: "" }, "No Iteration (Work Queue)"),
    projectSprints.map((s) => /*#__PURE__*/
    React.createElement("option", { key: s.id, value: s.id }, s.name, " (", s.status, ")")
    )
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Workflow Stage"), /*#__PURE__*/
    React.createElement("select", {
      value: form.stageId,
      onChange: (e) => setForm({ ...form, stageId: e.target.value }),
      className: "select" }, /*#__PURE__*/

    React.createElement("option", { value: "" }, "Default Stage"),
    projectWorkflow?.stages.map((st) => /*#__PURE__*/
    React.createElement("option", { key: st.id, value: st.id }, st.name)
    )
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Task Title"), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: form.title,
      onChange: (e) => setForm({ ...form, title: e.target.value }),
      placeholder: "Implement Product Search API",
      className: "input",
      required: true }
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Description"), /*#__PURE__*/
    React.createElement("textarea", {
      value: form.description,
      onChange: (e) => setForm({ ...form, description: e.target.value }),
      placeholder: "Detailed work instructions...",
      className: "input resize-none h-20" }
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Assign To Member"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-400 mb-2" },
    sprintMemberIds && sprintMemberIds.length > 0 ?
    'Showing members assigned to this iteration' :
    'Showing active members in your team'
    ), /*#__PURE__*/
    React.createElement(SearchableUserSelect, {
      users: users,
      value: form.assigneeId,
      onChange: (id) => setForm({ ...form, assigneeId: id }),
      filterRole: ['MEMBER'],
      filterIds: sprintMemberIds && sprintMemberIds.length > 0 ? sprintMemberIds : undefined,
      filterTeamId: !(sprintMemberIds && sprintMemberIds.length > 0) ? myTeam?.id : undefined,
      placeholder: "Search team member..." }
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-2 gap-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Task Type"), /*#__PURE__*/
    React.createElement("select", {
      value: form.type,
      onChange: (e) => setForm({ ...form, type: e.target.value }),
      className: "select" }, /*#__PURE__*/

    React.createElement("option", { value: "FEATURE" }, "Feature"), /*#__PURE__*/
    React.createElement("option", { value: "TASK" }, "Task"), /*#__PURE__*/
    React.createElement("option", { value: "STORY" }, "Story"), /*#__PURE__*/
    React.createElement("option", { value: "BUG_FIX" }, "Bug Fix"), /*#__PURE__*/
    React.createElement("option", { value: "IMPROVEMENT" }, "Improvement"), /*#__PURE__*/
    React.createElement("option", { value: "SUB-TASK" }, "Sub-task")
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Priority"), /*#__PURE__*/
    React.createElement("select", {
      value: form.priority,
      onChange: (e) => setForm({ ...form, priority: e.target.value }),
      className: "select" }, /*#__PURE__*/

    React.createElement("option", { value: "LOW" }, "Low"), /*#__PURE__*/
    React.createElement("option", { value: "MEDIUM" }, "Medium"), /*#__PURE__*/
    React.createElement("option", { value: "HIGH" }, "High"), /*#__PURE__*/
    React.createElement("option", { value: "CRITICAL" }, "Critical")
    )
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Due Date"), /*#__PURE__*/
    React.createElement("input", {
      type: "date",
      value: form.dueDate,
      onChange: (e) => setForm({ ...form, dueDate: e.target.value }),
      className: "input" }
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex gap-3 pt-2" }, /*#__PURE__*/
    React.createElement("button", { type: "button", className: "btn-secondary flex-1", onClick: onClose }, "Cancel"), /*#__PURE__*/
    React.createElement("button", { type: "submit", className: "btn-primary flex-1 justify-center" }, /*#__PURE__*/
    React.createElement(ClipboardList, { className: "w-4 h-4" }), "Assign Task"

    )
    )
    )
    )
    ));

};