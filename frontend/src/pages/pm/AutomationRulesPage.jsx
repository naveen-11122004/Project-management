import React, { useState } from 'react';
import {
  Zap, Plus, Play, Pause, Trash2, Edit2, ChevronDown, ChevronRight,
  Clock, CheckCircle, XCircle, ToggleLeft, ToggleRight, Copy, Search,
  Layers, Eye, ArrowRight, Sparkles } from
'lucide-react';
import { useAppStore } from '../../store/appStore';
import { formatDate } from '../../utils/dateUtils';
import { ScenarioPreviewModal } from './ScenarioPreviewModal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';






const TRIGGER_OPTIONS = [
{ value: 'TASK_CREATED', label: 'Task Created', icon: '📋' },
{ value: 'TASK_STATUS_CHANGED', label: 'Status Changed', icon: '🔄' },
{ value: 'TASK_ASSIGNED', label: 'Task Assigned', icon: '👤' },
{ value: 'TASK_OVERDUE', label: 'Task Overdue', icon: '⏰' },
{ value: 'TASK_DONE', label: 'Task Completed', icon: '✅' },
{ value: 'SPRINT_STARTED', label: 'Iteration Started', icon: '🚀' },
{ value: 'SPRINT_COMPLETED', label: 'Iteration Completed', icon: '🎯' },
{ value: 'DEPENDENCY_BLOCKED', label: 'Dependency Blocked', icon: '🔗' },
{ value: 'RELEASE_STARTED', label: 'Release Started', icon: '📦' },
{ value: 'RELEASE_COMPLETED', label: 'Release Completed', icon: '🎉' }];


const ACTION_OPTIONS = [
{ value: 'CHANGE_STATUS', label: 'Change Status', icon: '🔄' },
{ value: 'CHANGE_PRIORITY', label: 'Change Priority', icon: '🎯' },
{ value: 'ASSIGN_USER', label: 'Assign User', icon: '👤' },
{ value: 'ASSIGN_TEAM', label: 'Assign Team', icon: '👥' },
{ value: 'UPDATE_SPRINT_PROGRESS', label: 'Update Iteration Progress', icon: '📊' },
{ value: 'UPDATE_PROJECT_PROGRESS', label: 'Update Project Progress', icon: '📈' },
{ value: 'NOTIFY_ASSIGNEE', label: 'Notify Assignee', icon: '🔔' },
{ value: 'NOTIFY_TEAM_LEAD', label: 'Notify Team Lead', icon: '📢' },
{ value: 'ADD_NOTIFICATION', label: 'Add Notification', icon: '💬' },
{ value: 'LOG_ACTIVITY', label: 'Log Activity', icon: '📝' }];


const CONDITION_FIELDS = [
{ value: 'status', label: 'Status' },
{ value: 'priority', label: 'Priority' },
{ value: 'assigneeId', label: 'Assignee' },
{ value: 'teamId', label: 'Team' },
{ value: 'sprintId', label: 'Iteration' },
{ value: 'releaseId', label: 'Release' },
{ value: 'storyPoints', label: 'Story Points' },
{ value: 'dueDate', label: 'Due Date' },
{ value: 'type', label: 'Task Type' }];


const OPERATORS = [
{ value: 'EQUALS', label: 'equals' },
{ value: 'NOT_EQUALS', label: 'not equals' },
{ value: 'GREATER_THAN', label: 'greater than' },
{ value: 'LESS_THAN', label: 'less than' },
{ value: 'CONTAINS', label: 'contains' }];


