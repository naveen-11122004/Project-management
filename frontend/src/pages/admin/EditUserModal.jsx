import React, { useState } from 'react';
import { X, User, Mail, Briefcase, Hash, Save, Users } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { authApi } from '../../services/authApi';
import { getRoleLabel, canManageUser } from '../../utils/roleUtils';
import { toast } from 'sonner';

export const EditUserModal = ({ user, onClose }) => {
  const { updateUser, fetchUsers, teams } = useAppStore();
  const { currentUser, token } = useAuthStore();
  const [form, setForm] = useState({
    name: user.name,
    email: user.email,
    employeeId: user.employeeId,
    role: user.role,
    jobTitle: user.jobTitle || '',
    teamId: user.teamId || ''
  });
  const [loading, setLoading] = useState(false);

  const actorRole = currentUser?.role || 'ADMIN';
  const roles = ['ADMIN', 'PROJECT_MANAGER', 'MEMBER'];
  const assignableRoles = roles.filter((r) => canManageUser(actorRole, r));
  const roleLocked = assignableRoles.length <= 1;

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Enforce the user-management hierarchy on submit as well as in the UI.
    if (!assignableRoles.includes(form.role)) {
      toast.error('You are not allowed to assign that role');
      return;
    }
    setLoading(true);

    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        employeeId: form.employeeId.trim(),
        role: form.role,
        jobTitle: form.jobTitle ? form.jobTitle.trim() : null,
        teamId: form.teamId ? form.teamId.trim() : null,
      };

      // 1. Persist directly to backend PostgreSQL database
      const updatedUser = await authApi.updateUser(token, user.id, payload);

      // 2. Update local Zustand state
      updateUser(user.id, updatedUser || { ...user, ...payload });

      // 3. Refresh user list from backend
      if (fetchUsers) {
        fetchUsers(token);
      }

      toast.success(`${form.name}'s role updated to ${getRoleLabel(form.role)} in database!`);
      onClose();
    } catch (err) {
      console.error('Failed to update user in backend:', err);
      toast.error(err.message || 'Failed to update user in database');
    } finally {
      setLoading(false);
    }
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "w-full max-w-md bg-white rounded-2xl shadow-modal animate-scale-in" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between px-6 py-4 border-b border-slate-100" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-lg font-bold text-slate-900" }, "Edit User"), /*#__PURE__*/
    React.createElement("p", { className: "text-sm text-slate-500 mt-0.5" }, "Update ", user.name, "'s account details")
    ), /*#__PURE__*/
    React.createElement("button", { className: "btn-ghost p-2", onClick: onClose }, /*#__PURE__*/
    React.createElement(X, { className: "w-5 h-5" })
    )
    ), /*#__PURE__*/

    React.createElement("form", { onSubmit: handleSubmit, className: "p-6 space-y-4" }, /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "eu-name" }, "Full Name"), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(User, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "eu-name",
      type: "text",
      value: form.name,
      onChange: (e) => setForm({ ...form, name: e.target.value }),
      className: "input pl-9",
      required: true }
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "eu-email" }, "Email Address"), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Mail, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "eu-email",
      type: "email",
      value: form.email,
      onChange: (e) => setForm({ ...form, email: e.target.value }),
      className: "input pl-9",
      required: true }
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "eu-emp" }, "Employee ID"), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Hash, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "eu-emp",
      type: "text",
      value: form.employeeId,
      onChange: (e) => setForm({ ...form, employeeId: e.target.value }),
      className: "input pl-9",
      required: true }
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "eu-role" }, "Role"), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Briefcase, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("select", {
      id: "eu-role",
      value: form.role,
      onChange: (e) => setForm({ ...form, role: e.target.value }),
      className: "select pl-9",
      disabled: roleLocked,
      title: roleLocked ? 'Your role cannot change this user\'s role' : undefined },

    assignableRoles.map((r) => /*#__PURE__*/
    React.createElement("option", { key: r, value: r }, getRoleLabel(r))
    )
    )
    ),
    roleLocked && /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-slate-400 mt-1.5" }, "Restricted by your role — you can manage this user's details only."

    )

    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "eu-title" }, "Job Title ", /*#__PURE__*/React.createElement("span", { className: "text-slate-400 font-normal" }, "(optional)")), /*#__PURE__*/
    React.createElement("input", {
      id: "eu-title",
      type: "text",
      value: form.jobTitle,
      onChange: (e) => setForm({ ...form, jobTitle: e.target.value }),
      className: "input" }
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "eu-team" }, "Team ", /*#__PURE__*/React.createElement("span", { className: "text-slate-400 font-normal" }, "(optional)")), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Users, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("select", {
      id: "eu-team",
      value: form.teamId,
      onChange: (e) => setForm({ ...form, teamId: e.target.value }),
      className: "select pl-9" }, /*#__PURE__*/

    React.createElement("option", { value: "" }, "No team"),
    teams.map((t) => /*#__PURE__*/
    React.createElement("option", { key: t.id, value: t.id }, t.name)
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-3 pt-2" }, /*#__PURE__*/
    React.createElement("button", { type: "button", className: "btn-secondary flex-1", onClick: onClose }, "Cancel"

    ), /*#__PURE__*/
    React.createElement("button", { type: "submit", className: "btn-primary flex-1 justify-center", disabled: loading },
    loading ? /*#__PURE__*/
    React.createElement("div", { className: "w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" }) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(Save, { className: "w-4 h-4" }), "Save Changes"

    )

    )
    )
    )
    )
    ));

};