import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { User, Shield, Key, Save, Lock, Edit3, X, Eye, EyeOff, ShieldCheck, KeyRound, Globe, CheckCircle2, Sparkles, HardDrive, LogOut } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { useSSOStore } from '../../store/ssoStore';
import { useOrganizationBranding } from '../../store/adminSettingsStore';
import { RoleBadge } from '../../components/common/Badges';
import { Avatar } from '../../components/common/Avatar';
import { SSOSettingsTab } from './settings/SSOSettingsTab';
import { StorageSettingsTab } from './settings/StorageSettingsTab';
import { toast } from 'sonner';

export const SettingsPage = () => {
  const { currentUser, updateCurrentUser } = useAuthStore();
  const { updateUser } = useAppStore();
  const branding = useOrganizationBranding();

  if (!currentUser) return null;

  const isAdmin = currentUser.role === 'ADMIN';

  const [isEditing, setIsEditing] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const [form, setForm] = useState({
    name: currentUser.name,
    email: currentUser.email,
    employeeId: currentUser.employeeId,
    jobTitle: currentUser.jobTitle || ''
  });

  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setForm({
      name: currentUser.name,
      email: currentUser.email,
      employeeId: currentUser.employeeId,
      jobTitle: currentUser.jobTitle || ''
    });
  }, [currentUser]);

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!isAdmin) return;

    setIsSaving(true);
    setTimeout(() => {
      const updates = {
        name: form.name,
        email: form.email,
        employeeId: form.employeeId,
        jobTitle: form.jobTitle
      };

      updateCurrentUser(updates);
      updateUser(currentUser.id, updates);

      setIsSaving(false);
      setIsEditing(false);
      toast.success('Admin profile updated successfully!');
    }, 400);
  };

  const handleCancelEdit = () => {
    setForm({
      name: currentUser.name,
      email: currentUser.email,
      employeeId: currentUser.employeeId,
      jobTitle: currentUser.jobTitle || ''
    });
    setIsEditing(false);
  };

  const [activeTab, setActiveTab] = useState('PROFILE');
  const authProvider = currentUser.authProvider || 'PASSWORD';

  const handleLinkProvider = (provider) => {
    updateCurrentUser({ authProvider: provider });
    updateUser(currentUser.id, { authProvider: provider });
    toast.success(`Identity linked to ${provider} SSO successfully!`);
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-6 animate-fade-in w-full" }, /*#__PURE__*/
    React.createElement("div", { className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h1", { className: "page-title" }, "Account & Security Settings"), /*#__PURE__*/
    React.createElement("p", { className: "page-subtitle" },
    isAdmin ?
    'Manage administrator profile, enterprise SSO federation, and authentication policies' :
    'View your profile details, linked corporate identities, and security settings'
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center p-1 bg-slate-100 rounded-2xl border border-slate-200/80 self-start" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setActiveTab('PROFILE'),
      className: `px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
      activeTab === 'PROFILE' ?
      'bg-white text-slate-900 shadow-xs' :
      'text-slate-600 hover:text-slate-900'}` },

    "Profile"

    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => setActiveTab('SSO'),
      className: `px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
      activeTab === 'SSO' ?
      'bg-white text-slate-900 shadow-xs' :
      'text-slate-600 hover:text-slate-900'}` }, /*#__PURE__*/


    React.createElement(ShieldCheck, { className: "w-3.5 h-3.5 text-blue-600" }), /*#__PURE__*/
    React.createElement("span", null, "Enterprise SSO")
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => setActiveTab('CONNECTED'),
      className: `px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
      activeTab === 'CONNECTED' ?
      'bg-white text-slate-900 shadow-xs' :
      'text-slate-600 hover:text-slate-900'}` }, /*#__PURE__*/


    React.createElement(KeyRound, { className: "w-3.5 h-3.5 text-indigo-600" }), /*#__PURE__*/
    React.createElement("span", null, "Connected Auth")
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => setActiveTab('STORAGE'),
      className: `px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
      activeTab === 'STORAGE' ?
      'bg-white text-slate-900 shadow-xs' :
      'text-slate-600 hover:text-slate-900'}` }, /*#__PURE__*/


    React.createElement(HardDrive, { className: "w-3.5 h-3.5 text-blue-600" }), /*#__PURE__*/
    React.createElement("span", null, "Storage & Quotas")
    )
    )
    ),

    activeTab === 'PROFILE' && /*#__PURE__*/
    React.createElement("div", { className: "card p-6 space-y-6" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-4 pb-6 border-b border-slate-100 flex-wrap justify-between" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-4" }, /*#__PURE__*/
    React.createElement(Avatar, { name: currentUser.name, color: currentUser.avatarColor, size: "xl" }), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-xl font-bold text-slate-900" }, currentUser.name), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500" },
    currentUser.email, " · ", currentUser.employeeId
    ), /*#__PURE__*/
    React.createElement("div", { className: "mt-2 flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(RoleBadge, { role: currentUser.role }), /*#__PURE__*/
    React.createElement("span", { className: "px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-[10px] font-bold text-blue-700" }, "Auth: ",
    authProvider
    )
    )
    )
    ),

    React.createElement("div", { className: "flex items-center gap-2" },
      isAdmin ? (
        !isEditing ? /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          className: "btn-primary btn-sm shadow-sm",
          onClick: () => setIsEditing(true) }, /*#__PURE__*/

        React.createElement(Edit3, { className: "w-4 h-4" }), " Edit Profile"
        ) : /*#__PURE__*/

        React.createElement("button", {
          type: "button",
          className: "btn-secondary btn-sm",
          onClick: handleCancelEdit }, /*#__PURE__*/

        React.createElement(X, { className: "w-4 h-4" }), " Cancel"
        )
      ) : /*#__PURE__*/
      React.createElement("div", { className: "px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-500 flex items-center gap-1.5" }, /*#__PURE__*/
      React.createElement(Lock, { className: "w-3.5 h-3.5 text-slate-400" }), /*#__PURE__*/
      React.createElement("span", null, "Handled by System Admin")
      ),

      React.createElement("button", {
        type: "button",
        className: "btn-secondary btn-sm text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200 cursor-pointer",
        onClick: () => setShowLogoutModal(true),
        title: "Log out of current account" }, /*#__PURE__*/
      React.createElement(LogOut, { className: "w-4 h-4 text-rose-600" }),
      React.createElement("span", null, "Log Out")
      )
    )

    ),


    !isAdmin && /*#__PURE__*/
    React.createElement("div", { className: "p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Lock, { className: "w-4 h-4 text-slate-400 flex-shrink-0" }), /*#__PURE__*/
    React.createElement("span", null, "Profile information is handled by the System Administrator.")
    ), /*#__PURE__*/



    React.createElement("form", { onSubmit: handleSaveProfile, className: "space-y-5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-sm font-bold text-slate-800 uppercase tracking-wider font-display" }, "Profile Details"

    ),
    isAdmin && isEditing && /*#__PURE__*/
    React.createElement("span", { className: "text-xs text-brand-600 font-semibold flex items-center gap-1" }, /*#__PURE__*/
    React.createElement(Edit3, { className: "w-3 h-3" }), " Editing Mode Active"
    )

    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Full Name"), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: form.name,
      onChange: (e) => setForm({ ...form, name: e.target.value }),
      readOnly: !isAdmin || !isEditing,
      className: `input ${!isAdmin || !isEditing ? 'bg-slate-50 cursor-not-allowed' : ''}`,
      required: true }
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Email Address"), /*#__PURE__*/
    React.createElement("input", {
      type: "email",
      value: form.email,
      onChange: (e) => setForm({ ...form, email: e.target.value }),
      readOnly: !isAdmin || !isEditing,
      className: `input ${!isAdmin || !isEditing ? 'bg-slate-50 cursor-not-allowed' : ''}`,
      required: true }
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Employee ID"), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: form.employeeId,
      onChange: (e) => setForm({ ...form, employeeId: e.target.value }),
      readOnly: !isAdmin || !isEditing,
      className: `input ${!isAdmin || !isEditing ? 'bg-slate-50 cursor-not-allowed' : ''}`,
      required: true }
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Job Title"), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: form.jobTitle,
      onChange: (e) => setForm({ ...form, jobTitle: e.target.value }),
      readOnly: !isAdmin || !isEditing,
      placeholder: "e.g. System Administrator",
      className: `input ${!isAdmin || !isEditing ? 'bg-slate-50 cursor-not-allowed' : ''}` }
    )
    )
    ),

    isAdmin && isEditing && /*#__PURE__*/
    React.createElement("div", { className: "flex justify-end gap-3 pt-2" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "btn-secondary",
      onClick: handleCancelEdit },
    "Cancel"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "submit",
      className: "btn-primary shadow-sm",
      disabled: isSaving },

    isSaving ? /*#__PURE__*/
    React.createElement("div", { className: "w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" }) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(Save, { className: "w-4 h-4" }), "Save Profile Changes"

    )

    )
    )

    ), /*#__PURE__*/

    React.createElement("div", { className: "pt-4 border-t border-slate-100 space-y-4" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-sm font-bold text-slate-800 uppercase tracking-wider font-display" }, "Security & Session"

    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3 flex-wrap" }, /*#__PURE__*/
    React.createElement("button", {
      className: "btn-secondary btn-sm",
      onClick: () => setShowPasswordModal(true) }, /*#__PURE__*/

    React.createElement(Key, { className: "w-4 h-4 text-brand-600" }), " Change Password"
    )
    )
    )
    ),



    activeTab === 'SSO' && /*#__PURE__*/React.createElement(SSOSettingsTab, null),


    activeTab === 'CONNECTED' && /*#__PURE__*/
    React.createElement("div", { className: "card p-6 space-y-6" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-slate-900 font-display" }, "Connected Single Sign-On (SSO) Accounts"

    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mt-1" }, "Link your corporate identity providers to sign in with 1-click using Google SSO, Microsoft Entra ID, or Okta SAML."

    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "space-y-3" }, /*#__PURE__*/

    React.createElement("div", { className: "p-4 rounded-2xl border border-slate-200 flex items-center justify-between flex-wrap gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center flex-shrink-0" }, /*#__PURE__*/
    React.createElement("svg", { className: "w-5 h-5", viewBox: "0 0 24 24" }, /*#__PURE__*/
    React.createElement("path", { fill: "#4285F4", d: "M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" }), /*#__PURE__*/
    React.createElement("path", { fill: "#34A853", d: "M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" }), /*#__PURE__*/
    React.createElement("path", { fill: "#FBBC05", d: "M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" }), /*#__PURE__*/
    React.createElement("path", { fill: "#EA4335", d: "M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" })
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-slate-900" }, "Google SSO"), /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] text-slate-500" },
    authProvider === 'GOOGLE' ?
    `Connected via OIDC (${currentUser.email})` :
    'Not currently set as primary sign-in provider'
    )
    )
    ),

    authProvider === 'GOOGLE' ? /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200" }, /*#__PURE__*/
    React.createElement(CheckCircle2, { className: "w-3.5 h-3.5" }), " Primary SSO"
    ) : /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => handleLinkProvider('GOOGLE'),
      className: "btn-secondary btn-sm" },
    "Link Google SSO"

    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "p-4 rounded-2xl border border-slate-200 flex items-center justify-between flex-wrap gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-xl bg-[#0078d4]/10 border border-[#0078d4]/20 flex items-center justify-center flex-shrink-0" }, /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-2 gap-0.5 w-4 h-4" }, /*#__PURE__*/
    React.createElement("span", { className: "bg-[#f25022] rounded-[0.5px]" }), /*#__PURE__*/
    React.createElement("span", { className: "bg-[#7fba00] rounded-[0.5px]" }), /*#__PURE__*/
    React.createElement("span", { className: "bg-[#00a4ef] rounded-[0.5px]" }), /*#__PURE__*/
    React.createElement("span", { className: "bg-[#ffb900] rounded-[0.5px]" })
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-slate-900" }, "Microsoft Entra ID (Azure AD)"), /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] text-slate-500" },
    authProvider === 'MICROSOFT' ?
    `Connected via Microsoft 365 Tenant (${currentUser.email})` :
    'Sign in using corporate Microsoft 365 account'
    )
    )
    ),

    authProvider === 'MICROSOFT' ? /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200" }, /*#__PURE__*/
    React.createElement(CheckCircle2, { className: "w-3.5 h-3.5" }), " Primary SSO"
    ) : /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => handleLinkProvider('MICROSOFT'),
      className: "btn-secondary btn-sm" },
    "Link Microsoft SSO"

    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "p-4 rounded-2xl border border-slate-200 flex items-center justify-between flex-wrap gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-xl bg-[#00297a]/10 border border-[#00297a]/20 flex items-center justify-center flex-shrink-0 text-[#00297a]" }, /*#__PURE__*/
    React.createElement(ShieldCheck, { className: "w-5 h-5" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-slate-900" }, "Okta Enterprise SAML 2.0"), /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] text-slate-500" },
    authProvider === 'OKTA' || authProvider === 'SAML' ?
    `Federated with ${branding.name} Identity Provider` :
    'Corporate assertion via SAML 2.0'
    )
    )
    ),

    authProvider === 'OKTA' || authProvider === 'SAML' ? /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200" }, /*#__PURE__*/
    React.createElement(CheckCircle2, { className: "w-3.5 h-3.5" }), " Primary SSO"
    ) : /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => handleLinkProvider('OKTA'),
      className: "btn-secondary btn-sm" },
    "Link Okta SSO"

    )

    )
    )
    ),



    activeTab === 'STORAGE' && /*#__PURE__*/
    React.createElement(StorageSettingsTab, null),



    showPasswordModal && /*#__PURE__*/
    React.createElement(ChangePasswordModal, { onClose: () => setShowPasswordModal(false) }),

    showLogoutModal && /*#__PURE__*/
    React.createElement(LogoutConfirmModal, {
      isOpen: showLogoutModal,
      onClose: () => setShowLogoutModal(false)
    })

    ));

};

