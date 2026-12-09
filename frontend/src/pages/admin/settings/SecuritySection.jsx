import React, { useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Clock, KeyRound, Lock, ScrollText, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '../../../store/authStore';
import { useAdminSettingsStore } from '../../../store/adminSettingsStore';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog';
import { FieldError, SectionFooter, SettingsCard, SettingRow, Toggle, useSectionDraft } from './sectionUi';

const RETENTION_OPTIONS = [
{ value: 30, label: '30 days' },
{ value: 90, label: '90 days' },
{ value: 180, label: '180 days' },
{ value: 365, label: '365 days' }];


const FIELD_LABELS = {
  sessionTimeoutMinutes: 'Session timeout',
  'loginPolicy.minPasswordLength': 'Minimum password length',
  'loginPolicy.maxFailedAttempts': 'Max failed login attempts',
  'loginPolicy.lockoutMinutes': 'Account lockout duration',
  'loginPolicy.requireMfaForAdmins': 'MFA required for admins',
  'loginPolicy.allowPasswordLogin': 'Password sign-in',
  'permissionPolicy.allowMemberProjectCreation': 'Members can create projects',
  'permissionPolicy.allowTlMemberManagement': 'Team Leaders can manage members',
  'permissionPolicy.restrictProfileEdits': 'Restrict profile edits',
  'permissionPolicy.allowExternalSharing': 'External sharing',
  auditRetentionDays: 'Audit retention'
};

const diffPaths = (before, after) => {
  const out = [];
  const push = (path, a, b) => {
    if (JSON.stringify(a) !== JSON.stringify(b)) out.push(path);
  };
  push('sessionTimeoutMinutes', before.sessionTimeoutMinutes, after.sessionTimeoutMinutes);
  push('auditRetentionDays', before.auditRetentionDays, after.auditRetentionDays);
  Object.keys(before.loginPolicy).forEach((k) =>
  push(`loginPolicy.${k}`, before.loginPolicy[k], after.loginPolicy[k])
  );
  Object.keys(before.permissionPolicy).forEach((k) =>
  push(`permissionPolicy.${k}`, before.permissionPolicy[k], after.permissionPolicy[k])
  );
  return out;
};

export const SecuritySection = () => {
  const currentUser = useAuthStore((s) => s.currentUser);
  const appendAudit = useAdminSettingsStore((s) => s.appendAudit);
  const { value, dirty, patch, cancel, save, reset } = useSectionDraft('security');

  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [pendingSummary, setPendingSummary] = useState('');

  const setLogin = (patchInner) =>
  patch({ loginPolicy: { ...value.loginPolicy, ...patchInner } });

  const setPermission = (patchInner) =>
  patch({ permissionPolicy: { ...value.permissionPolicy, ...patchInner } });

  const validate = () => {
    const errs = {};
    if (value.sessionTimeoutMinutes < 5 || value.sessionTimeoutMinutes > 1440)
    errs.session = 'Session timeout must be between 5 and 1440 minutes (24 hours).';
    if (value.loginPolicy.minPasswordLength < 8 || value.loginPolicy.minPasswordLength > 64)
    errs.password = 'Minimum password length must be between 8 and 64.';
    if (value.loginPolicy.maxFailedAttempts < 3 || value.loginPolicy.maxFailedAttempts > 10)
    errs.attempts = 'Failed attempts must be between 3 and 10.';
    if (value.loginPolicy.lockoutMinutes < 1 || value.loginPolicy.lockoutMinutes > 120)
    errs.lockout = 'Lockout duration must be between 1 and 120 minutes.';
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      toast.error('Please fix the highlighted fields.');
      return false;
    }
    return true;
  };

  const commit = () => {
    const before = useAdminSettingsStore.getState().settings.security;
    const next = save();
    const changed = diffPaths(before, next);

    if (changed.length > 0) {
      const permissionChanged = changed.some((p) => p.startsWith('permissionPolicy.'));
      appendAudit({
        adminId: currentUser?.id || 'admin',
        adminName: currentUser?.name || 'Administrator',
        section: 'security',
        category: 'SECURITY',
        action: 'Updated Security settings',
        summary: changed.map((p) => FIELD_LABELS[p] || p).join(', ')
      });
      if (permissionChanged) {
        appendAudit({
          adminId: currentUser?.id || 'admin',
          adminName: currentUser?.name || 'Administrator',
          section: 'security',
          category: 'PERMISSION',
          action: 'Changed Permission Policy',
          summary: changed.
          filter((p) => p.startsWith('permissionPolicy.')).
          map((p) => FIELD_LABELS[p] || p).
          join(', ')
        });
      }
    }

    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      toast.success('Security settings saved and enforced for this organization.');
    }, 250);
  };

  const handleSave = () => {
    if (!validate()) return;
    const before = useAdminSettingsStore.getState().settings.security;
    const changed = diffPaths(before, value);
    if (changed.length === 0) return;
    setPendingSummary(changed.map((p) => FIELD_LABELS[p] || p).join(', '));
    setConfirmOpen(true);
  };

  const sessionHours = (value.sessionTimeoutMinutes / 60).toFixed(value.sessionTimeoutMinutes % 60 === 0 ? 0 : 1);

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200" }, /*#__PURE__*/
    React.createElement(ShieldAlert, { className: "w-4 h-4 text-amber-600 shrink-0 mt-0.5" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-amber-800 leading-relaxed" }, "Security and permission changes are sensitive — you will be asked to confirm before they are applied. Role capabilities themselves stay in ", /*#__PURE__*/

    React.createElement("span", { className: "font-semibold" }, "Roles & Permissions"), "; this page owns organization-wide guardrails."

    )
    ), /*#__PURE__*/

    React.createElement(SettingsCard, {
      title: "Session Timeout",
      description: "Sign users out after a period of inactivity.",
      icon: /*#__PURE__*/React.createElement(Clock, { className: "w-4 h-4" }) }, /*#__PURE__*/

    React.createElement(SettingRow, {
      label: "Idle session timeout",
      description: "Minutes before an inactive session expires. Users must sign in again.",
      htmlFor: "sec-timeout" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2 w-full sm:w-auto" }, /*#__PURE__*/
    React.createElement("input", {
      id: "sec-timeout",
      type: "number",
      min: 5,
      max: 1440,
      className: `input text-sm w-28 ${errors.session ? 'border-rose-400' : ''}`,
      value: value.sessionTimeoutMinutes,
      onChange: (e) => {
        patch({ sessionTimeoutMinutes: Math.floor(Number(e.target.value)) || 0 });
        setErrors((er) => ({ ...er, session: undefined }));
      } }
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs text-slate-500 font-medium whitespace-nowrap" }, "minutes (", sessionHours, "h)")
    ), /*#__PURE__*/
    React.createElement(FieldError, null, errors.session)
    )
    ), /*#__PURE__*/

    React.createElement(SettingsCard, {
      title: "Login Policy",
      description: "Password rules and account lockout behaviour for non-SSO sign-ins.",
      icon: /*#__PURE__*/React.createElement(KeyRound, { className: "w-4 h-4" }) }, /*#__PURE__*/

    React.createElement(SettingRow, { label: "Minimum password length", htmlFor: "sec-pwlen" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 w-full sm:w-auto" }, /*#__PURE__*/
    React.createElement("input", {
      id: "sec-pwlen",
      type: "number",
      min: 8,
      max: 64,
      className: `input text-sm w-24 ${errors.password ? 'border-rose-400' : ''}`,
      value: value.loginPolicy.minPasswordLength,
      onChange: (e) => {
        setLogin({ minPasswordLength: Math.floor(Number(e.target.value)) || 0 });
        setErrors((er) => ({ ...er, password: undefined }));
      } }
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs text-slate-500" }, "chars")
    ), /*#__PURE__*/
    React.createElement(FieldError, null, errors.password)
    ), /*#__PURE__*/

    React.createElement(SettingRow, { label: "Max failed attempts", description: "Consecutive failures before the account locks.", htmlFor: "sec-attempts" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 w-full sm:w-auto" }, /*#__PURE__*/
    React.createElement("input", {
      id: "sec-attempts",
      type: "number",
      min: 3,
      max: 10,
      className: `input text-sm w-24 ${errors.attempts ? 'border-rose-400' : ''}`,
      value: value.loginPolicy.maxFailedAttempts,
      onChange: (e) => {
        setLogin({ maxFailedAttempts: Math.floor(Number(e.target.value)) || 0 });
        setErrors((er) => ({ ...er, attempts: undefined }));
      } }
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs text-slate-500" }, "times")
    ), /*#__PURE__*/
    React.createElement(FieldError, null, errors.attempts)
    ), /*#__PURE__*/

    React.createElement(SettingRow, { label: "Account lockout duration", htmlFor: "sec-lockout" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 w-full sm:w-auto" }, /*#__PURE__*/
    React.createElement("input", {
      id: "sec-lockout",
      type: "number",
      min: 1,
      max: 120,
      className: `input text-sm w-24 ${errors.lockout ? 'border-rose-400' : ''}`,
      value: value.loginPolicy.lockoutMinutes,
      onChange: (e) => {
        setLogin({ lockoutMinutes: Math.floor(Number(e.target.value)) || 0 });
        setErrors((er) => ({ ...er, lockout: undefined }));
      } }
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs text-slate-500" }, "minutes")
    ), /*#__PURE__*/
    React.createElement(FieldError, null, errors.lockout)
    ), /*#__PURE__*/

    React.createElement(SettingRow, {
      label: "Require MFA for administrators",
      description: "Admins must complete a second verification factor at sign-in." }, /*#__PURE__*/

    React.createElement(Toggle, {
      checked: value.loginPolicy.requireMfaForAdmins,
      onChange: (next) => setLogin({ requireMfaForAdmins: next }) }
    )
    ), /*#__PURE__*/

    React.createElement(SettingRow, {
      label: "Allow password sign-in",
      description: "Fallback password login alongside enterprise SSO. SSO enforcement lives in Settings → Enterprise SSO and Microsoft Entra sign-in is unchanged." }, /*#__PURE__*/

    React.createElement(Toggle, {
      checked: value.loginPolicy.allowPasswordLogin,
      onChange: (next) => setLogin({ allowPasswordLogin: next }) }
    )
    ),

    !value.loginPolicy.allowPasswordLogin && /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200" }, /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-4 h-4 text-rose-600 shrink-0 mt-0.5" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-rose-700 leading-relaxed" }, "Password sign-in is disabled. Users without a configured SSO provider will not be able to sign in."

    )
    )

    ), /*#__PURE__*/

    React.createElement(SettingsCard, {
      title: "Permission Policy",
      description: "Organization-wide guardrails layered on top of the role matrix.",
      icon: /*#__PURE__*/React.createElement(ShieldCheck, { className: "w-4 h-4" }) }, /*#__PURE__*/

    React.createElement(SettingRow, {
      label: "Allow members to create projects",
      description: "When off, only Admins and Project Managers can create projects." }, /*#__PURE__*/

    React.createElement(Toggle, {
      checked: value.permissionPolicy.allowMemberProjectCreation,
      onChange: (next) => setPermission({ allowMemberProjectCreation: next }) }
    )
    ), /*#__PURE__*/

    React.createElement(SettingRow, {
      label: "Allow Team Leaders to manage project members",
      description: "Team Leaders can add/remove members on projects they lead." }, /*#__PURE__*/

    React.createElement(Toggle, {
      checked: value.permissionPolicy.allowTlMemberManagement,
      onChange: (next) => setPermission({ allowTlMemberManagement: next }) }
    )
    ), /*#__PURE__*/

    React.createElement(SettingRow, {
      label: "Restrict profile edits",
      description: "Only Admins can change user profile details." }, /*#__PURE__*/

    React.createElement(Toggle, {
      checked: value.permissionPolicy.restrictProfileEdits,
      onChange: (next) => setPermission({ restrictProfileEdits: next }) }
    )
    ), /*#__PURE__*/

    React.createElement(SettingRow, {
      label: "Allow external sharing",
      description: "Permit share links to people outside the organization." }, /*#__PURE__*/

    React.createElement(Toggle, {
      checked: value.permissionPolicy.allowExternalSharing,
      onChange: (next) => setPermission({ allowExternalSharing: next }) }
    )
    ),

    value.permissionPolicy.allowMemberProjectCreation && /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200" }, /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-4 h-4 text-amber-600 shrink-0 mt-0.5" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-amber-800 leading-relaxed" }, "Any member of the organization will be able to create projects."

    )
    ),

    value.permissionPolicy.allowExternalSharing && /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200" }, /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-4 h-4 text-amber-600 shrink-0 mt-0.5" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-amber-800 leading-relaxed" }, "External share links bypass organization boundaries — enable only when required."

    )
    )

    ), /*#__PURE__*/

    React.createElement(SettingsCard, {
      title: "Audit Retention",
      description: "How long audit records are kept before automatic cleanup.",
      icon: /*#__PURE__*/React.createElement(ScrollText, { className: "w-4 h-4" }) }, /*#__PURE__*/

    React.createElement(SettingRow, { label: "Retention period", description: "Applies to user activity, permission and project change logs.", htmlFor: "sec-retention" }, /*#__PURE__*/
    React.createElement("div", { className: "w-full sm:w-56" }, /*#__PURE__*/
    React.createElement("select", {
      id: "sec-retention",
      className: "select text-sm",
      value: value.auditRetentionDays,
      onChange: (e) => patch({ auditRetentionDays: Number(e.target.value) }) },

    RETENTION_OPTIONS.map((o) => /*#__PURE__*/
    React.createElement("option", { key: o.value, value: o.value },
    o.label
    )
    )
    )
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 text-[11px] text-slate-400" }, /*#__PURE__*/
    React.createElement(Lock, { className: "w-3 h-3" }), " Audit records are stored in this browser for the frontend-only build."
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
      onReset: () => setResetOpen(true),
      saveLabel: "Save Security Changes" }
    ), /*#__PURE__*/

    React.createElement(ConfirmDialog, {
      isOpen: confirmOpen,
      onClose: () => setConfirmOpen(false),
      onConfirm: () => {
        setConfirmOpen(false);
        commit();
      },
      title: "Apply security changes?",
      message: `The following will be applied organization-wide: ${pendingSummary}. These settings affect sign-in and permissions for every user.`,
      confirmLabel: "Apply Changes" }
    ), /*#__PURE__*/

    React.createElement(ConfirmDialog, {
      isOpen: resetOpen,
      onClose: () => setResetOpen(false),
      onConfirm: () => {
        reset();
        setErrors({});
        setResetOpen(false);
        toast.success('Security settings reset to defaults.');
      },
      title: "Reset security settings to default?",
      message: "Session timeout, login policy, permission policy and audit retention will return to factory defaults.",
      confirmLabel: "Reset Security",
      danger: true }
    )
    ));

};