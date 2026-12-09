import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarRange,
  Plus,
  FolderKanban,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Layers,
  ExternalLink,
  ChevronRight,
  X,
  Check,
  Sparkles,
  Trash2,
  Pencil,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { formatDate } from '../../utils/dateUtils';
import { getProjectUrl } from '../../utils/idUtils';
import { computeProjectCardMetrics } from '../../utils/sprintIssues';
import { ProgressBar } from '../../components/common/ProgressBar';
import { Avatar } from '../../components/common/Avatar';
import { EmptyState } from '../../components/common/EmptyState';
import { CreateProjectModal } from './CreateProjectModal';
import { TransferProjectPiModal } from '../../components/projects/TransferProjectPiModal';

const DURATION_PRESETS = [
  { id: '2M', months: 2, label: '2 Months' },
  { id: '3M', months: 3, label: '3 Months' },
  { id: '6M', months: 6, label: '6 Months' },
  { id: 'CUSTOM', months: null, label: 'Custom Dates' },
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

const PI_STATUS_BADGE = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PLANNED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  COMPLETED: 'bg-slate-100 text-slate-600 border-slate-200',
};

const isProjectInPi = (project, pi, sprintsList) => {
  if (!project || project.isArchived || !pi) return false;
  if (project.piId === pi.id) return true;
  if (!project.piId && pi.projectId === project.id) return true;
  if ((project.piAllocations || []).some((a) => a.piId === pi.id)) return true;
  if ((pi.projectAllocations || []).some((a) => a.projectId === project.id)) return true;
  if ((sprintsList || []).some((s) => s.projectId === project.id && s.piId === pi.id && !s.isArchived)) return true;
  return false;
};

