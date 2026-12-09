import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, CalendarRange, Check, Plus, X, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';

const DURATION_OPTIONS = [
  { months: 2, label: '2 Months' },
  { months: 3, label: '3 Months' },
  { months: 6, label: '6 Months' },
];

function computeEndIso(startIso, months) {
  if (!startIso || !months) return '';
  const [y, m, d] = startIso.split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCMonth(dt.getUTCMonth() + Number(months));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export const TransferProjectPiModal = ({ project, sourcePiId = null, onClose, onTransferred }) => {
  const { pis, tasks, sprints, createProgramIncrement, createAdminProgramIncrement, transferProjectToPi } = useAppStore();
  const { currentUser } = useAuthStore();

  const effectiveSourcePiId = sourcePiId || project?.piId || '';

  const sourcePi = useMemo(
    () => (pis || []).find((p) => p.id === effectiveSourcePiId) || null,
    [pis, effectiveSourcePiId]
  );

  const candidateTargetPis = useMemo(
    () =>
      (pis || [])
        .filter((p) => p.id !== effectiveSourcePiId && p.status !== 'COMPLETED')
        .sort((a, b) => a.number - b.number),
    [pis, effectiveSourcePiId]
  );

  const [targetPiId, setTargetPiId] = useState('');
  const [moveIncompleteToBacklog, setMoveIncompleteToBacklog] = useState(true);
  const [extendTargetDate, setExtendTargetDate] = useState(true);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Quick-create next PI inline when needed
  const [showQuickCreatePi, setShowQuickCreatePi] = useState(false);
  const [quickDuration, setQuickDuration] = useState(3);
  const [quickStart, setQuickStart] = useState('');
  const [quickTitle, setQuickTitle] = useState('');

  useEffect(() => {
    if (candidateTargetPis.length > 0 && !targetPiId) {
      const nextAfterSource = sourcePi
        ? candidateTargetPis.find((p) => p.number > sourcePi.number)
        : null;
      setTargetPiId((nextAfterSource || candidateTargetPis[0]).id);
    }
  }, [candidateTargetPis, sourcePi, targetPiId]);

  useEffect(() => {
    const baseStart = sourcePi?.endDate
      ? (() => {
          const d = new Date(sourcePi.endDate);
          d.setUTCDate(d.getUTCDate() + 1);
          return d.toISOString().slice(0, 10);
        })()
      : new Date().toISOString().slice(0, 10);
    setQuickStart(baseStart);
  }, [sourcePi]);

  const { incompleteSprintsCount, incompleteTasksCount, completedTasksCount } = useMemo(() => {
    if (!project) return { incompleteSprintsCount: 0, incompleteTasksCount: 0, completedTasksCount: 0 };
    const sourceSprints = (sprints || []).filter(
      (s) => s.projectId === project.id && !s.isArchived && (!effectiveSourcePiId || s.piId === effectiveSourcePiId)
    );
    const sourceSprintIds = new Set(sourceSprints.map((s) => s.id));
    const incSprints = sourceSprints.filter((s) => s.status !== 'COMPLETED').length;

    const scopedItems = (tasks || []).filter((t) => {
      if (t.projectId !== project.id) return false;
      if (t.status === 'CANCELLED' || (t.status === 'DONE' && t.resolution === 'CANCELLED')) return false;
      if (!effectiveSourcePiId) return true;
      if (t.sprintId) return sourceSprintIds.has(t.sprintId);
      if (t.piId) return t.piId === effectiveSourcePiId;
      return project.piId === effectiveSourcePiId;
    });

    const incItems = scopedItems.filter((t) => t.status !== 'DONE').length;
    const doneItems = scopedItems.filter((t) => t.status === 'DONE').length;
    return { incompleteSprintsCount: incSprints, incompleteTasksCount: incItems, completedTasksCount: doneItems };
  }, [tasks, sprints, project, effectiveSourcePiId]);

  if (!project) return null;

  const nextPiNum = (pis || []).length > 0
    ? Math.max(...pis.map((p) => Number(p.number) || 0)) + 1
    : 1;

  const handleQuickCreateAndSelect = async () => {
    try {
      setSubmitting(true);
      const endDate = computeEndIso(quickStart, quickDuration);
      const created = await (createAdminProgramIncrement || createProgramIncrement)({
        organizationId: project.organizationId || 'org-001',
        number: nextPiNum,
        title: quickTitle.trim() || undefined,
        durationMonths: quickDuration,
        startDate: quickStart,
        endDate,
        status: 'PLANNED',
        createdById: currentUser?.id,
      });
      if (created?.id) {
        setTargetPiId(created.id);
        setShowQuickCreatePi(false);
        toast.success(`${created.name} (${quickDuration} Months) created`);
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to create next PI');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!targetPiId) {
      toast.error('Please select or create a target PI');
      return;
    }
    try {
      setSubmitting(true);
      const res = await transferProjectToPi(project.id, {
        sourcePiId: effectiveSourcePiId || undefined,
        targetPiId,
        moveIncompleteToBacklog,
        extendTargetDate,
        notes,
      });
      const targetPi = (pis || []).find((p) => p.id === targetPiId);
      const movedSprints = res?.movedIncompleteSprintsCount ?? 0;
      const movedItems = res?.movedIncompleteTaskCount ?? 0;
      toast.success(
        `Carried over ${movedSprints} sprint(s) & ${movedItems} incomplete item(s) to ${targetPi?.name || 'next PI'} · Completed work stays in ${sourcePi?.name || 'source PI'}`
      );
      onTransferred?.(res);
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Failed to transfer project');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-scale-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
              <ArrowRightLeft className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Transfer Incomplete Work to Next PI</h3>
              <p className="text-[11px] text-slate-500">
                Moves only unfinished sprints &amp; tasks, epics, subtasks, bugs for {project.name} ({project.key || project.id})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Current PI</div>
              <div className="text-xs font-bold text-slate-800 mt-0.5">
                {sourcePi ? `${sourcePi.name}${sourcePi.title ? ` — ${sourcePi.title}` : ''}` : 'Unassigned'}
              </div>
            </div>
            <ArrowRightLeft className="w-4 h-4 text-slate-400 shrink-0" />
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Project Status</div>
              <div className="text-xs font-bold text-teal-700 mt-0.5">
                {project.status} ({project.progress || 0}%)
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">Target Program Increment</label>
              <button
                type="button"
                onClick={() => setShowQuickCreatePi((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                {showQuickCreatePi ? 'Cancel Quick PI' : 'Create Next PI'}
              </button>
            </div>

            {!showQuickCreatePi ? (
              candidateTargetPis.length === 0 ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>No other upcoming PI exists yet. Click &ldquo;Create Next PI&rdquo; above to add PI {nextPiNum}.</span>
                </div>
              ) : (
                <select
                  value={targetPiId}
                  onChange={(e) => setTargetPiId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-500"
                  required
                >
                  {candidateTargetPis.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.title ? ` — ${p.title}` : ''}
                      {p.durationMonths ? ` (${p.durationMonths} Months)` : ''}
                      {p.startDate && p.endDate ? ` · ${p.startDate} → ${p.endDate}` : ''}
                    </option>
                  ))}
                </select>
              )
            ) : (
              <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-teal-900">Quick-Create PI {nextPiNum}</span>
                  <div className="flex items-center gap-1">
                    {DURATION_OPTIONS.map((opt) => (
                      <button
                        key={opt.months}
                        type="button"
                        onClick={() => setQuickDuration(opt.months)}
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold cursor-pointer border ${
                          quickDuration === opt.months
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500">Start Date</label>
                    <input
                      type="date"
                      value={quickStart}
                      onChange={(e) => setQuickStart(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500">Computed End Date</label>
                    <div className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700 mt-0.5">
                      {computeEndIso(quickStart, quickDuration) || '—'}
                    </div>
                  </div>
                </div>
                <input
                  type="text"
                  placeholder={`PI ${nextPiNum} Title (optional)`}
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <button
                  type="button"
                  disabled={submitting || !quickStart}
                  onClick={handleQuickCreateAndSelect}
                  className="w-full py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs cursor-pointer"
                >
                  Create PI {nextPiNum} &amp; Select
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50/70 cursor-pointer">
              <input
                type="checkbox"
                checked={moveIncompleteToBacklog}
                onChange={(e) => setMoveIncompleteToBacklog(e.target.checked)}
                className="mt-0.5 accent-teal-600"
              />
              <div>
                <div className="font-bold text-slate-800">
                  Carry over {incompleteSprintsCount} incomplete sprint(s) &amp; {incompleteTasksCount} incomplete item(s)
                </div>
                <div className="text-[11px] text-slate-500">
                  Incomplete Tasks, Epics, Subtasks &amp; Bugs move to target PI; {completedTasksCount} completed item(s) &amp; completed sprints stay in {sourcePi?.name || 'current PI'}.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50/70 cursor-pointer">
              <input
                type="checkbox"
                checked={extendTargetDate}
                onChange={(e) => setExtendTargetDate(e.target.checked)}
                className="mt-0.5 accent-teal-600"
              />
              <div>
                <div className="font-bold text-slate-800">Align project target date to Target PI end date</div>
                <div className="text-[11px] text-slate-500">
                  Updates the project deadline automatically to match the new PI schedule.
                </div>
              </div>
            </label>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Rollover Reason / Notes (Optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Carrying over remaining QA & deployment tasks"
              className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-teal-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !targetPiId}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold cursor-pointer shadow-xs"
            >
              <Check className="w-3.5 h-3.5" />
              {submitting ? 'Transferring...' : 'Transfer Incomplete Work'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
