import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarRange, ChevronDown, ChevronRight, ExternalLink, Info, ListTree, Plus, Target, Crown, Trash2 } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { usePlanStore } from '../../store/planStore';
import { getProjectUrl } from '../../utils/idUtils';
import { SprintStatusBadge } from '../../components/common/Badges';
import { ProgressBar } from '../../components/common/ProgressBar';
import { EmptyState } from '../../components/common/EmptyState';
import { toast } from 'sonner';
import { canManageSprint, canCreatePI, canDeletePI, isCancelledWorkItem } from '../../utils/roleUtils';
import { canCreateIterationInPi, compareIterationNumbers, formatIsoDay, piStatusOf, sortProjectPis } from '../../utils/programIncrement';
import { usePiPlan } from '../../data/piSprintStructure';
import { CreatePIModal } from './CreatePIModal';
import { CreateIterationModal } from './CreateIterationModal';
import { UpgradeModal } from '../../components/trial/UpgradeModal';







const formatDay = formatIsoDay;

/**
 * Project → Product Increments: the project-level home for PIs.
 * Lists the project's PIs (dates, goal, status, generated iterations, progress)
 * and is the entry point for Create PI.
 *
 * In Free Trial mode: max 2 PIs can be created.
 * In Pro Pack: unlimited PIs can be created.
 */