export const AdminProgramIncrementsPage = () => {
  const { piId } = useParams();
  const navigate = useNavigate();
  const { currentUser, token } = useAuthStore();
  const {
    pis,
    projects,
    tasks,
    sprints,
    users,
    fetchProgramIncrements,
    fetchProjects,
    fetchTasks,
    fetchSprints,
    fetchUsers,
    createProgramIncrement,
    createAdminProgramIncrement,
    updateProgramIncrement,
    deleteProgramIncrement,
  } = useAppStore();

  const [showCreatePiModal, setShowCreatePiModal] = useState(false);
  const [editingPi, setEditingPi] = useState(null);
  const [createProjectForPiId, setCreateProjectForPiId] = useState(null);
  const [transferTargetProject, setTransferTargetProject] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Create PI Form
  const [piNumber, setPiNumber] = useState('1');
  const [piTitle, setPiTitle] = useState('');
  const [piGoal, setPiGoal] = useState('');
  const [piPreset, setPiPreset] = useState('3M');
  const [piDurationMonths, setPiDurationMonths] = useState(3);
  const [piStartDate, setPiStartDate] = useState('');
  const [piEndDate, setPiEndDate] = useState('');
  const [piStatus, setPiStatus] = useState('ACTIVE');
  const [creatingPi, setCreatingPi] = useState(false);

  useEffect(() => {
    if (fetchProgramIncrements) fetchProgramIncrements(token);
    if (fetchProjects) fetchProjects(token);
    if (fetchTasks) fetchTasks(token);
    if (fetchSprints) fetchSprints(token);
    if (fetchUsers) fetchUsers(token);
  }, [fetchProgramIncrements, fetchProjects, fetchTasks, fetchSprints, fetchUsers, token]);

  const sortedPis = useMemo(
    () => [...(pis || [])].sort((a, b) => Number(a.number) - Number(b.number)),
    [pis]
  );

  const selectedPi = useMemo(
    () => (piId ? sortedPis.find((p) => p.id === piId) || null : null),
    [piId, sortedPis]
  );

  const nextPiNumber = useMemo(
    () => (sortedPis.length > 0 ? Math.max(...sortedPis.map((p) => Number(p.number) || 0)) + 1 : 1),
    [sortedPis]
  );

  const openCreatePiModal = () => {
    const today = new Date().toISOString().slice(0, 10);
    setEditingPi(null);
    setPiNumber(String(nextPiNumber));
    setPiTitle('');
    setPiGoal('');
    setPiPreset('3M');
    setPiDurationMonths(3);
    setPiStartDate(today);
    setPiEndDate(computeEndIso(today, 3));
    setPiStatus(sortedPis.some((p) => p.status === 'ACTIVE') ? 'PLANNED' : 'ACTIVE');
    setShowCreatePiModal(true);
  };

  const openEditPiModal = (pi, e) => {
    if (e) e.stopPropagation();
    setEditingPi(pi);
    setPiNumber(String(pi.number || 1));
    setPiTitle(pi.title || '');
    setPiGoal(pi.goal || '');
    const dur = pi.durationMonths || null;
    setPiPreset(dur === 2 ? '2M' : dur === 3 ? '3M' : dur === 6 ? '6M' : 'CUSTOM');
    setPiDurationMonths(dur);
    setPiStartDate(pi.startDate ? String(pi.startDate).slice(0, 10) : '');
    setPiEndDate(pi.endDate ? String(pi.endDate).slice(0, 10) : '');
    setPiStatus(pi.status || 'PLANNED');
    setShowCreatePiModal(true);
  };

  const handlePresetClick = (preset) => {
    setPiPreset(preset.id);
    if (preset.months) {
      setPiDurationMonths(preset.months);
      if (piStartDate) {
        setPiEndDate(computeEndIso(piStartDate, preset.months));
      }
    } else {
      setPiDurationMonths(null);
    }
  };

  const handleStartDateChange = (val) => {
    setPiStartDate(val);
    if (piPreset !== 'CUSTOM' && piDurationMonths) {
      setPiEndDate(computeEndIso(val, piDurationMonths));
    }
  };

  const handleCreatePiSubmit = async (e) => {
    e.preventDefault();
    const num = Number(piNumber);
    if (!Number.isInteger(num) || num < 1) {
      toast.error('PI Number must be a positive whole number');
      return;
    }
    if (!piStartDate || !piEndDate) {
      toast.error('Start and End dates are required');
      return;
    }
    if (piEndDate < piStartDate) {
      toast.error('End date must be on or after start date');
      return;
    }
    try {
      setCreatingPi(true);
      if (editingPi) {
        const updated = await updateProgramIncrement(editingPi.id, {
          name: `PI ${num}`,
          title: piTitle.trim() || null,
          goal: piGoal.trim() || '',
          status: piStatus,
          durationMonths: piDurationMonths || null,
          startDate: piStartDate,
          endDate: piEndDate,
        });
        toast.success(`${updated?.name || `PI ${num}`} updated`);
      } else {
        const created = await (createAdminProgramIncrement || createProgramIncrement)({
          organizationId: currentUser?.organizationId || 'org-001',
          projectId: null,
          number: num,
          name: `PI ${num}`,
          title: piTitle.trim() || undefined,
          goal: piGoal.trim() || undefined,
          status: piStatus,
          durationMonths: piDurationMonths || undefined,
          startDate: piStartDate,
          endDate: piEndDate,
          createdById: currentUser?.id,
        });
        toast.success(
          `${created?.name || `PI ${num}`}${piDurationMonths ? ` (${piDurationMonths} Months)` : ''} created`
        );
      }
      setShowCreatePiModal(false);
      setEditingPi(null);
    } catch (err) {
      toast.error(err?.message || (editingPi ? 'Failed to update PI' : 'Failed to create PI'));
    } finally {
      setCreatingPi(false);
    }
  };

  const handleStatusChange = async (pi, nextStatus, e) => {
    if (e) e.stopPropagation();
    try {
      await updateProgramIncrement(pi.id, { status: nextStatus });
      toast.success(`${pi.name} marked as ${nextStatus}`);
    } catch (err) {
      toast.error(err?.message || 'Failed to update PI status');
    }
  };

  const handleDeleteEmptyPi = async (pi, e) => {
    if (e) e.stopPropagation();
    const activeProjs = (projects || []).filter(
      (p) => !p.isArchived && (p.piId === pi.id || pi.projectId === p.id)
    );
    if (activeProjs.length > 0) {
      toast.error(`Move or transfer all ${activeProjs.length} project(s) out of ${pi.name} first`);
      return;
    }
    try {
      await deleteProgramIncrement(pi.id);
      toast.success(`${pi.name} deleted`);
      if (piId === pi.id) navigate('/admin/pis');
    } catch (err) {
      toast.error(err?.message || 'Failed to delete PI');
    }
  };

  const visiblePis = useMemo(() => {
    if (statusFilter === 'ALL') return sortedPis;
    return sortedPis.filter((p) => (p.status || 'PLANNED') === statusFilter);
  }, [sortedPis, statusFilter]);

  const unassignedProjects = useMemo(
    () => (projects || []).filter((p) => !p.isArchived && !p.piId),
    [projects]
  );

  const piModalNode = showCreatePiModal && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-scale-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 text-teal-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {editingPi ? `Edit ${editingPi.name}` : 'Create Program Increment'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Choose a 2, 3, or 6-month PI cycle to organize projects
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowCreatePiModal(false);
              setEditingPi(null);
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCreatePiSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="text-xs font-bold text-slate-700">PI Duration</label>
            <div className="grid grid-cols-4 gap-2 mt-1.5">
              {DURATION_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePresetClick(preset)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    piPreset === preset.id
                      ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700">PI Number</label>
              <input
                type="number"
                min={1}
                disabled={Boolean(editingPi)}
                value={piNumber}
                onChange={(e) => setPiNumber(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold focus:outline-none focus:border-teal-500 disabled:bg-slate-100"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Status</label>
              <select
                value={piStatus}
                onChange={(e) => setPiStatus(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold focus:outline-none focus:border-teal-500"
              >
                <option value="ACTIVE">Active</option>
                <option value="PLANNED">Planned</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Start Date</label>
              <input
                type="date"
                value={piStartDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-teal-500"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">End Date</label>
              <input
                type="date"
                value={piEndDate}
                onChange={(e) => {
                  setPiEndDate(e.target.value);
                  if (piPreset !== 'CUSTOM') setPiPreset('CUSTOM');
                }}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-teal-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">PI Goal / Objectives</label>
            <textarea
              rows={2}
              value={piGoal}
              onChange={(e) => setPiGoal(e.target.value)}
              placeholder="Key milestones across all projects in this PI..."
              className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-teal-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setShowCreatePiModal(false);
                setEditingPi(null);
              }}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingPi}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer shadow-xs"
            >
              <Check className="w-3.5 h-3.5" />
              {creatingPi
                ? 'Saving...'
                : editingPi
                  ? 'Save Changes'
                  : `Create PI ${piNumber}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  // Drill-down: Inside a specific PI (/admin/pis/:piId) -> show & create projects inside this PI
  if (piId) {
    if (!selectedPi) {
      return (
        <div className="space-y-4 animate-fade-in font-sans">
          <button
            type="button"
            onClick={() => navigate('/admin/pis')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-teal-700 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Program Increments
          </button>
          <div className="card p-8 text-center text-xs text-slate-500">
            Program Increment not found or loading...
          </div>
        </div>
      );
    }

    const piProjects = (projects || []).filter((p) => isProjectInPi(p, selectedPi, sprints));

    return (
      <div className="space-y-4 animate-fade-in font-sans">
        {/* Top Breadcrumb + Create Project CTA */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => navigate('/admin/pis')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-teal-700 transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Program Increments
            </button>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {selectedPi.name}
              </h1>
              {selectedPi.durationMonths && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                  <Clock className="w-3 h-3" />
                  {selectedPi.durationMonths}{' '}
                  {selectedPi.durationMonths === 1 ? 'Month' : 'Months'}
                </span>
              )}
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${
                  PI_STATUS_BADGE[selectedPi.status] || PI_STATUS_BADGE.PLANNED
                }`}
              >
                {selectedPi.status || 'PLANNED'}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 flex-wrap">
              <span className="inline-flex items-center gap-1 font-medium">
                <CalendarRange className="w-3.5 h-3.5 text-slate-400" />
                {selectedPi.startDate ? formatDate(selectedPi.startDate) : 'TBD'} →{' '}
                {selectedPi.endDate ? formatDate(selectedPi.endDate) : 'TBD'}
              </span>
              {selectedPi.goal && (
                <span className="text-slate-600">· Goal: {selectedPi.goal}</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {selectedPi.status !== 'ACTIVE' && selectedPi.status !== 'COMPLETED' && (
              <button
                type="button"
                onClick={(e) => handleStatusChange(selectedPi, 'ACTIVE', e)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 cursor-pointer"
              >
                Set Active
              </button>
            )}
            <button
              type="button"
              onClick={() => setCreateProjectForPiId(selectedPi.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Project in {selectedPi.name}</span>
            </button>
          </div>
        </div>

        {/* Projects Grid Inside Selected PI */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-extrabold uppercase tracking-wider text-[11px] text-slate-500 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-teal-600" />
              Projects inside {selectedPi.name} ({piProjects.length})
            </span>
          </div>

          {piProjects.length === 0 ? (
            <EmptyState
              title={`No projects inside ${selectedPi.name} yet`}
              description={`Create one or more projects inside ${selectedPi.name} to start planning iterations and work items.`}
              action={{
                label: `Create Project in ${selectedPi.name}`,
                onClick: () => setCreateProjectForPiId(selectedPi.id),
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {piProjects.map((project) => {
                const pm = (users || []).find((u) => u.id === project.projectManagerId);
                const metrics = computeProjectCardMetrics(project, tasks, sprints, selectedPi.id);
                const piProjectSprints = (sprints || []).filter(
                  (s) => s.projectId === project.id && s.piId === selectedPi.id && !s.isArchived
                );
                const hasIncompleteWorkInPi =
                  piProjectSprints.some((s) => s.status !== 'COMPLETED') ||
                  metrics.totalTasks > metrics.doneTasks;
                const currentAlloc =
                  (project.piAllocations || []).find((a) => a.piId === selectedPi.id) ||
                  (selectedPi.projectAllocations || []).find((a) => a.projectId === project.id);
                const rolledOverFromPi = currentAlloc?.transferredFromPiId
                  ? sortedPis.find((p) => p.id === currentAlloc.transferredFromPiId)
                  : null;
                const rolledOutToPi =
                  currentAlloc?.status === 'TRANSFERRED' && currentAlloc?.transferredToPiId
                    ? sortedPis.find((p) => p.id === currentAlloc.transferredToPiId)
                    : null;

                return (
                  <div
                    key={project.id}
                    onClick={() => navigate(getProjectUrl(project, 'ADMIN'))}
                    className="p-4 rounded-xl border border-slate-200/90 hover:border-teal-300 bg-white hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {project.key && (
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                              {project.key}
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              project.status === 'COMPLETED'
                                ? 'bg-emerald-50 text-emerald-700'
                                : project.status === 'ACTIVE'
                                  ? 'bg-teal-50 text-teal-700'
                                  : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            {project.status}
                          </span>
                          {rolledOverFromPi && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                              From {rolledOverFromPi.name}
                            </span>
                          )}
                          {rolledOutToPi && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                              Unfinished → {rolledOutToPi.name}
                            </span>
                          )}
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-300" />
                      </div>

                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900 truncate">
                          {project.name}
                        </h3>
                        <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                          {project.description || project.category || 'Software project'}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                          <span>
                            {metrics.doneTasks}/{metrics.totalTasks} Work Items
                          </span>
                          <span>{metrics.completionRate}%</span>
                        </div>
                        <ProgressBar value={metrics.completionRate} size="sm" />
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {pm && (
                          <Avatar
                            name={pm.name}
                            color={pm.avatarColor}
                            size="xs"
                            imageUrl={pm.avatarUrl}
                          />
                        )}
                        <span className="text-[11px] font-semibold text-slate-700 truncate">
                          {pm?.name || 'Unassigned PM'}
                        </span>
                      </div>

                      {project.status !== 'COMPLETED' && hasIncompleteWorkInPi ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTransferTargetProject(project);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition cursor-pointer shrink-0"
                          title="Move unfinished sprints & work items to next PI"
                        >
                          <ArrowRightLeft className="w-3 h-3" />
                          Transfer PI
                        </button>
                      ) : rolledOutToPi ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Done in {selectedPi.name}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Done
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {createProjectForPiId && (
          <CreateProjectModal
            defaultPiId={createProjectForPiId}
            onClose={() => setCreateProjectForPiId(null)}
          />
        )}

        {transferTargetProject && (
          <TransferProjectPiModal
            project={transferTargetProject}
            sourcePiId={selectedPi.id}
            onClose={() => setTransferTargetProject(null)}
          />
        )}

        {piModalNode}
      </div>
    );
  }

  // Level 1: Clean List of PIs (PI 1, PI 2, ...) -> Click a PI to open its Projects
  return (
    <div className="space-y-4 animate-fade-in font-sans">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Program Increments (PI)
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
              {sortedPis.length} PI{sortedPis.length === 1 ? '' : 's'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Select any PI to view or create projects inside it, or create a new 2, 3, or 6-month PI.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreatePiModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create PI</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white px-3.5 py-2.5 rounded-xl border border-slate-200/90 shadow-2xs flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-1 bg-slate-100/90 p-0.5 rounded-xl">
          {[
            { id: 'ALL', label: 'All PIs' },
            { id: 'ACTIVE', label: 'Active' },
            { id: 'PLANNED', label: 'Planned' },
            { id: 'COMPLETED', label: 'Completed' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-teal-700 font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Click a PI to open its projects
        </div>
      </div>

      {/* Clean PI List (PI 1, PI 2, ...) */}
      {visiblePis.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No Program Increments yet"
            description="Create your first 2, 3, or 6-month PI, then open it to create projects inside."
            action={{ label: 'Create First PI', onClick: openCreatePiModal }}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visiblePis.map((pi) => {
            const piProjects = (projects || []).filter((p) => isProjectInPi(p, pi, sprints));
            const avgCompletion =
              piProjects.length > 0
                ? Math.round(
                    piProjects.reduce(
                      (acc, proj) =>
                        acc + computeProjectCardMetrics(proj, tasks, sprints, pi.id).completionRate,
                      0
                    ) / piProjects.length
                  )
                : 0;

            return (
              <div
                key={pi.id}
                onClick={() => navigate(`/admin/pis/${pi.id}`)}
                className="bg-white rounded-2xl border border-slate-200/90 hover:border-teal-400 shadow-2xs hover:shadow-xs transition-all cursor-pointer p-5 flex flex-col justify-between gap-4 group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-lg bg-indigo-600 text-white text-xs font-extrabold tracking-wide">
                        {pi.name}
                      </span>
                      {pi.durationMonths && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                          <Clock className="w-3 h-3" />
                          {pi.durationMonths} {pi.durationMonths === 1 ? 'Month' : 'Months'}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                          PI_STATUS_BADGE[pi.status] || PI_STATUS_BADGE.PLANNED
                        }`}
                      >
                        {pi.status || 'PLANNED'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => openEditPiModal(pi, e)}
                        title="Rename or edit PI"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {piProjects.length === 0 && (
                        <button
                          type="button"
                          onClick={(e) => handleDeleteEmptyPi(pi, e)}
                          title="Delete empty PI"
                          className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                      <CalendarRange className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {pi.startDate ? formatDate(pi.startDate) : 'TBD'} →{' '}
                        {pi.endDate ? formatDate(pi.endDate) : 'TBD'}
                      </span>
                    </div>
                    {pi.goal && (
                      <p className="text-[11.5px] text-slate-500 line-clamp-2 mt-2">
                        {pi.goal}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg">
                      <FolderKanban className="w-3.5 h-3.5 text-teal-600" />
                      {piProjects.length} {piProjects.length === 1 ? 'Project' : 'Projects'}
                    </span>
                    {piProjects.length > 0 && (
                      <span className="text-[11px] font-semibold text-slate-500">
                        {avgCompletion}% avg
                      </span>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 group-hover:translate-x-0.5 transition-transform">
                    Open {pi.name}
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Unassigned Legacy Projects Notice */}
      {unassignedProjects.length > 0 && (
        <div className="bg-amber-50/50 rounded-2xl border border-amber-200/80 p-4 space-y-2.5">
          <div className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
            <FolderKanban className="w-4 h-4 text-amber-600" />
            Projects not yet assigned to a PI ({unassignedProjects.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {unassignedProjects.map((proj) => (
              <div
                key={proj.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-xs"
              >
                <span className="font-bold text-slate-800">{proj.name}</span>
                <button
                  type="button"
                  onClick={() => setTransferTargetProject(proj)}
                  className="text-teal-700 font-bold hover:underline cursor-pointer"
                >
                  Assign to PI →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {piModalNode}

      {transferTargetProject && (
        <TransferProjectPiModal
          project={transferTargetProject}
          onClose={() => setTransferTargetProject(null)}
        />
      )}
    </div>
  );
};