export const AutomationRulesPage = ({ projectId }) => {
  const { automationRules, automationExecutions, createAutomationRule, toggleAutomationRule, deleteAutomationRule, executeAutomationRule, users, teams, sprints, releases, scenarios, deleteScenario } = useAppStore();

  const [showCreate, setShowCreate] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [expandedRule, setExpandedRule] = useState(null);
  const [showExecHistory, setShowExecHistory] = useState(null);
  const [previewScenario, setPreviewScenario] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const [ruleName, setRuleName] = useState('');
  const [ruleDesc, setRuleDesc] = useState('');
  const [ruleTrigger, setRuleTrigger] = useState('TASK_STATUS_CHANGED');
  const [ruleConditions, setRuleConditions] = useState([]);
  const [ruleActions, setRuleActions] = useState([]);

  const projectRules = automationRules.filter((r) => r.projectId === projectId);

  const resetForm = () => {
    setRuleName('');
    setRuleDesc('');
    setRuleTrigger('TASK_STATUS_CHANGED');
    setRuleConditions([]);
    setRuleActions([]);
    setShowCreate(false);
    setEditingRule(null);
  };

  const handleCreateRule = () => {
    if (!ruleName.trim()) return;
    createAutomationRule({
      projectId,
      name: ruleName,
      description: ruleDesc,
      trigger: ruleTrigger,
      conditions: ruleConditions,
      actions: ruleActions,
      enabled: true,
      executionCount: 0
    });
    resetForm();
  };

  const handleTestRule = (ruleId) => {
    executeAutomationRule(ruleId, 'TASK_CREATED', { type: 'task', id: 'test-001' }, 0, []);
  };

  const addCondition = () => {
    setRuleConditions([...ruleConditions, { field: 'status', operator: 'EQUALS', value: '' }]);
  };

  const updateCondition = (index, updates) => {
    setRuleConditions(ruleConditions.map((c, i) => i === index ? { ...c, ...updates } : c));
  };

  const removeCondition = (index) => {
    setRuleConditions(ruleConditions.filter((_, i) => i !== index));
  };

  const toggleAction = (action) => {
    setRuleActions(ruleActions.includes(action) ? ruleActions.filter((a) => a !== action) : [...ruleActions, action]);
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-5 animate-fade-in" }, /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-4 gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "card p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-2xl font-bold text-[#0d9488]" }, projectRules.length), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#9ca3af] uppercase tracking-wider" }, "Total Rules")
    ), /*#__PURE__*/
    React.createElement("div", { className: "card p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-2xl font-bold text-[#10b981]" }, projectRules.filter((r) => r.enabled).length), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#9ca3af] uppercase tracking-wider" }, "Active")
    ), /*#__PURE__*/
    React.createElement("div", { className: "card p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-2xl font-bold text-[#6366f1]" }, automationExecutions.filter((e) => e.ruleId && projectRules.some((r) => r.id === e.ruleId)).length), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#9ca3af] uppercase tracking-wider" }, "Executions")
    ), /*#__PURE__*/
    React.createElement("div", { className: "card p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-2xl font-bold text-[#f59e0b]" }, scenarios.filter((s) => s.projectId === projectId).length), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#9ca3af] uppercase tracking-wider" }, "Scenarios")
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "card p-4" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-sm font-bold text-[#1a1d23] flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Sparkles, { className: "w-4 h-4 text-[#f59e0b]" }), " Automation Studio"
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#9ca3af] mt-0.5" }, "Visual workflow automation — WHEN something happens, IF conditions match, THEN perform actions")
    ), /*#__PURE__*/
    React.createElement("button", { onClick: () => setShowCreate(true), className: "btn-primary btn-xs flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(Plus, { className: "w-3.5 h-3.5" }), " New Rule"
    )
    )
    ),


    (showCreate || editingRule) && /*#__PURE__*/
    React.createElement("div", { className: "card p-6 border-2 border-[#0d9488]/30 animate-slide-in" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-[#0d9488] mb-5 flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Zap, { className: "w-4 h-4" }), " ", editingRule ? 'Edit Rule' : 'Build New Rule'
    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-2 gap-3 mb-5" }, /*#__PURE__*/
    React.createElement("input", { type: "text", value: ruleName, onChange: (e) => setRuleName(e.target.value), placeholder: "Rule name...", className: "input text-xs" }), /*#__PURE__*/
    React.createElement("input", { type: "text", value: ruleDesc, onChange: (e) => setRuleDesc(e.target.value), placeholder: "Description (optional)...", className: "input text-xs" })
    ), /*#__PURE__*/


    React.createElement("div", { className: "space-y-4" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-start gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex flex-col items-center" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-xl bg-[#0d9488] text-white flex items-center justify-center text-xs font-bold shadow-lg shadow-[#0d9488]/30" }, "WHEN"), /*#__PURE__*/
    React.createElement("div", { className: "w-0.5 h-8 bg-[#0d9488]/20 mt-1" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex-1" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider mb-1.5 block" }, "Event Trigger"), /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-5 gap-2" },
    TRIGGER_OPTIONS.map((opt) => /*#__PURE__*/
    React.createElement("button", {
      key: opt.value,
      onClick: () => setRuleTrigger(opt.value),
      className: `flex flex-col items-center gap-1 p-2.5 rounded-xl border text-[10px] font-semibold transition-all ${
      ruleTrigger === opt.value ?
      'bg-[#0d9488]/10 border-[#0d9488]/50 text-[#0d9488] shadow-sm' :
      'bg-white border-[#e2e5ea] text-[#6b7280] hover:border-[#0d9488]/30 hover:bg-[#f8f9fb]'}` }, /*#__PURE__*/


    React.createElement("span", { className: "text-base" }, opt.icon), /*#__PURE__*/
    React.createElement("span", { className: "text-center leading-tight" }, opt.label)
    )
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-start gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex flex-col items-center" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-xl bg-[#f59e0b] text-white flex items-center justify-center text-xs font-bold shadow-lg shadow-[#f59e0b]/30" }, "IF"), /*#__PURE__*/
    React.createElement("div", { className: "w-0.5 h-8 bg-[#f59e0b]/20 mt-1" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex-1" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider" }, "Conditions"), /*#__PURE__*/
    React.createElement("button", { onClick: addCondition, className: "text-[10px] text-[#0d9488] font-semibold hover:underline" }, "+ Add Condition")
    ),
    ruleConditions.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-xl border border-dashed border-[#d1d5db] text-xs text-[#9ca3af] text-center" }, "No conditions — rule triggers on every event"

    ) : /*#__PURE__*/

    React.createElement("div", { className: "space-y-2" },
    ruleConditions.map((cond, i) => /*#__PURE__*/
    React.createElement("div", { key: i, className: "flex items-center gap-2 p-2 bg-[#fffbeb]/50 rounded-xl border border-[#f59e0b]/20" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[9px] font-bold text-[#f59e0b] w-6" }, "IF"), /*#__PURE__*/
    React.createElement("select", { value: cond.field, onChange: (e) => updateCondition(i, { field: e.target.value }), className: "input text-xs flex-1" },
    CONDITION_FIELDS.map((f) => /*#__PURE__*/
    React.createElement("option", { key: f.value, value: f.value }, f.label)
    )
    ), /*#__PURE__*/
    React.createElement("select", { value: cond.operator, onChange: (e) => updateCondition(i, { operator: e.target.value }), className: "input text-xs flex-1" },
    OPERATORS.map((o) => /*#__PURE__*/
    React.createElement("option", { key: o.value, value: o.value }, o.label)
    )
    ), /*#__PURE__*/
    React.createElement("input", { type: "text", value: cond.value, onChange: (e) => updateCondition(i, { value: e.target.value }), placeholder: "Value", className: "input text-xs flex-1" }), /*#__PURE__*/
    React.createElement("button", { onClick: () => removeCondition(i), className: "p-1 text-[#ef4444] hover:text-[#dc2626]" }, /*#__PURE__*/React.createElement(Trash2, { className: "w-3.5 h-3.5" }))
    )
    )
    )

    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-start gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex flex-col items-center" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-xl bg-[#6366f1] text-white flex items-center justify-center text-xs font-bold shadow-lg shadow-[#6366f1]/30" }, "THEN")
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex-1" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider mb-1.5 block" }, "Actions"), /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-3 gap-2" },
    ACTION_OPTIONS.map((opt) => /*#__PURE__*/
    React.createElement("label", {
      key: opt.value,
      className: `flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer text-xs font-medium transition-all ${
      ruleActions.includes(opt.value) ?
      'bg-[#6366f1]/10 border-[#6366f1]/40 text-[#6366f1]' :
      'bg-white border-[#e2e5ea] text-[#6b7280] hover:border-[#6366f1]/30'}` }, /*#__PURE__*/


    React.createElement("input", {
      type: "checkbox",
      checked: ruleActions.includes(opt.value),
      onChange: () => toggleAction(opt.value),
      className: "w-3.5 h-3.5 rounded border-[#d1d5db]" }
    ), /*#__PURE__*/
    React.createElement("span", null, opt.icon), /*#__PURE__*/
    React.createElement("span", null, opt.label)
    )
    )
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex gap-2 mt-5 pt-4 border-t border-[#f1f3f4]" }, /*#__PURE__*/
    React.createElement("button", { onClick: resetForm, className: "btn-secondary btn-xs" }, "Cancel"), /*#__PURE__*/
    React.createElement("button", { onClick: handleCreateRule, className: "btn-primary btn-xs", disabled: !ruleName.trim() },
    editingRule ? 'Update Rule' : 'Create Rule'
    )
    )
    ), /*#__PURE__*/



    React.createElement("div", { className: "card overflow-hidden" }, /*#__PURE__*/
    React.createElement("div", { className: "p-4 border-b border-[#f1f3f4]" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-[#1a1d23]" }, "Active Rules (", projectRules.length, ")")
    ), /*#__PURE__*/
    React.createElement("div", { className: "divide-y divide-[#f1f3f4]" },
    projectRules.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "p-8 text-center" }, /*#__PURE__*/
    React.createElement("div", { className: "w-14 h-14 rounded-2xl bg-[#f59e0b]/10 flex items-center justify-center mx-auto mb-3" }, /*#__PURE__*/
    React.createElement(Sparkles, { className: "w-7 h-7 text-[#f59e0b]" })
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs font-bold text-[#1a1d23]" }, "No automation rules yet"), /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-[#9ca3af] mt-1" }, "Create your first rule to automate workflow actions")
    ) :

    projectRules.map((rule) => {
      const ruleExecutions = automationExecutions.filter((e) => e.ruleId === rule.id);
      const successCount = ruleExecutions.filter((e) => e.success).length;
      const failCount = ruleExecutions.filter((e) => !e.success).length;
      const isExpanded = expandedRule === rule.id;
      const isExecHistoryOpen = showExecHistory === rule.id;

      return (/*#__PURE__*/
        React.createElement("div", { key: rule.id, className: `p-4 ${!rule.enabled ? 'opacity-60' : ''}` }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between gap-3" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-3 min-w-0 flex-1" }, /*#__PURE__*/
        React.createElement("button", { onClick: () => setExpandedRule(isExpanded ? null : rule.id), className: "text-[#9ca3af] hover:text-[#1a1d23]" },
        isExpanded ? /*#__PURE__*/React.createElement(ChevronDown, { className: "w-4 h-4" }) : /*#__PURE__*/React.createElement(ChevronRight, { className: "w-4 h-4" })
        ), /*#__PURE__*/
        React.createElement("div", { className: "w-8 h-8 rounded-lg bg-[#0d9488]/10 flex items-center justify-center" }, /*#__PURE__*/
        React.createElement(Zap, { className: "w-4 h-4 text-[#0d9488]" })
        ), /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("div", { className: "text-xs font-bold text-[#1a1d23]" }, rule.name), /*#__PURE__*/
        React.createElement("div", { className: "text-[10px] text-[#9ca3af]" },
        TRIGGER_OPTIONS.find((t) => t.value === rule.trigger)?.icon, ' ',
        TRIGGER_OPTIONS.find((t) => t.value === rule.trigger)?.label || rule.trigger,
        rule.description && ` · ${rule.description}`
        )
        )
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2 flex-shrink-0" }, /*#__PURE__*/
        React.createElement("div", { className: "text-[10px] text-[#9ca3af] text-right" }, /*#__PURE__*/
        React.createElement("div", null, rule.executionCount, " runs"), /*#__PURE__*/
        React.createElement("div", { className: "flex gap-1" }, /*#__PURE__*/
        React.createElement("span", { className: "text-[#10b981]" }, successCount, " ok"),
        failCount > 0 && /*#__PURE__*/React.createElement("span", { className: "text-[#ef4444]" }, failCount, " fail")
        )
        ),
        rule.lastExecutedAt && /*#__PURE__*/
        React.createElement("div", { className: "text-[9px] text-[#9ca3af]" }, /*#__PURE__*/
        React.createElement(Clock, { className: "w-3 h-3 inline mr-0.5" }),
        formatDate(rule.lastExecutedAt)
        ), /*#__PURE__*/

        React.createElement("button", { onClick: () => toggleAutomationRule(rule.id), className: `p-1 rounded ${rule.enabled ? 'text-[#10b981]' : 'text-[#9ca3af]'}` },
        rule.enabled ? /*#__PURE__*/React.createElement(ToggleRight, { className: "w-5 h-5" }) : /*#__PURE__*/React.createElement(ToggleLeft, { className: "w-5 h-5" })
        ), /*#__PURE__*/
        React.createElement("button", { onClick: () => handleTestRule(rule.id), className: "p-1 text-[#9ca3af] hover:text-[#6366f1]", title: "Test rule" }, /*#__PURE__*/
        React.createElement(Play, { className: "w-3.5 h-3.5" })
        ), /*#__PURE__*/
        React.createElement("button", { onClick: () => setShowExecHistory(showExecHistory ? null : rule.id), className: "p-1 text-[#9ca3af] hover:text-[#1a1d23]", title: "Execution history" }, /*#__PURE__*/
        React.createElement(Clock, { className: "w-3.5 h-3.5" })
        ), /*#__PURE__*/
        React.createElement("button", { onClick: () => setConfirmDelete({ type: 'rule', id: rule.id, name: rule.name }), className: "p-1 text-[#9ca3af] hover:text-[#ef4444]" }, /*#__PURE__*/
        React.createElement(Trash2, { className: "w-3.5 h-3.5" })
        )
        )
        ),


        isExpanded && /*#__PURE__*/
        React.createElement("div", { className: "mt-3 ml-11" }, /*#__PURE__*/
        React.createElement("div", { className: "p-3 rounded-xl bg-[#f8f9fb] border border-[#e2e5ea]" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2 text-[10px] font-bold mb-2" }, /*#__PURE__*/
        React.createElement("span", { className: "px-2 py-0.5 rounded-md bg-[#0d9488] text-white" }, "WHEN"), /*#__PURE__*/
        React.createElement("span", { className: "text-[#9ca3af]" }, TRIGGER_OPTIONS.find((t) => t.value === rule.trigger)?.label), /*#__PURE__*/
        React.createElement(ArrowRight, { className: "w-3 h-3 text-[#9ca3af]" }),
        rule.conditions.length > 0 && /*#__PURE__*/
        React.createElement(React.Fragment, null, /*#__PURE__*/
        React.createElement("span", { className: "px-2 py-0.5 rounded-md bg-[#f59e0b] text-white" }, "IF"), /*#__PURE__*/
        React.createElement("span", { className: "text-[#9ca3af]" }, rule.conditions.length, " condition(s)"), /*#__PURE__*/
        React.createElement(ArrowRight, { className: "w-3 h-3 text-[#9ca3af]" })
        ), /*#__PURE__*/

        React.createElement("span", { className: "px-2 py-0.5 rounded-md bg-[#6366f1] text-white" }, "THEN"), /*#__PURE__*/
        React.createElement("span", { className: "text-[#9ca3af]" }, rule.actions.length, " action(s)")
        ),
        rule.conditions.length > 0 && /*#__PURE__*/
        React.createElement("div", { className: "flex flex-wrap gap-1 mt-2" },
        rule.conditions.map((c, i) => /*#__PURE__*/
        React.createElement("span", { key: i, className: "px-2 py-0.5 rounded-lg bg-[#f59e0b]/10 text-[#f59e0b] text-[10px] font-medium" },
        c.field, " ", c.operator.toLowerCase(), " ", c.value || '(any)'
        )
        )
        ), /*#__PURE__*/

        React.createElement("div", { className: "flex flex-wrap gap-1 mt-2" },
        rule.actions.map((a) => /*#__PURE__*/
        React.createElement("span", { key: a, className: "px-2 py-0.5 rounded-lg bg-[#6366f1]/10 text-[#6366f1] text-[10px] font-medium" },
        ACTION_OPTIONS.find((opt) => opt.value === a)?.icon, " ", ACTION_OPTIONS.find((opt) => opt.value === a)?.label || a
        )
        )
        )
        )
        ),



        isExecHistoryOpen && /*#__PURE__*/
        React.createElement("div", { className: "mt-3 ml-11" }, /*#__PURE__*/
        React.createElement("div", { className: "text-[10px] font-bold text-[#9ca3af] mb-1" }, "Recent Executions:"),
        ruleExecutions.length === 0 ? /*#__PURE__*/
        React.createElement("p", { className: "text-[10px] text-[#9ca3af] italic" }, "No executions yet") : /*#__PURE__*/

        React.createElement("div", { className: "divide-y divide-[#f1f3f4] rounded-xl border border-[#e2e5ea] max-h-40 overflow-y-auto" },
        ruleExecutions.slice(0, 10).map((exec) => /*#__PURE__*/
        React.createElement("div", { key: exec.id, className: `px-3 py-1.5 text-[10px] flex items-center justify-between ${!exec.success ? 'bg-[#fef2f2]' : ''}` }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2" },
        exec.success ? /*#__PURE__*/React.createElement(CheckCircle, { className: "w-3 h-3 text-[#10b981]" }) : /*#__PURE__*/React.createElement(XCircle, { className: "w-3 h-3 text-[#ef4444]" }), /*#__PURE__*/
        React.createElement("span", { className: "text-[#6b7280]" }, exec.triggeredEntityType, ": ", exec.triggeredEntityId),
        exec.message && /*#__PURE__*/
        React.createElement("span", { className: "text-[9px] text-[#ef4444] font-medium truncate max-w-[200px]", title: exec.message }, "(",
        exec.message.substring(0, 50), "...)"
        )

        ), /*#__PURE__*/
        React.createElement("span", { className: "text-[#9ca3af]" }, formatDate(exec.executedAt))
        )
        )
        )

        )

        ));

    })

    )
    ),


    scenarios.filter((s) => s.projectId === projectId).length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "card overflow-hidden" }, /*#__PURE__*/
    React.createElement("div", { className: "p-4 border-b border-[#f1f3f4]" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-[#1a1d23] flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Layers, { className: "w-4 h-4 text-[#8b5cf6]" }), " Scenario Plans (", scenarios.filter((s) => s.projectId === projectId).length, ")"
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-[#9ca3af] mt-0.5" }, "Preview and apply planned changes")
    ), /*#__PURE__*/
    React.createElement("div", { className: "divide-y divide-[#f1f3f4]" },
    scenarios.filter((s) => s.projectId === projectId).map((scenario) => /*#__PURE__*/
    React.createElement("div", { key: scenario.id, className: "p-4 flex items-center justify-between gap-3 hover:bg-[#f8f9fb] transition-colors" }, /*#__PURE__*/
    React.createElement("div", { className: "min-w-0 flex-1" }, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-[#1a1d23]" }, scenario.name), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#9ca3af]" },
    scenario.changes.length, " change", scenario.changes.length !== 1 ? 's' : '', " · Created ", formatDate(scenario.createdAt)
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 flex-shrink-0" }, /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setPreviewScenario(scenario),
      className: "btn-secondary btn-xs flex items-center gap-1" }, /*#__PURE__*/

    React.createElement(Eye, { className: "w-3.5 h-3.5" }), " Preview"
    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setConfirmDelete({ type: 'scenario', id: scenario.id, name: scenario.name }),
      className: "p-1 text-[#9ca3af] hover:text-[#ef4444]" }, /*#__PURE__*/

    React.createElement(Trash2, { className: "w-3.5 h-3.5" })
    )
    )
    )
    )
    )
    ),



    previewScenario && /*#__PURE__*/
    React.createElement(ScenarioPreviewModal, {
      scenario: previewScenario,
      isOpen: true,
      onClose: () => setPreviewScenario(null) }
    ), /*#__PURE__*/


    React.createElement(ConfirmDialog, {
      isOpen: !!confirmDelete,
      onClose: () => setConfirmDelete(null),
      onConfirm: () => {
        if (confirmDelete) {
          if (confirmDelete.type === 'rule') {
            deleteAutomationRule(confirmDelete.id);
          } else {
            deleteScenario(confirmDelete.id);
          }
        }
        setConfirmDelete(null);
      },
      title: confirmDelete?.type === 'rule' ? 'Delete Automation Rule' : 'Delete Scenario',
      message: `Are you sure you want to delete "${confirmDelete?.name}"? This action cannot be undone.`,
      confirmLabel: "Delete",
      danger: true }
    )
    ));

};