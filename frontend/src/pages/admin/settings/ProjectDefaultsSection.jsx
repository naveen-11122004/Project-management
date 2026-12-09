import React, { useState } from 'react';
import { toast } from 'sonner';
import { FolderKanban, GitBranch, Sparkles } from 'lucide-react';
import { useAuthStore } from '../../../store/authStore';
import {
  ISSUE_TYPE_OPTIONS,
  PRIORITY_OPTIONS,
  TEMPLATE_OPTIONS,
  useAdminSettingsStore } from
'../../../store/adminSettingsStore';
import { FieldError, SectionFooter, SettingsCard, SettingRow, useSectionDraft } from './sectionUi';

export const ProjectDefaultsSection = () => {
  const currentUser = useAuthStore((s) => s.currentUser);
  const appendAudit = useAdminSettingsStore((s) => s.appendAudit);
  const priorities = useAdminSettingsStore((s) => s.settings.workItems.priorities);
  const { value, dirty, patch, cancel, save, reset } = useSectionDraft('projectDefaults');

  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const priorityOptions = (() => {
    const enabled = priorities.filter((p) => p.enabled).map((p) => p.key);
    return enabled.length > 0 ? enabled : PRIORITY_OPTIONS;
  })();

  const toggleIssueType = (type) => {
    const next = value.issueTypes.includes(type) ?
    value.issueTypes.filter((t) => t !== type) :
    [...value.issueTypes, type];
    patch({ issueTypes: next });
    setErrors((e) => ({ ...e, issueTypes: undefined }));
  };

  const handleSave = () => {
    const errs = {};
    if (!value.workflow.trim()) errs.workflow = 'Default workflow name is required.';else
    if (value.workflow.trim().length > 60) errs.workflow = 'Keep the workflow name under 60 characters.';
    if (value.issueTypes.length === 0) errs.issueTypes = 'Select at least one default issue type.';
    if (!priorityOptions.includes(value.defaultPriority)) errs.defaultPriority = 'Choose an enabled priority.';

    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      toast.error('Please fix the highlighted fields.');
      return;
    }

    setSaving(true);
    const next = save();
    appendAudit({
      adminId: currentUser?.id || 'admin',
      adminName: currentUser?.name || 'Administrator',
      section: 'projectDefaults',
      category: 'SETTINGS',
      action: 'Updated Project Defaults',
      summary: `${TEMPLATE_OPTIONS.find((t) => t.value === next.template)?.label || next.template} template · ${next.workflow} workflow · ${next.defaultPriority} priority · ${next.issueTypes.length} issue types`
    });
    setTimeout(() => {
      setSaving(false);
      toast.success('Project defaults saved — new projects will use them automatically.');
    }, 200);
  };

  const templateHint = TEMPLATE_OPTIONS.find((t) => t.value === value.template)?.hint;

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-5" }, /*#__PURE__*/
    React.createElement(SettingsCard, {
      title: "New Project Defaults",
      description: "Pre-filled in the Create Project dialog. Admins can still override any value per project.",
      icon: /*#__PURE__*/React.createElement(FolderKanban, { className: "w-4 h-4" }) }, /*#__PURE__*/

    React.createElement(SettingRow, {
      label: "Default Project Template",
      description: templateHint,
      htmlFor: "pd-template" }, /*#__PURE__*/

    React.createElement("div", { className: "w-full sm:w-72" }, /*#__PURE__*/
    React.createElement("select", {
      id: "pd-template",
      className: "select text-sm",
      value: value.template,
      onChange: (e) => patch({ template: e.target.value }) },

    TEMPLATE_OPTIONS.map((t) => /*#__PURE__*/
    React.createElement("option", { key: t.value, value: t.value },
    t.label
    )
    )
    )
    )
    ), /*#__PURE__*/

    React.createElement(SettingRow, {
      label: /*#__PURE__*/
      React.createElement("span", { className: "inline-flex items-center gap-1.5" }, /*#__PURE__*/
      React.createElement(GitBranch, { className: "w-3.5 h-3.5 text-slate-400" }), " Default Workflow"
      ),

      description: "Workflow applied to new projects; refine stages later in the Workflow Builder.",
      htmlFor: "pd-workflow" }, /*#__PURE__*/

    React.createElement("div", { className: "w-full sm:w-72" }, /*#__PURE__*/
    React.createElement("input", {
      id: "pd-workflow",
      type: "text",
      className: `input text-sm ${errors.workflow ? 'border-rose-400 focus:ring-rose-500' : ''}`,
      value: value.workflow,
      placeholder: "e.g. Standard Delivery",
      onChange: (e) => {
        patch({ workflow: e.target.value });
        setErrors((er) => ({ ...er, workflow: undefined }));
      } }
    ), /*#__PURE__*/
    React.createElement(FieldError, null, errors.workflow)
    )
    ), /*#__PURE__*/

    React.createElement(SettingRow, {
      label: "Default Priority",
      description: "Initial priority for work items created in new projects.",
      htmlFor: "pd-priority" }, /*#__PURE__*/

    React.createElement("div", { className: "w-full sm:w-72" }, /*#__PURE__*/
    React.createElement("select", {
      id: "pd-priority",
      className: `select text-sm ${errors.defaultPriority ? 'border-rose-400' : ''}`,
      value: value.defaultPriority,
      onChange: (e) => {
        patch({ defaultPriority: e.target.value });
        setErrors((er) => ({ ...er, defaultPriority: undefined }));
      } },

    priorityOptions.map((p) => {
      const def = priorities.find((pr) => pr.key === p);
      return (/*#__PURE__*/
        React.createElement("option", { key: p, value: p },
        def?.label || p
        ));

    })
    ), /*#__PURE__*/
    React.createElement(FieldError, null, errors.defaultPriority)
    )
    ), /*#__PURE__*/

    React.createElement(SettingRow, { label: "Default Issue Types", description: "Issue types enabled for new projects.", stacked: true }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" },
    ISSUE_TYPE_OPTIONS.map((t) => {
      const active = value.issueTypes.includes(t.value);
      return (/*#__PURE__*/
        React.createElement("button", {
          key: t.value,
          type: "button",
          onClick: () => toggleIssueType(t.value),
          className: `px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
          active ?
          'bg-[#0d9488] border-[#0d9488] text-white shadow-sm' :
          'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}` },


        t.label
        ));

    })
    ), /*#__PURE__*/
    React.createElement(FieldError, null, errors.issueTypes)
    )
    ), /*#__PURE__*/

    React.createElement(SettingsCard, {
      className: "bg-[#f0fdfa]/60 border-[#ccfbf1]",
      icon: /*#__PURE__*/React.createElement(Sparkles, { className: "w-4 h-4" }),
      title: "How these defaults are used",
      description: "The Create Project dialog shows a “Organization Defaults” summary and applies these values to every new project unless the admin opts out for that project." }, /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-4 gap-3" },
    [
    { label: 'Template', value: TEMPLATE_OPTIONS.find((t) => t.value === value.template)?.label || value.template },
    { label: 'Workflow', value: value.workflow || '—' },
    { label: 'Priority', value: priorities.find((p) => p.key === value.defaultPriority)?.label || value.defaultPriority },
    { label: 'Issue Types', value: `${value.issueTypes.length} selected` }].
    map((s) => /*#__PURE__*/
    React.createElement("div", { key: s.label, className: "px-3 py-2.5 rounded-xl bg-white border border-[#ccfbf1]" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-teal-600" }, s.label), /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-semibold text-slate-800 mt-0.5 truncate", title: s.value }, s.value)
    )
    )
    )
    ), /*#__PURE__*/

    React.createElement(SectionFooter, {
      dirty: dirty,
      saving: saving,
      onSave: handleSave,
      onCancel: () => {
        cancel();
        setErrors({});
      },
      onReset: () => {
        reset();
        setErrors({});
        toast.success('Project defaults reset.');
      } }
    )
    ));

};