import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ListTree, Plus, X, Crown, CalendarRange } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { usePlanStore } from '../../store/planStore';
import { sortProjectPis, validatePiForm, isIsoDate } from '../../utils/programIncrement';
import { canManageSprint, canCreatePI } from '../../utils/roleUtils';










/**
 * Creates the parent PI for a project (Project → PI → Iteration). The PI
 * number drives iteration numbering: PI 30 → iterations 30.1, 30.2 …
 * In Free Trial mode, max 2 PIs can be created per project.
 */
export const CreatePIModal = ({
  projectId,
  isOpen,
  onClose,
  onCreated,
  onUpgrade
}) => {
  const { pis, projects, createProgramIncrement, createSprint } = useAppStore();
  const currentUser = useAuthStore((s) => s.currentUser);
  const currentPlan = usePlanStore((s) => s.currentPlan);
  const isTrial = currentPlan === 'TRIAL';

  const project = projects.find((p) => p.id === projectId);
  const projectPis = sortProjectPis(pis, projectId);
  const isTrialLimitReached = isTrial && projectPis.length >= 2;

  const nextNumber = projectPis.length ?
  Math.max(...projectPis.map((p) => p.number)) + 1 :
  1;

  const [number, setNumber] = useState(String(nextNumber));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    setNumber(String(nextNumber));
    setTitle('');
    setDescription('');
    // Default start date = today, end date = +30 days
    const today = new Date().toISOString().split('T')[0];
    const end = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
    setStartDate(today);
    setEndDate(end);
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!canCreatePI(currentUser?.role)) {
      toast.error('Only Administrators can create Program Increments. Project Managers cannot create PIs.');
      return;
    }

    if (isTrial && projectPis.length >= 2) {
      setErrors({
        limit: 'Maximum 2 Product Increments (PIs) allowed on Free Trial pack. Upgrade to Pro for unlimited PIs.'
      });
      toast.error('Free Trial limit reached: Maximum 2 PIs allowed.');
      return;
    }

    const value = Number(number);
    const formErrors = validatePiForm({
      number: value,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      projectPis
    });

    if (Object.keys(formErrors).length > 0) {
      setErrors(formErrors);
      return;
    }

    try {
      const created = createProgramIncrement({
        projectId,
        number: value,
        title: title.trim() || undefined,
        description: description.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        createdById: currentUser?.id || 'u-pm-01'
      });
      try {
        const iterNumber = `${value}.1`;
        createSprint({
          projectId,
          piId: created.id,
          iterationNumber: iterNumber,
          name: iterNumber,
          goal: title.trim() || `Iteration ${iterNumber} for ${created.name}`,
          status: 'PLANNED',
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          taskIds: [],
          createdById: currentUser?.id || 'u-pm-01'
        });
      } catch (errIter) {
        console.warn('Failed to auto-create initial iteration:', errIter);
      }
      toast.success(`${created.name}${created.title ? ` — ${created.title}` : ''} created successfully!`);
      onCreated?.(created);
      onClose();
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : 'Failed to create PI.'
      });
    }
  };

  if (!isOpen || !canCreatePI(currentUser?.role)) return null;

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-scale-in text-xs max-h-[92vh] overflow-y-auto scrollbar-thin" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between pb-3 border-b border-slate-200" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(ListTree, { className: "w-5 h-5 text-[#0d9488]" }), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-[#172b4d]" }, "Create Program Increment (PI)"),
    isTrial && /*#__PURE__*/
    React.createElement("span", { className: "px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-[10px] font-black uppercase" },
    projectPis.length, " / 2 PIs"
    )

    ), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-slate-500" },
    project?.name || 'Project', " · Iterations are created inside a PI and numbered from it."
    )
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClose,
      className: "p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer",
      "aria-label": "Close" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )
    ),

    isTrialLimitReached ? /*#__PURE__*/
    React.createElement("div", { className: "p-4 bg-amber-50 rounded-xl border border-amber-200 text-xs space-y-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 text-amber-900 font-bold" }, /*#__PURE__*/
    React.createElement(Crown, { className: "w-4 h-4 text-amber-600" }), /*#__PURE__*/
    React.createElement("span", null, "Trial Limit Reached (2 / 2 PIs)")
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-amber-800 text-[11px] leading-relaxed" }, "You have created the maximum 2 Product Increments allowed on the Free Trial pack. Upgrade to Pro Pack to unlock unlimited PIs and advanced cadence management."

    ), /*#__PURE__*/
    React.createElement("div", { className: "flex justify-end gap-2 pt-1" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClose,
      className: "px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer" },
    "Close"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        onClose();
        onUpgrade?.();
      },
      className: "px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer" }, /*#__PURE__*/

    React.createElement(Crown, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Upgrade to Pro")
    )
    )
    ) : /*#__PURE__*/

    React.createElement("form", { onSubmit: handleSubmit, className: "space-y-3.5" },
    errors.limit && /*#__PURE__*/
    React.createElement("div", { className: "p-3 bg-rose-50 border border-rose-200 rounded-xl text-[11px] text-rose-700 font-semibold" },
    errors.limit
    ),

    errors.form && /*#__PURE__*/
    React.createElement("div", { className: "p-3 bg-rose-50 border border-rose-200 rounded-xl text-[11px] text-rose-700 font-semibold" },
    errors.form
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block font-bold text-slate-700 mb-1", htmlFor: "pi-number" }, "PI Number ", /*#__PURE__*/
    React.createElement("span", { className: "text-rose-500" }, "*")
    ), /*#__PURE__*/
    React.createElement("input", {
      id: "pi-number",
      type: "number",
      min: 1,
      step: 1,
      className: `w-full px-3 py-2 rounded-lg border bg-white focus:outline-none focus:border-[#0d9488] font-mono font-bold ${
      errors.number ? 'border-rose-400' : 'border-slate-300'}`,

      value: number,
      onChange: (e) => {
        setNumber(e.target.value);
        setErrors((prev) => ({ ...prev, number: '' }));
      },
      required: true }
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-slate-400 mt-1" }, "Displayed as PI ",
    number || '—', " — its iterations will be numbered ", number || '…', ".1, ", number || '…', ".2 …"
    ),
    errors.number && /*#__PURE__*/React.createElement("p", { className: "text-[11px] text-rose-600 mt-1 font-semibold" }, errors.number)
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block font-bold text-slate-700 mb-1", htmlFor: "pi-title" }, "PI Title / Theme ", /*#__PURE__*/
    React.createElement("span", { className: "text-slate-400 font-normal" }, "(Optional)")
    ), /*#__PURE__*/
    React.createElement("input", {
      id: "pi-title",
      type: "text",
      placeholder: "e.g. Core Commerce Flow & User Accounts",
      className: "w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#0d9488]",
      value: title,
      onChange: (e) => setTitle(e.target.value) }
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-2 gap-3" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block font-bold text-slate-700 mb-1", htmlFor: "pi-start-date" }, "Start Date ", /*#__PURE__*/
    React.createElement("span", { className: "text-rose-500" }, "*")
    ), /*#__PURE__*/
    React.createElement("input", {
      id: "pi-start-date",
      type: "date",
      className: `w-full px-3 py-2 rounded-lg border bg-white focus:outline-none focus:border-[#0d9488] ${
      errors.startDate ? 'border-rose-400' : 'border-slate-300'}`,

      value: startDate,
      onChange: (e) => {
        setStartDate(e.target.value);
        setErrors((prev) => ({ ...prev, startDate: '' }));
      },
      required: true }
    ),
    errors.startDate && /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-rose-600 mt-0.5" }, errors.startDate)
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block font-bold text-slate-700 mb-1", htmlFor: "pi-end-date" }, "End Date ", /*#__PURE__*/
    React.createElement("span", { className: "text-rose-500" }, "*")
    ), /*#__PURE__*/
    React.createElement("input", {
      id: "pi-end-date",
      type: "date",
      className: `w-full px-3 py-2 rounded-lg border bg-white focus:outline-none focus:border-[#0d9488] ${
      errors.endDate ? 'border-rose-400' : 'border-slate-300'}`,

      value: endDate,
      onChange: (e) => {
        setEndDate(e.target.value);
        setErrors((prev) => ({ ...prev, endDate: '' }));
      },
      required: true }
    ),
    errors.endDate && /*#__PURE__*/React.createElement("p", { className: "text-[10px] text-rose-600 mt-0.5" }, errors.endDate)
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block font-bold text-slate-700 mb-1", htmlFor: "pi-description" }, "Goal / Objective ", /*#__PURE__*/
    React.createElement("span", { className: "text-slate-400 font-normal" }, "(Optional)")
    ), /*#__PURE__*/
    React.createElement("textarea", {
      id: "pi-description",
      rows: 2,
      placeholder: "Key delivery milestones and objectives for this PI...",
      className: "w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#0d9488] text-xs resize-none",
      value: description,
      onChange: (e) => setDescription(e.target.value) }
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "px-4 py-3 rounded-xl bg-[#f0fdfa] border border-[#ccfbf1]" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-[#0f766e] mb-1" }, "Iteration Cadence Preview"), /*#__PURE__*/
    React.createElement("div", { className: "text-sm font-semibold text-[#134e4a]" }, "PI ", number || '—', " ", title ? `— ${title}` : ''), /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] text-[#0f766e] mt-0.5" },
    number || '…', ".1 → ", number || '…', ".2 → ", number || '…', ".3"
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex justify-end gap-2 pt-3 border-t border-slate-200" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClose,
      className: "px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer" },
    "Cancel"

    ), /*#__PURE__*/
    React.createElement("button", { type: "submit", className: "btn-primary btn-sm px-4 py-2 justify-center" }, /*#__PURE__*/
    React.createElement(Plus, { className: "w-3.5 h-3.5" }), "Create PI"

    )
    )
    )

    )
    ));

};