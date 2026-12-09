import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, FolderKanban, Calendar, Tag, Save, Sparkles, KeyRound, Lock, AlertCircle, ShieldAlert, Settings2 } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { SearchableUserSelect } from '../../components/common/SearchableUserSelect';
import { canManageProjectSettings } from '../../utils/roleUtils';
import {
  getIssueKeyPrefix,
  normalizeProjectName,
  sanitizeProjectKey,
  validateProjectKey,
  validateProjectName } from
'../../utils/projectIdentity';
import { toast } from 'sonner';







const STATUS_OPTIONS = [
{ value: 'PLANNING', label: 'Planning' },
{ value: 'ACTIVE', label: 'Active' },
{ value: 'ON_HOLD', label: 'On Hold' },
{ value: 'COMPLETED', label: 'Completed' },
{ value: 'CANCELLED', label: 'Cancelled' }];


/**
 * Project Settings — the ONE editor for a project's identity (name, key,
 * derived issue prefix) and its basic configuration. The key drives every
 * derived reference (issue keys `WEBCORM-500`, iteration ids `WEBCORM4.1`),
 * so saving re-issues them store-wide via `updateProject`. ADMIN and
 * Project Manager only, mirroring the finalized permission matrix.
 */
export const EditProjectModal = ({ project, onClose }) => {
  const { updateProject, users, projects } = useAppStore();
  const { currentUser } = useAuthStore();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: project.name,
    key: (project.key || '').toUpperCase(),
    description: project.description,
    status: project.status,
    type: project.type,
    startDate: project.startDate,
    targetDate: project.targetDate,
    projectManagerId: project.projectManagerId
  });
  const [loading, setLoading] = useState(false);

  const allowed = canManageProjectSettings(currentUser?.role);

  // Derived, read-only identity preview — never typed, never stored separately.
  const derivedPrefix = useMemo(() => getIssueKeyPrefix({ key: form.key }), [form.key]);
  const keyValidation = useMemo(
    () => validateProjectKey(form.key, projects, project.id),
    [form.key, projects, project.id]
  );
  const nameValidation = useMemo(
    () => validateProjectName(form.name, projects, project.id),
    [form.name, projects, project.id]
  );
  const keyDirty = form.key.trim().toUpperCase() !== (project.key || '').toUpperCase();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!allowed) {
      toast.error('Only admins and Project Managers can edit project settings');
      return;
    }
    if (!nameValidation.ok) {
      toast.error(nameValidation.error || 'Invalid Project Name');
      return;
    }
    if (keyDirty && !keyValidation.ok) {
      toast.error(keyValidation.error || 'Invalid Project Key');
      return;
    }

    setLoading(true);
    await new Promise((r) => setTimeout(r, 400));

    updateProject(
      project.id,
      {
        name: normalizeProjectName(form.name),
        key: form.key.trim().toUpperCase(),
        description: form.description.trim(),
        status: form.status,
        type: form.type,
        startDate: form.startDate,
        targetDate: form.targetDate,
        projectManagerId: form.projectManagerId
      },
      currentUser?.id
    );

    const pm = users.find((u) => u.id === form.projectManagerId);
    const prefix = getIssueKeyPrefix({ key: form.key });
    toast.success(
      `Project Settings saved · issues now keyed ${prefix}-# · iterations ${prefix}4.1${pm ? ` · PM ${pm.name}` : ''}`
    );
    setLoading(false);
    onClose();
  };

  if (!allowed) {
    return (/*#__PURE__*/
      React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in" }, /*#__PURE__*/
      React.createElement("div", { className: "w-full max-w-md bg-white rounded-3xl shadow-modal animate-scale-in p-6 text-center" }, /*#__PURE__*/
      React.createElement("div", { className: "mx-auto w-11 h-11 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center" }, /*#__PURE__*/
      React.createElement(ShieldAlert, { className: "w-5 h-5" })
      ), /*#__PURE__*/
      React.createElement("h2", { className: "mt-3 text-lg font-bold text-slate-900" }, "Project Settings"), /*#__PURE__*/
      React.createElement("p", { className: "mt-1 text-sm text-slate-500" }, "Only admins and Project Managers can edit a project's identity and settings."

      ), /*#__PURE__*/
      React.createElement("button", { type: "button", className: "btn-secondary w-full mt-5", onClick: onClose }, "Close"

      )
      )
      ));

  }

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "w-full max-w-xl bg-white rounded-3xl shadow-modal animate-scale-in max-h-[92vh] overflow-y-auto scrollbar-thin" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between px-6 py-5 border-b border-slate-100 sticky top-0 bg-white/95 backdrop-blur-md z-10" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "p-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600" }, /*#__PURE__*/
    React.createElement(FolderKanban, { className: "w-5 h-5" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-lg font-bold text-slate-900" }, "Project Settings"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mt-0.5" },
    project.key ? `[${project.key}] ` : '',
    project.name, " — identity & configuration"
    )
    )
    ), /*#__PURE__*/
    React.createElement("button", { className: "btn-ghost p-2 rounded-xl text-slate-400 hover:text-slate-700", onClick: onClose }, /*#__PURE__*/
    React.createElement(X, { className: "w-5 h-5" })
    )
    ), /*#__PURE__*/

    React.createElement("form", { onSubmit: handleSubmit, className: "p-6 space-y-5" }, /*#__PURE__*/

    React.createElement("div", { className: "rounded-2xl border border-slate-200 p-4 space-y-4" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(KeyRound, { className: "w-4 h-4 text-indigo-600" }), /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold tracking-widest text-slate-500 uppercase" }, "Project Details")
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "ep-name" }, "Project Name ", /*#__PURE__*/
    React.createElement("span", { className: "text-rose-500" }, "*")
    ), /*#__PURE__*/
    React.createElement("input", {
      id: "ep-name",
      type: "text",
      value: form.name,
      onChange: (e) => setForm({ ...form, name: e.target.value }),
      className: `input ${!nameValidation.ok ? 'border-rose-400 focus:ring-rose-500' : ''}`,
      "aria-invalid": !nameValidation.ok,
      required: true }
    ),
    !nameValidation.ok && /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-rose-600 mt-1 flex items-start gap-1" }, /*#__PURE__*/
    React.createElement(AlertCircle, { className: "w-3 h-3 shrink-0 mt-0.5" }), " ", nameValidation.error
    )

    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "ep-key" }, "Project Key ", /*#__PURE__*/
    React.createElement("span", { className: "text-rose-500" }, "*")
    ), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(KeyRound, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "ep-key",
      type: "text",
      value: form.key,
      onChange: (e) => setForm({ ...form, key: sanitizeProjectKey(e.target.value) }),
      className: `input pl-9 uppercase font-mono tracking-wider font-semibold ${
      keyDirty && !keyValidation.ok ? 'border-rose-400 focus:ring-rose-500' : ''}`,

      maxLength: 14,
      "aria-invalid": keyDirty && !keyValidation.ok }
    )
    ),
    keyDirty && !keyValidation.ok ? /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-rose-600 mt-1 flex items-start gap-1" }, /*#__PURE__*/
    React.createElement(AlertCircle, { className: "w-3 h-3 shrink-0 mt-0.5" }), " ", keyValidation.error
    ) : /*#__PURE__*/

    React.createElement("p", { className: "text-[10px] text-slate-400 mt-1" }, "Unique per project, e.g. WEBCORM4.0 (version suffix optional)"

    )

    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "ep-prefix" }, "Issue Prefix ", /*#__PURE__*/
    React.createElement("span", { className: "text-slate-400 font-normal" }, "(derived)")
    ), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Lock, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "ep-prefix",
      type: "text",
      value: derivedPrefix,
      readOnly: true,
      className: "input pl-9 bg-slate-50 text-slate-600 font-mono tracking-wider cursor-not-allowed" }
    )
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-slate-400 mt-1" }, "Issues ",
    derivedPrefix || 'KEY', "-500 · Iterations ", derivedPrefix || 'KEY', "4.1"
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "ep-id" }, "Project ID ", /*#__PURE__*/
    React.createElement("span", { className: "text-slate-400 font-normal" }, "(immutable)")
    ), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Lock, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "ep-id",
      type: "text",
      value: project.id,
      readOnly: true,
      className: "input pl-9 bg-slate-50 text-slate-500 font-mono cursor-not-allowed" }
    )
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-[10px] text-slate-400 mt-1" }, "Never changes — internal references stay intact")
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "ep-status" }, "Status"

    ), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Tag, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("select", {
      id: "ep-status",
      value: form.status,
      onChange: (e) => setForm({ ...form, status: e.target.value }),
      className: "select pl-9" },

    STATUS_OPTIONS.map((s) => /*#__PURE__*/
    React.createElement("option", { key: s.value, value: s.value },
    s.label
    )
    )
    )
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "ep-desc" }, "Description"

    ), /*#__PURE__*/
    React.createElement("textarea", {
      id: "ep-desc",
      value: form.description,
      onChange: (e) => setForm({ ...form, description: e.target.value }),
      placeholder: "Brief project overview and deliverables...",
      className: "input resize-none h-20" }
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "ep-start" }, "Start Date"

    ), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Calendar, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "ep-start",
      type: "date",
      value: form.startDate,
      onChange: (e) => setForm({ ...form, startDate: e.target.value }),
      className: "input pl-9" }
    )
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label", htmlFor: "ep-end" }, "Target Date"

    ), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Calendar, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      id: "ep-end",
      type: "date",
      value: form.targetDate,
      onChange: (e) => setForm({ ...form, targetDate: e.target.value }),
      className: "input pl-9" }
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Project Manager"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-400 mb-2" }, "Reassign the project to a Project Manager"), /*#__PURE__*/
    React.createElement(SearchableUserSelect, {
      users: users,
      value: form.projectManagerId,
      onChange: (id) => setForm({ ...form, projectManagerId: id }),
      placeholder: "Search Project Manager by name or ID...",
      filterRole: ['PROJECT_MANAGER'] }
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-100 flex items-start gap-2.5" }, /*#__PURE__*/
    React.createElement(Sparkles, { className: "w-4 h-4 text-indigo-600 shrink-0 mt-0.5" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-indigo-900 leading-relaxed" }, "Changes apply immediately for every member, team and Project Manager working on this project.",

    keyDirty && keyValidation.ok ?
    ` Renaming the key re-issues issue keys and iteration IDs to ${derivedPrefix}-# / ${derivedPrefix}4.1 — issue numbers, titles and relationships stay unchanged.` :
    ''
    )
    ),


    currentUser?.role === 'ADMIN' && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "btn-secondary w-full justify-center gap-2",
      onClick: () => {
        onClose();
        navigate(`/admin/projects/${project.id}/fields`);
      } }, /*#__PURE__*/

    React.createElement(Settings2, { className: "w-4 h-4" }), " Work Item Fields"
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-3 pt-2" }, /*#__PURE__*/
    React.createElement("button", { type: "button", className: "btn-secondary flex-1", onClick: onClose }, "Cancel"

    ), /*#__PURE__*/
    React.createElement("button", { type: "submit", className: "btn-primary flex-1 justify-center gap-2", disabled: loading },
    loading ? /*#__PURE__*/
    React.createElement("div", { className: "w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" }) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(Save, { className: "w-4 h-4" }), " Save Changes"
    )

    )
    )
    )
    )
    ));

};