export const ProductIncrementsTab = ({
  projectId,
  onOpenIterations
}) => {
  const navigate = useNavigate();
  const { pis, sprints: allSprints, tasks, deleteProgramIncrement, projects, fetchProgramIncrements, fetchSprints, fetchTasks } = useAppStore();
  const currentUser = useAuthStore((s) => s.currentUser);
  const token = useAuthStore((s) => s.token);
  const currentPlan = usePlanStore((s) => s.currentPlan);
  const isTrial = currentPlan === 'TRIAL';

  useEffect(() => {
    if (projectId) {
      if (fetchProgramIncrements) fetchProgramIncrements(token, projectId);
      if (fetchSprints) fetchSprints(token, projectId);
      if (fetchTasks) fetchTasks(token, projectId);
    }
  }, [projectId, token, fetchProgramIncrements, fetchSprints, fetchTasks]);

  // Role permissions: Only Administrator can create/delete PIs (Project Manager cannot create PI)
  const canCreate = canCreatePI(currentUser?.role);

  const projectPis = useMemo(() => sortProjectPis(pis, projectId, projects, allSprints), [pis, projectId, projects, allSprints]);
  const piPlan = usePiPlan(projectId);

  const [showCreate, setShowCreate] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [iterationPiId, setIterationPiId] = useState(null);
  const [expanded, setExpanded] = useState(() => new Set());
  const [highlightId, setHighlightId] = useState(null);
  const cardRefs = useRef(new Map());

  const isTrialLimitReached = isTrial && projectPis.length >= 2;

  const handleCreatePiClick = () => {
    if (!canCreate) {
      toast.error('Only Administrators can create Program Increments. Project Managers cannot create PIs.');
      return;
    }
    if (isTrialLimitReached) {
      toast.error('Free Trial limit reached: Maximum 2 Product Increments allowed. Upgrade to Pro for unlimited PIs.');
      setUpgradeOpen(true);
      return;
    }
    setShowCreate(true);
  };

  const handleDeletePi = (piId, piName) => {
    if (!canCreate) {
      toast.error('Only Administrators can delete Program Increments.');
      return;
    }
    if (confirm(`Are you sure you want to delete ${piName}? All iterations under it will also be deleted.`)) {
      deleteProgramIncrement(piId);
      toast.success(`${piName} deleted successfully`);
    }
  };

  const handleOpenIterations = (pi, rowStatus) => {
    if (onOpenIterations) {
      onOpenIterations(pi.id);
      return;
    }
    const currentProject = projects.find((p) => p.id === projectId) || projects[0];
    const targetView = rowStatus === 'COMPLETED' ? '/completed' : '';
    const dest = currentProject ?
    `${getProjectUrl(currentProject, currentUser?.role)}/iterations${targetView}` :
    '/iterations';
    navigate(dest);
  };

  const openCreateIteration = (pi) => {
    if (!canCreate) {
      toast.error('Only Administrators, Project Managers, and Team Leaders can create iterations.');
      return;
    }
    if (!canCreateIterationInPi(pi, allSprints, projectId)) {
      toast.error(`${pi.name} is completed — iterations cannot be added to a completed PI.`);
      return;
    }
    setIterationPiId(pi.id);
  };

  const rows = useMemo(() => {
    return projectPis.map((pi) => {
      const plan = piPlan.find((p) => p.id === pi.id);
      const sprints = [...(plan?.sprints || [])].
      sort((a, b) => (a.startDate || '').localeCompare(b.startDate || '')).
      map((s) => ({
        ...s,
        label: s.displayName ? s.displayName.split(' [')[0] : s.name
      }));

      const sprintIds = new Set(sprints.map((s) => s.id));
      const piTasks = tasks.filter((t) => t.sprintId && sprintIds.has(t.sprintId) && !isCancelledWorkItem(t));
      const done = piTasks.filter((t) => t.status === 'DONE').length;

      const byNumber = sprints.
      map((s) => s.label).
      filter((l) => /^\d+\.\d+$/.test(l)).
      sort(compareIterationNumbers);

      const numberRange =
      byNumber.length > 1 ?
      `${byNumber[0]} – ${byNumber[byNumber.length - 1]}` :
      byNumber[0] || '';

      const derivedStartDate = pi.startDate || plan?.startDate || (sprints[0]?.startDate ?? '');
      const derivedEndDate =
      pi.endDate || plan?.endDate || (sprints[sprints.length - 1]?.endDate ?? '');

      return {
        pi,
        sprints,
        numberRange,
        status: piStatusOf(pi, allSprints, projectId),
        startDate: derivedStartDate,
        endDate: derivedEndDate,
        taskTotal: piTasks.length,
        taskDone: done,
        pct: piTasks.length ? Math.round(done / piTasks.length * 100) : 0
      };
    });
  }, [projectPis, piPlan, tasks, allSprints]);

  useEffect(() => {
    if (!highlightId) return;
    cardRefs.current.get(highlightId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const t = setTimeout(() => setHighlightId(null), 4000);
    return () => clearTimeout(t);
  }, [highlightId, rows]);

  const toggle = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);else
      next.add(id);
      return next;
    });
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-4", "data-product-increments": "" }, /*#__PURE__*/

    React.createElement("div", { className: "card p-4 sm:p-5 flex items-start justify-between gap-4 flex-wrap bg-white rounded-2xl border border-slate-200/90 shadow-2xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-3 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "w-9 h-9 rounded-xl bg-[#f0fdfa] border border-[#ccfbf1] flex items-center justify-center flex-shrink-0 mt-0.5" }, /*#__PURE__*/
    React.createElement(ListTree, { className: "w-5 h-5 text-[#0d9488]" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5 flex-wrap" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-base font-bold text-[#172b4d]" }, "Product Increments"),
    isTrial && /*#__PURE__*/
    React.createElement("span", { className: "px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-[10px] font-extrabold uppercase tracking-wide" },
    projectPis.length, " / 2 PIs (Trial Limit)"
    )

    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed" }, "Plan this project's PIs, then add iterations to each active or planned PI with the dates you choose. Iterations are numbered from their PI (PI 6 → 6.1, 6.2…)."

    ), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-teal-700 mt-1.5 inline-flex items-center gap-1.5 font-medium" }, /*#__PURE__*/
    React.createElement(Info, { className: "w-3.5 h-3.5 text-teal-600 shrink-0" }), /*#__PURE__*/
    React.createElement("span", null, "PIs and iterations are synchronized live with the database.")
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2" },
    isTrial && isTrialLimitReached && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setUpgradeOpen(true),
      className: "px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100/80 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs" }, /*#__PURE__*/

    React.createElement(Crown, { className: "w-3.5 h-3.5 text-amber-600 fill-amber-500/30" }), /*#__PURE__*/
    React.createElement("span", null, "Unlock Unlimited PIs")
    ),


    canCreate && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: handleCreatePiClick,
      className: "btn-primary btn-sm flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer shadow-2xs",
      "data-testid": "project-create-pi" }, /*#__PURE__*/

    React.createElement(Plus, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Create PI")
    )

    )
    ),


    rows.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "card p-8 bg-white rounded-2xl border border-slate-200/90 text-center" }, /*#__PURE__*/
    React.createElement(EmptyState, {
      icon: ListTree,
      title: "No Product Increments yet",
      description:
      canCreate ?
      'Create the first PI for this project. Iterations always belong to a PI, so they can be planned once a PI exists.' :
      'This project has no PI yet. A Project Manager or Team Leader creates PIs here; iterations are generated inside them.',

      action:
      canCreate ?
      {
        label: 'Create PI',
        onClick: handleCreatePiClick
      } :
      undefined }

    )
    ) : /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 xl:grid-cols-2 gap-4" },
    rows.map((row) => {
      const { pi, sprints } = row;
      const isOpen = expanded.has(pi.id);

      return (/*#__PURE__*/
        React.createElement("div", {
          key: pi.id,
          ref: (el) => {
            if (el) cardRefs.current.set(pi.id, el);else
            cardRefs.current.delete(pi.id);
          },
          "data-pi-card": pi.id,
          className: `card p-5 space-y-3 bg-white rounded-2xl border border-slate-200/90 shadow-2xs transition-shadow ${
          highlightId === pi.id ? 'ring-2 ring-[#0d9488] shadow-md' : ''}` }, /*#__PURE__*/



        React.createElement("div", { className: "flex items-center justify-between gap-2 flex-wrap" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2.5 min-w-0" }, /*#__PURE__*/
        React.createElement("span", { className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0d9488] text-white text-xs font-bold shadow-2xs" }, /*#__PURE__*/
        React.createElement(ListTree, { className: "w-3.5 h-3.5" }), " ", pi.name
        ), /*#__PURE__*/
        React.createElement(SprintStatusBadge, { status: row.status })
        ), /*#__PURE__*/

        React.createElement("div", { className: "flex items-center gap-2.5 flex-shrink-0" },
        canCreate && /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => handleDeletePi(pi.id, pi.name),
          className: "inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer",
          title: `Delete ${pi.name}` }, /*#__PURE__*/

        React.createElement(Trash2, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
        React.createElement("span", null, "Delete")
        ),

        canCreate && row.status !== 'COMPLETED' && /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => openCreateIteration(pi),
          className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-[#0f766e] bg-teal-50 hover:bg-[#ccfbf1] border border-[#99f6e4] transition-colors cursor-pointer",
          "data-testid": "pi-create-iteration" }, /*#__PURE__*/

        React.createElement(Plus, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
        React.createElement("span", null, "Create iteration")
        ), /*#__PURE__*/

        React.createElement("button", {
          type: "button",
          onClick: () => handleOpenIterations(pi, row.status),
          className: "inline-flex items-center gap-1 text-xs font-bold text-[#0052cc] hover:underline cursor-pointer",
          "data-testid": "open-pi-iterations" }, /*#__PURE__*/

        React.createElement("span", null, "Open iterations"), /*#__PURE__*/
        React.createElement(ExternalLink, { className: "w-3.5 h-3.5" })
        )
        )
        ),


        pi.title && /*#__PURE__*/
        React.createElement("div", { className: "text-sm font-bold text-[#172b4d] break-words", "data-testid": "pi-title" },
        pi.title
        ),



        (row.startDate || row.endDate) && /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5 text-xs text-slate-600 font-medium tabular-nums" }, /*#__PURE__*/
        React.createElement(CalendarRange, { className: "w-3.5 h-3.5 text-slate-400 shrink-0" }), /*#__PURE__*/
        React.createElement("span", null, formatDay(row.startDate), " – ", formatDay(row.endDate))
        ),



        (pi.description || pi.goal) && /*#__PURE__*/
        React.createElement("p", { className: "flex items-start gap-1.5 text-xs text-[#42526e]" }, /*#__PURE__*/
        React.createElement(Target, { className: "w-3.5 h-3.5 text-slate-400 mt-0.5 flex-shrink-0" }), /*#__PURE__*/
        React.createElement("span", { className: "break-words" }, pi.description || pi.goal)
        ),


        row.status === 'COMPLETED' && /*#__PURE__*/
        React.createElement("p", { className: "text-[11px] text-slate-400" }, "Completed PI — iterations can be viewed but not added."

        ), /*#__PURE__*/



        React.createElement("div", { className: "space-y-1.5 pt-1" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between text-xs text-slate-500" }, /*#__PURE__*/
        React.createElement("span", { className: "font-semibold text-slate-700" },
        sprints.length, " iteration", sprints.length === 1 ? '' : 's',
        row.numberRange && ` · ${row.numberRange}`
        ), /*#__PURE__*/
        React.createElement("span", { className: "tabular-nums font-medium text-slate-600" },
        row.taskTotal > 0 ?
        `${row.taskDone}/${row.taskTotal} assigned items done` :
        'No assigned work items'
        )
        ),
        row.taskTotal > 0 && /*#__PURE__*/React.createElement(ProgressBar, { value: row.pct, height: "sm" })
        ),


        sprints.length > 0 && /*#__PURE__*/
        React.createElement("div", { className: "border-t border-slate-100 pt-2.5" }, /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => toggle(pi.id),
          "aria-expanded": isOpen,
          className: "inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer transition-colors" },

        isOpen ? /*#__PURE__*/React.createElement(ChevronDown, { className: "w-3.5 h-3.5" }) : /*#__PURE__*/React.createElement(ChevronRight, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
        React.createElement("span", null, isOpen ? 'Hide iterations' : 'Show iterations')
        ),
        isOpen && /*#__PURE__*/
        React.createElement("ul", { className: "mt-2 divide-y divide-slate-100 bg-slate-50/60 rounded-xl p-2 border border-slate-100" },
        sprints.map((s) => /*#__PURE__*/
        React.createElement("li", {
          key: s.id,
          className: "flex items-center justify-between gap-2 py-2 px-2 text-xs hover:bg-white rounded-lg transition-colors" }, /*#__PURE__*/

        React.createElement("span", { className: "font-bold text-[#172b4d]" }, s.label), /*#__PURE__*/
        React.createElement("span", { className: "text-slate-500 tabular-nums flex-1 text-right mr-3 font-medium text-[11px]" },
        formatDay(s.startDate), " – ", formatDay(s.endDate)
        ), /*#__PURE__*/
        React.createElement(SprintStatusBadge, { status: s.status })
        )
        )
        )

        )

        ));

    })
    ), /*#__PURE__*/



    React.createElement(CreatePIModal, {
      projectId: projectId,
      isOpen: showCreate,
      onClose: () => setShowCreate(false),
      onCreated: (pi) => {
        setHighlightId(pi.id);
      },
      onUpgrade: () => setUpgradeOpen(true) }
    ), /*#__PURE__*/


    React.createElement(CreateIterationModal, {
      projectId: projectId,
      isOpen: !!iterationPiId,
      initialPiId: iterationPiId || undefined,
      onClose: () => setIterationPiId(null),
      onCreated: (created) => {
        const firstCreated = Array.isArray(created) ? created[0] : created;
        const piId = firstCreated?.piId;
        if (piId) {
          setExpanded((prev) => new Set(prev).add(piId));
          setHighlightId(piId);
        }
      } }
    ), /*#__PURE__*/


    React.createElement(UpgradeModal, {
      isOpen: upgradeOpen,
      onClose: () => setUpgradeOpen(false) }
    )
    ));

};