/* ---------- Change Password Modal ---------- */

const ChangePasswordModal = ({ onClose }) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const validate = () => {
    const errs = {};
    if (!currentPassword) errs.currentPassword = 'Current password is required';
    if (!newPassword) errs.newPassword = 'New password is required';else
    if (newPassword.length < 8) errs.newPassword = 'Password must be at least 8 characters';else
    if (!/[A-Z]/.test(newPassword)) errs.newPassword = 'Must include an uppercase letter';else
    if (!/[a-z]/.test(newPassword)) errs.newPassword = 'Must include a lowercase letter';else
    if (!/[0-9]/.test(newPassword)) errs.newPassword = 'Must include a number';
    if (!confirmPassword) errs.confirmPassword = 'Please confirm your password';else
    if (newPassword !== confirmPassword) errs.confirmPassword = 'Passwords do not match';
    if (currentPassword && newPassword && currentPassword === newPassword) errs.newPassword = 'New password must differ from current';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    await new Promise((r) => setTimeout(r, 600));
    setLoading(false);
    toast.success('Password updated successfully');
    onClose();
  };

  const passwordStrength = (pw) => {
    if (!pw) return { label: '', color: '#e0e2ec', width: '0%' };
    let score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    if (score <= 2) return { label: 'Weak', color: '#ea4335', width: '33%' };
    if (score <= 3) return { label: 'Fair', color: '#fbbc04', width: '66%' };
    return { label: 'Strong', color: '#34a853', width: '100%' };
  };

  const strength = passwordStrength(newPassword);

  return createPortal(
    React.createElement("div", { className: "fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "w-full max-w-md bg-white rounded-2xl shadow-modal animate-scale-in" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between px-6 py-4 border-b border-slate-100" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-lg font-bold text-slate-900" }, "Change Password"), /*#__PURE__*/
    React.createElement("p", { className: "text-sm text-slate-500 mt-0.5" }, "Update your account password")
    ), /*#__PURE__*/
    React.createElement("button", { className: "btn-ghost p-2", onClick: onClose }, /*#__PURE__*/
    React.createElement(X, { className: "w-5 h-5" })
    )
    ), /*#__PURE__*/

    React.createElement("form", { onSubmit: handleSubmit, className: "p-6 space-y-4" }, /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "cp-current" }, "Current Password"), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Lock, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "cp-current",
      type: showCurrent ? 'text' : 'password',
      value: currentPassword,
      onChange: (e) => setCurrentPassword(e.target.value),
      className: `input pl-9 pr-10 ${errors.currentPassword ? 'border-red-400' : ''}`,
      placeholder: "Enter current password",
      autoComplete: "current-password" }
    ), /*#__PURE__*/
    React.createElement("button", { type: "button", className: "absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600", onClick: () => setShowCurrent(!showCurrent) },
    showCurrent ? /*#__PURE__*/React.createElement(EyeOff, { className: "w-4 h-4" }) : /*#__PURE__*/React.createElement(Eye, { className: "w-4 h-4" })
    )
    ),
    errors.currentPassword && /*#__PURE__*/React.createElement("p", { className: "text-xs text-red-500 mt-1" }, errors.currentPassword)
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "cp-new" }, "New Password"), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Key, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "cp-new",
      type: showNew ? 'text' : 'password',
      value: newPassword,
      onChange: (e) => setNewPassword(e.target.value),
      className: `input pl-9 pr-10 ${errors.newPassword ? 'border-red-400' : ''}`,
      placeholder: "Enter new password",
      autoComplete: "new-password" }
    ), /*#__PURE__*/
    React.createElement("button", { type: "button", className: "absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600", onClick: () => setShowNew(!showNew) },
    showNew ? /*#__PURE__*/React.createElement(EyeOff, { className: "w-4 h-4" }) : /*#__PURE__*/React.createElement(Eye, { className: "w-4 h-4" })
    )
    ),
    errors.newPassword && /*#__PURE__*/React.createElement("p", { className: "text-xs text-red-500 mt-1" }, errors.newPassword),

    newPassword && /*#__PURE__*/
    React.createElement("div", { className: "mt-2" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("div", { className: "flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden" }, /*#__PURE__*/
    React.createElement("div", { className: "h-full rounded-full transition-all", style: { width: strength.width, backgroundColor: strength.color } })
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-semibold", style: { color: strength.color } }, strength.label)
    )
    )

    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "cp-confirm" }, "Confirm New Password"), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Shield, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "cp-confirm",
      type: showConfirm ? 'text' : 'password',
      value: confirmPassword,
      onChange: (e) => setConfirmPassword(e.target.value),
      className: `input pl-9 pr-10 ${errors.confirmPassword ? 'border-red-400' : ''}`,
      placeholder: "Re-enter new password",
      autoComplete: "new-password" }
    ), /*#__PURE__*/
    React.createElement("button", { type: "button", className: "absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600", onClick: () => setShowConfirm(!showConfirm) },
    showConfirm ? /*#__PURE__*/React.createElement(EyeOff, { className: "w-4 h-4" }) : /*#__PURE__*/React.createElement(Eye, { className: "w-4 h-4" })
    )
    ),
    errors.confirmPassword && /*#__PURE__*/React.createElement("p", { className: "text-xs text-red-500 mt-1" }, errors.confirmPassword)
    ), /*#__PURE__*/


    React.createElement("div", { className: "p-3 rounded-lg bg-blue-50 border border-blue-100" }, /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-blue-700" }, /*#__PURE__*/
    React.createElement("span", { className: "font-semibold" }, "Security tip:"), " Use a strong password with at least 8 characters, including uppercase, lowercase, and numbers."
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-3 pt-2" }, /*#__PURE__*/
    React.createElement("button", { type: "button", className: "btn-secondary flex-1", onClick: onClose }, "Cancel"), /*#__PURE__*/
    React.createElement("button", { type: "submit", className: "btn-primary flex-1 justify-center", disabled: loading },
    loading ? /*#__PURE__*/
    React.createElement("div", { className: "w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" }) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(Save, { className: "w-4 h-4" }), "Update Password"

    )

    )
    )
    )
    )
    ),
    document.body
  );

};

