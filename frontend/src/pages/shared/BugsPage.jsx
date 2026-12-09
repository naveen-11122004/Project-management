import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bug as BugIcon, Plus, Search, Filter, ChevronDown, ChevronRight,
  Clock, MessageSquare, Paperclip, FileIcon, ExternalLink, X, Image as ImageIcon, Upload
} from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { BugStatusBadge, BugSeverityBadge } from '../../components/common/Badges';
import { Avatar } from '../../components/common/Avatar';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate, formatTimeAgo } from '../../utils/dateUtils';
import { formatFileSize, getFileCategory } from '../../utils/fileConfig';
import { displayStatusLabel } from '../../utils/roleUtils';
import { toUrlId } from '../../utils/idUtils';
import { toast } from 'sonner';

export const BugsPage = () => {
  const navigate = useNavigate();
  const {
    bugs, users, projects, tasks, fileRecords,
    updateBugStatus, assignBug, createBug, fetchTasks, fetchUsers
  } = useAppStore();
  const { currentUser, token } = useAuthStore();

  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [projectFilter, setProjectFilter] = useState('ALL');
  const [expandedBugId, setExpandedBugId] = useState(null);

  // Modal State for reporting a new bug
  const [showReportModal, setShowReportModal] = useState(false);
  const [newBugProjectId, setNewBugProjectId] = useState('');
  const [newBugTitle, setNewBugTitle] = useState('');
  const [newBugDescription, setNewBugDescription] = useState('');
  const [newBugSteps, setNewBugSteps] = useState('');
  const [newBugEnvironment, setNewBugEnvironment] = useState('');
  const [newBugSeverity, setNewBugSeverity] = useState('MAJOR');
  const [newBugAssigneeId, setNewBugAssigneeId] = useState('');
  const [newBugScreenshots, setNewBugScreenshots] = useState([]);
  const [isSubmittingBug, setIsSubmittingBug] = useState(false);
  const screenshotInputRef = useRef(null);

  // Fetch backend work items & users on mount to ensure fresh database data
  useEffect(() => {
    fetchTasks(token);
    fetchUsers(token);
  }, [fetchTasks, fetchUsers, token]);

  // Set default project when projects load
  useEffect(() => {
    if (projects && projects.length > 0 && !newBugProjectId) {
      setNewBugProjectId(projects[0].id);
    }
  }, [projects, newBugProjectId]);

  // Combine store bugs with work items of type BUG_FIX / BUG from backend
  const allBugs = useMemo(() => {
    const combined = [...bugs];
    const seen = new Set(
      combined.map((b) => b.id).concat(combined.map((b) => b.key)).filter(Boolean)
    );

    tasks
      .filter((t) => t.type === 'BUG_FIX' || t.type === 'BUG')
      .forEach((t) => {
        const bugKey = t.key || t.issueKey || t.id;
        if (!seen.has(bugKey) && !seen.has(t.id)) {
          seen.add(bugKey);
          seen.add(t.id);
          combined.push({
            id: bugKey,
            realId: t.id,
            key: t.key,
            title: t.title,
            description: t.description || '',
            severity: t.priority || 'MEDIUM',
            status:
              t.status === 'TODO'
                ? 'OPEN'
                : t.status === 'DONE'
                ? 'CLOSED'
                : t.status === 'TESTING' || t.status === 'BUG_FIX'
                ? 'FIXED'
                : t.status === 'RETEST'
                ? 'RETESTING'
                : t.status,
            projectId: t.projectId,
            reportedById: t.reporterId,
            assignedToId: t.assigneeId,
            taskId: t.parentId || null,
            attachments: Array.isArray(t.attachments)
              ? t.attachments.map((a) => (typeof a === 'string' ? { id: a, fileName: a } : a))
              : [],
            createdAt: t.createdAt,
            updatedAt: t.updatedAt
          });
        }
      });
    return combined;
  }, [bugs, tasks]);

  const filteredBugs = useMemo(() => {
    let result = allBugs;
    if (projectFilter !== 'ALL') {
      result = result.filter((b) => b.projectId === projectFilter);
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (b) =>
          b.title?.toLowerCase().includes(q) ||
          b.description?.toLowerCase().includes(q) ||
          b.id?.toLowerCase().includes(q) ||
          b.key?.toLowerCase().includes(q)
      );
    }
    if (severityFilter !== 'ALL') result = result.filter((b) => b.severity === severityFilter);
    if (statusFilter !== 'ALL') result = result.filter((b) => b.status === statusFilter);
    return result;
  }, [allBugs, search, severityFilter, statusFilter, projectFilter]);

  const stats = useMemo(
    () => ({
      total: allBugs.length,
      open: allBugs.filter((b) => b.status === 'OPEN').length,
      inProgress: allBugs.filter((b) => b.status === 'IN_PROGRESS').length,
      fixed: allBugs.filter((b) => b.status === 'FIXED').length,
      critical: allBugs.filter(
        (b) => (b.severity === 'CRITICAL' || b.severity === 'BLOCKER') && b.status !== 'CLOSED'
      ).length
    }),
    [allBugs]
  );

  const processImageFiles = (files) => {
    if (!files || files.length === 0) return;
    const imageFiles = Array.from(files).filter((f) => f.type && f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      toast.error('Please upload image files (PNG, JPG, WebP, GIF)');
      return;
    }

    imageFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target.result;
        const newScreenshot = {
          id: `ss-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          fileName: file.name || `screenshot_${new Date().toISOString().replace(/[:.]/g, '-')}.png`,
          fileSize: file.size,
          fileType: file.type || 'image/png',
          url: dataUrl,
          dataUrl: dataUrl,
          createdAt: new Date().toISOString()
        };
        setNewBugScreenshots((prev) => [...prev, newScreenshot]);
      };
      reader.readAsDataURL(file);
    });
    toast.success(`Attached ${imageFiles.length} screenshot${imageFiles.length > 1 ? 's' : ''}`);
  };

  const handlePasteScreenshots = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    const imageItems = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf('image') !== -1) {
        imageItems.push(items[i]);
      }
    }

    if (imageItems.length > 0) {
      e.preventDefault();
      imageItems.forEach((item, idx) => {
        const file = item.getAsFile();
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const dataUrl = ev.target.result;
          const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
          const newScreenshot = {
            id: `ss-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            fileName: `clipboard_screenshot_${timestamp}${idx > 0 ? `_${idx + 1}` : ''}.png`,
            fileSize: file.size,
            fileType: file.type || 'image/png',
            url: dataUrl,
            dataUrl: dataUrl,
            createdAt: new Date().toISOString()
          };
          setNewBugScreenshots((prev) => [...prev, newScreenshot]);
        };
        reader.readAsDataURL(file);
      });
      toast.success('Screenshot pasted from clipboard!');
    }
  };

  const handleCreateBug = async (e) => {
    e.preventDefault();
    if (!newBugTitle.trim()) {
      toast.error('Bug title / summary is required');
      return;
    }
    const targetProjectId = newBugProjectId || projects[0]?.id;
    if (!targetProjectId) {
      toast.error('Please select a project');
      return;
    }

    setIsSubmittingBug(true);
    try {
      const fullDescription = [
        newBugDescription.trim(),
        newBugEnvironment ? `**Environment / Device:** ${newBugEnvironment}` : null,
        newBugSteps ? `**Steps to Reproduce:**\n${newBugSteps}` : null
      ]
        .filter(Boolean)
        .join('\n\n');

      const bugRecord = createBug({
        projectId: targetProjectId,
        title: newBugTitle.trim(),
        description: fullDescription,
        steps: newBugSteps.trim(),
        environment: newBugEnvironment.trim(),
        severity: newBugSeverity,
        status: 'OPEN',
        reportedById: currentUser?.id || undefined,
        assignedToId: newBugAssigneeId || undefined,
        attachments: newBugScreenshots
      });

      toast.success(`Bug reported successfully! Key: ${bugRecord.key || bugRecord.id}`);
      setShowReportModal(false);
      setNewBugTitle('');
      setNewBugDescription('');
      setNewBugSteps('');
      setNewBugEnvironment('');
      setNewBugScreenshots([]);
      setNewBugAssigneeId('');
    } catch (err) {
      console.error('Failed to create bug:', err);
      toast.error('Failed to report bug');
    } finally {
      setIsSubmittingBug(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="page-title">Bug Tracking & Rework</h1>
          <p className="page-subtitle">Track reported bugs, assign fixes, and verify re-testing across backend database</p>
        </div>
        <button
          onClick={() => setShowReportModal(true)}
          className="btn-primary flex items-center gap-1.5 text-xs py-2 px-3.5 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>Report Bug</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="card p-3 text-center">
          <div className="text-lg font-bold text-slate-800">{stats.total}</div>
          <div className="text-[10px] text-slate-500">Total Bugs</div>
        </div>
        <div className="card p-3 text-center">
          <div className="text-lg font-bold text-amber-600">{stats.open}</div>
          <div className="text-[10px] text-slate-500">Open</div>
        </div>
        <div className="card p-3 text-center">
          <div className="text-lg font-bold text-blue-600">{stats.inProgress}</div>
          <div className="text-[10px] text-slate-500">In Progress</div>
        </div>
        <div className="card p-3 text-center">
          <div className="text-lg font-bold text-emerald-600">{stats.fixed}</div>
          <div className="text-[10px] text-slate-500">Fixed</div>
        </div>
        <div className="card p-3 text-center">
          <div className="text-lg font-bold text-red-600">{stats.critical}</div>
          <div className="text-[10px] text-slate-500">Critical Open</div>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search bugs by title, description, or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-9 w-full text-xs"
          />
        </div>
        {projects && projects.length > 1 && (
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="select text-xs py-1.5"
          >
            <option value="ALL">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="select text-xs py-1.5"
        >
          <option value="ALL">All Severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="select text-xs py-1.5"
        >
          <option value="ALL">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="FIXED">Fixed</option>
          <option value="RETESTING">Retesting</option>
          <option value="CLOSED">Closed</option>
          <option value="REOPENED">Reopened</option>
        </select>
        <span className="text-xs text-slate-400">
          {filteredBugs.length} bug{filteredBugs.length !== 1 ? 's' : ''}
        </span>
      </div>

      <div className="card overflow-hidden">
        {filteredBugs.length === 0 ? (
          <EmptyState
            icon={BugIcon}
            title="No bugs reported"
            description={
              search || severityFilter !== 'ALL' || statusFilter !== 'ALL'
                ? 'Try adjusting your filters'
                : 'All clear! No open work items or rework items in the database.'
            }
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredBugs.map((bug) => {
              const project = projects.find((p) => p.id === bug.projectId);
              const reporter = users.find((u) => u.id === bug.reportedById);
              const assignee = users.find((u) => u.id === bug.assignedToId);
              const relatedTask = bug.taskId ? tasks.find((t) => t.id === bug.taskId) : null;
              const isExpanded = expandedBugId === bug.id;
              const targetBugId = bug.realId || bug.key || bug.id;

              return (
                <div key={bug.id} className="hover:bg-slate-50 transition-colors">
                  <div
                    className="flex items-center gap-4 px-4 py-3 cursor-pointer"
                    onClick={() => setExpandedBugId(isExpanded ? null : bug.id)}
                  >
                    <button className="flex-shrink-0">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      )}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[10px] font-bold text-teal-600 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-100">
                          {bug.key || bug.id}
                        </span>
                        <span className="text-sm font-semibold text-slate-800 truncate">
                          {bug.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500">
                        <span>{project?.name || '—'}</span>
                        {bug.steps && (
                          <span className="flex items-center gap-0.5">
                            <MessageSquare className="w-3 h-3" /> Has steps
                          </span>
                        )}
                        {bug.attachments && bug.attachments.length > 0 && (
                          <span className="flex items-center gap-0.5">
                            <Paperclip className="w-3 h-3" /> {bug.attachments.length}
                          </span>
                        )}
                        {fileRecords.filter((fr) => fr.bugId === bug.id && !fr.isDeleted).length > 0 && (
                          <span className="flex items-center gap-0.5">
                            <FileIcon className="w-3 h-3" />{' '}
                            {fileRecords.filter((fr) => fr.bugId === bug.id && !fr.isDeleted).length}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <BugSeverityBadge severity={bug.severity} />
                      <BugStatusBadge status={bug.status} />
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 w-32">
                      {reporter && (
                        <div
                          className="flex items-center gap-1"
                          title={`Reported by ${reporter.name}`}
                        >
                          <Avatar
                            name={reporter.name}
                            color={reporter.avatarColor}
                            size="xs"
                          />
                          <span className="text-[10px] text-slate-500 hidden xl:inline">
                            {reporter.name.split(' ')[0]}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 w-32">
                      {assignee ? (
                        <div
                          className="flex items-center gap-1"
                          title={`Assigned to ${assignee.name}`}
                        >
                          <Avatar
                            name={assignee.name}
                            color={assignee.avatarColor}
                            size="xs"
                          />
                          <span className="text-[10px] text-slate-500 hidden xl:inline">
                            {assignee.name.split(' ')[0]}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400 italic">Unassigned</span>
                      )}
                    </div>
                    <div className="flex-shrink-0 w-24">
                      {bug.status === 'OPEN' && (
                        <button
                          className="btn-primary btn-sm text-[10px]"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateBugStatus(targetBugId, 'IN_PROGRESS');
                            toast.success('Bug marked In Progress (saved to DB)');
                          }}
                        >
                          Start Fix
                        </button>
                      )}
                      {bug.status === 'IN_PROGRESS' && (
                        <button
                          className="btn-primary btn-sm text-[10px] bg-teal-600 hover:bg-teal-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateBugStatus(targetBugId, 'FIXED');
                            toast.success('Bug marked Fixed (saved to DB)');
                          }}
                        >
                          Mark Fixed
                        </button>
                      )}
                      {bug.status === 'FIXED' && (
                        <button
                          className="btn-secondary btn-sm text-[10px] text-emerald-600"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateBugStatus(targetBugId, 'CLOSED');
                            toast.success('Bug closed (saved to DB)');
                          }}
                        >
                          Close
                        </button>
                      )}
                      {bug.status === 'RETESTING' && (
                        <button
                          className="btn-secondary btn-sm text-[10px] text-blue-600"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateBugStatus(targetBugId, 'CLOSED');
                            toast.success('Bug verified and closed (saved to DB)');
                          }}
                        >
                          Verify
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-4 pb-4 pl-12 space-y-3 animate-fade-in bg-slate-50/50">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 uppercase">
                            Severity
                          </span>
                          <div className="mt-0.5">
                            <BugSeverityBadge severity={bug.severity} />
                          </div>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 uppercase">
                            Status
                          </span>
                          <div className="mt-0.5">
                            <BugStatusBadge status={bug.status} />
                          </div>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 uppercase">
                            Reported
                          </span>
                          <div className="mt-0.5 text-slate-700">
                            {formatDate(bug.createdAt)}
                          </div>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 uppercase">
                            Last Updated
                          </span>
                          <div className="mt-0.5 text-slate-700">
                            {formatTimeAgo(bug.updatedAt)}
                          </div>
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] font-bold text-slate-500 uppercase">
                          Description
                        </span>
                        <p className="text-xs text-slate-700 mt-1 leading-relaxed whitespace-pre-wrap">
                          {bug.description || 'No description provided.'}
                        </p>
                      </div>

                      {bug.steps && (
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 uppercase">
                            Steps to Reproduce
                          </span>
                          <p className="text-xs text-slate-700 mt-1 leading-relaxed whitespace-pre-wrap bg-white p-2.5 rounded-lg border border-slate-200">
                            {bug.steps}
                          </p>
                        </div>
                      )}

                      {relatedTask && (
                        <div className="flex items-center gap-2 text-xs text-slate-600 bg-blue-50 p-2.5 rounded-lg border border-blue-100">
                          <span className="text-[10px] font-bold text-blue-600">
                            Related Task:
                          </span>
                          <span className="font-medium">{relatedTask.title}</span>
                          <span className="text-blue-400">
                            ({displayStatusLabel(relatedTask)})
                          </span>
                        </div>
                      )}

                      {bug.attachments && bug.attachments.length > 0 && (
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 uppercase">
                            Attachments ({bug.attachments.length})
                          </span>
                          <div className="flex flex-wrap gap-2 mt-1">
                            {bug.attachments.map((att, idx) => {
                              const attId = att.id || idx;
                              const attName = att.fileName || att.name || 'Screenshot';
                              const attUrl = att.dataUrl || att.url;
                              return (
                                <div
                                  key={attId}
                                  className="flex items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                                >
                                  {attUrl ? (
                                    <img
                                      src={attUrl}
                                      alt={attName}
                                      className="w-8 h-8 object-cover rounded border border-slate-200"
                                    />
                                  ) : (
                                    <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                                  )}
                                  <span className="text-[10px] text-slate-600 truncate max-w-[120px]">
                                    {attName}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/pm/bugs/${toUrlId(bug.key || bug.id)}`);
                        }}
                        className="btn-secondary btn-xs flex items-center gap-1.5 mt-2"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> View Full Details & Attach Files
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* REPORT BUG MODAL */}
      {showReportModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
          onPaste={handlePasteScreenshots}
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-red-100 flex items-center justify-center text-red-600">
                  <BugIcon className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">Report Defect / Bug</h3>
                  <p className="text-[10px] text-slate-500">
                    Saves directly to backend database & defect tracking queue
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="w-7 h-7 rounded-lg hover:bg-slate-200/60 flex items-center justify-center text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBug} className="p-4 space-y-3.5 overflow-y-auto flex-1 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Project *</label>
                <select
                  value={newBugProjectId}
                  onChange={(e) => setNewBugProjectId(e.target.value)}
                  className="select w-full"
                  required
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.key || 'PRJ'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Bug Summary / Defect Title *</label>
                <input
                  type="text"
                  value={newBugTitle}
                  onChange={(e) => setNewBugTitle(e.target.value)}
                  placeholder="e.g. Dashboard transaction charts render blank on reload"
                  className="input w-full font-medium"
                  required
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Severity</label>
                  <select
                    value={newBugSeverity}
                    onChange={(e) => setNewBugSeverity(e.target.value)}
                    className="select w-full"
                  >
                    <option value="CRITICAL">Critical (Blocker)</option>
                    <option value="HIGH">High (Major Feature Broken)</option>
                    <option value="MEDIUM">Medium (Normal Defect)</option>
                    <option value="LOW">Low (Minor / UI Cosmetic)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Assignee</label>
                  <select
                    value={newBugAssigneeId}
                    onChange={(e) => setNewBugAssigneeId(e.target.value)}
                    className="select w-full"
                  >
                    <option value="">Unassigned</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  value={newBugDescription}
                  onChange={(e) => setNewBugDescription(e.target.value)}
                  placeholder="Provide technical context, observed behavior, impact..."
                  rows={2}
                  className="input w-full resize-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Environment / Device</label>
                  <input
                    type="text"
                    value={newBugEnvironment}
                    onChange={(e) => setNewBugEnvironment(e.target.value)}
                    placeholder="e.g. Chrome 120, Windows 11"
                    className="input w-full"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Steps to Reproduce</label>
                  <input
                    type="text"
                    value={newBugSteps}
                    onChange={(e) => setNewBugSteps(e.target.value)}
                    placeholder="1. Go to... 2. Click..."
                    className="input w-full"
                  />
                </div>
              </div>

              {/* SCREENSHOT / ATTACHMENT SECTION */}
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-slate-700 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                    <span>Screenshots / Attachments</span>
                  </label>
                  <span className="text-[10px] text-slate-400">Upload or press Ctrl+V to paste</span>
                </div>

                <div
                  onClick={() => screenshotInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-xl p-3 text-center cursor-pointer bg-slate-50/50 hover:bg-blue-50/30 transition-colors"
                >
                  <Upload className="w-5 h-5 mx-auto text-slate-400 mb-1" />
                  <span className="text-xs text-slate-600 font-medium">Click to upload screenshot</span>
                  <span className="text-[10px] text-slate-400 block">or Paste image directly from clipboard</span>
                  <input
                    ref={screenshotInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => processImageFiles(e.target.files)}
                  />
                </div>

                {newBugScreenshots.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {newBugScreenshots.map((ss, idx) => (
                      <div
                        key={ss.id || idx}
                        className="relative group border border-slate-200 rounded-lg p-1 bg-white shadow-xs"
                      >
                        <img
                          src={ss.dataUrl || ss.url}
                          alt={ss.fileName}
                          className="w-16 h-12 object-cover rounded"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setNewBugScreenshots((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center text-[10px] hover:bg-red-600"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingBug}
                  className="btn-primary py-1.5 px-4 text-xs font-bold"
                >
                  {isSubmittingBug ? 'Saving to Database...' : 'Save Bug to Database'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
