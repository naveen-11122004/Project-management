import React, { useState } from 'react';
import { X, User, Mail, Briefcase, Hash, Users } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';

import { getRoleLabel } from '../../utils/roleUtils';
import { toast } from 'sonner';





export const CreateUserModal = ({ onClose }) => {
  const { createUser, teams } = useAppStore();
  const { currentUser } = useAuthStore();
  const [form, setForm] = useState({
    name: '',
    email: '',
    employeeId: '',
    role: 'MEMBER',
    teamId: '',
    jobTitle: ''
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    await new Promise((r) => setTimeout(r, 600));

    createUser({
      organizationId: currentUser?.organizationId || 'org-001',
      name: form.name,
      email: form.email,
      employeeId: form.employeeId,
      role: form.role,
      teamId: form.teamId || undefined,
      jobTitle: form.jobTitle || undefined
    });

    toast.success(`Invitation sent to ${form.email}`);
    setLoading(false);
    onClose();
  };

  const roles = ['PROJECT_MANAGER', 'MEMBER'];

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "w-full max-w-md bg-white rounded-2xl shadow-modal animate-scale-in" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between px-6 py-4 border-b border-slate-100" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-lg font-bold text-slate-900" }, "Add New User"), /*#__PURE__*/
    React.createElement("p", { className: "text-sm text-slate-500 mt-0.5" }, "An invitation will be sent to their email")
    ), /*#__PURE__*/
    React.createElement("button", { className: "btn-ghost p-2", onClick: onClose }, /*#__PURE__*/
    React.createElement(X, { className: "w-5 h-5" })
    )
    ), /*#__PURE__*/

    React.createElement("form", { onSubmit: handleSubmit, className: "p-6 space-y-4" }, /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "u-name" }, "Full Name"), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(User, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "u-name",
      type: "text",
      value: form.name,
      onChange: (e) => setForm({ ...form, name: e.target.value }),
      placeholder: "Rahul Kumar",
      className: "input pl-9",
      required: true }
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "u-email" }, "Email Address"), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Mail, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "u-email",
      type: "email",
      value: form.email,
      onChange: (e) => setForm({ ...form, email: e.target.value }),
      placeholder: "rahul@company.com",
      className: "input pl-9",
      required: true }
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "u-emp" }, "Employee ID"), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Hash, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "u-emp",
      type: "text",
      value: form.employeeId,
      onChange: (e) => setForm({ ...form, employeeId: e.target.value }),
      placeholder: "EMP1024",
      className: "input pl-9",
      required: true }
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "u-role" }, "Role"), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Briefcase, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("select", {
      id: "u-role",
      value: form.role,
      onChange: (e) => setForm({ ...form, role: e.target.value }),
      className: "select pl-9" },

    roles.map((r) => /*#__PURE__*/
    React.createElement("option", { key: r, value: r }, getRoleLabel(r))
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "u-title" }, "Job Title ", /*#__PURE__*/React.createElement("span", { className: "text-slate-400 font-normal" }, "(optional)")), /*#__PURE__*/
    React.createElement("input", {
      id: "u-title",
      type: "text",
      value: form.jobTitle,
      onChange: (e) => setForm({ ...form, jobTitle: e.target.value }),
      placeholder: "Senior Software Engineer",
      className: "input" }
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "u-team" }, /*#__PURE__*/
    React.createElement(Users, { className: "inline w-3.5 h-3.5 mr-1" }), "Team ", /*#__PURE__*/
    React.createElement("span", { className: "text-slate-400 font-normal" }, "(optional)")
    ), /*#__PURE__*/
    React.createElement("select", {
      id: "u-team",
      value: form.teamId,
      onChange: (e) => setForm({ ...form, teamId: e.target.value }),
      className: "select" }, /*#__PURE__*/

    React.createElement("option", { value: "" }, "No team assigned"),
    teams.map((t) => /*#__PURE__*/
    React.createElement("option", { key: t.id, value: t.id }, t.name)
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "p-3 rounded-lg bg-blue-50 border border-blue-100" }, /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-blue-700" }, /*#__PURE__*/
    React.createElement("span", { className: "font-semibold" }, "No password required."), " The user will receive an invitation email to set their own password and activate their account."
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-3 pt-2" }, /*#__PURE__*/
    React.createElement("button", { type: "button", className: "btn-secondary flex-1", onClick: onClose }, "Cancel"

    ), /*#__PURE__*/
    React.createElement("button", { type: "submit", className: "btn-primary flex-1 justify-center", disabled: loading },
    loading ? /*#__PURE__*/
    React.createElement("div", { className: "w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" }) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(Mail, { className: "w-4 h-4" }), "Create & Send Invitation"

    )

    )
    )
    )
    )
    ));

};