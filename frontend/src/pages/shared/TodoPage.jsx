import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Trash2,
  CheckSquare,
  AlertCircle,
  Edit2,
  Sparkles,
  Check,
  Briefcase,
  FolderKanban,
  User,
  ExternalLink,
  Calendar,
  Clock,
  CheckCircle2,
  ListTodo,
  Crown } from
'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { usePlanStore } from '../../store/planStore';
import { UpgradeModal } from '../../components/trial/UpgradeModal';
import { PriorityBadge } from '../../components/common/Badges';
import { EmptyState } from '../../components/common/EmptyState';

import { getDueDateLabel, getDueDateClass, isDueToday, isOverdue } from '../../utils/dateUtils';
import { issuePath } from '../../utils/issueUrl';
import { toast } from 'sonner';

export const TodoPage = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuthStore();
  const { currentPlan } = usePlanStore();
  const { todos, fetchTodos, createTodo, toggleTodo, deleteTodo, updateTodo, projects, users } = useAppStore();

  const [filter, setFilter] = useState('ALL');
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

  const [form, setForm] = useState({
    title: '',
    notes: '',
    priority: 'MEDIUM',
    dueDate: new Date().toISOString().split('T')[0]
  });

  // Free Trial Personal Task Limit (Maximum 7)
  const isTrial = currentPlan === 'TRIAL';
  const TRIAL_MAX_PERSONAL_TASKS = 7;

  // Fetch todos from PostgreSQL backend when user changes or mounts
  useEffect(() => {
    if (!currentUser?.id || !fetchTodos) return;
    fetchTodos(null, currentUser.id);
  }, [currentUser?.id, fetchTodos]);

  const myTodos = todos.filter((t) => t.userId === currentUser?.id);

  const assignedCount = myTodos.filter((t) => t.source === 'ASSIGNED' || Boolean(t.taskId)).length;
  const personalCount = myTodos.filter((t) => t.source !== 'ASSIGNED' && !t.taskId).length;
  const completedCount = myTodos.filter((t) => t.completed).length;

  const isLimitReached = isTrial && personalCount >= TRIAL_MAX_PERSONAL_TASKS;

  const filteredTodos = myTodos.filter((todo) => {
    const isAssigned = todo.source === 'ASSIGNED' || Boolean(todo.taskId);
    if (filter === 'ASSIGNED') return isAssigned && !todo.completed;
    if (filter === 'PERSONAL') return !isAssigned && !todo.completed;
    if (filter === 'TODAY') return !todo.completed && (isDueToday(todo.dueDate) || isOverdue(todo.dueDate));
    if (filter === 'UPCOMING') return !todo.completed && todo.dueDate && !isDueToday(todo.dueDate) && !isOverdue(todo.dueDate);
    if (filter === 'COMPLETED') return todo.completed;
    return true;
  });

  const handleOpenAddModal = () => {
    if (isLimitReached) {
      toast.error('Free Trial Limit Reached: Maximum 7 personal tasks allowed. Upgrade to Pro for unlimited tasks!', {
        action: {
          label: 'Upgrade Now',
          onClick: () => setUpgradeModalOpen(true)
        },
        duration: 5000
      });
      setUpgradeModalOpen(true);
      return;
    }
    setEditingId(null);
    setForm({ title: '', notes: '', priority: 'MEDIUM', dueDate: new Date().toISOString().split('T')[0] });
    setShowAdd((prev) => !prev);
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !currentUser) return;

    if (editingId) {
      updateTodo(editingId, {
        title: form.title,
        notes: form.notes,
        priority: form.priority,
        dueDate: form.dueDate || undefined
      });
      toast.success('Todo updated');
      setEditingId(null);
    } else {
      if (isLimitReached) {
        toast.error('Free Trial Limit Reached: Maximum 7 personal tasks allowed. Please upgrade to Pro Pack for unlimited tasks!');
        setUpgradeModalOpen(true);
        return;
      }
      createTodo({
        userId: currentUser.id,
        title: form.title,
        notes: form.notes,
        priority: form.priority,
        dueDate: form.dueDate || undefined
      });
      toast.success('Personal todo added');
    }

    setForm({ title: '', notes: '', priority: 'MEDIUM', dueDate: new Date().toISOString().split('T')[0] });
    setShowAdd(false);
  };

  const handleEdit = (todo) => {
    setEditingId(todo.id);
    setForm({
      title: todo.title,
      notes: todo.notes || '',
      priority: todo.priority,
      dueDate: todo.dueDate || ''
    });
    setShowAdd(true);
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-6 animate-fade-in w-full" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-start justify-between gap-4 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ccfbf1] text-[#0d9488] text-xs font-semibold mb-1.5" }, /*#__PURE__*/
    React.createElement(Sparkles, { className: "w-3 h-3 text-[#0d9488]" }), "Personal & Assigned Work Dashboard"

    ), /*#__PURE__*/
    React.createElement("h1", { className: "text-2xl lg:text-3xl font-bold text-[#1a1d23] font-display" }, "My To-Do List"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#9ca3af] mt-0.5" }, "Unified workspace agenda and tasks for ",
    currentUser?.name
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2.5" },

    isTrial && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 shadow-2xs" }, /*#__PURE__*/
    React.createElement("span", { className: "text-slate-500" }, "Trial Limit:"), /*#__PURE__*/
    React.createElement("span", { className: isLimitReached ? 'text-amber-600 font-black' : 'text-teal-700 font-black' },
    personalCount, " / ", TRIAL_MAX_PERSONAL_TASKS
    ),
    isLimitReached && /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-extrabold bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded-md border border-amber-300" }, "Max Reached"

    )

    ), /*#__PURE__*/


    React.createElement("button", {
      className: `btn-primary shadow-sm flex items-center gap-1.5 cursor-pointer ${
      isLimitReached ? 'bg-amber-600 hover:bg-amber-700 border-amber-600 text-white' : ''}`,

      onClick: handleOpenAddModal },

    isLimitReached ? /*#__PURE__*/
    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(Crown, { className: "w-4 h-4 text-amber-200 fill-amber-200" }), /*#__PURE__*/
    React.createElement("span", null, "Upgrade to Add More")
    ) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(Plus, { className: "w-4 h-4" }), /*#__PURE__*/
    React.createElement("span", null, "Add Personal Task")
    )

    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "p-4 rounded-2xl bg-[#f0fdfa]/80 border border-[#ccfbf1] flex items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-xl bg-[#ccfbf1] text-[#0d9488] flex items-center justify-center flex-shrink-0" }, /*#__PURE__*/
    React.createElement(Sparkles, { className: "w-4 h-4" })
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#134e4a] leading-relaxed" }, /*#__PURE__*/
    React.createElement("span", { className: "font-bold text-[#0f766e]" }, "Automatic Task Synchronization:"), " Whenever a Team Leader, Project Manager, or Admin assigns a task to you, it is automatically added to your To-Do list so you never miss an assigned deliverable."
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-4 gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-white p-3.5 rounded-2xl border border-[#e2e5ea] shadow-2xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between text-xs text-[#6b7280] font-medium" }, /*#__PURE__*/
    React.createElement("span", null, "Total Items"), /*#__PURE__*/
    React.createElement(ListTodo, { className: "w-4 h-4 text-[#0d9488]" })
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xl font-bold text-[#1a1d23] mt-1.5" }, myTodos.length)
    ), /*#__PURE__*/

    React.createElement("div", { className: "bg-white p-3.5 rounded-2xl border border-[#e2e5ea] shadow-2xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between text-xs text-[#6b7280] font-medium" }, /*#__PURE__*/
    React.createElement("span", null, "Assigned Work"), /*#__PURE__*/
    React.createElement(Briefcase, { className: "w-4 h-4 text-[#0284c7]" })
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xl font-bold text-[#0284c7] mt-1.5" }, assignedCount)
    ), /*#__PURE__*/

    React.createElement("div", { className: "bg-white p-3.5 rounded-2xl border border-[#e2e5ea] shadow-2xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between text-xs text-[#6b7280] font-medium" }, /*#__PURE__*/
    React.createElement("span", null, "Personal Agenda"), /*#__PURE__*/
    React.createElement(User, { className: "w-4 h-4 text-[#8b5cf6]" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-baseline gap-1 mt-1.5" }, /*#__PURE__*/
    React.createElement("p", { className: "text-xl font-bold text-[#8b5cf6]" }, personalCount),
    isTrial && /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] font-bold text-slate-400" }, "/ ",
    TRIAL_MAX_PERSONAL_TASKS, " (Trial)"
    )

    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "bg-white p-3.5 rounded-2xl border border-[#e2e5ea] shadow-2xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between text-xs text-[#6b7280] font-medium" }, /*#__PURE__*/
    React.createElement("span", null, "Completed"), /*#__PURE__*/
    React.createElement(CheckCircle2, { className: "w-4 h-4 text-[#10b981]" })
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xl font-bold text-[#10b981] mt-1.5" }, completedCount)
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-2 overflow-x-auto pb-1" },

    [
    { id: 'ALL', label: `All (${myTodos.length})` },
    { id: 'ASSIGNED', label: `Assigned to Me (${assignedCount})` },
    { id: 'PERSONAL', label: `Personal (${personalCount}${isTrial ? `/${TRIAL_MAX_PERSONAL_TASKS}` : ''})` },
    { id: 'TODAY', label: 'Due Today' },
    { id: 'UPCOMING', label: 'Upcoming' },
    { id: 'COMPLETED', label: `Completed (${completedCount})` }].

    map((tab) => /*#__PURE__*/
    React.createElement("button", {
      key: tab.id,
      onClick: () => setFilter(tab.id),
      className: `px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
      filter === tab.id ?
      'bg-[#0d9488] text-white shadow-2xs' :
      'bg-white border border-[#e2e5ea] text-[#4b5563] hover:bg-[#f8fafc]'}` },


    tab.label
    )
    )
    ),


    showAdd && /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-3xl p-6 border-2 border-[#0d9488] shadow-md animate-slide-in" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-4" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-sm font-bold text-[#1f1f1f] font-display" },
    editingId ? 'Edit Task' : 'New Personal Task'
    ),
    isTrial && !editingId && /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] font-bold text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full" }, "Trial Usage: ",
    personalCount, " of ", TRIAL_MAX_PERSONAL_TASKS
    )

    ), /*#__PURE__*/
    React.createElement("form", { onSubmit: handleAdd, className: "space-y-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Task Title"), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: form.title,
      onChange: (e) => setForm({ ...form, title: e.target.value }),
      placeholder: "Review architecture specifications...",
      className: "input",
      required: true,
      autoFocus: true }
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Notes (Optional)"), /*#__PURE__*/
    React.createElement("textarea", {
      value: form.notes,
      onChange: (e) => setForm({ ...form, notes: e.target.value }),
      placeholder: "Add notes or bullet points...",
      className: "input resize-none h-20" }
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-2 gap-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Priority"), /*#__PURE__*/
    React.createElement("select", {
      value: form.priority,
      onChange: (e) => setForm({ ...form, priority: e.target.value }),
      className: "select" }, /*#__PURE__*/

    React.createElement("option", { value: "LOW" }, "Low Priority"), /*#__PURE__*/
    React.createElement("option", { value: "MEDIUM" }, "Medium Priority"), /*#__PURE__*/
    React.createElement("option", { value: "HIGH" }, "High Priority"), /*#__PURE__*/
    React.createElement("option", { value: "CRITICAL" }, "Critical")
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
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex gap-2 pt-2" }, /*#__PURE__*/
    React.createElement("button", { type: "button", className: "btn-secondary flex-1 cursor-pointer", onClick: () => setShowAdd(false) }, "Cancel"), /*#__PURE__*/
    React.createElement("button", { type: "submit", className: "btn-primary flex-1 justify-center cursor-pointer" },
    editingId ? 'Save Changes' : 'Add Task'
    )
    )
    )
    ), /*#__PURE__*/



    React.createElement("div", { className: "space-y-2.5" },
    filteredTodos.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "card" }, /*#__PURE__*/
    React.createElement(EmptyState, {
      icon: CheckSquare,
      title: "All tasks cleared!",
      description:
      filter === 'COMPLETED' ?
      'No completed tasks recorded yet.' :
      filter === 'ASSIGNED' ?
      'No assigned work items pending for you right now.' :
      'No tasks found for this view.',

      action:
      filter !== 'COMPLETED' && filter !== 'ASSIGNED' ?
      {
        label: isLimitReached ? 'Upgrade Plan to Add Tasks' : 'Add Personal Task',
        onClick: handleOpenAddModal
      } :
      undefined }

    )
    ) :

    filteredTodos.map((todo) => {
      const isAssigned = todo.source === 'ASSIGNED' || Boolean(todo.taskId);
      const project = todo.projectId ? projects.find((p) => p.id === todo.projectId) : undefined;
      const assigner = todo.assignedById ? users.find((u) => u.id === todo.assignedById) : undefined;

      return (/*#__PURE__*/
        React.createElement("div", {
          key: todo.id,
          className: `bg-white rounded-2xl p-4 border border-[#e2e5ea] flex items-start gap-3.5 transition-all shadow-2xs ${
          todo.completed ? 'bg-[#f8fafc] opacity-75' : 'hover:shadow-md hover:border-[#ccfbf1]'}` }, /*#__PURE__*/



        React.createElement("button", {
          type: "button",
          onClick: () => {
            toggleTodo(todo.id);
            toast.success(
              todo.completed ?
              'Task reopened' :
              isAssigned ?
              'Task completed (synced to project)' :
              'Task completed'
            );
          },
          className: `w-5 h-5 rounded-md flex items-center justify-center mt-0.5 border transition-colors flex-shrink-0 cursor-pointer ${
          todo.completed ? 'bg-[#0d9488] border-[#0d9488] text-white' : 'border-[#d1d5db] hover:border-[#0d9488] bg-white'}`,

          title: todo.completed ? 'Mark pending' : 'Mark completed' },

        todo.completed && /*#__PURE__*/React.createElement(Check, { className: "w-3.5 h-3.5 stroke-[3]" })
        ), /*#__PURE__*/


        React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2 mb-1.5 flex-wrap" }, /*#__PURE__*/
        React.createElement("span", { className: `text-sm font-bold text-[#1a1d23] ${todo.completed ? 'line-through text-[#9ca3af]' : ''}` },
        todo.title
        ), /*#__PURE__*/
        React.createElement(PriorityBadge, { priority: todo.priority }),


        isAssigned ? /*#__PURE__*/
        React.createElement("span", { className: "inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#e0f2fe] text-[#0284c7] border border-[#bae6fd]" }, /*#__PURE__*/
        React.createElement(Briefcase, { className: "w-3 h-3 text-[#0284c7]" }), "Assigned Task"

        ) : /*#__PURE__*/

        React.createElement("span", { className: "inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#f3f4f6] text-[#6b7280]" }, /*#__PURE__*/
        React.createElement(User, { className: "w-3 h-3 text-[#9ca3af]" }), "Personal"

        ),



        project && /*#__PURE__*/
        React.createElement("span", { className: "inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#f1f5f9] text-[#475569]" }, /*#__PURE__*/
        React.createElement(FolderKanban, { className: "w-3 h-3 text-[#64748b]" }),
        project.name
        )

        ),

        todo.notes && /*#__PURE__*/React.createElement("p", { className: "text-xs text-[#6b7280] mb-2 leading-relaxed" }, todo.notes), /*#__PURE__*/

        React.createElement("div", { className: "flex items-center gap-3 text-[11px] flex-wrap" },
        todo.dueDate && /*#__PURE__*/
        React.createElement("span", { className: `px-2 py-0.5 rounded-md font-medium text-[10px] ${getDueDateClass(todo.dueDate)}` },
        getDueDateLabel(todo.dueDate)
        ),

        assigner && isAssigned && /*#__PURE__*/
        React.createElement("span", { className: "text-[#9ca3af]" }, "Assigned by: ", /*#__PURE__*/
        React.createElement("span", { className: "font-semibold text-[#4b5563]" }, assigner.name)
        )

        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "flex items-center gap-1 flex-shrink-0" },
        todo.taskId && /*#__PURE__*/
        React.createElement("button", {
          className: "p-1.5 rounded-lg text-[#0284c7] hover:bg-[#e0f2fe] transition-colors cursor-pointer",
          title: "View Task Details",
          onClick: () => navigate(issuePath(todo.taskId)) }, /*#__PURE__*/

        React.createElement(ExternalLink, { className: "w-4 h-4" })
        ), /*#__PURE__*/

        React.createElement("button", {
          className: "p-1.5 rounded-full text-[#9ca3af] hover:text-[#1a1d23] hover:bg-[#f8fafc] cursor-pointer",
          title: "Edit Note",
          onClick: () => handleEdit(todo) }, /*#__PURE__*/

        React.createElement(Edit2, { className: "w-4 h-4" })
        ), /*#__PURE__*/
        React.createElement("button", {
          className: "p-1.5 rounded-full text-[#9ca3af] hover:text-[#ef4444] hover:bg-[#fee2e2] cursor-pointer",
          title: "Remove",
          onClick: () => {
            deleteTodo(todo.id);
            toast.success('Task removed from list');
          } }, /*#__PURE__*/

        React.createElement(Trash2, { className: "w-4 h-4" })
        )
        )
        ));

    })

    ), /*#__PURE__*/


    React.createElement(UpgradeModal, { isOpen: upgradeModalOpen, onClose: () => setUpgradeModalOpen(false) })
    ));

};