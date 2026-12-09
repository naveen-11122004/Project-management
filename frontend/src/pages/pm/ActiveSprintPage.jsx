import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LayoutDashboard, CalendarDays, LayoutGrid, Users, X, MessageSquare, Trash2, Ban, RotateCcw, Pin, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { RichTextEditor } from '../../components/common/RichTextEditor';
import { getPriorityDotColor, isCancelledWorkItem } from '../../utils/roleUtils';
import { getIssueKeyPrefix } from '../../utils/projectIdentity';
import { piNumberForSprint, hasValidIterationDates } from '../../utils/programIncrement';

import {
  sortProjectSprints,
  buildProjectTeamMembers,
  buildSprintIssuesMap } from

'../../utils/sprintIssues';
import { useIterationPaths } from './IterationModuleLayout';
import {
  BOARD_COLUMNS,
  columnLabel,
  columnOfStatus,
  statusForColumn,
  canTransition,
  isValidDropTarget,
  needsComment } from

'./sprintBoardTransitions';







const FILTERS = [
{ id: 'my', label: 'Only My Work Items' },
{ id: 'all', label: 'All Work Items' },
{ id: 'recent', label: 'Recently Updated' }];


const COLUMN_DOTS = {
  TODO: 'bg-[#6b778c]',
  IN_PROGRESS: 'bg-[#0052cc]',
  DONE: 'bg-[#00875a]'
};

// The two drag-only drop targets revealed inside the DONE column.


const issueStatusClass = (status) => {
  switch (status) {
    case 'DONE':
      return 'bg-[#e3fcef] text-[#00875a]';
    case 'IN_PROGRESS':
      return 'bg-[#deebff] text-[#0052cc]';
    case 'IN_REVIEW':
      return 'bg-[#eae6ff] text-[#5e4db2]';
    case 'TESTING':
      return 'bg-[#fff7d6] text-[#974f0c]';
    case 'BUG_FIX':
      return 'bg-[#ffeceb] text-[#bf2600]';
    case 'RETEST':
      return 'bg-[#fff0e6] text-[#a54800]';
    case 'BLOCKED':
      return 'bg-[#ffeceb] text-[#bf2600]';
    default:
      return 'bg-[#f1f2f4] text-[#42526e]';
  }
};

const issueStatusLabel = (status) => {
  switch (status) {
    case 'TODO':
      return 'To Do';
    case 'IN_PROGRESS':
      return 'In Progress';
    case 'IN_REVIEW':
      return 'In Review';
    case 'BUG_FIX':
      return 'Bug Fix';
    case 'RETEST':
      return 'Retest';
    default:
      return status.charAt(0) + status.slice(1).toLowerCase();
  }
};

const typeLabel = (type) =>
type === 'SUB-TASK' ? 'Sub-task' : type === 'BUG_FIX' ? 'Bug' : type === 'EPIC' ? 'Epic' : type === 'BUG' ? 'Bug' : type === 'TASK' ? 'Task' : type === 'STORY' ? 'Story' : type;

// Compact card-only abbreviation for the issue type badge in the bottom metadata row.
const TYPE_BADGE = {
  INITIATIVE: { label: 'IN', className: 'bg-fuchsia-100 text-fuchsia-800' },
  FEATURE: { label: 'FT', className: 'bg-indigo-100 text-indigo-800' },
  EPIC: { label: 'EP', className: 'bg-purple-100 text-purple-800' },
  STORY: { label: 'ST', className: 'bg-emerald-100 text-emerald-800' },
  TASK: { label: 'TA', className: 'bg-blue-100 text-blue-800' },
  'SUB-TASK': { label: 'SB', className: 'bg-sky-100 text-sky-800' },
  BUG: { label: 'BG', className: 'bg-red-100 text-red-800' },
  BUG_FIX: { label: 'BG', className: 'bg-red-100 text-red-800' },
  IMPROVEMENT: { label: 'IM', className: 'bg-amber-100 text-amber-800' }
};

const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(d.getDate()).padStart(2, '0')}/${months[d.getMonth()]}/${String(d.getFullYear()).slice(-2)}`;
};

// Compact Jira-style sprint date range for the header: "29 SEP - 12 OCT".
const fmtRange = (startIso, endIso) => {
  const short = (iso) => {
    if (!iso) return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]}`;
  };
  const from = short(startIso);
  const to = short(endIso);
  if (!from || !to) return `${fmtDate(startIso)} - ${fmtDate(endIso)}`;
  return `${from} - ${to}`;
};

const fmtDateTime = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};

// Comment bodies come from the rich text editor as HTML. An empty editor serialises
// to "<p></p>", so tags are stripped to decide whether the user actually wrote
// anything — a comment (and a screenshot) are always optional.
const isBlankHtml = (html) => {
  const withoutImages = html.replace(/<img\b[^>]*>/gi, '');
  return withoutImages.
  replace(/<[^>]*>/g, '').
  replace(/&nbsp;/gi, ' ').
  trim().length === 0;
};

const buildCommentContent = (html, image) => {
  const body = html && !isBlankHtml(html) ? html.trim() : '';
  const imagePart = image ? `<img src="${image}" alt="Pasted screenshot" />` : '';
  if (body && imagePart) return `${body}<br/>${imagePart}`;
  return body || imagePart;
};