/* ---------- Logout Confirmation Modal ---------- */

const LogoutConfirmModal = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { currentUser, logout } = useAuthStore();
  const [loggingOut, setLoggingOut] = useState(false);

  if (!isOpen || !currentUser) return null;

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } catch {}
    setLoggingOut(false);
    onClose();
    toast.success('You have been logged out successfully.');
    window.location.href = '/login';
  };

  return createPortal(
    React.createElement("div", { className: "fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in" }, /*#__PURE__*/
      React.createElement("div", {
        className: "fixed inset-0",
        onClick: loggingOut ? undefined : onClose,
        "aria-hidden": "true"
      }), /*#__PURE__*/
      React.createElement("div", { className: "relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-5 animate-scale-in z-10" }, /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: onClose,
          disabled: loggingOut,
          className: "absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-50 cursor-pointer",
          title: "Close"
        }, /*#__PURE__*/
          React.createElement(X, { className: "w-4 h-4" })
        ), /*#__PURE__*/

        React.createElement("div", { className: "flex items-start gap-4" }, /*#__PURE__*/
          React.createElement("div", { className: "w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0 shadow-2xs" }, /*#__PURE__*/
            React.createElement(LogOut, { className: "w-6 h-6" })
          ), /*#__PURE__*/
          React.createElement("div", { className: "flex-1 min-w-0 pr-6" }, /*#__PURE__*/
            React.createElement("h3", { className: "text-lg font-bold text-slate-900" }, "Log out of FlowExec?"), /*#__PURE__*/
            React.createElement("p", { className: "text-xs text-slate-500 mt-1 leading-relaxed" },
              "Are you sure you want to end your current session? You will need to sign in again to access your projects and workspaces."
            )
          )
        ), /*#__PURE__*/

        React.createElement("div", { className: "p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-3" }, /*#__PURE__*/
          React.createElement(Avatar, { name: currentUser.name, color: currentUser.avatarColor, size: "md", className: "w-10 h-10 shadow-xs" }), /*#__PURE__*/
          React.createElement("div", { className: "min-w-0 flex-1" }, /*#__PURE__*/
            React.createElement("div", { className: "text-sm font-bold text-slate-900 truncate" }, currentUser.name), /*#__PURE__*/
            React.createElement("div", { className: "text-xs text-slate-500 truncate" }, currentUser.email)
          ), /*#__PURE__*/
          React.createElement(RoleBadge, { role: currentUser.role })
        ), /*#__PURE__*/

        React.createElement("div", { className: "flex items-center justify-end gap-3 pt-2 border-t border-slate-100" }, /*#__PURE__*/
          React.createElement("button", {
            type: "button",
            onClick: onClose,
            disabled: loggingOut,
            className: "px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
          }, "Cancel"), /*#__PURE__*/
          React.createElement("button", {
            type: "button",
            onClick: handleConfirmLogout,
            disabled: loggingOut,
            className: "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 transition-all shadow-xs hover:shadow-md cursor-pointer disabled:opacity-60"
          },
            loggingOut ? [/*#__PURE__*/
              React.createElement("div", { key: "sp", className: "w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" }), /*#__PURE__*/
              React.createElement("span", { key: "tx" }, "Signing out...")
            ] : [/*#__PURE__*/
              React.createElement(LogOut, { key: "ic", className: "w-3.5 h-3.5" }), /*#__PURE__*/
              React.createElement("span", { key: "tx" }, "Yes, Sign Out")
            ]
          )
        )
      )
    ),
    document.body
  );
};
