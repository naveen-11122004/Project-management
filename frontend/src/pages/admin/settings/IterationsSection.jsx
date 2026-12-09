import React, { useState } from 'react';
import { toast } from 'sonner';
import { CalendarRange, ListTree, PlayCircle } from 'lucide-react';
import {
  useAdminSettingsStore } from

'../../../store/adminSettingsStore';
import { useAuthStore } from '../../../store/authStore';
import { FieldError, SectionFooter, SettingsCard, SettingRow, Toggle, useSectionDraft } from './sectionUi';







const RULES = [
{
  key: 'autoNumber',
  label: 'Auto-number iterations',
  description: 'New iterations get the next number from their parent PI automatically (PI 30 → 30.4).'
},
{
  key: 'requireGoal',
  label: 'Require an iteration goal',
  description: 'An iteration cannot start until a goal is provided.'
},
{
  key: 'preventOverlap',
  label: 'Prevent overlapping iterations',
  description: 'Only one active iteration at a time per project.'
},
{
  key: 'workingDaysOnly',
  label: 'Schedule on working days only',
  description: 'Iteration dates avoid non-working days defined in General settings.'
},
{
  key: 'autoCarryOver',
  label: 'Auto carry-over incomplete work',
  description: 'Unfinished items automatically move to the next iteration.'
},
{
  key: 'lockCompleted',
  label: 'Lock completed iterations',
  description: 'Finished iterations become read-only for everyone.'
}];


export const IterationsSection = () => {
  const currentUser = useAuthStore((s) => s.currentUser);
  const appendAudit = useAdminSettingsStore((s) => s.appendAudit);
  const { value, dirty, patch, cancel, save, reset } = useSectionDraft('iterations');

  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const handleSave = () => {
    const errs = {};
    const max = value.durationUnit === 'WEEKS' ? 52 : 365;
    if (!Number.isFinite(value.defaultDuration) || value.defaultDuration < 1)
    errs.duration = 'Duration must be at least 1.';else
    if (value.defaultDuration > max)
    errs.duration = `Duration must be ${max} or fewer for ${value.durationUnit.toLowerCase()}.`;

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
      section: 'iterations',
      category: 'SETTINGS',
      action: 'Updated Iteration settings',
      summary: `Default duration ${next.defaultDuration} ${next.durationUnit.toLowerCase()} · PI-based numbering (PI 30 → 30.4) · ${Object.values(next.rules).filter(Boolean).length} rules active`
    });
    setTimeout(() => {
      setSaving(false);
      toast.success('Iteration settings saved.');
    }, 200);
  };

  const durationPreview =
  value.durationUnit === 'WEEKS' ?
  `≈ ${Math.max(1, Math.round(value.defaultDuration * 7))} calendar days` :
  `≈ ${Math.max(1, Math.round(value.defaultDuration / 7))} week${Math.round(value.defaultDuration / 7) === 1 ? '' : 's'}`;

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-5" }, /*#__PURE__*/
    React.createElement(SettingsCard, {
      title: "Iteration Duration",
      description: "Default length applied when a new iteration is created.",
      icon: /*#__PURE__*/React.createElement(CalendarRange, { className: "w-4 h-4" }) }, /*#__PURE__*/

    React.createElement(SettingRow, { label: "Default Duration", description: "Adjust per iteration at creation time if needed." }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 w-full sm:w-auto" }, /*#__PURE__*/
    React.createElement("input", {
      type: "number",
      min: 1,
      className: `input text-sm w-24 ${errors.duration ? 'border-rose-400' : ''}`,
      value: value.defaultDuration,
      onChange: (e) => {
        patch({ defaultDuration: Math.floor(Number(e.target.value)) || 0 });
        setErrors((er) => ({ ...er, duration: undefined }));
      } }
    ), /*#__PURE__*/
    React.createElement("select", {
      className: "select text-sm w-32",
      value: value.durationUnit,
      "aria-label": "Duration unit",
      onChange: (e) => {
        patch({ durationUnit: e.target.value });
        setErrors((er) => ({ ...er, duration: undefined }));
      } }, /*#__PURE__*/

    React.createElement("option", { value: "DAYS" }, "Days"), /*#__PURE__*/
    React.createElement("option", { value: "WEEKS" }, "Weeks")
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] text-slate-400 font-medium whitespace-nowrap hidden sm:inline" },
    durationPreview
    )
    ), /*#__PURE__*/
    React.createElement(FieldError, null, errors.duration)
    )
    ), /*#__PURE__*/

    React.createElement(SettingsCard, {
      title: "PI-based Iteration Numbering",
      description: "Iterations are generated inside a PI and numbered from that PI — no manual name templates.",
      icon: /*#__PURE__*/React.createElement(ListTree, { className: "w-4 h-4" }) }, /*#__PURE__*/

    React.createElement("div", { className: "space-y-3" }, /*#__PURE__*/
    React.createElement("div", { className: "px-4 py-3 rounded-xl bg-[#f0fdfa] border border-[#ccfbf1]" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-[#0f766e] mb-2" }, "How numbers are generated"), /*#__PURE__*/
    React.createElement("ul", { className: "space-y-1.5 text-xs text-[#134e4a]" }, /*#__PURE__*/
    React.createElement("li", null, "Every iteration belongs to a ", /*#__PURE__*/
    React.createElement("span", { className: "font-bold" }, "PI"), " — the Create Iteration form requires selecting one (Project → PI → Iteration)."

    ), /*#__PURE__*/
    React.createElement("li", null, "The number restarts per PI and increments from the PI's own sequence:",
    ' ', /*#__PURE__*/
    React.createElement("span", { className: "font-mono font-bold" }, "PI 30 → 30.1, 30.2, 30.3"), ' ', "while ", /*#__PURE__*/
    React.createElement("span", { className: "font-mono font-bold" }, "PI 31 → 31.1, 31.2"), "."
    ), /*#__PURE__*/
    React.createElement("li", null, "Uniqueness is scoped per PI — the same iteration number may exist under different PIs (30.1 and 31.1 coexist). Numbers are never a global counter."


    )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "px-4 py-3 rounded-xl bg-slate-50 border border-slate-200" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1" }, "Iteration number"), /*#__PURE__*/
    React.createElement("div", { className: "text-sm font-semibold font-mono text-slate-800" }, "30.1 → 30.2 → 30.3 → 30.4"), /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] text-slate-500 mt-1" }, "Scoped to PI 30")
    ), /*#__PURE__*/
    React.createElement("div", { className: "px-4 py-3 rounded-xl bg-slate-50 border border-slate-200" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1" }, "Issue identifier"), /*#__PURE__*/
    React.createElement("div", { className: "text-sm font-semibold font-mono text-slate-800" }, '{KEY}', "30.4 → e.g. ECOMM30.4"), /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] text-slate-500 mt-1" }, "Derived from the PI-based number")
    )
    )
    )
    ), /*#__PURE__*/

    React.createElement(SettingsCard, {
      title: "Iteration Rules",
      description: "Organization-wide guardrails applied to iteration lifecycle events.",
      icon: /*#__PURE__*/React.createElement(PlayCircle, { className: "w-4 h-4" }) },

    RULES.map((rule) => /*#__PURE__*/
    React.createElement(SettingRow, { key: rule.key, label: rule.label, description: rule.description }, /*#__PURE__*/
    React.createElement(Toggle, {
      checked: value.rules[rule.key],
      onChange: (next) => patch({ rules: { ...value.rules, [rule.key]: next } }) }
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
        toast.success('Iteration settings reset to defaults.');
      } }
    )
    ));

};