const makePasteAttachment = (image) => {
  const comma = image.indexOf(',');
  const bytes = comma >= 0 ? Math.max(1, Math.round((image.length - comma - 1) * 0.75)) : image.length;
  return {
    fileId: `paste-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    fileName: 'pasted-screenshot.png',
    fileSize: bytes,
    fileType: 'image/png',
    attachedAt: new Date().toISOString()
  };
};

export const ActiveSprintPage = ({ project }) => {
  const navigate = useNavigate();
  const { basePath } = useIterationPaths();
  const {
    sprints, pis, tasks, users, teams, updateTask, addComment, assignTask,
    updateSprintStatus, fetchProgramIncrements, fetchSprints, fetchTasks,
    issueStatusOverrides, issueResolutions, issueComments,
    setIssueStatusOverride, setIssueResolutionOverride, addIssueComment,
    setIssueAssigneeOverride, userPreferences, setUserPreference
  } = useAppStore();
  const { currentUser, token } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlIteration = searchParams.get('iteration') || searchParams.get('sprint');
  const [selectedSprintId, setSelectedSprintId] = useState(() => urlIteration || null);

  useEffect(() => {
    if (project?.id) {
      if (fetchProgramIncrements) fetchProgramIncrements(token, project.id);
      if (fetchSprints) fetchSprints(token, project.id);
      if (fetchTasks) fetchTasks(token, project.id);
    }
  }, [project?.id, token, fetchProgramIncrements, fetchSprints, fetchTasks]);

  const projectSprints = useMemo(() => sortProjectSprints(sprints, project.id), [sprints, project.id]);
  const activeSprint = useMemo(() => {
    if (selectedSprintId) {
      const match = projectSprints.find((s) => s.id === selectedSprintId || s.iterationNumber === selectedSprintId);
      if (match) return match;
    }
    return projectSprints.find((s) => s.status === 'ACTIVE') || projectSprints[0] || null;
  }, [projectSprints, selectedSprintId]);
  // Project → PI → Iteration: the PI this live iteration belongs to.
  const activePiNumber = useMemo(
    () => activeSprint ? piNumberForSprint(activeSprint, pis) : undefined,
    [activeSprint, pis]
  );
  const projectTeamMembers = useMemo(() => buildProjectTeamMembers(project, teams, users), [project, teams, users]);
  const projectKey = getIssueKeyPrefix(project) || 'PRJ';

  const issuesBySprint = useMemo(
    () =>
    buildSprintIssuesMap({
      tasks,
      users,
      project,
      projectId: project.id,
      projectKey,
      projectTeamMembers,
      projectSprints,
      pis
    }),
    [tasks, users, project, project.id, projectKey, projectTeamMembers, projectSprints, pis]
  );

  const issues = useMemo(
    () => activeSprint ? issuesBySprint[activeSprint.id] || [] : [],
    [issuesBySprint, activeSprint]
  );

  const storeTaskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const [activeFilter, setActiveFilter] = useState(() => searchParams.get('filter') || 'all');
  const [selectedAssignee, setSelectedAssignee] = useState(() => searchParams.get('assignee') || null);

  const isInitialSync = useRef(true);
  useEffect(() => {
    if (isInitialSync.current) {
      isInitialSync.current = false;
      return;
    }
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (selectedAssignee) {
        next.set('assignee', selectedAssignee);
      } else {
        next.delete('assignee');
      }
      if (activeFilter && activeFilter !== 'all') {
        next.set('filter', activeFilter);
      } else {
        next.delete('filter');
      }
      if (next.toString() === prev.toString()) return prev;
      return next;
    }, { replace: true });
  }, [selectedAssignee, activeFilter, setSearchParams]);

  useEffect(() => {
    const urlAssignee = searchParams.get('assignee') || null;
    if (urlAssignee !== selectedAssignee) {
      setSelectedAssignee(urlAssignee);
    }
    const urlFilter = searchParams.get('filter') || 'all';
    if (urlFilter !== activeFilter) {
      setActiveFilter(urlFilter);
    }
  }, [searchParams]);
  const [draggedItem, setDraggedItem] = useState(null);
  const [dragOverStatus, setDragOverStatus] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [doneZone, setDoneZone] = useState(null);
  const [pendingTransition, setPendingTransition] = useState(



    null);
  const [showCommentModal, setShowCommentModal] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentImage, setCommentImage] = useState(null);
  // Assignee chosen in the transition dialog (undefined = keep current).
  const [pendingAssigneeId, setPendingAssigneeId] = useState(undefined);
  const [detailItemId, setDetailItemId] = useState(null);
  const [columnOrder, setColumnOrder] = useState(() => ({
    TODO: issues.filter((i) => columnOfStatus(i.status) === 'TODO').map((i) => i.id),
    IN_PROGRESS: issues.filter((i) => columnOfStatus(i.status) === 'IN_PROGRESS').map((i) => i.id),
    DONE: issues.filter((i) => columnOfStatus(i.status) === 'DONE').map((i) => i.id)
  }));
  const [showAllMembers, setShowAllMembers] = useState(false);const [hoverCardId, setHoverCardId] = useState(null);

  // Quick Filter Pinned Members Queue state (PostgreSQL user_preferences)
  const pinnedPrefKey = `flowexec_pinned_members_${project?.id}`;
  const [pinnedMembers, setPinnedMembers] = useState(() => {
    const saved = userPreferences?.[pinnedPrefKey];
    if (Array.isArray(saved)) return saved;
    return (projectTeamMembers || []).slice(0, 4).map((m) => m.name);
  });

  const [showQuickFilterBar, setShowQuickFilterBar] = useState(() => {
    const saved = userPreferences?.flowexec_show_quick_filter_bar;
    return saved !== undefined ? Boolean(saved) : true;
  });

  useEffect(() => {
    const saved = userPreferences?.[pinnedPrefKey];
    if (Array.isArray(saved)) setPinnedMembers(saved);
  }, [userPreferences, pinnedPrefKey]);

  useEffect(() => {
    if (userPreferences?.flowexec_show_quick_filter_bar !== undefined) {
      setShowQuickFilterBar(Boolean(userPreferences.flowexec_show_quick_filter_bar));
    }
  }, [userPreferences?.flowexec_show_quick_filter_bar]);

  const [addPinDropdownOpen, setAddPinDropdownOpen] = useState(false);
  const addPinDropdownRef = useRef(null);

  useEffect(() => {
    if (!addPinDropdownOpen) return;
    const handleOutsideClick = (e) => {
      if (addPinDropdownRef.current && !addPinDropdownRef.current.contains(e.target)) {
        setAddPinDropdownOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setAddPinDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [addPinDropdownOpen]);

  const [draggedMemberIndex, setDraggedMemberIndex] = useState(null);
  const [dragOverMemberIndex, setDragOverMemberIndex] = useState(null);

  const updatePinnedMembers = (next) => {
    setPinnedMembers(next);
    if (project?.id && setUserPreference) {
      setUserPreference(pinnedPrefKey, next);
    }
  };

  const toggleShowQuickFilterBar = () => {
    setShowQuickFilterBar((prev) => {
      const next = !prev;
      if (setUserPreference) setUserPreference('flowexec_show_quick_filter_bar', next);
      return next;
    });
  };

  const togglePinMember = (memberName) => {
    if (pinnedMembers.includes(memberName)) {
      updatePinnedMembers(pinnedMembers.filter((m) => m !== memberName));
      if (selectedAssignee === memberName) {
        setSelectedAssignee(null);
      }
    } else {
      updatePinnedMembers([...pinnedMembers, memberName]);
    }
  };

  const handleMemberDragStart = (e, index) => {
    setDraggedMemberIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', String(index));
    } catch {}
  };

  const handleMemberDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverMemberIndex !== index) {
      setDragOverMemberIndex(index);
    }
  };

  const handleMemberDrop = (e, targetIndex) => {
    e.preventDefault();
    if (draggedMemberIndex === null || draggedMemberIndex === targetIndex) {
      setDraggedMemberIndex(null);
      setDragOverMemberIndex(null);
      return;
    }
    const updated = [...pinnedMembers];
    const [moved] = updated.splice(draggedMemberIndex, 1);
    updated.splice(targetIndex, 0, moved);
    updatePinnedMembers(updated);
    setDraggedMemberIndex(null);
    setDragOverMemberIndex(null);
    toast.success(`Reordered ${moved} in Quick Filter queue`);
  };

  const handleMemberDragEnd = () => {
    setDraggedMemberIndex(null);
    setDragOverMemberIndex(null);
  };

  const stepMemberQueue = (direction) => {
    if (pinnedMembers.length === 0) return;
    const currentIdx = selectedAssignee ? pinnedMembers.indexOf(selectedAssignee) : -1;
    let nextIndex = 0;
    if (currentIdx !== -1) {
      if (direction === 'next') {
        nextIndex = (currentIdx + 1) % pinnedMembers.length;
      } else {
        nextIndex = (currentIdx - 1 + pinnedMembers.length) % pinnedMembers.length;
      }
    } else {
      nextIndex = direction === 'next' ? 0 : pinnedMembers.length - 1;
    }
    const nextMember = pinnedMembers[nextIndex];
    if (nextMember) {
      setSelectedAssignee(nextMember);
      toast.info(`Filtering: ${nextMember} (${nextIndex + 1}/${pinnedMembers.length})`);
    }
  };

  // Workflow state lives in the store (shared with the Iteration Board) so status and
  // terminal resolution survive navigation and stay in sync across boards.
  const statusOf = (issue) => {
    const storeTask = storeTaskById.get(issue.id);
    if (storeTask) return storeTask.status;
    return issueStatusOverrides[issue.id] ?? issue.status;
  };

  // Cancelled is a real terminal status (legacy DONE + resolution still maps here).
  const isCancelled = (issueId) => {
    const storeTask = storeTaskById.get(issueId);
    if (storeTask) return isCancelledWorkItem(storeTask);
    const status = issueStatusOverrides[issueId];
    return status === 'CANCELLED' || issueResolutions[issueId] === 'CANCELLED';
  };

  // Meta for the override setters: who moved the issue and where it came from,
  // so a transition record is appended for board issues that are not store tasks.
  const issueById = (issueId) =>
  issues.find((i) => i.id === issueId);

  const overrideMeta = (issueId) => {
    const issue = issueById(issueId);
    const updated = issue ? new Date(issue.updatedDate).getTime() : NaN;
    return {
      previousStatus: issue ? statusOf(issue) : undefined,
      sourceEnteredAt: Number.isNaN(updated) ? undefined : new Date(updated).toISOString(),
      userId: currentUser?.id
    };
  };

  const filteredIssues = useMemo(() => {
    let list = issues;
    if (selectedAssignee) {
      list = list.filter((i) => i.assigneeName === selectedAssignee);
    } else if (activeFilter === 'my') {
      const me = currentUser?.name || '';
      list = list.filter((i) => i.assigneeName === me);
    }
    if (activeFilter === 'recent') {
      list = [...list].sort((a, b) => (b.updatedDate || '').localeCompare(a.updatedDate || ''));
    }
    return list;
  }, [issues, activeFilter, selectedAssignee, currentUser]);

  const assignees = useMemo(() => {
    const seen = new Map();
    issues.forEach((i) => {
      if (i.assigneeName && i.assigneeName !== 'Unassigned' && !seen.has(i.assigneeName)) {
        seen.set(i.assigneeName, {
          name: i.assigneeName,
          initial: i.assigneeInitial,
          color: i.assigneeAvatarColor,
          avatarUrl: i.avatarUrl
        });
      }
    });
    return Array.from(seen.values());
  }, [issues]);

  const columnItems = useMemo(() => {
    const visibleIds = new Set(filteredIssues.map((i) => i.id));
    const byId = new Map(filteredIssues.map((i) => [i.id, i]));
    const out = { TODO: [], IN_PROGRESS: [], DONE: [] };
    const placed = new Set();
    for (const col of BOARD_COLUMNS) {
      for (const id of columnOrder[col]) {
        if (placed.has(id) || !visibleIds.has(id)) continue;
        const it = byId.get(id);
        if (!it) continue;
        if (columnOfStatus(statusOf(it)) === col) {
          out[col].push(it);
          placed.add(id);
        }
      }
    }
    for (const it of filteredIssues) {
      if (placed.has(it.id)) continue;
      out[columnOfStatus(statusOf(it))].push(it);
      placed.add(it.id);
    }
    // DONE holds the terminal states: cancelled work is grouped first, delivered work
    // after — mirroring the reference board without touching the transition matrix.
    if (out.DONE.some((i) => isCancelled(i.id))) {
      out.DONE = [
      ...out.DONE.filter((i) => isCancelled(i.id)),
      ...out.DONE.filter((i) => !isCancelled(i.id))];

    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredIssues, columnOrder, issueStatusOverrides, issueResolutions, storeTaskById]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (showCommentModal) {
        resetPending();
      } else if (detailItemId) {
        setDetailItemId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCommentModal, detailItemId]);

  const resetPending = () => {
    setPendingTransition(null);
    setShowCommentModal(false);
    setCommentText('');
    setCommentImage(null);
    setPendingAssigneeId(undefined);
  };

  // Applies a confirmed transition. The status only changes here — never before the
  // comment modal (when one is required) has been confirmed with Continue.
  const applyTransition = (issueId, to, text, image) => {
    const storeTask = storeTaskById.get(issueId);
    const newStatus = statusForColumn(to);
    const content = buildCommentContent(text, image);
    if (storeTask) {
      const updates = {
        status: newStatus,
        completedAt: to === 'DONE' ? new Date().toISOString() : undefined
      };
      if (to === 'DONE') {
        updates.resolution = storeTask.resolution === 'CANCELLED' ? 'CANCELLED' : 'DONE';
        updates.resolvedAt = storeTask.resolvedAt || new Date().toISOString();
      } else {
        updates.resolution = undefined;
        updates.resolvedAt = undefined;
      }
      const res = updateTask(issueId, updates, currentUser?.id || 'u-pm-01');
      if (!res.ok) {
        toast.error(res.reason || 'That move is not allowed.');
        return;
      }
      if (content) {
        addComment(issueId, currentUser?.id || 'u-pm-01', content, image ? [makePasteAttachment(image)] : []);
      }
    } else {
      setIssueStatusOverride(issueId, newStatus, overrideMeta(issueId));
      if (content) {
        addIssueComment(issueId, currentUser?.id || 'u-pm-01', content, image ? [makePasteAttachment(image)] : []);
      }
    }
  };

  // Terminal state inside the DONE column: cancel / restore a finished work item.
  // Cancelled is a real status of its own - never DONE + resolution.
  const toggleCancelled = (issueId) => {
    const storeTask = storeTaskById.get(issueId);
    const cancelled = isCancelled(issueId);
    if (storeTask) {
      if (cancelled) {
        const res = updateTask(issueId, {
          status: 'DONE',
          resolution: 'DONE',
          resolvedAt: storeTask.resolvedAt || new Date().toISOString(),
          completedAt: storeTask.completedAt || new Date().toISOString()
        }, currentUser?.id || 'u-pm-01');
        if (!res.ok) toast.error(res.reason || 'That move is not allowed.');
      } else {
        const res = updateTask(issueId, {
          status: 'CANCELLED',
          resolution: undefined,
          resolvedAt: undefined,
          completedAt: undefined
        }, currentUser?.id || 'u-pm-01');
        if (!res.ok) toast.error(res.reason || 'That move is not allowed.');
      }
    } else if (cancelled) {
      setIssueStatusOverride(issueId, 'DONE', { ...overrideMeta(issueId), resolution: 'DONE' });
    } else {
      setIssueStatusOverride(issueId, 'CANCELLED', overrideMeta(issueId));
    }
  };

  const reorderInColumn = (id, col, index) => {
    setColumnOrder((prev) => {
      const rest = prev[col].filter((x) => x !== id);
      const at = Math.max(0, Math.min(index, rest.length));
      const next = [...rest];
      next.splice(at, 0, id);
      return { ...prev, [col]: next };
    });
  };

  const handleDragStart = (issue, e) => {
    e.dataTransfer.setData('text/plain', issue.id);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedItem({ id: issue.id, column: columnOfStatus(statusOf(issue)) });
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragOverStatus(null);
    setDragOverIndex(null);
    setDoneZone(null);
    setHoverCardId(null);
  };

  const markDragOver = (col, valid) => {
    setDragOverStatus((prev) =>
    prev && prev.column === col && prev.valid === valid ? prev : { column: col, valid }
    );
  };

  const handleColumnDragOver = (col, e) => {
    if (!draggedItem) return;
    const valid = isValidDropTarget(draggedItem.column, col);
    // A stale zone highlight must not survive the pointer leaving the target.
    if (!e.target.closest('[data-done-zone]')) setDoneZone(null);
    markDragOver(col, valid);
    setDragOverIndex({ column: col, index: columnItems[col].length });
    if (valid) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    } else {
      e.dataTransfer.dropEffect = 'none';
    }
  };

  const handleCardDragOver = (
  issue,
  col,
  index,
  e) =>
  {
    e.stopPropagation();
    // Cards never sit inside a zone, so hovering one clears any zone highlight.
    setDoneZone(null);
    if (!draggedItem) return;
    const valid = isValidDropTarget(draggedItem.column, col);
    markDragOver(col, valid);
    setDragOverIndex({ column: col, index });
    setHoverCardId(issue.id);
    if (valid) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    } else {
      e.dataTransfer.dropEffect = 'none';
    }
  };

  const handleColumnDragLeave = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setDragOverStatus(null);
    setDragOverIndex(null);
    setDoneZone(null);
  };

  const handleDrop = (col, e) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedItem?.id;
    const insertIndex = dragOverIndex && dragOverIndex.column === col ? dragOverIndex.index : columnItems[col].length;
    setDragOverStatus(null);
    setDragOverIndex(null);
    setDraggedItem(null);
    setDoneZone(null);
    if (!id) return;
    const issue = issues.find((i) => i.id === id);
    if (!issue) return;
    const from = columnOfStatus(statusOf(issue));
    if (from === col) {
      reorderInColumn(id, col, insertIndex);
      return;
    }
    if (!canTransition(from, col)) return;
    if (needsComment(from, col)) {
      setPendingTransition({ itemId: id, from, to: col });
      setShowCommentModal(true);
    } else {
      applyTransition(id, col, '', null);
    }
  };

  // ---- Drag-only DONE drop targets (Cancelled / Done) ----
  const handleDoneZoneDragOver = (zone, e) => {
    if (!draggedItem) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDoneZone(zone);
  };

  const handleDoneZoneDrop = (zone, e) => {
    e.stopPropagation();
    const id = e.dataTransfer.getData('text/plain') || draggedItem?.id;
    const issue = id ? issues.find((i) => i.id === id) : undefined;
    const from = issue ? columnOfStatus(statusOf(issue)) : null;
    const clearDragState = () => {
      setDraggedItem(null);
      setDragOverStatus(null);
      setDragOverIndex(null);
      setDoneZone(null);
      setHoverCardId(null);
    };

    if (zone === 'DONE') {
      if (issue && from === 'DONE') {
        // Already terminal: "Done" restores a cancelled card (the existing
        // toggle the card's Ban button uses); an intact card needs no change.
        e.preventDefault();
        clearDragState();
        if (isCancelled(issue.id)) toggleCancelled(issue.id);
        return;
      }
      // Cross-column: existing transition logic verbatim (comment step,
      // applyTransition) — the same path a plain drop on DONE takes.
      setDoneZone(null);
      handleDrop('DONE', e);
      return;
    }

    // ---- Cancelled target ----
    e.preventDefault();
    clearDragState();
    if (!issue || from === null) return;
    if (from === 'DONE') {
      // Already terminal: cancel it (a no-op when it is already cancelled).
      if (!isCancelled(issue.id)) toggleCancelled(issue.id);
      return;
    }
    if (!canTransition(from, 'DONE')) return;
    // The terminal move, folded into one update: the issue lands on the real
    // CANCELLED status (never DONE + resolution), no comment step — mirroring
    // the card's Ban button.
    const storeTask = storeTaskById.get(issue.id);
    if (storeTask) {
      updateTask(issue.id, {
        status: 'CANCELLED',
        completedAt: undefined,
        resolution: undefined,
        resolvedAt: undefined
      }, currentUser?.id || 'u-pm-01');
    } else {
      // One setter call records the whole terminal move into CANCELLED.
      setIssueStatusOverride(issue.id, 'CANCELLED', overrideMeta(issue.id));
    }
  };

  // Issue key -> the canonical Story/Issue Details page at /member/tasks/{key},
  // the same URL shape every other listing navigates with. The issue's own
  // displayed key is used verbatim so the URL matches what the user clicked;
  // resolution (and on-demand materialisation of a seed issue into a real
  // Task) happens on that page via resolveTaskByIssueKey.
  const openIssueDetailsPage = (issue) => {
    navigate(`/member/tasks/${issue.key}`);
  };

  const pickFilter = (mode) => {
    setActiveFilter(mode);
    setSelectedAssignee(null);
  };

  const toggleMember = (name) => {
    if (selectedAssignee === name) {
      setSelectedAssignee(null);
      return;
    }
    setSelectedAssignee(name);
    setActiveFilter('all');
  };

  // Continue is always allowed: the comment (and a pasted screenshot) are optional.
  const handleCommentContinue = () => {
    if (!pendingTransition) return;
    const issue = issues.find((i) => i.id === pendingTransition.itemId);
    applyTransition(pendingTransition.itemId, pendingTransition.to, commentText, commentImage);
    // Jira-style dialog: an assignee picked with the transition is applied in
    // the same action. Store issues take the real field; seed issues write the
    // shared assignee override so every board/list agrees without materialising.
    if (issue && pendingAssigneeId !== undefined) {
      const storeTask = storeTaskById.get(issue.id);
      const currentId = storeTask ?
      storeTask.assigneeId :
      projectTeamMembers.find((u) => u.name === issue.assigneeName)?.id;
      if (pendingAssigneeId !== (currentId ?? '')) {
        if (storeTaskById.has(issue.id)) assignTask(issue.id, pendingAssigneeId, currentUser?.id || '');else
        setIssueAssigneeOverride(issue.id, pendingAssigneeId);
      }
    }
    resetPending();
  };

  const moveToFromDetail = (issueId, from, to) => {
    if (!canTransition(from, to)) return;
    if (needsComment(from, to)) {
      setDetailItemId(null);
      setPendingTransition({ itemId: issueId, from, to });
      setShowCommentModal(true);
      return;
    }
    applyTransition(issueId, to, '', null);
  };

  // Ctrl+V screenshot support: works whether focus sits inside the rich text editor
  // (which hands the image over via onImagePaste) or anywhere else in the modal.
  const captureImagePaste = useCallback((clipboardData) => {
    const items = clipboardData?.items;
    if (!items) return false;
    for (const item of Array.from(items)) {
      if (!item.type.startsWith('image/')) continue;
      const file = item.getAsFile();
      if (!file) continue;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') setCommentImage(reader.result);
      };
      reader.readAsDataURL(file);
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    if (!showCommentModal) return;
    const onPaste = (e) => {
      // The editor already claimed this paste and stored the screenshot.
      if (e.defaultPrevented) return;
      captureImagePaste(e.clipboardData);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [showCommentModal, captureImagePaste]);

  if (!activeSprint) {
    return (/*#__PURE__*/
      React.createElement("div", { className: "flex-1 min-w-0 pt-1 flex flex-col" }, /*#__PURE__*/
      React.createElement("div", { className: "flex-1 flex flex-col items-center justify-center py-16 text-center" }, /*#__PURE__*/
      React.createElement("div", { className: "w-14 h-14 rounded-2xl bg-[#f1f2f4] border border-[#dfe1e6] flex items-center justify-center mb-4" }, /*#__PURE__*/
      React.createElement(LayoutDashboard, { className: "w-6 h-6 text-[#747775]" })
      ), /*#__PURE__*/
      React.createElement("h2", { className: "text-base font-bold text-[#1f1f1f]" }, "No iterations yet"), /*#__PURE__*/
      React.createElement("p", { className: "text-sm text-[#6b778c] mt-1 max-w-[400px]" },
      project.name, " does not have any iterations yet. Create a Program Increment (PI) and its iterations to start managing tasks on the Kanban board."
      ), /*#__PURE__*/
      React.createElement("button", {
        onClick: () => navigate(`${basePath}?tab=iterations`),
        className: "mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-bold bg-[#0d9488] hover:bg-[#0f766e] text-white shadow-xs transition-colors cursor-pointer" },
      "Go to Iterations"
      )
      )
      ));
  }

  const endMs = new Date(activeSprint.endDate).getTime();
  const daysLeft = Number.isNaN(endMs) ? 0 : Math.max(0, Math.ceil((endMs - Date.now()) / 86400000));

  const detailIssue = detailItemId ? issues.find((i) => i.id === detailItemId) : undefined;
  const detailStoreTask = detailIssue ? storeTaskById.get(detailIssue.id) : undefined;
  const detailStatus = detailIssue ? statusOf(detailIssue) : 'TODO';
  const detailColumn = columnOfStatus(detailStatus);
  const detailCancelled = detailIssue ? isCancelled(detailIssue.id) : false;
  const detailComments = detailIssue ?
  [
  ...(detailStoreTask?.comments || []),
  ...(issueComments[detailIssue.id] || [])].
  slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt)) :
  [];

  const pendingIssue = pendingTransition ? issues.find((i) => i.id === pendingTransition.itemId) : undefined;
  // Assignee shown in the transition dialog: the store task's assignee when the
  // issue is real, else the seed row's current member.
  const pendingIssueStoreTask = pendingIssue ? storeTaskById.get(pendingIssue.id) : undefined;
  const pendingIssueAssigneeId = pendingIssueStoreTask ?
  pendingIssueStoreTask.assigneeId :
  pendingIssue ?
  projectTeamMembers.find((u) => u.name === pendingIssue.assigneeName)?.id :
  undefined;
  const visibleMembers = showAllMembers ? assignees : assignees.slice(0, 6);

  return (/*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0 pt-1 flex flex-col" }, /*#__PURE__*/
    React.createElement("div", { className: "flex-shrink-0 pb-3 flex items-start justify-between gap-3 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] font-semibold text-[#6b778c] truncate leading-tight" },
    project.name
    ),
    activePiNumber !== undefined && /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#f0fdfa] border border-[#99f6e4] text-[10px] font-bold text-[#0f766e] flex-shrink-0" }, "PI ",
    activePiNumber
    ),
    (projectSprints || []).length > 1 && activeSprint && /*#__PURE__*/
    React.createElement("select", {
      value: activeSprint.id,
      onChange: (e) => {
        setSelectedSprintId(e.target.value);
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set('iteration', e.target.value);
          return next;
        });
      },
      className: "text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-md px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-teal-500 cursor-pointer shadow-2xs"
    },
      projectSprints.map((s) => {
        const piNum = piNumberForSprint(s, pis);
        return React.createElement("option", { key: s.id, value: s.id },
          `${piNum !== undefined ? `PI ${piNum} · ` : ''}${s.name || s.iterationNumber} (${s.status || 'PLANNED'})`
        );
      })
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-2 flex-wrap min-w-0 mt-0.5" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-base font-bold text-[#1f1f1f] truncate min-w-0" },
    activeSprint.name, /*#__PURE__*/
    React.createElement("span", { className: "ml-1.5 text-[13px] font-semibold text-[#42526e]" }, "[",
    fmtRange(activeSprint.startDate, activeSprint.endDate), "]"
    )
    ), /*#__PURE__*/
    activeSprint.status === 'ACTIVE' ? (/*#__PURE__*/
      React.createElement("span", { className: "text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#00875a] text-white shadow-2xs" }, "Active")
    ) : activeSprint.status === 'COMPLETED' ? (/*#__PURE__*/
      React.createElement("span", { className: "text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-purple-600 text-white shadow-2xs" }, "Completed")
    ) : (/*#__PURE__*/
      React.createElement("div", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500 text-white shadow-2xs" }, "Planned"), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            if (!hasValidIterationDates(activeSprint)) {
              toast.error('Please set Start Date and End Date before starting this iteration');
              return;
            }
            updateSprintStatus(activeSprint.id, 'ACTIVE');
            toast.success(`Iteration ${activeSprint.name} started!`);
          },
          className: "text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#0d9488] hover:bg-[#0f766e] text-white transition-colors cursor-pointer shadow-2xs"
        }, "Start Iteration")
      )
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-[#6b778c]" },
    issues.length, " issue", issues.length === 1 ? '' : 's'
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[#d0d1d4]" }, "|"), /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 text-xs font-semibold text-[#6b778c]" }, /*#__PURE__*/
    React.createElement(CalendarDays, { className: "w-3.5 h-3.5" }),
    daysLeft, " day", daysLeft === 1 ? '' : 's', " left"
    )
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => navigate(`${basePath}/iteration-board`),
      className: "inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-bold bg-[#0052cc] hover:bg-[#0747a6] text-white shadow-xs transition-colors cursor-pointer flex-shrink-0" }, /*#__PURE__*/

    React.createElement(LayoutGrid, { className: "w-3.5 h-3.5" }), "Iteration Board"

    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex-shrink-0 pb-3 flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { role: "group", "aria-label": "Quick filters", className: "inline-flex items-center gap-0.5 bg-white border border-[#dfe1e6] rounded-lg p-0.5" },
    FILTERS.map((f) => /*#__PURE__*/
    React.createElement("button", {
      key: f.id,
      "data-filter": f.id,
      "aria-pressed": activeFilter === f.id,
      onClick: () => pickFilter(f.id),
      className: `px-2.5 py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
      activeFilter === f.id ?
      'bg-[#deebff] text-[#0747a6]' :
      'text-[#42526e] hover:bg-[#f1f2f4]'}` },


    f.label
    )
    )
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: toggleShowQuickFilterBar,
      className: `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
        showQuickFilterBar || selectedAssignee
          ? 'border-[#b3d4ff] bg-[#deebff] text-[#0052cc]'
          : 'border-[#dfe1e6] bg-white text-[#42526e] hover:bg-[#f1f2f4]'
      }`,
      title: showQuickFilterBar ? "Hide Quick Filter bar" : "Show Quick Filter bar"
    },
      React.createElement(Pin, { className: "w-3 h-3" }),
      React.createElement("span", null, "Quick Filter", pinnedMembers.length > 0 ? ` (${pinnedMembers.length})` : '')
    ), /*#__PURE__*/

    React.createElement("div", { className: "ml-auto flex items-center gap-2 text-xs text-[#6b778c]" },
    filteredIssues.length === 0 ? /*#__PURE__*/
    React.createElement("span", { "data-empty-filter": true, className: "font-bold text-[#6b778c]" }, "No work items match the current filter"

    ) : /*#__PURE__*/

    React.createElement("span", { "data-visible-count": true, className: "font-semibold" },
    filteredIssues.length, " of ", issues.length, " work items"
    ), /*#__PURE__*/

    React.createElement("span", { className: "text-[#d0d1d4]" }, "|"), /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 font-semibold" }, /*#__PURE__*/
    React.createElement(Users, { className: "w-3.5 h-3.5" }),
    assignees.length, " member", assignees.length === 1 ? '' : 's'
    )
    )
    ), /*#__PURE__*/

    /* Quick Filter Queue Bar */
    showQuickFilterBar && React.createElement("div", {
      className: "mb-3 px-3 py-1.5 bg-[#f8fafc] border border-[#dfe1e6] rounded-lg flex items-center justify-between gap-2 flex-wrap transition-all shadow-2xs"
    },
      React.createElement("div", { className: "flex items-center gap-1.5 flex-wrap min-w-0 flex-1" },
        React.createElement("div", { className: "flex items-center gap-1 text-[11px] font-bold text-[#6b778c] uppercase tracking-wider select-none mr-1 flex-shrink-0" },
          React.createElement(Pin, { className: "w-3.5 h-3.5 text-[#0052cc] fill-[#0052cc]/20" }),
          React.createElement("span", null, "Queue"),
          React.createElement("div", { className: "flex items-center ml-1 bg-white rounded border border-[#dfe1e6] shadow-2xs" },
            React.createElement("button", {
              type: "button",
              onClick: () => stepMemberQueue('prev'),
              disabled: pinnedMembers.length === 0,
              className: "p-0.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer",
              title: "Previous member in queue (◀)"
            }, React.createElement(ChevronLeft, { className: "w-3 h-3" })),
            React.createElement("button", {
              type: "button",
              onClick: () => stepMemberQueue('next'),
              disabled: pinnedMembers.length === 0,
              className: "p-0.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-l border-[#dfe1e6]",
              title: "Next member in queue (▶)"
            }, React.createElement(ChevronRight, { className: "w-3 h-3" }))
          )
        ),

        // Pinned Member Pills matching sample screenshot
        pinnedMembers.map((name, index) => {
          const isSelected = selectedAssignee === name;
          const isDragging = draggedMemberIndex === index;
          const isDragOver = dragOverMemberIndex === index;

          return React.createElement("div", {
            key: name,
            draggable: true,
            onDragStart: (e) => handleMemberDragStart(e, index),
            onDragOver: (e) => handleMemberDragOver(e, index),
            onDrop: (e) => handleMemberDrop(e, index),
            onDragEnd: handleMemberDragEnd,
            className: `group relative inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-0.5 rounded-full text-xs transition-all cursor-grab active:cursor-grabbing select-none border ${
              isDragOver
                ? 'border-dashed border-[#0052cc] bg-[#deebff]/60 scale-105'
                : isSelected
                ? 'bg-[#deebff] text-[#0052cc] border-[#4c9aff] shadow-xs font-semibold ring-1 ring-[#4c9aff]'
                : 'bg-white text-[#172b4d] border-slate-200/90 hover:border-slate-300 hover:bg-slate-50 shadow-2xs'
            } ${isDragging ? 'opacity-40' : ''}`,
            title: `${name} (Hold & drag to reorder · Click to filter)`
          },
            React.createElement("button", {
              type: "button",
              onClick: () => toggleMember(name),
              className: "inline-flex items-center gap-1.5 text-inherit cursor-pointer"
            },
              React.createElement(Pin, {
                className: `w-3 h-3 flex-shrink-0 transition-colors ${
                  isSelected ? 'text-[#0052cc] fill-[#0052cc]' : 'text-slate-400 group-hover:text-[#0052cc]'
                }`
              }),
              React.createElement("span", { className: "whitespace-nowrap" }, name)
            ),
            React.createElement("button", {
              type: "button",
              onClick: (e) => {
                e.stopPropagation();
                togglePinMember(name);
              },
              className: "p-0.5 rounded-full text-slate-400 hover:text-red-600 hover:bg-slate-200/70 transition-colors cursor-pointer ml-0.5",
              title: `Unpin ${name}`
            }, React.createElement(X, { className: "w-2.5 h-2.5" }))
          );
        }),

        // + Pin Member Dropdown
        React.createElement("div", {
          ref: addPinDropdownRef,
          className: "relative flex-shrink-0"
        },
          React.createElement("button", {
            type: "button",
            onClick: () => setAddPinDropdownOpen(!addPinDropdownOpen),
            className: "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold text-slate-500 hover:text-slate-800 bg-white hover:bg-slate-100 border border-dashed border-slate-300 cursor-pointer transition-all shadow-2xs",
            title: "Pin another member to queue"
          },
            React.createElement(Plus, { className: "w-3 h-3" }),
            React.createElement("span", null, "Pin member")
          ),
          addPinDropdownOpen && React.createElement("div", {
            className: "absolute left-0 top-full mt-1 w-56 max-h-60 overflow-y-auto bg-white rounded-xl shadow-xl border border-[#dfe1e6] py-1.5 z-50 animate-scale-in text-xs"
          },
            React.createElement("div", { className: "px-3 py-1 text-[9px] font-black tracking-wider text-[#6b778c] border-b border-[#ebecf0]" }, "Pin Team Member"),
            projectTeamMembers.map((member) => {
              const isPinned = pinnedMembers.includes(member.name);
              return React.createElement("button", {
                key: member.id,
                type: "button",
                onClick: () => {
                  togglePinMember(member.name);
                },
                className: "w-full text-left px-3 py-1.5 flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer"
              },
                React.createElement("span", { className: isPinned ? "font-bold text-[#0052cc]" : "text-slate-700" }, member.name),
                React.createElement(Pin, {
                  className: `w-3 h-3 ${isPinned ? 'text-[#0052cc] fill-[#0052cc]' : 'text-slate-300'}`
                })
              );
            })
          )
        )
      )
    ), /*#__PURE__*/

    React.createElement("div", { "data-board": true, className: "flex flex-col min-h-[calc(100vh_-_16rem)] overflow-x-auto pb-4" }, /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-h-0 grid grid-cols-3 gap-4 min-w-[840px] items-stretch" },
    BOARD_COLUMNS.map((col) => {
      const items = columnItems[col];
      const over = dragOverStatus && dragOverStatus.column === col ? dragOverStatus : null;
      const isDone = col === 'DONE';
      // At rest the DONE column is a plain single column. While a card is
      // dragged validly over it, two compact drag-only drop targets (Cancelled
      // / Done) are revealed — they never render outside the drag interaction.
      const showDoneTargets = isDone && !!draggedItem && !!over && over.valid;
      // Cross-column drags switch DONE into an explicit "choose a destination"
      // state (targets only, per design). Same-column drags keep the cards so
      // reordering inside DONE still works.
      const hideDoneCards = showDoneTargets && !!draggedItem && draggedItem.column !== 'DONE';
      const bodyCls = isDone ?
      over && !over.valid ?
      'bg-[#f7f8f9] border-[#dfe1e6] cursor-not-allowed' :
      'bg-[#f7f8f9] border-[#dfe1e6]' :
      over ?
      over.valid ?
      'bg-[#e3fcef] border-[#36b37e] border-dashed' :
      'bg-[#f1f2f4] border-[#dfe1e6] border-dashed cursor-not-allowed' :
      'bg-[#f7f8f9] border-[#dfe1e6]';

      const renderCard = (issue, idx) => {
        const cancelled = isCancelled(issue.id);
        const isAnchor =
        !!draggedItem &&
        !!dragOverIndex &&
        dragOverIndex.column === col &&
        dragOverIndex.index === idx;
        return (/*#__PURE__*/
          React.createElement("article", {
            key: issue.id,
            "data-issue-key": issue.key,
            "data-assignee": issue.assigneeName,
            draggable: true,
            role: "button",
            tabIndex: 0,
            "aria-label": `${issue.key}: ${issue.title}`,
            onClick: () => openIssueDetailsPage(issue),
            onKeyDown: (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openIssueDetailsPage(issue);
              }
            },
            onDragStart: (e) => handleDragStart(issue, e),
            onDragEnd: handleDragEnd,
            onDragOver: (e) => handleCardDragOver(issue, col, idx, e),
            onMouseEnter: () => setHoverCardId(issue.id),
            onMouseLeave: () => setHoverCardId((v) => v === issue.id ? null : v),
            className: `bg-white border rounded-md px-2.5 py-2 shadow-sm flex-shrink-0 cursor-grab active:cursor-grabbing select-none transition-colors ${
            draggedItem && draggedItem.id === issue.id ?
            'opacity-40 border-[#4c9aff]' :
            isAnchor ?
            'border-[#4c9aff] shadow-md' :
            hoverCardId === issue.id ?
            'border-[#4c9aff]' :
            'border-[#dfe1e6] hover:border-[#4c9aff]'}` }, /*#__PURE__*/








          React.createElement("div", { className: "flex items-center justify-between gap-1.5 mb-1 min-w-0" }, /*#__PURE__*/
          React.createElement("span", {
            onClick: (e) => {e.stopPropagation();openIssueDetailsPage(issue);},
            className: "text-[11px] font-bold text-[#0052cc] truncate min-w-0 cursor-pointer" },

          issue.key
          ), /*#__PURE__*/
          React.createElement("span", { className: "flex items-center gap-1.5 flex-shrink-0" },
          cancelled && /*#__PURE__*/
          React.createElement("span", { className: "text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#f1f2f4] text-[#6b778c] border border-[#dfe1e6]" }, "Cancelled"

          ), /*#__PURE__*/

          React.createElement("span", {
            title: `${issue.assigneeName} — quick view`,
            onClick: (e) => {e.stopPropagation();setDetailItemId(issue.id);},
            className: "w-5 h-5 rounded-full overflow-hidden flex items-center justify-center text-[9px] font-bold text-white cursor-pointer",
            style: { backgroundColor: issue.assigneeAvatarColor } },

          issue.avatarUrl ? /*#__PURE__*/
          React.createElement("img", {
            src: issue.avatarUrl,
            alt: issue.assigneeName,
            className: "w-full h-full object-cover" }
          ) :

          issue.assigneeInitial

          )
          )
          ), /*#__PURE__*/
          React.createElement("div", {
            className: "text-xs font-semibold text-[#1f1f1f] leading-snug line-clamp-2 mb-1",
            title: issue.title },

          issue.title
          ), /*#__PURE__*/

          React.createElement("div", { className: "mb-1 min-w-0" }, /*#__PURE__*/
          React.createElement("span", {
            className: `inline-block max-w-full truncate text-[9px] font-bold px-1.5 py-0.5 rounded border ${issue.epicColor}`,
            title: issue.epicName },

          issue.epicName
          )
          ), /*#__PURE__*/



          React.createElement("div", { className: "flex items-center gap-1.5 min-w-0" }, /*#__PURE__*/
          React.createElement("span", {
            className: `w-1.5 h-1.5 rounded-full flex-shrink-0 ${getPriorityDotColor(issue.priority)}`,
            title: `Priority: ${issue.priority.charAt(0) + issue.priority.slice(1).toLowerCase()}` }
          ),
          TYPE_BADGE[issue.type] && /*#__PURE__*/
          React.createElement("span", {
            className: `text-[9px] font-bold px-1 rounded flex-shrink-0 ${TYPE_BADGE[issue.type].className}`,
            title: typeLabel(issue.type) },

          TYPE_BADGE[issue.type].label
          ), /*#__PURE__*/

          issue.storyPoints !== undefined && issue.storyPoints !== null &&
          React.createElement("span", { className: "text-[10px] font-bold text-[#42526e] bg-[#f1f2f4] rounded px-1 py-0.5 flex-shrink-0" },
          issue.storyPoints
          )
          )
          ));

      };

      return (/*#__PURE__*/
        React.createElement("section", { key: col, className: "min-w-0 flex flex-col" }, /*#__PURE__*/
        React.createElement("div", {
          "data-column": col,
          "aria-label": `${columnLabel[col]} column`,
          onDragOver: (e) => handleColumnDragOver(col, e),
          onDrop: (e) => handleDrop(col, e),
          onDragLeave: handleColumnDragLeave,
          className: `flex-1 min-h-0 flex flex-col rounded-xl border-2 overflow-hidden transition-colors ${bodyCls}` }, /*#__PURE__*/

        React.createElement("div", { className: "flex items-center justify-between gap-2 px-3 py-2.5 border-b border-[#e4e6eb] flex-shrink-0" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5 min-w-0" }, /*#__PURE__*/
        React.createElement("span", { className: `w-2.5 h-2.5 rounded-full flex-shrink-0 ${COLUMN_DOTS[col]}` }), /*#__PURE__*/
        React.createElement("span", { className: "text-[11px] font-black tracking-wider text-[#42526e]" },
        columnLabel[col]
        )
        ), /*#__PURE__*/
        React.createElement("span", {
          "data-column-count": items.length,
          className: "text-[10px] font-black px-1.5 py-0.5 rounded-md bg-[#f1f2f4] text-[#42526e]" },

        items.length
        )
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between px-2.5 pt-2 min-h-[18px] flex-shrink-0" },
        over && (!isDone || !over.valid) && /*#__PURE__*/
        React.createElement("span", {
          className: `text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded ${
          over.valid ? 'bg-[#36b37e] text-white' : 'bg-[#6b778c] text-white'}` },


        over.valid ? 'Drop here' : 'Not allowed'
        )

        ), /*#__PURE__*/
        React.createElement("div", { className: "flex-1 min-h-0 overflow-y-auto scrollbar-thin flex flex-col gap-2 px-2.5 py-2" },


        showDoneTargets && /*#__PURE__*/
        React.createElement("div", { className: "flex-1 min-h-0 flex flex-col gap-2" },
        ['CANCELLED', 'DONE'].map((zone) => /*#__PURE__*/
        React.createElement("div", {
          key: zone,
          "data-done-zone": zone,
          onDragOver: (e) => handleDoneZoneDragOver(zone, e),
          onDrop: (e) => handleDoneZoneDrop(zone, e),
          className: `flex-1 min-h-[72px] flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-3 py-3 text-center transition-colors ${
          doneZone === zone ?
          zone === 'CANCELLED' ?
          'border-[#6b778c] bg-[#f1f2f4]' :
          'border-[#36b37e] bg-[#e3fcef]' :
          zone === 'CANCELLED' ?
          'border-[#dfe1e6] bg-[#f7f8f9]' :
          'border-[#abf5d1] bg-[#e3fcef]/50'}` }, /*#__PURE__*/


        React.createElement("div", {
          className: `text-[10px] font-black uppercase tracking-wider ${
          zone === 'CANCELLED' ? 'text-[#6b778c]' : 'text-[#00875a]'}` },


        zone === 'CANCELLED' ? 'Cancelled' : 'Done'
        ), /*#__PURE__*/
        React.createElement("div", { className: "text-[9px] font-black uppercase tracking-wider text-[#8590a2] mt-0.5" }, "Drop here"

        )
        )
        )
        ),

        !hideDoneCards && (
        items.length === 0 ? /*#__PURE__*/
        React.createElement("div", { className: "flex-1 flex items-center justify-center text-center px-4 py-8" }, /*#__PURE__*/
        React.createElement("p", { className: "text-[11px] text-[#8590a2]" }, "No work items")
        ) : /*#__PURE__*/

        React.createElement("div", { className: "flex flex-col gap-2 flex-shrink-0" },
        items.map((issue, i) => renderCard(issue, i))
        ))

        )
        )
        ));

    })
    )
    ),

    showCommentModal && pendingTransition && pendingIssue && /*#__PURE__*/
    React.createElement("div", {
      className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#091e42]/45",
      "data-comment-modal": true,
      onClick: resetPending }, /*#__PURE__*/

    React.createElement("div", {
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Transition dialog",
      className: "w-full max-w-lg bg-white rounded-xl border border-[#dfe1e6] shadow-2xl p-4",
      onClick: (e) => e.stopPropagation() }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-start justify-between gap-3 mb-3" }, /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-[#747775]" }, "New status"), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 mt-1 text-[11px] font-bold flex-wrap" }, /*#__PURE__*/
    React.createElement("span", { className: "px-1.5 py-0.5 rounded bg-[#f1f2f4] text-[#42526e]" },
    columnLabel[pendingTransition.from]
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[#6b778c]" }, "→"), /*#__PURE__*/
    React.createElement("span", { className: "px-1.5 py-0.5 rounded bg-[#deebff] text-[#0052cc]" },
    columnLabel[pendingTransition.to]
    )
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      "aria-label": "Close",
      onClick: resetPending,
      className: "p-1 rounded-md text-[#6b778c] hover:bg-[#f1f2f4] hover:text-[#1f1f1f] cursor-pointer flex-shrink-0" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "mb-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 mb-1" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] font-bold text-[#0052cc]" }, pendingIssue.key), /*#__PURE__*/
    React.createElement("span", { className: "text-xs text-[#6b778c] truncate", title: pendingIssue.title },
    pendingIssue.title
    )
    ), /*#__PURE__*/
    React.createElement("label", { className: "block text-[10px] font-bold uppercase tracking-wider text-[#747775] mb-1" }, "Assignee"

    ), /*#__PURE__*/
    React.createElement("select", {
      value: pendingAssigneeId ?? pendingIssueAssigneeId ?? '',
      onChange: (e) => setPendingAssigneeId(e.target.value),
      className: "w-full rounded-lg border border-[#dfe1e6] bg-white px-2.5 py-2 text-xs font-semibold text-[#1f1f1f] focus:border-[#4c9aff] focus:outline-none focus:ring-2 focus:ring-[#4c9aff]/20 mb-2" }, /*#__PURE__*/

    React.createElement("option", { value: "" }, "Unassigned"),
    projectTeamMembers.map((u) => /*#__PURE__*/
    React.createElement("option", { key: u.id, value: u.id }, u.name)
    )
    ), /*#__PURE__*/
    React.createElement("div", {
      className: "rounded-lg border border-[#dfe1e6] focus-within:border-[#4c9aff] focus-within:ring-2 focus-within:ring-[#4c9aff]/20 transition-colors overflow-hidden",
      onClick: (e) => {
        const target = e.target;
        if (target.closest('button')) return;
        const editable = e.currentTarget.querySelector('.ProseMirror');
        if (editable && document.activeElement !== editable) editable.focus();
      } }, /*#__PURE__*/

    React.createElement(RichTextEditor, {
      content: commentText,
      onChange: setCommentText,
      placeholder: "Add a comment for this transition (optional)...",
      minHeight: "96px",
      autoFocus: true,
      mentionableUsers: projectTeamMembers,
      editableAttributes: { 'data-comment-input': '' },
      onImagePaste: (dataUrl) => setCommentImage(dataUrl) }
    )
    ), /*#__PURE__*/
    React.createElement("p", { className: "mt-1 text-[10px] text-[#747775]" }, "Paste a screenshot with Ctrl+V — the comment itself is optional."

    )
    ),
    commentImage && /*#__PURE__*/
    React.createElement("div", {
      "data-paste-preview": true,
      className: "mb-3 flex items-start gap-2 p-2 rounded-lg bg-[#f7f8f9] border border-[#e4e6eb]" }, /*#__PURE__*/

    React.createElement("img", {
      src: commentImage,
      alt: "Pasted screenshot",
      className: "w-24 h-16 object-cover rounded border border-[#dfe1e6]" }
    ), /*#__PURE__*/
    React.createElement("div", { className: "min-w-0 flex-1" }, /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] font-bold text-[#42526e]" }, "Screenshot attached"), /*#__PURE__*/
    React.createElement("button", {
      "data-paste-remove": true,
      onClick: () => setCommentImage(null),
      className: "mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#bf2600] hover:text-[#991d00] cursor-pointer" }, /*#__PURE__*/

    React.createElement(Trash2, { className: "w-3 h-3" }), "Remove"

    )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-end gap-2" }, /*#__PURE__*/
    React.createElement("button", {
      "data-action": "comment-cancel",
      onClick: resetPending,
      className: "px-3 py-1.5 rounded-md text-xs font-bold text-[#42526e] hover:bg-[#f1f2f4] cursor-pointer" },
    "Cancel"

    ), /*#__PURE__*/
    React.createElement("button", {
      "data-action": "comment-continue",
      onClick: handleCommentContinue,
      className: "px-3 py-1.5 rounded-md text-xs font-bold bg-[#0052cc] hover:bg-[#0747a6] text-white cursor-pointer" },
    "Continue"

    )
    )
    )
    ),


    detailIssue && /*#__PURE__*/
    React.createElement("div", {
      className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#091e42]/45",
      "data-detail-modal": true,
      onClick: () => setDetailItemId(null) }, /*#__PURE__*/

    React.createElement("div", {
      role: "dialog",
      "aria-modal": "true",
      "aria-label": `Issue ${detailIssue.key}`,
      className: "w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-white rounded-xl border border-[#dfe1e6] shadow-2xl",
      onClick: (e) => e.stopPropagation() }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between gap-3 px-4 py-3 border-b border-[#e4e6eb]" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 min-w-0 flex-wrap" }, /*#__PURE__*/
    React.createElement("span", { "data-detail-key": true, className: "text-xs font-bold text-[#0052cc]" },
    detailIssue.key
    ), /*#__PURE__*/
    React.createElement("span", { className: `text-[10px] font-bold px-2 py-0.5 rounded-md ${detailCancelled ? 'bg-[#f1f2f4] text-[#6b778c]' : issueStatusClass(detailStatus)}` },
    detailCancelled ? 'Cancelled' : issueStatusLabel(detailStatus)
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      "aria-label": "Close",
      onClick: () => setDetailItemId(null),
      className: "p-1 rounded-md text-[#6b778c] hover:bg-[#f1f2f4] hover:text-[#1f1f1f] cursor-pointer flex-shrink-0" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "p-4" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-[#1f1f1f] mb-3" }, detailIssue.title), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-4" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-[#f7f8f9] border border-[#e4e6eb] rounded-lg px-2.5 py-2 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-[#747775]" }, "Type"), /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-[#1f1f1f] truncate" },
    typeLabel(detailStoreTask?.type ?? detailIssue.type)
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "bg-[#f7f8f9] border border-[#e4e6eb] rounded-lg px-2.5 py-2 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-[#747775]" }, "Priority"), /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-[#1f1f1f] truncate" }, detailIssue.priority)
    ), /*#__PURE__*/
    React.createElement("div", { className: "bg-[#f7f8f9] border border-[#e4e6eb] rounded-lg px-2.5 py-2 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-[#747775]" }, "Points"), /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-[#1f1f1f]" }, detailIssue.storyPoints ?? 0)
    ), /*#__PURE__*/
    React.createElement("div", { className: "bg-[#f7f8f9] border border-[#e4e6eb] rounded-lg px-2.5 py-2 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-[#747775]" }, "Epic"), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 min-w-0" }, /*#__PURE__*/
    React.createElement("span", {
      className: "w-1.5 h-1.5 rounded-full flex-shrink-0",
      style: { backgroundColor: detailIssue.epicColor } }
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-bold text-[#1f1f1f] truncate" }, detailIssue.epicName)
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "bg-[#f7f8f9] border border-[#e4e6eb] rounded-lg px-2.5 py-2 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-[#747775]" }, "PI"), /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-[#1f1f1f] truncate" },
    detailIssue.releaseTag ? detailIssue.releaseTag.split(' ').pop() : '—'
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "bg-[#f7f8f9] border border-[#e4e6eb] rounded-lg px-2.5 py-2 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-[#747775]" }, "Updated"), /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-[#1f1f1f] truncate" }, fmtDate(detailIssue.updatedDate))
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2 mb-4 p-2.5 rounded-lg bg-[#f7f8f9] border border-[#e4e6eb]" }, /*#__PURE__*/
    React.createElement("span", {
      className: "w-7 h-7 rounded-full overflow-hidden flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0",
      style: { backgroundColor: detailIssue.assigneeAvatarColor } },

    detailIssue.avatarUrl ? /*#__PURE__*/
    React.createElement("img", {
      src: detailIssue.avatarUrl,
      alt: detailIssue.assigneeName,
      className: "w-full h-full object-cover" }
    ) :

    detailIssue.assigneeInitial

    ), /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold uppercase tracking-wider text-[#747775]" }, "Assignee"), /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-[#1f1f1f] truncate" }, detailIssue.assigneeName)
    )
    ),

    detailStoreTask?.description && /*#__PURE__*/
    React.createElement("div", { className: "mb-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold tracking-wider text-[#747775] mb-1" }, "Description"

    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#42526e] leading-relaxed" }, detailStoreTask.description)
    ), /*#__PURE__*/


    React.createElement("div", { className: "mb-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold tracking-wider text-[#747775] mb-1.5" }, "Move work item"

    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" },
    BOARD_COLUMNS.filter((c) => canTransition(detailColumn, c)).map((c) => /*#__PURE__*/
    React.createElement("button", {
      key: c,
      "data-move-to": c,
      onClick: () => moveToFromDetail(detailIssue.id, detailColumn, c),
      className: "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-bold bg-white border border-[#dfe1e6] text-[#42526e] hover:border-[#4c9aff] hover:text-[#0747a6] cursor-pointer" },

    needsComment(detailColumn, c) && /*#__PURE__*/React.createElement(MessageSquare, { className: "w-3 h-3" }), "Move to ",
    c === 'DONE' ? 'Done' : c === 'TODO' ? 'To Do' : 'In Progress'
    )
    )
    ), /*#__PURE__*/
    React.createElement("p", { className: "mt-1.5 text-[10px] text-[#747775]" }, "Current column: ",
    detailCancelled ? 'Cancelled' : columnLabel[detailColumn], " · invalid moves stay unavailable."
    )
    ),

    detailColumn === 'DONE' && /*#__PURE__*/
    React.createElement("div", { className: "mb-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold tracking-wider text-[#747775] mb-1.5" }, "Completion state"

    ), /*#__PURE__*/
    React.createElement("button", {
      "data-action": detailCancelled ? 'restore-done' : 'mark-cancelled',
      onClick: () => toggleCancelled(detailIssue.id),
      className: `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-bold bg-white border cursor-pointer ${
      detailCancelled ?
      'border-[#dfe1e6] text-[#42526e] hover:border-[#36b37e] hover:text-[#00875a]' :
      'border-[#ffab91] text-[#bf2600] hover:bg-[#ffeceb]'}` },


    detailCancelled ? /*#__PURE__*/React.createElement(RotateCcw, { className: "w-3 h-3" }) : /*#__PURE__*/React.createElement(Ban, { className: "w-3 h-3" }),
    detailCancelled ? 'Restore to Done' : 'Mark as Cancelled'
    ), /*#__PURE__*/
    React.createElement("p", { className: "mt-1.5 text-[10px] text-[#747775]" }, "Cancelled work stays in the Done column and can be restored."

    )
    ), /*#__PURE__*/


    React.createElement("div", { "data-comment-count": detailComments.length }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold tracking-wider text-[#747775] mb-1.5" }, "Comments (",
    detailComments.length, ")"
    ),
    detailComments.length === 0 ? /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#8590a2]" }, "No comments yet.") : /*#__PURE__*/

    React.createElement("div", { className: "flex flex-col gap-2" },
    detailComments.map((c) => {
      const author = users.find((u) => u.id === c.userId);
      return (/*#__PURE__*/
        React.createElement("div", {
          key: c.id,
          "data-comment-item": true,
          className: "flex items-start gap-2 p-2 rounded-lg bg-[#f7f8f9] border border-[#e4e6eb]" }, /*#__PURE__*/

        React.createElement("span", {
          className: "w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white flex-shrink-0",
          style: { backgroundColor: author?.avatarColor || '#6b778c' } },

        (author?.name || 'U')[0]
        ), /*#__PURE__*/
        React.createElement("div", { className: "min-w-0 flex-1" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between gap-2" }, /*#__PURE__*/
        React.createElement("span", { className: "text-xs font-bold text-[#1f1f1f] truncate" },
        author?.name || 'Unknown user'
        ), /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] text-[#747775] flex-shrink-0" },
        fmtDateTime(c.createdAt)
        )
        ), /*#__PURE__*/
        React.createElement("div", {
          className: "text-xs text-[#42526e] mt-0.5 break-words [&_img]:max-w-full [&_img]:rounded-md [&_img]:border [&_img]:border-[#dfe1e6]",
          dangerouslySetInnerHTML: { __html: c.content } }
        ),
        (c.attachments || []).map((att) => /*#__PURE__*/
        React.createElement("div", {
          key: att.fileId,
          className: "mt-1 inline-flex items-center gap-1.5 text-[10px] font-bold text-[#42526e] bg-white border border-[#dfe1e6] rounded px-1.5 py-0.5" },

        att.fileName
        )
        )
        )
        ));

    })
    )

    )
    )
    )
    )

    ));

};