import React, { useState, useMemo, useEffect, useRef, useContext, useLayoutEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Clock, Flag, ArrowRight,
  Filter, Search, MoreHorizontal, ChevronDown, ChevronRight, ChevronsUp, ChevronsDown,
  Users, ExternalLink, Plus, X, Layers, Calendar, Check,
  FileText, Sparkles, Hash, Edit3, Trash2, Eye,
  ArrowUpRight, Link2, Share2, Shield, BarChart3, RefreshCw,
  CalendarRange, Archive, ListTree, Play, CheckCircle, FolderInput,
  ChevronUp, ListTodo, PanelLeftClose, PanelLeftOpen,
  Pin, PinOff, GripVertical, ChevronLeft,
  Maximize2, Minimize2, RotateCcw,
  User, UserCheck, Bug,
  Image as ImageIcon, Upload, Paperclip } from
'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { Avatar } from '../../components/common/Avatar';
import { SprintStatusBadge } from '../../components/common/Badges';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { ProgressBar } from '../../components/common/ProgressBar';
import { WorkItemIcon } from '../../components/common/WorkItemIcon';
import { toUrlId, matchId } from '../../utils/idUtils';
import { getIssueKeyPrefix } from '../../utils/projectIdentity';
import { issuePath } from '../../utils/issueUrl';
import {
  canManageSprint, canStartSprint, canCompleteSprint,
  canEditSprint, canArchiveSprint, canDeleteSprint,
  canDeleteWorkItem, canCreatePI,
  isCancelledWorkItem, displayTaskStatus, getStatusLabel } from
'../../utils/roleUtils';
import { buildSprintIdentifiers, formatSprintIdentifier, formatSprintFullTitle, formatSprintPiTitle } from '../../utils/sprintIdentifier';
import { sortProjectPis, groupSprintsByPi, canCreateIterationInPi, resolveIssuePi, formatIssuePiLabel, hasValidIterationDates } from '../../utils/programIncrement';
import { usePiPlan, splitPiPlanSections } from '../../data/piSprintStructure';


import {
  getEpicColor,
  sortProjectSprints,
  buildProjectTeamMembers,
  isSystemAdminUser,
  buildSprintIssuesMap,
  resolveIssueTaskId } from
'../../utils/sprintIssues';
import { SprintCompletionModal } from './SprintCompletionModal';
import { CreateIterationModal } from './CreateIterationModal';
import { CreatePIModal } from './CreatePIModal';
import { IterationHeaderActionsContext } from './IterationModuleLayout';
import { useWorkQueueData, toIterationIssue } from '../../hooks/useWorkQueueData';
import { MoveTaskModal } from '../shared/tasks/MoveTaskModal';
import { matchesWorkItemQuery, matchesIterationQuery, filterWorkItemList } from '../../utils/querySearch';


/**
 * Sentinel selection id for the Work Queue card in the left panel. The page
 * keeps ONE selection source (selectedSprintId): an iteration id selects that
 * iteration's summary + work items; this sentinel selects the Work Queue's —
 * so the two surfaces can never compete or desync. It can never collide with
 * a real sprint id.
 */
const WORK_QUEUE_SELECTION_ID = '__work_queue__';



















const resolveSprintFromParam = (param, sprints, identifiers, key) => {
  if (!param) return null;
  if (param === WORK_QUEUE_SELECTION_ID || String(param).toLowerCase() === 'work-queue') {
    return { id: WORK_QUEUE_SELECTION_ID };
  }
  const clean = String(param).trim().toLowerCase();
  return (
    sprints.find((s) => {
      if (s.id && s.id.toLowerCase() === clean) return true;
      if (s.iterationNumber && s.iterationNumber.toLowerCase() === clean) return true;
      if (identifiers && identifiers[s.id] && String(identifiers[s.id]).toLowerCase() === clean) return true;
      if (s.name && s.name.toLowerCase() === clean) return true;
      const fullIdent = formatSprintIdentifier(s, key, identifiers || {}).toLowerCase();
      if (fullIdent === clean) return true;
      return false;
    }) || null
  );
};

export const IterationsOverviewTab = ({ projectId, view = 'cadence' }) => {
  const isCompletedView = view === 'completed';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // Registers this page's action toolbar into module header row 2 (right of
  // the tab strip) — see IterationHeaderActionsContext.
  const setHeaderActions = useContext(IterationHeaderActionsContext);
  const { projects, sprints, pis, tasks, users, teams, issueComments, updateSprintStatus, updateSprint, deleteSprint, deleteTask, handleIncompleteTasks, createTask, fetchProgramIncrements, fetchSprints, fetchTasks, fetchUsers, userPreferences, setUserPreference } = useAppStore();
  const { currentUser, token } = useAuthStore();

  useEffect(() => {
    if (fetchUsers) fetchUsers(token);
    if (projectId) {
      if (fetchProgramIncrements) fetchProgramIncrements(token, projectId);
      if (fetchSprints) fetchSprints(token, projectId);
      if (fetchTasks) fetchTasks(token, projectId);
    }
  }, [projectId, token, fetchProgramIncrements, fetchSprints, fetchTasks, fetchUsers]);

  // Iteration lifecycle permissions — resolved once from the authenticated user's existing
  // role so role checks are never duplicated across JSX locations.
  const sprintRole = currentUser?.role;
  const canManage = canManageSprint(sprintRole);
  const canCreatePiAction = canCreatePI(sprintRole);
  const canArchive = canArchiveSprint(sprintRole);
  const canDelete = canDeleteSprint(sprintRole);

  const project = projects.find((p) => p.id === projectId);
  const projectKey = getIssueKeyPrefix(project) || 'PRJ';

  // Product Work Queue pool + readiness stats — the same shared source the
  // standalone Backlog tab uses, so the left-panel card count and the
  // right-panel table always describe the exact same records.
  const { workQueuePool, workQueueStats } = useWorkQueueData(projectId);

  // Find all sprints for this project. Display order mirrors the reference backlog:
  // the active iteration first, then upcoming iterations chronologically, then the
  // completed ones — so every iteration is reachable as its own expandable section.
  const projectSprints = useMemo(() => sortProjectSprints(sprints, projectId), [sprints, projectId]);

  // Project's Program Increments (parents) and the PI-grouped iteration list —
  // Project → PI → Iteration, so iterations are never one flat project list.
  const projectPis = useMemo(() => sortProjectPis(pis, projectId, projects, sprints), [pis, projectId, projects, sprints]);

  // The centralized PI → Sprint plan, split per-sprint into the Overview's
  // ACTIVE / PLANNED sections and the separate Completed Iterations tab —
  // the one source shared with the Move Work Item modal.
  const piPlan = usePiPlan(projectId);
  const planSections = useMemo(() => splitPiPlanSections(piPlan), [piPlan]);

  // Sections rendered by this view: the main page shows ACTIVE + PLANNED
  // inline (never as tabs); the Completed tab shows COMPLETED only.
  const overviewSections = useMemo(
    () =>
    isCompletedView ?
    [{ key: 'completed', label: 'COMPLETED', pis: planSections.completed }] :
    [
    { key: 'active', label: 'ACTIVE', pis: planSections.active },
    { key: 'planned', label: 'PLANNED', pis: planSections.planned }],

    [isCompletedView, planSections]
  );
  const hasVisibleSections = overviewSections.some((s) => (s.pis || []).length > 0);

  // One-based sprint identifiers: <Project Key><PI>.<Iteration Number>, e.g. ECOMM4.1
  const sprintIdentifiers = useMemo(
    () => buildSprintIdentifiers(projectSprints, projectKey),
    [projectSprints, projectKey]
  );

  const matchedSprintFromUrl = useMemo(() => {
    const urlParam = searchParams.get('iteration') || searchParams.get('sprint');
    return resolveSprintFromParam(urlParam, projectSprints, sprintIdentifiers, projectKey);
  }, [searchParams, projectSprints, sprintIdentifiers, projectKey]);

  // Determine active sprint or fallback
  const defaultSprint = useMemo(() => {
    if (matchedSprintFromUrl && matchedSprintFromUrl.id !== WORK_QUEUE_SELECTION_ID) {
      return matchedSprintFromUrl;
    }
    return (
      projectSprints.find((s) => s.status === 'ACTIVE') ||
      projectSprints[0] ||
      {
        id: 'spr-current',
        projectId,
        piId: '',
        iterationNumber: '',
        name: `${projectKey} 3.1`,
        goal: 'Payment integration, order management, and notifications',
        status: 'ACTIVE',
        startDate: '2024-09-15',
        endDate: '2024-09-28',
        taskIds: [],
        createdById: 'u-pm-01',
        createdAt: '2024-09-04T00:00:00Z'
      });

  }, [projectSprints, projectId, matchedSprintFromUrl, projectKey]);

  const [selectedSprintId, setSelectedSprintId] = useState(
    () => (matchedSprintFromUrl ? matchedSprintFromUrl.id : defaultSprint.id)
  );

  // True when the left-panel Work Queue card (not an iteration) drives the
  // right panel. Never selectable on the Completed Iterations history view.
  const isWorkQueueSelected = !isCompletedView && selectedSprintId === WORK_QUEUE_SELECTION_ID;

  // The focused iteration drives the modals (edit / details / delete / archive) and the
  // header Create menu. Only re-validate it when the underlying sprint set changes —
  // selecting another sprint from its own row menu must never snap back to the active one.
  // The Work Queue sentinel selection is always valid and is never re-mapped.
  useEffect(() => {
    setSelectedSprintId((prev) =>
    prev === WORK_QUEUE_SELECTION_ID || projectSprints.some((s) => s.id === prev) ?
    prev :
    defaultSprint.id
    );
  }, [projectSprints, defaultSprint]);

  const currentSprint = projectSprints.find((s) => s.id === selectedSprintId) || defaultSprint;

  const getSprintIdentifier = (sprint) =>
  formatSprintIdentifier(sprint, projectKey, sprintIdentifiers);

  // Format any sprint as "ECOMM4.1 [15 SEP - 28 SEP]"
  const formatSprintTitle = (sprint) =>
  formatSprintFullTitle(sprint, projectKey, sprintIdentifiers);

  const sprintDisplayTitle = formatSprintTitle(currentSprint);

  // Project team members for Quick Filters
  const projectTeamMembers = useMemo(
    () => buildProjectTeamMembers(project, teams, users),
    [project, teams, users]
  );

  // Per-iteration issue lists: the sprint's real work items first, topped up with
  // domain seed items so every expandable iteration section renders with realistic
  // volume. Shared with the Issue Search page so both views show identical records.
  const computedIssuesBySprint = useMemo(
    () =>
    buildSprintIssuesMap({
      tasks,
      users,
      project,
      projectId,
      projectKey,
      projectTeamMembers,
      projectSprints
    }),
    [tasks, projectId, projectSprints, project, projectKey, users, projectTeamMembers]
  );

  // Work Items created during this session, tracked per iteration so they show up in the
  // right expandable section alongside the computed ones.
  const [localIssuesBySprint, setLocalIssuesBySprint] = useState({});

  const getIssuesForSprint = (sprintId) => {
    const computed = computedIssuesBySprint[sprintId] || [];
    const local = (localIssuesBySprint[sprintId] || []).filter(
      (loc) => !computed.some((c) => c.id === loc.id || (loc.key && c.key && c.key === loc.key) || (loc.title && c.title && loc.title.trim().toLowerCase() === c.title.trim().toLowerCase()))
    );
    return [...local, ...computed];
  };


  // Stable issue-key range for newly created work items inside a given iteration
  const nextIssueKeyBase = (sprintId) => {
    const idx = projectSprints.findIndex((s) => s.id === sprintId);
    return (idx >= 0 ? idx : 0) * 1000;
  };

  // State
  const [selectedIssueIds, setSelectedIssueIds] = useState([]);

  // Per-iteration expand/collapse — the active iteration starts expanded so the page
  // opens with a visible issue list, exactly like the reference backlog view.
  const [expandedSprintIds, setExpandedSprintIds] = useState({});
  const isSprintOpen = (sprintId) =>
    expandedSprintIds[sprintId] !== undefined ?
      expandedSprintIds[sprintId] :
      (sprintId === selectedSprintId || sprintId === (currentSprint && currentSprint.id) || sprintId === defaultSprint.id);

  const toggleSprintOpen = (sprintId) => {
    setExpandedSprintIds((prev) => ({
      ...prev,
      [sprintId]: !isSprintOpen(sprintId)
    }));
  };
  // The Work Queue card reuses the SAME expandedSprintIds accordion state
  // (keyed by the sentinel id) so its chevron, selection and the right-panel
  // table collapse stay in lockstep with the iteration cards' behaviour.
  const isWorkQueueOpen = () =>
    expandedSprintIds[WORK_QUEUE_SELECTION_ID] !== undefined ?
      expandedSprintIds[WORK_QUEUE_SELECTION_ID] :
      true;
  // Global "Collapse All" / "Show All" — writes an explicit collapsed/expanded flag for every sprint
  // into the SAME expandedSprintIds state the individual chevrons use, so all cards fold/expand
  // at once while each chevron keeps toggling independently afterwards.
  const collapseAllSprints = () => {
    const collapsed = {};
    projectSprints.forEach((sprint) => {
      collapsed[sprint.id] = false;
    });
    collapsed[WORK_QUEUE_SELECTION_ID] = false;
    setExpandedSprintIds(collapsed);
  };

  const expandAllSprints = () => {
    const expanded = {};
    projectSprints.forEach((sprint) => {
      expanded[sprint.id] = true;
    });
    expanded[WORK_QUEUE_SELECTION_ID] = true;
    setExpandedSprintIds(expanded);
  };

  const isAllCollapsed = useMemo(() => {
    if (isWorkQueueSelected) {
      return !isWorkQueueOpen();
    }
    const allClosed = projectSprints.length > 0 && projectSprints.every((s) => !isSprintOpen(s.id));
    return allClosed || !isSprintOpen(currentSprint?.id);
  }, [projectSprints, expandedSprintIds, selectedSprintId, currentSprint, isWorkQueueSelected]);

  // Per-sprint open menus (only one row menu / status switcher open at a time)
  const [moreMenuSprintId, setMoreMenuSprintId] = useState(null);
  const [statusDropdownSprintId, setStatusDropdownSprintId] = useState(null);
  // Iteration that will receive a newly created issue
  const [issueTargetSprintId, setIssueTargetSprintId] = useState(null);

  // Left iterations panel collapse / expand state (PostgreSQL user_preferences)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() =>
    Boolean(userPreferences?.flowexec_iterations_sidebar_collapsed)
  );

  useEffect(() => {
    if (userPreferences?.flowexec_iterations_sidebar_collapsed !== undefined) {
      setIsSidebarCollapsed(Boolean(userPreferences.flowexec_iterations_sidebar_collapsed));
    }
  }, [userPreferences?.flowexec_iterations_sidebar_collapsed]);

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      if (setUserPreference) setUserPreference('flowexec_iterations_sidebar_collapsed', next);
      return next;
    });
  };

  // Quick filters state
  const [activePersonFilters, setActivePersonFilters] = useState(() => {
    const val = searchParams.get('assignee');
    return val ? val.split(',').map((s) => s.trim()).filter(Boolean) : [];
  });
  const [onlyMyIssues, setOnlyMyIssues] = useState(() => {
    return searchParams.get('myIssues') === 'true';
  });
  const [recentlyUpdatedOnly, setRecentlyUpdatedOnly] = useState(() => {
    return searchParams.get('recent') === 'true' || searchParams.get('recentlyUpdated') === 'true';
  });
  const [showFewer, setShowFewer] = useState(true);
  const [searchQuery, setSearchQuery] = useState(() => {
    return searchParams.get('q') || searchParams.get('search') || '';
  });

  // Quick Filter Pinned Members Queue state (PostgreSQL user_preferences)
  const pinnedPrefKey = `flowexec_pinned_members_${projectId}`;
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
    if (projectId && setUserPreference) {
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
      if (activePersonFilters.includes(memberName)) {
        setActivePersonFilters((prev) => prev.filter((p) => p !== memberName));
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
    const currentMember = activePersonFilters.find((p) => pinnedMembers.includes(p));
    let nextIndex = 0;
    if (currentMember) {
      const idx = pinnedMembers.indexOf(currentMember);
      if (direction === 'next') {
        nextIndex = (idx + 1) % pinnedMembers.length;
      } else {
        nextIndex = (idx - 1 + pinnedMembers.length) % pinnedMembers.length;
      }
    } else {
      nextIndex = direction === 'next' ? 0 : pinnedMembers.length - 1;
    }
    const nextMember = pinnedMembers[nextIndex];
    if (nextMember) {
      setActivePersonFilters([nextMember]);
      toast.info(`Filtering: ${nextMember} (${nextIndex + 1}/${pinnedMembers.length})`);
    }
  };

  // Fullscreen expand state for work items table
  const [isTableFullscreen, setIsTableFullscreen] = useState(false);

  // ESC key listener to exit fullscreen
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isTableFullscreen) {
        setIsTableFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTableFullscreen]);

  // Lock body scroll while in fullscreen
  useEffect(() => {
    if (isTableFullscreen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isTableFullscreen]);

  // Modals & Popovers
  const [showLinkedPagesModal, setShowLinkedPagesModal] = useState(false);
  const [showCreateIssueModal, setShowCreateIssueModal] = useState(false);
  const [showCreateSprintModal, setShowCreateSprintModal] = useState(false);
  const [createDropdownOpen, setCreateDropdownOpen] = useState(false);
  const [assigneesPopoverSprintId, setAssigneesPopoverSprintId] = useState(null);
  const [boardDropdownOpen, setBoardDropdownOpen] = useState(false);
  const [showEditSprintModal, setShowEditSprintModal] = useState(false);
  const [showIterationDetailsModal, setShowIterationDetailsModal] = useState(false);
  const [showDeleteSprintConfirm, setShowDeleteSprintConfirm] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [activeAssigneeDropdown, setActiveAssigneeDropdown] = useState(null);
  // Start-while-active conflict: the target iteration to start and the already-active
  // iteration that must be completed first (one active iteration at a time).
  const [startConflict, setStartConflict] = useState(null);
  const [completingSprint, setCompletingSprint] = useState(null);

  // Edit Iteration Form State
  const [editSprintName, setEditSprintName] = useState('');
  const [editSprintGoal, setEditSprintGoal] = useState('');
  const [editSprintStartDate, setEditSprintStartDate] = useState('');
  const [editSprintEndDate, setEditSprintEndDate] = useState('');

  // Create Iteration / Create PI modal state — iteration creation always runs
  // through the shared PI-aware modal (Project → PI → Iteration), optionally
  // preselecting the PI whose "+ Add Iteration" opened it.
  const [createIterationPiId, setCreateIterationPiId] = useState(undefined);
  const [showCreatePIModal, setShowCreatePIModal] = useState(false);

  // Linked Pages tailored to this project
  const [linkedPages, setLinkedPages] = useState([
  {
    id: 'lp-1',
    title: `${project?.name || 'Project'} — Iteration Architecture & Delivery Blueprint`,
    url: 'https://confluence.enterprise.internal/pages/sprint-blueprint',
    space: `${projectKey} Engineering`,
    updatedAt: '01/Sep/26 10:15 AM'
  },
  {
    id: 'lp-2',
    title: `${projectKey} SIT & Regression Verification Test Matrix`,
    url: 'https://confluence.enterprise.internal/pages/sit-verification',
    space: 'QA & Compliance',
    updatedAt: '03/Sep/26 2:30 PM'
  },
  {
    id: 'lp-3',
    title: `${project?.name || 'Project'} Core Domain Data Model Specification`,
    url: 'https://confluence.enterprise.internal/pages/data-model-spec',
    space: `${projectKey} Architecture`,
    updatedAt: '05/Sep/26 11:20 AM'
  },
  {
    id: 'lp-4',
    title: `${projectKey} Release Readiness & Production Checklist`,
    url: 'https://confluence.enterprise.internal/pages/release-readiness',
    space: 'Release Operations',
    updatedAt: '08/Sep/26 4:00 PM'
  }]
  );
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageUrl, setNewPageUrl] = useState('');

  // Create issue form state
  const [newIssueType, setNewIssueType] = useState('STORY');
  const [newIssueSummary, setNewIssueSummary] = useState('');
  const [newIssueDescription, setNewIssueDescription] = useState('');
  const [newIssueDescriptionImages, setNewIssueDescriptionImages] = useState([]);
  const [newIssuePriority, setNewIssuePriority] = useState('MEDIUM');
  const [newIssueStatus, setNewIssueStatus] = useState('TODO');
  const [newIssueResolution, setNewIssueResolution] = useState('');
  const [newIssueAssignee, setNewIssueAssignee] = useState(projectTeamMembers[0]?.name || '');
  const [newIssueSprintId, setNewIssueSprintId] = useState('');
  const [newIssueLabels, setNewIssueLabels] = useState('');

  // Story / shared fields
  const [newIssueParentEpic, setNewIssueParentEpic] = useState('');
  const [newIssueComponent, setNewIssueComponent] = useState('');
  const [newIssueAcceptanceCriteria, setNewIssueAcceptanceCriteria] = useState('');
  const [newIssueAcChecklist, setNewIssueAcChecklist] = useState([]);
  const [newIssueAcChecklistInput, setNewIssueAcChecklistInput] = useState('');
  const [newIssuePoints, setNewIssuePoints] = useState(3);

  // Task / Sub-task fields
  const [newIssueParentStory, setNewIssueParentStory] = useState('');
  const [newIssueEstimatedHours, setNewIssueEstimatedHours] = useState('');
  const [newIssueLoggedHours, setNewIssueLoggedHours] = useState('');
  const [newIssueDueDate, setNewIssueDueDate] = useState('');

  // Epic specific fields
  const [newIssueTargetStartDate, setNewIssueTargetStartDate] = useState('');

  // Bug specific fields
  const [newIssueSeverity, setNewIssueSeverity] = useState('S2 - Major');
  const [newIssueEnvironment, setNewIssueEnvironment] = useState('DEV');
  const [newIssueReproducible, setNewIssueReproducible] = useState('Yes');
  const [newIssueRootCause, setNewIssueRootCause] = useState('');
  const [newIssueFunctionalityIssue, setNewIssueFunctionalityIssue] = useState('');
  const [newIssueStepsToReproduce, setNewIssueStepsToReproduce] = useState('');
  const [newIssueExpectedResult, setNewIssueExpectedResult] = useState('');
  const [newIssueActualResult, setNewIssueActualResult] = useState('');
  const [newIssueScreenshots, setNewIssueScreenshots] = useState([]);
  const [isDraggingOverDropzone, setIsDraggingOverDropzone] = useState(false);
  const screenshotInputRef = useRef(null);

  const [previewScreenshot, setPreviewScreenshot] = useState(null);

  const appendScreenshotFile = (file, fileNameOverride) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      const newScreenshot = {
        id: `ss-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        fileName: fileNameOverride || file.name || `screenshot_${new Date().toISOString().replace(/[:.]/g, '-')}.png`,
        fileSize: file.size,
        fileType: file.type || 'image/png',
        url: dataUrl,
        dataUrl,
        createdAt: new Date().toISOString()
      };
      setNewIssueScreenshots((prev) => [...prev, newScreenshot]);
    };
    reader.readAsDataURL(file);
  };

  const processBugScreenshotFiles = (files) => {
    if (!files || files.length === 0) return;
    const imageFiles = Array.from(files).filter((f) => f.type && f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      toast.error('Please upload image files (PNG, JPG, WebP, GIF)');
      return;
    }
    imageFiles.forEach((file) => appendScreenshotFile(file));
    toast.success(`Attached ${imageFiles.length} screenshot${imageFiles.length > 1 ? 's' : ''}`);
  };

  const handleBugScreenshotPaste = (e) => {
    if (newIssueType !== 'BUG') return;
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
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      imageItems.forEach((item, idx) => {
        const file = item.getAsFile();
        appendScreenshotFile(file, `screenshot_${timestamp}${idx > 0 ? `_${idx + 1}` : ''}.png`);
      });
      toast.success('Screenshot pasted');
    }
  };

  useEffect(() => {
    if (showCreateIssueModal) {
      setNewIssueSprintId(issueTargetSprintId || currentSprint?.id || WORK_QUEUE_SELECTION_ID);
    }
  }, [showCreateIssueModal, issueTargetSprintId, currentSprint?.id]);

  const availableEpics = useMemo(() => {
    return tasks.filter((t) => t.projectId === projectId && t.type === 'EPIC');
  }, [tasks, projectId]);

  const availableStories = useMemo(() => {
    const fromTasks = tasks.filter((t) => t.projectId === projectId && (t.type === 'STORY' || t.type === 'Story'));
    const fromLocal = Object.values(localIssuesBySprint).flat().filter((i) => i.type === 'STORY');
    const combined = [...fromLocal, ...fromTasks];
    const seen = new Set();
    return combined.filter((s) => {
      const key = s.id || s.key;
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [tasks, projectId, localIssuesBySprint]);

  const availableParentStoriesAndTasks = useMemo(() => {
    const fromTasks = tasks.filter((t) => t.projectId === projectId && ['STORY', 'TASK'].includes(String(t.type).toUpperCase()));
    const fromLocal = Object.values(localIssuesBySprint).flat().filter((i) => ['STORY', 'TASK'].includes(String(i.type).toUpperCase()));
    const combined = [...fromLocal, ...fromTasks];
    const seen = new Set();
    return combined.filter((item) => {
      const key = item.id || item.key;
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [tasks, projectId, localIssuesBySprint]);

  const resetCreateIssueForm = () => {
    setNewIssueSummary('');
    setNewIssueDescription('');
    setNewIssueDescriptionImages([]);
    setNewIssuePriority('MEDIUM');
    setNewIssueStatus('TODO');
    setNewIssueResolution('');
    setNewIssueSprintId('');
    setNewIssueLabels('');
    setNewIssueAcceptanceCriteria('');
    setNewIssueAcChecklist([]);
    setNewIssueAcChecklistInput('');
    setNewIssuePoints(3);
    setNewIssueComponent('');
    setNewIssueParentEpic('');
    setNewIssueParentStory('');
    setNewIssueEstimatedHours('');
    setNewIssueLoggedHours('');
    setNewIssueDueDate('');
    setNewIssueTargetStartDate('');
    setNewIssueSeverity('S2 - Major');
    setNewIssueEnvironment('DEV');
    setNewIssueReproducible('Yes');
    setNewIssueRootCause('');
    setNewIssueFunctionalityIssue('');
    setNewIssueStepsToReproduce('');
    setNewIssueExpectedResult('');
    setNewIssueActualResult('');
    setNewIssueScreenshots([]);
    if (screenshotInputRef.current) {
      screenshotInputRef.current.value = '';
    }
  };

  // Apply the quick filters / search to any iteration's issue list
  const filterIssues = (list) => {
    let result = list;
    if (searchQuery.trim()) {
      result = filterWorkItemList(result, searchQuery);
    }
    return result.filter((issue) => {

      // Quick filter: Person
      if (activePersonFilters.length > 0) {
        if (!activePersonFilters.includes(issue.assigneeName)) {
          return false;
        }
      }

      // Quick filter: My Work (filters by logged in user)
      if (myWorkFilterActive) {
        const target = (currentUser?.name || '').toLowerCase().trim();
        if (target) {
          const assignee = (issue.assigneeName || '').toLowerCase().trim();
          const targetFirst = target.split(' ')[0];
          const assigneeFirst = assignee.split(' ')[0];
          const matches =
            assignee.includes(target) ||
            target.includes(assignee) ||
            (targetFirst && assigneeFirst && targetFirst === assigneeFirst);
          if (!matches) {
            return false;
          }
        }
      }

      // Quick filter: Only My Work Items
      if (onlyMyIssues) {
        const myName = currentUser?.name?.toLowerCase() || '';
        if (!issue.assigneeName.toLowerCase().includes(myName.split(' ')[0])) {
          return false;
        }
      }

      // Quick filter: Recently Updated
      if (recentlyUpdatedOnly) {
        if (issue.updatedDate < '2026-09-04') {
          return false;
        }
      }

      return true;
    });
  };

  const hasActiveFilters =
  activePersonFilters.length > 0 || onlyMyIssues || recentlyUpdatedOnly || Boolean(searchQuery.trim());

  // Estimation counts (Todo, In Progress, Done points) for a single iteration
  const computeStats = (list) => {
    let todoCount = 0;
    let inProgCount = 0;
    let doneCount = 0;

    list.forEach((t) => {
      // Cancelled work is out of scope for estimation counts.
      if (isCancelledWorkItem(t)) {
        return;
      }
      if (t.status === 'DONE') {
        doneCount += t.storyPoints;
      } else if (t.status === 'IN_PROGRESS' || t.status === 'IN_REVIEW' || t.status === 'TESTING' || t.status === 'BUG_FIX') {
        inProgCount += t.storyPoints;
      } else {
        todoCount += t.storyPoints;
      }
    });

    return {
      todoPoints: todoCount,
      inProgPoints: inProgCount,
      donePoints: doneCount,
      totalIssues: list.length
    };
  };

  // Flagged (🚩) work items inside one iteration
  const countFlaggedForSprint = (sprintId) =>
  tasks.filter((t) => t.projectId === projectId && t.sprintId === sprintId && t.isFlagged).length;

  // Members shown on an iteration row: the sprint roster when set, otherwise the
  // project team — never fabricated names.
  const getSprintMembers = (sprint) => {
    const sprintIds = sprint.memberIds || [];
    if (sprintIds.length > 0) {
      const roster = users.filter((u) => sprintIds.includes(u.id));
      if (roster.length > 0) return roster;
    }
    return projectTeamMembers;
  };

  const togglePersonFilter = (name) => {
    setActivePersonFilters((prev) =>
    prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]
    );
  };

  const clearAllFilters = () => {
    setActivePersonFilters([]);
    setOnlyMyIssues(false);
    setRecentlyUpdatedOnly(false);
    setSearchQuery('');
    setComponentFilter('');
    setStatusFilter('');
    setPiFilter('');
    setMyWorkFilterActive(false);
    setComponentFilterOpen(false);
    setAssigneeFilterOpen(false);
    setStatusFilterOpen(false);
    setPiFilterOpen(false);
    setMoreFiltersOpen(false);
    toast.info('All filters cleared');
  };

  // Open the shared PI-aware Create Iteration modal, optionally preselecting
  // the PI whose group control was clicked (Project → PI → Add Iteration).
  const openCreateIteration = (piId) => {
    if (piId) {
      const pi = projectPis.find((p) => p.id === piId);
      if (pi && !canCreateIterationInPi(pi, projectSprints, projectId)) {
        toast.error(`${pi.name} is completed — new iterations can only be added to active or planned PIs.`);
        return;
      }
    }
    setCreateIterationPiId(piId);
    setShowCreateSprintModal(true);
  };

  // Open the Edit Iteration modal pre-filled with the target iteration's real data
  const openEditSprintModal = (sprint) => {
    if (!canEditSprint(sprintRole)) {
      toast.error('You do not have permission to edit iterations');
      return;
    }
    const target = sprint || currentSprint;
    setSelectedSprintId(target.id);
    setEditSprintName(getSprintIdentifier(target));
    setEditSprintGoal(target.goal || '');
    setEditSprintStartDate(target.startDate || '');
    setEditSprintEndDate(target.endDate || '');
    setShowEditSprintModal(true);
  };

  const handleEditSprintSubmit = (e) => {
    e.preventDefault();
    if (!canEditSprint(sprintRole)) {
      toast.error('You do not have permission to edit iterations');
      setShowEditSprintModal(false);
      return;
    }
    const nextStart = editSprintStartDate || currentSprint.startDate || '';
    const nextEnd = editSprintEndDate || currentSprint.endDate || '';
    if (!nextStart || !nextEnd) {
      toast.error('Please enter both Start Date and End Date');
      return;
    }
    if (new Date(nextEnd) <= new Date(nextStart)) {
      toast.error('End Date must be after Start Date');
      return;
    }
    updateSprint(currentSprint.id, {
      name: editSprintName.trim() || getSprintIdentifier(currentSprint),
      goal: editSprintGoal.trim(),
      startDate: nextStart,
      endDate: nextEnd
    });
    toast.success(`${editSprintName.trim() || getSprintIdentifier(currentSprint)} updated`);
    setShowEditSprintModal(false);
  };

  const handleArchiveSprint = (sprint) => {
    if (!canArchiveSprint(sprintRole)) {
      toast.error('You do not have permission to archive iterations');
      return;
    }
    const target = sprint || currentSprint;
    updateSprint(target.id, { isArchived: true });
    setMoreMenuSprintId(null);
    toast.success(`${getSprintIdentifier(target)} archived`);
  };

  const handleDeleteSprintConfirmed = () => {
    if (!canDeleteSprint(sprintRole)) {
      toast.error('You do not have permission to delete iterations');
      setShowDeleteSprintConfirm(false);
      return;
    }
    const name = getSprintIdentifier(currentSprint);
    deleteSprint(currentSprint.id);
    setShowDeleteSprintConfirm(false);
    toast.success(`Iteration "${name}" deleted. Its tasks were returned to the work queue.`);
  };

  // Start an upcoming iteration (row-level "Start sprint" action on the reference view).
  // Only one iteration may be active: if the project already has an active sprint,
  // confirm completing it before the selected one starts.
  const actuallyStartSprint = (sprint) => {
    if (!hasValidIterationDates(sprint)) {
      toast.error('Start Date and End Date are required (End Date after Start Date) before starting an iteration');
      openEditSprintModal(sprint);
      return;
    }
    updateSprintStatus(sprint.id, 'ACTIVE');
    selectSprint(sprint.id);
    toast.success(`${formatSprintTitle(sprint).split(' [')[0]} started`);
  };

  const handleStartSprint = (sprint) => {
    if (!canStartSprint(sprintRole)) {
      toast.error('You do not have permission to start iterations');
      return;
    }
    if (!hasValidIterationDates(sprint)) {
      setMoreMenuSprintId(null);
      toast.error('Please set Start Date and End Date before starting this iteration');
      openEditSprintModal(sprint);
      return;
    }
    setMoreMenuSprintId(null);
    setSelectedSprintId(sprint.id);
    const activeSprint = sprints.find(
      (s) => s.projectId === sprint.projectId && s.status === 'ACTIVE' && s.id !== sprint.id
    );
    if (activeSprint) {
      setStartConflict({ target: sprint, active: activeSprint });
      return;
    }
    actuallyStartSprint(sprint);
  };

  const handleStartSprintConfirmed = () => {
    if (!startConflict) return;
    const { target, active } = startConflict;
    if (!hasValidIterationDates(target)) {
      toast.error('Please set Start Date and End Date before starting this iteration');
      setStartConflict(null);
      openEditSprintModal(target);
      return;
    }
    // Move the outgoing sprint's incomplete issues into the one being started,
    // complete it, then activate the target — single active iteration invariant.
    handleIncompleteTasks(active.id, 'MOVE_TO_NEXT_SPRINT');
    updateSprintStatus(active.id, 'COMPLETED');
    actuallyStartSprint(target);
    setStartConflict(null);
  };

  // Complete Iteration — opens the existing sprint completion flow (handles incomplete
  // issues via Move to Work Queue / Move to next sprint / Keep in completed sprint).
  const handleCompleteSprint = (sprint) => {
    if (!canCompleteSprint(sprintRole)) {
      toast.error('You do not have permission to complete iterations');
      return;
    }
    setMoreMenuSprintId(null);
    setSelectedSprintId(sprint.id);
    setCompletingSprint(sprint);
  };

  const handleCreateIssue = (e) => {
    e.preventDefault();
    if (!newIssueSummary.trim()) return;
    if (newIssueType === 'SUB-TASK' && !newIssueParentStory) {
      toast.error('Please select a Parent Story / Task');
      return;
    }

    const usesSprintField = ['STORY', 'TASK', 'BUG'].includes(newIssueType);
    const targetSprintId = (usesSprintField && newIssueSprintId)
      ? newIssueSprintId
      : (issueTargetSprintId || currentSprint?.id || WORK_QUEUE_SELECTION_ID);
    const isWorkQueueTarget = targetSprintId === WORK_QUEUE_SELECTION_ID;
    const targetSprint = projectSprints.find((s) => s.id === targetSprintId) || currentSprint;
    const targetPi = resolveIssuePi({ piId: targetSprint?.piId, sprintId: isWorkQueueTarget ? null : targetSprintId, iterationNumber: targetSprint?.iterationNumber, projectId }, projectSprints, pis);
    const piReleaseTag = formatIssuePiLabel({ piId: targetPi?.id || targetSprint?.piId, sprintId: isWorkQueueTarget ? null : targetSprintId, iterationNumber: targetSprint?.iterationNumber, projectId }, projectSprints, pis, 'Unassigned');
    const localCount = (localIssuesBySprint[targetSprintId]?.length || 0) + (computedIssuesBySprint[targetSprintId]?.length || 0);
    const nextIdNum = nextIssueKeyBase(targetSprintId) + 900 + localCount + 1;
    const newKey = `${projectKey}-${nextIdNum}`;

    const assigneeObj = projectTeamMembers.find((m) => m.name === newIssueAssignee);
    const supportsLabels = ['EPIC', 'STORY', 'TASK', 'BUG'].includes(newIssueType);
    const parsedTags = supportsLabels && newIssueLabels
      ? newIssueLabels.split(',').map((t) => t.trim()).filter(Boolean)
      : [];

    const supportsModules = ['EPIC', 'STORY', 'TASK', 'BUG'].includes(newIssueType);
    const parsedModules = supportsModules && newIssueComponent
      ? newIssueComponent.split(',').map((m) => m.trim()).filter(Boolean)
      : [];

    const isEpic = newIssueType === 'EPIC';
    const isStory = newIssueType === 'STORY';
    const isTask = newIssueType === 'TASK';
    const isSubTask = newIssueType === 'SUB-TASK';
    const isBug = newIssueType === 'BUG';

    const effectiveEpicName = isStory && newIssueParentEpic
      ? (availableEpics.find((ep) => ep.id === newIssueParentEpic)?.title || newIssueParentEpic)
      : (parsedModules[0] || '');

    const effectiveDescription = isBug && (newIssueStepsToReproduce || newIssueExpectedResult || newIssueActualResult)
      ? [
          newIssueDescription.trim(),
          newIssueStepsToReproduce.trim() ? `**Steps to Reproduce:**\n${newIssueStepsToReproduce.trim()}` : null,
          newIssueExpectedResult.trim() ? `**Expected Result:**\n${newIssueExpectedResult.trim()}` : null,
          newIssueActualResult.trim() ? `**Actual Result:**\n${newIssueActualResult.trim()}` : null
        ].filter(Boolean).join('\n\n')
      : newIssueDescription.trim();

    const effectiveDescriptionHtml = newIssueDescriptionImages.length > 0
      ? [
          effectiveDescription
            ? effectiveDescription
                .split(/\n\s*\n/)
                .map((p) => `<p class="mb-2">${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>')}</p>`)
                .join('')
            : '',
          ...newIssueDescriptionImages.map((img) => {
            const safeAlt = String(img.fileName || 'Screenshot').replace(/"/g, '&quot;');
            return `<p class="mb-2"><img src="${img.dataUrl}" alt="${safeAlt}" /></p>`;
          })
        ].filter(Boolean).join('')
      : undefined;

    const supportsResolution = isStory || isTask || isBug;
    const supportsHours = isTask || isSubTask;
    const supportsDueDate = isEpic || isStory || isTask || isSubTask;
    const resolvedParentId = isStory
      ? (newIssueParentEpic || undefined)
      : (isTask || isSubTask)
      ? (newIssueParentStory || undefined)
      : undefined;

    const storyChecklist = isStory && newIssueAcChecklist.length > 0 ? newIssueAcChecklist : undefined;
    const storyAcText = isStory && newIssueAcceptanceCriteria.trim() ? newIssueAcceptanceCriteria.trim() : undefined;

    const typeSpecificFields = {
      ...(supportsModules ? {
        component: parsedModules.join(', ') || undefined,
        components: parsedModules
      } : {}),
      ...(isEpic ? {
        targetStartDate: newIssueTargetStartDate || undefined,
        targetEndDate: newIssueDueDate || undefined
      } : {}),
      ...(supportsDueDate && newIssueDueDate ? { dueDate: newIssueDueDate } : {}),
      ...(isStory ? {
        storyPoints: newIssuePoints !== '' ? Number(newIssuePoints) : undefined,
        acceptanceCriteria: storyChecklist || storyAcText,
        acceptanceCriteriaText: storyAcText,
        acChecklist: storyChecklist
      } : {}),
      ...(supportsHours ? {
        estimatedHours: newIssueEstimatedHours !== '' ? Number(newIssueEstimatedHours) : undefined,
        loggedHours: newIssueLoggedHours !== '' ? Number(newIssueLoggedHours) : 0
      } : {}),
      ...(supportsResolution && newIssueResolution ? { resolution: newIssueResolution } : {}),
      ...(isBug ? {
        severity: newIssueSeverity || undefined,
        environment: newIssueEnvironment || undefined,
        reproducible: newIssueReproducible || undefined,
        rootCause: newIssueRootCause.trim() || undefined,
        functionalityIssue: newIssueFunctionalityIssue.trim() || undefined,
        stepsToReproduce: newIssueStepsToReproduce.trim() || undefined,
        expectedResult: newIssueExpectedResult.trim() || undefined,
        actualResult: newIssueActualResult.trim() || undefined
      } : {})
    };

    const newIssue = {
      id: `task-new-${targetSprintId}-${nextIdNum}`,
      key: newKey,
      title: newIssueSummary.trim(),
      description: effectiveDescription,
      ...(effectiveDescriptionHtml ? { descriptionHtml: effectiveDescriptionHtml } : {}),
      type: newIssueType,
      priority: newIssuePriority,
      status: newIssueStatus || 'TODO',
      releaseTag: piReleaseTag,
      piNumber: targetPi?.number ?? (targetSprint?.iterationNumber ? Number(targetSprint.iterationNumber.split('.')[0]) : null),
      piTitle: targetPi?.title || '',
      piId: targetPi?.id || targetSprint?.piId || null,
      epicName: effectiveEpicName,
      epicColor: isBug ? '#dc2626' : getEpicColor(effectiveEpicName),
      assigneeName: newIssueAssignee || 'Unassigned',
      assigneeInitial: (newIssueAssignee && newIssueAssignee[0]) || 'U',
      assigneeAvatarColor: isBug ? '#dc2626' : '#0284c7',
      reporterName: currentUser?.name || 'System User',
      parentId: resolvedParentId,
      tags: parsedTags,
      attachments: isBug ? newIssueScreenshots : [],
      isDeleted: false,
      updatedDate: new Date().toISOString().split('T')[0],
      ...typeSpecificFields
    };

    let createdTask = null;
    try {
      createdTask = createTask({
        projectId,
        title: newIssueSummary.trim(),
        description: effectiveDescription,
        ...(effectiveDescriptionHtml ? { descriptionHtml: effectiveDescriptionHtml } : {}),
        type: isBug ? 'BUG_FIX' : newIssueType,
        status: newIssueStatus || 'TODO',
        priority: newIssuePriority,
        assigneeId: assigneeObj?.id || undefined,
        ownerId: isEpic ? (assigneeObj?.id || currentUser?.id) : undefined,
        reporterId: currentUser?.id || undefined,
        sprintId: isWorkQueueTarget ? null : targetSprintId,
        parentId: resolvedParentId,
        tags: parsedTags,
        attachments: isBug ? newIssueScreenshots : [],
        isDeleted: false,
        ...typeSpecificFields
      });
    } catch (err) {
      console.warn('createTask error:', err);
    }

    // Only if createTask did not return a created task do we use local state fallback
    if (!createdTask) {
      setLocalIssuesBySprint((prev) => ({
        ...prev,
        [targetSprintId]: [newIssue, ...(prev[targetSprintId] || [])]
      }));
    }

    const itemKey = createdTask?.issueKey || newKey;
    if (isWorkQueueTarget) selectWorkQueue(); else selectSprint(targetSprintId);
    setIssueTargetSprintId(null);
    toast.success(
      isWorkQueueTarget ?
      `Created ${itemKey} (${newIssueType}) in the Work Queue` :
      `Created ${itemKey} (${newIssueType}) in ${formatSprintTitle(targetSprint).split(' [')[0]} iteration`
    );
    resetCreateIssueForm();
    setShowCreateIssueModal(false);
  };

  // Navigate to or open the full task page for a specific task. Seed issues are
  // materialised into real work items first — shared with the Issue Search page.
  // `sprintId: null` means the row lives in the Work Queue (no sprint anchor).
  const handleOpenTask = (issue, openInNewTab = false, sprintId) => {
    const targetTaskId = resolveIssueTaskId({
      issue,
      projectId,
      sprintId: sprintId === null ? null : sprintId || currentSprint.id,
      users,
      currentUser
    });

    const targetUrl = issuePath(targetTaskId);
    if (openInNewTab) {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    } else {
      navigate(targetUrl);
    }
  };

  // Row action menu (⋯): Open / Move Work Item. The menu itself never
  // navigates — only its explicit items act, each stopping propagation so the
  // row's own click → Details navigation is never triggered.
  const ROW_ACTION_MENU_W = 176;
  const [rowActionMenu, setRowActionMenu] = useState(





    null);
  const [movingTask, setMovingTask] = useState(null);

  // Move Work Item opens over this page. Remember the user's scroll position,
  // then nudge the page down just enough that the moved item's sprint header
  // (e.g. the active iteration card) sits above the modal instead of behind
  // it. The adjustment is computed from the sprint card's rect and the
  // modal's measured rect — never a fixed offset — so it adapts to content
  // and viewport size. The page is never unmounted or recreated; only the
  // window scroll position changes (the modal is fixed-positioned, so it
  // does not move). Restored on close/cancel/success.
  const moveModalScrollYRef = useRef(null);

  useEffect(() => {
    if (!movingTask) {
      if (moveModalScrollYRef.current !== null) {
        const prev = moveModalScrollYRef.current;
        moveModalScrollYRef.current = null;
        window.scrollTo({ top: prev, left: 0, behavior: 'auto' });
      }
      return;
    }

    // Only iterations that live in a sprint card can be repositioned.
    const sprintId = movingTask.sprintId;
    if (!sprintId) return;

    // Measure after render (useEffect runs post-commit).
    const card = document.querySelector(`[data-sprint-card="${sprintId}"]`);
    const modal = document.querySelector('[data-move-task-modal]');
    if (!card || !modal) return;

    const cardTop = card.getBoundingClientRect().top;
    const desiredTop = modal.getBoundingClientRect().top - 12; // small gap above the modal
    if (cardTop <= desiredTop) return; // header already visible above the modal — no scroll

    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const target = Math.min(window.scrollY + (cardTop - desiredTop), maxScroll);
    if (target > window.scrollY) {
      moveModalScrollYRef.current = window.scrollY;
      window.scrollTo({ top: target, left: 0, behavior: 'auto' });
    }
  }, [movingTask]);

  useEffect(() => {
    if (!rowActionMenu) return;

    const closeOnPointer = (e) => {
      const target = e.target;
      if (target && target.closest('[data-row-menu]')) return;
      setRowActionMenu(null);
    };
    const closeOnKeyDown = (e) => {
      if (e.key === 'Escape') setRowActionMenu(null);
    };
    const closeOnScroll = () => setRowActionMenu(null);

    document.addEventListener('mousedown', closeOnPointer);
    document.addEventListener('keydown', closeOnKeyDown);
    window.addEventListener('scroll', closeOnScroll, true);
    return () => {
      document.removeEventListener('mousedown', closeOnPointer);
      document.removeEventListener('keydown', closeOnKeyDown);
      window.removeEventListener('scroll', closeOnScroll, true);
    };
  }, [rowActionMenu]);

  const toggleRowActionMenu = (
  e,
  issue,
  sprintId) =>
  {
    e.stopPropagation();
    e.preventDefault();

    // Close any competing popovers on this page.
    setMoreMenuSprintId(null);
    setStatusDropdownSprintId(null);
    setAssigneesPopoverSprintId(null);
    setBoardDropdownOpen(false);
    setCreateDropdownOpen(false);
    closeWorkItemMenus();

    if (rowActionMenu && rowActionMenu.issue.id === issue.id) {
      setRowActionMenu(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(8, Math.min(rect.left, window.innerWidth - ROW_ACTION_MENU_W - 8));
    const y = Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - 96));
    setRowActionMenu({ issue, sprintId, x, y });
  };

  const rowActionOpen = () => {
    if (!rowActionMenu) return;
    const { issue, sprintId } = rowActionMenu;
    setRowActionMenu(null);
    handleOpenTask(issue, false, sprintId);
  };

  const rowActionMove = () => {
    if (!rowActionMenu) return;
    const { issue, sprintId } = rowActionMenu;
    setRowActionMenu(null);

    const targetTaskId = resolveIssueTaskId({
      issue,
      projectId,
      sprintId: sprintId === null ? null : sprintId || currentSprint.id,
      users,
      currentUser
    });
    const targetTask = useAppStore.getState().tasks.find((t) => t.id === targetTaskId);
    if (targetTask) setMovingTask(targetTask);
  };

  const rowActionPassToNextSprint = () => {
    if (!rowActionMenu) return;
    const { issue, sprintId } = rowActionMenu;
    setRowActionMenu(null);

    const currentSId = sprintId === null ? null : sprintId || currentSprint?.id;
    const activeProjectSprints = projectSprints.filter((s) => !s.isArchived);
    const currIdx = activeProjectSprints.findIndex((s) => s.id === currentSId);
    let targetSprint = null;
    if (currIdx >= 0 && currIdx < activeProjectSprints.length - 1) {
      targetSprint = activeProjectSprints[currIdx + 1];
    } else {
      targetSprint = activeProjectSprints.find((s) => s.status === 'PLANNED' && s.id !== currentSId);
    }

    if (!targetSprint) {
      toast.error('No upcoming sprint available to pass this task to.');
      return;
    }

    const targetTaskId = resolveIssueTaskId({
      issue,
      projectId,
      sprintId: currentSId,
      users,
      currentUser
    });

    try {
      useAppStore.getState().updateTask(targetTaskId, { sprintId: targetSprint.id });
      const destName = targetSprint.iterationNumber ? `Iteration ${targetSprint.iterationNumber}` : targetSprint.name;
      toast.success(`"${issue.title}" passed to ${destName}`);
    } catch {
      toast.error('Failed to pass task to next sprint.');
    }
  };

  const rowActionDelete = () => {
    if (!rowActionMenu) return;
    const { issue, sprintId } = rowActionMenu;
    setRowActionMenu(null);

    const targetTaskId = resolveIssueTaskId({
      issue,
      projectId,
      sprintId: sprintId === null ? null : sprintId || currentSprint.id,
      users,
      currentUser
    });
    const targetTask = useAppStore.getState().tasks.find((t) => t.id === targetTaskId) || issue;
    setTaskToDelete(targetTask);
  };

  const handleConfirmDeleteTask = () => {
    if (!taskToDelete) return;
    if (!canDeleteWorkItem(currentUser?.role)) {
      toast.error('Only Admin and Project Manager can delete work items');
      setTaskToDelete(null);
      return;
    }

    const deleteId = taskToDelete.id;
    const deleteKey = taskToDelete.key || taskToDelete.title;

    deleteTask(deleteId);

    setLocalIssuesBySprint((prev) => {
      const next = { ...prev };
      for (const sId of Object.keys(next)) {
        next[sId] = (next[sId] || []).filter((it) => it.id !== deleteId && it.key !== deleteKey);
      }
      return next;
    });

    setSelectedIssueIds((prev) => prev.filter((id) => id !== deleteId));
    toast.success(`Deleted ${deleteKey}`);
    setTaskToDelete(null);
  };

  const handleConfirmBulkDelete = () => {
    if (!canDeleteWorkItem(currentUser?.role)) {
      toast.error('Only Admin and Project Manager can delete work items');
      setBulkDeleteConfirmOpen(false);
      return;
    }

    const ids = [...selectedIssueIds];
    ids.forEach((id) => {
      deleteTask(id);
    });

    setLocalIssuesBySprint((prev) => {
      const next = { ...prev };
      for (const sId of Object.keys(next)) {
        next[sId] = (next[sId] || []).filter((it) => !ids.includes(it.id));
      }
      return next;
    });

    setSelectedIssueIds([]);
    setBulkDeleteConfirmOpen(false);
    toast.success(`Deleted ${ids.length} work ${ids.length === 1 ? 'item' : 'items'}`);
  };

  const handleQuickAssign = (targetIssue, selectedUser) => {
    const targetTaskId = resolveIssueTaskId({
      issue: targetIssue,
      projectId,
      sprintId: currentSprint.id,
      users,
      currentUser
    });
    const newAssigneeId = selectedUser ? selectedUser.id : null;
    useAppStore.getState().updateTask(targetTaskId, { assigneeId: newAssigneeId }, currentUser?.id);
    setLocalIssuesBySprint((prev) => {
      const next = { ...prev };
      for (const sId of Object.keys(next)) {
        next[sId] = (next[sId] || []).map((it) => {
          if (it.id === targetIssue.id || it.key === targetIssue.key) {
            return {
              ...it,
              assigneeName: selectedUser ? selectedUser.name : 'Unassigned',
              assigneeInitial: selectedUser ? selectedUser.name[0] : 'U',
              assigneeAvatarColor: selectedUser?.avatarColor || '#3b82f6',
              avatarUrl: selectedUser?.avatarUrl,
            };
          }
          return it;
        });
      }
      return next;
    });
    setActiveAssigneeDropdown(null);
    toast.success(selectedUser ? `Assigned to ${selectedUser.name}` : 'Unassigned');
  };

  useEffect(() => {
    if (!activeAssigneeDropdown) return;
    const handleClickOutside = (e) => {
      if (!e.target.closest('[data-assignee-dropdown]') && !e.target.closest('[data-assignee-trigger]')) {
        setActiveAssigneeDropdown(null);
      }
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, [activeAssigneeDropdown]);

  const handleAddLinkedPage = (e) => {
    e.preventDefault();
    if (!newPageTitle.trim()) return;

    const newPage = {
      id: `lp-${Date.now()}`,
      title: newPageTitle.trim(),
      url: newPageUrl.trim() || `https://confluence.enterprise.internal/pages/${encodeURIComponent(newPageTitle)}`,
      space: `${projectKey} Operations`,
      updatedAt: 'Just now'
    };

    setLinkedPages((prev) => [newPage, ...prev]);
    setNewPageTitle('');
    setNewPageUrl('');
    toast.success('Linked page added to iteration');
  };

  // =====================================================================
  // Two-panel Iterations layout
  // =====================================================================
  // LEFT panel — iteration list: text search, Program Increment filter and the
  // status tabs (All / Active / Upcoming / Completed), all driven by the
  // project's real iteration records (archived iterations stay hidden, exactly
  // as in the PI plan the page used before).
  const iterationSource = useMemo(() => projectSprints.filter((s) => !s.isArchived), [projectSprints]);

  const [iterationQuery, setIterationQuery] = useState(() => {
    return searchParams.get('iterSearch') || '';
  });
  const [statusTab, setStatusTab] = useState(() => {
    const val = searchParams.get('iterStatus');
    if (val && ['ALL', 'ACTIVE', 'UPCOMING', 'COMPLETED'].includes(val.toUpperCase())) {
      return val.toUpperCase();
    }
    return isCompletedView ? 'COMPLETED' : 'ALL';
  });
  const [piGroupFilter, setPiGroupFilter] = useState(() => {
    return searchParams.get('iterPi') || 'ALL';
  });
  const [iterFilterOpen, setIterFilterOpen] = useState(false);

  // RIGHT panel — work-item toolbar: Assignee / Component / Status / PI /
  // More Filters (the existing quick filters keep their behaviour) over the
  // filtered rows.
  const [assigneeFilterOpen, setAssigneeFilterOpen] = useState(false);
  const [componentFilter, setComponentFilter] = useState(() => {
    return searchParams.get('component') || '';
  });
  const [componentFilterOpen, setComponentFilterOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState(() => {
    return searchParams.get('status') || '';
  });
  const [statusFilterOpen, setStatusFilterOpen] = useState(false);
  const [piFilter, setPiFilter] = useState(() => {
    return searchParams.get('pi') || '';
  });
  const [piFilterOpen, setPiFilterOpen] = useState(false);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);

  // My Work quick filter state
  const [myWorkFilterActive, setMyWorkFilterActive] = useState(() => {
    return Boolean(searchParams.get('myWork'));
  });

  // Synchronize filter states to URL search parameters (with debounce for search queries)
  const isInitialSync = useRef(true);
  useEffect(() => {
    if (isInitialSync.current) {
      isInitialSync.current = false;
      return;
    }

    const timer = setTimeout(() => {
      setSearchParams((prev) => {
        const currentSubView = prev.get('subview');
        if (currentSubView && currentSubView !== 'iterations' && currentSubView !== 'completed') {
          return prev;
        }
        const next = new URLSearchParams(prev);

        // Iteration selection
        if (selectedSprintId === WORK_QUEUE_SELECTION_ID) {
          next.set('iteration', 'work-queue');
        } else if (selectedSprintId) {
          const sprint = projectSprints.find((s) => s.id === selectedSprintId);
          const iterIdent = sprint ? (sprint.iterationNumber || (sprintIdentifiers && sprintIdentifiers[sprint.id]) || sprint.id) : selectedSprintId;
          next.set('iteration', iterIdent);
        }

        // Search text
        if (searchQuery.trim()) {
          next.set('q', searchQuery.trim());
        } else {
          next.delete('q');
          next.delete('search');
        }

        // Assignee filter
        if (activePersonFilters.length > 0) {
          next.set('assignee', activePersonFilters.join(','));
        } else {
          next.delete('assignee');
        }

        // Component filter
        if (componentFilter) {
          next.set('component', componentFilter);
        } else {
          next.delete('component');
        }

        // Status filter
        if (statusFilter) {
          next.set('status', statusFilter);
        } else {
          next.delete('status');
        }

        // PI filter
        if (piFilter) {
          next.set('pi', piFilter);
        } else {
          next.delete('pi');
        }

        // Quick filters
        if (myWorkFilterActive) {
          next.set('myWork', 'true');
        } else {
          next.delete('myWork');
        }

        if (onlyMyIssues) {
          next.set('myIssues', 'true');
        } else {
          next.delete('myIssues');
        }

        if (recentlyUpdatedOnly) {
          next.set('recent', 'true');
        } else {
          next.delete('recent');
          next.delete('recentlyUpdated');
        }

        // Left panel iteration filters
        if (statusTab && statusTab !== (isCompletedView ? 'COMPLETED' : 'ALL')) {
          next.set('iterStatus', statusTab);
        } else {
          next.delete('iterStatus');
        }

        if (piGroupFilter && piGroupFilter !== 'ALL') {
          next.set('iterPi', piGroupFilter);
        } else {
          next.delete('iterPi');
        }

        if (iterationQuery.trim()) {
          next.set('iterSearch', iterationQuery.trim());
        } else {
          next.delete('iterSearch');
        }

        if (next.toString() === prev.toString()) {
          return prev;
        }
        return next;
      }, { replace: true });
    }, 200);

    return () => clearTimeout(timer);
  }, [
    selectedSprintId,
    searchQuery,
    activePersonFilters,
    componentFilter,
    statusFilter,
    piFilter,
    onlyMyIssues,
    myWorkFilterActive,
    recentlyUpdatedOnly,
    statusTab,
    piGroupFilter,
    iterationQuery,
    isCompletedView,
    projectSprints,
    sprintIdentifiers,
    setSearchParams
  ]);

  // Synchronize browser URL changes (e.g. Back/Forward button) back to state
  useEffect(() => {
    const urlIter = searchParams.get('iteration') || searchParams.get('sprint');
    if (urlIter) {
      const match = resolveSprintFromParam(urlIter, projectSprints, sprintIdentifiers, projectKey);
      if (match && match.id !== selectedSprintId) {
        setSelectedSprintId(match.id);
        openOnlySprint(match.id);
      }
    }

    const urlQ = searchParams.get('q') || searchParams.get('search') || '';
    if (urlQ !== searchQuery) {
      setSearchQuery(urlQ);
    }

    const urlAssignee = searchParams.get('assignee');
    const parsedAssignees = urlAssignee ? urlAssignee.split(',').map((s) => s.trim()).filter(Boolean) : [];
    if (parsedAssignees.join(',') !== activePersonFilters.join(',')) {
      setActivePersonFilters(parsedAssignees);
    }

    const urlComponent = searchParams.get('component') || '';
    if (urlComponent !== componentFilter) {
      setComponentFilter(urlComponent);
    }

    const urlStatus = searchParams.get('status') || '';
    if (urlStatus !== statusFilter) {
      setStatusFilter(urlStatus);
    }

    const urlPi = searchParams.get('pi') || '';
    if (urlPi !== piFilter) {
      setPiFilter(urlPi);
    }

    const urlMyIssues = searchParams.get('myIssues') === 'true';
    if (urlMyIssues !== onlyMyIssues) {
      setOnlyMyIssues(urlMyIssues);
    }

    const urlMyWork = searchParams.get('myWork') === 'true';
    if (urlMyWork !== myWorkFilterActive) {
      setMyWorkFilterActive(urlMyWork);
    }

    const urlRecent = searchParams.get('recent') === 'true' || searchParams.get('recentlyUpdated') === 'true';
    if (urlRecent !== recentlyUpdatedOnly) {
      setRecentlyUpdatedOnly(urlRecent);
    }

    const urlIterStatus = searchParams.get('iterStatus');
    if (urlIterStatus && ['ALL', 'ACTIVE', 'UPCOMING', 'COMPLETED'].includes(urlIterStatus.toUpperCase())) {
      if (urlIterStatus.toUpperCase() !== statusTab) {
        setStatusTab(urlIterStatus.toUpperCase());
      }
    }

    const urlIterPi = searchParams.get('iterPi') || 'ALL';
    if (urlIterPi !== piGroupFilter) {
      setPiGroupFilter(urlIterPi);
    }

    const urlIterSearch = searchParams.get('iterSearch') || '';
    if (urlIterSearch !== iterationQuery) {
      setIterationQuery(urlIterSearch);
    }
  }, [searchParams, projectSprints, sprintIdentifiers, projectKey]);

  const closeWorkItemMenus = () => {
    setAssigneeFilterOpen(false);
    setComponentFilterOpen(false);
    setStatusFilterOpen(false);
    setPiFilterOpen(false);
    setMoreFiltersOpen(false);
    setIterFilterOpen(false);
    setAddPinDropdownOpen(false);
    setActiveAssigneeDropdown(null);
  };

  // The Completed history view lives on its own route (`.../iterations/completed`),
  // so the left-panel tab follows the view prop whenever the route switches.
  useEffect(() => {
    setStatusTab(isCompletedView ? 'COMPLETED' : 'ALL');
  }, [isCompletedView]);

  // Iteration-list scope: status tab + PI filter + text search over the real
  // iteration fields (identifier, stored number/name and goal).
  const iterationPiGroups = useMemo(
    () => groupSprintsByPi(iterationSource, pis, projectId),
    [iterationSource, pis, projectId]
  );
  const sprintPiKeyById = useMemo(() => {
    const map = new Map();
    iterationPiGroups.forEach((group) => group.sprints.forEach((s) => map.set(s.id, group.key)));
    return map;
  }, [iterationPiGroups]);

  const statusCounts = useMemo(
    () => ({
      ALL: iterationSource.length,
      ACTIVE: iterationSource.filter((s) => s.status === 'ACTIVE').length,
      UPCOMING: iterationSource.filter((s) => s.status === 'PLANNED').length,
      COMPLETED: iterationSource.filter((s) => s.status === 'COMPLETED').length
    }),
    [iterationSource]
  );

  const matchesIterationFilters = (sprint) => {
    if (statusTab === 'ACTIVE' && sprint.status !== 'ACTIVE') return false;
    if (statusTab === 'UPCOMING' && sprint.status !== 'PLANNED') return false;
    if (statusTab === 'COMPLETED' && sprint.status !== 'COMPLETED') return false;
    if (piGroupFilter !== 'ALL' && sprintPiKeyById.get(sprint.id) !== piGroupFilter) return false;
    if (iterationQuery.trim()) {
      if (!matchesIterationQuery(sprint, iterationQuery, getSprintIdentifier(sprint))) return false;
    }
    return true;
  };

  const visibleIterations = iterationSource.filter(matchesIterationFilters);
  // Completed history stays grouped under its original PI (existing behaviour).
  const visiblePiGroups = useMemo(
    () => isCompletedView ? groupSprintsByPi(visibleIterations, pis, projectId) : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleIterations, pis, projectId, isCompletedView]
  );
  const visibleIdsKey = visibleIterations.map((s) => s.id).join(',');

  // Selected iteration — its work items, the toolbar filter options derived from
  // them (component / status / PI come from real data, never invented) and its
  // estimation stats. With the Work Queue card selected, the SAME pipeline runs
  // over the queue's pool rows instead, so the toolbar, filters, links, row
  // actions and status interactions are identical in both modes.
  const workQueueIssues = useMemo(() => {
    const computed = workQueuePool.map(toIterationIssue);
    const local = (localIssuesBySprint[WORK_QUEUE_SELECTION_ID] || []).filter(
      (loc) => !computed.some((c) => c.id === loc.id || (loc.key && c.key && c.key === loc.key) || (loc.title && c.title && loc.title.trim().toLowerCase() === c.title.trim().toLowerCase()))
    );
    return [...local, ...computed];
  }, [localIssuesBySprint, workQueuePool]);
  const currentIssues = isWorkQueueSelected ? workQueueIssues : getIssuesForSprint(currentSprint.id);
  const storeTaskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const workItemFilterOptions = useMemo(() => {
    const components = new Set();
    const releaseTags = new Set();
    const statusValues = new Set();
    const statusLabels = new Map();
    currentIssues.forEach((issue) => {
      if (issue.epicName) components.add(issue.epicName);
      if (issue.releaseTag) releaseTags.add(issue.releaseTag);
      const value = displayTaskStatus(issue);
      statusValues.add(value);
      if (!statusLabels.has(value)) {
        statusLabels.set(value, isCancelledWorkItem(issue) ? 'Cancelled' : getStatusLabel(value));
      }
    });
    return {
      components: [...components].sort(),
      statuses: [...statusValues].map((value) => ({ value, label: statusLabels.get(value) || value })),
      releaseTags: [...releaseTags].sort()
    };
  }, [currentIssues]);

  // Existing quick filters / search first, then the toolbar's own selects.
  const filteredIssues = filterIssues(currentIssues).filter((issue) => {
    if (componentFilter && issue.epicName !== componentFilter) return false;
    if (statusFilter && displayTaskStatus(issue) !== statusFilter) return false;
    if (piFilter && issue.releaseTag !== piFilter) return false;
    return true;
  });

  // A tab / filter change can hide the selected iteration — fall back to the
  // first iteration still visible so the right panel always has a subject.
  // The Work Queue selection is independent of the iteration filters, so it is
  // never re-mapped away.
  useEffect(() => {
    if (selectedSprintId === WORK_QUEUE_SELECTION_ID) return;
    if (!visibleIdsKey) return;
    if (visibleIdsKey.split(',').includes(selectedSprintId)) return;
    const targetSprintId = visibleIdsKey.split(',')[0];
    setSelectedSprintId(targetSprintId);
    openOnlySprint(targetSprintId);
  }, [visibleIdsKey, selectedSprintId]);

  // Comment counts and dates come from the real work-item record once the issue
  // is materialised, otherwise from the shared issue-comment store.
  const commentCountFor = (issue) => {
    const task = storeTaskById.get(issue.id);
    if (task && Array.isArray(task.comments)) return task.comments.length;
    return (issueComments && issueComments[issue.id]?.length) || 0;
  };

  const formatDay = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
  };

  // Solid left-edge accent for table rows, keyed to work-item type (reference design).
  const typeAccent = {
    STORY: 'border-l-[#059669]',
    TASK: 'border-l-[#2563eb]',
    BUG: 'border-l-[#dc2626]',
    'BUG-FIX': 'border-l-[#dc2626]',
    'BUG_FIX': 'border-l-[#dc2626]',
    EPIC: 'border-l-[#7c3aed]',
    FEATURE: 'border-l-[#0d9488]',
    INITIATIVE: 'border-l-[#d97706]',
    'SUB-TASK': 'border-l-[#0891b2]',
    SUBTASK: 'border-l-[#0891b2]',
    IMPROVEMENT: 'border-l-[#db2777]'
  };
  const typeLabelShort = {
    STORY: 'Story',
    TASK: 'Task',
    BUG: 'Bug',
    'BUG-FIX': 'Bug Fix',
    EPIC: 'Epic',
    FEATURE: 'Feature',
    INITIATIVE: 'Initiative',
    'SUB-TASK': 'Sub-task',
    SUBTASK: 'Sub-task',
    IMPROVEMENT: 'Improvement'
  };

  // ------------------------------------------------------------------
  // Selected iteration — the summary hosts the status switcher, member
  // popover and iteration actions menu, all previously on the card head.
  // ------------------------------------------------------------------
  const statusMenuOpen = statusDropdownSprintId === currentSprint.id;
  const rowMenuOpen = moreMenuSprintId === currentSprint.id;
  const assigneesOpen = assigneesPopoverSprintId === currentSprint.id;
  const closeAllRowUi = () => {
    setMoreMenuSprintId(null);
    setStatusDropdownSprintId(null);
    setAssigneesPopoverSprintId(null);
  };
  const showStart = canManage && currentSprint.status === 'PLANNED';
  const showComplete = canManage && currentSprint.status === 'ACTIVE';
  const showEdit = canManage && currentSprint.status !== 'COMPLETED';
  const showArchive =
  canArchive &&
  currentSprint.status !== 'ACTIVE' && (
  sprintRole === 'ADMIN' || currentSprint.status === 'COMPLETED');
  const showDelete = canDelete && currentSprint.status !== 'ACTIVE';
  const currentShortTitle = formatSprintPiTitle(currentSprint, projectKey, sprintIdentifiers).split(' [')[0];
  const currentStats = computeStats(currentIssues);
  const currentCommentCount = currentIssues.reduce((sum, issue) => sum + commentCountFor(issue), 0);
  const currentMembers = getSprintMembers(currentSprint);
  const currentFlagged = countFlaggedForSprint(currentSprint.id);
  const currentOpen = isWorkQueueSelected ? isWorkQueueOpen() : isSprintOpen(currentSprint.id);

  // ------------------------------------------------------------------
  // Selection + expansion: one iteration's work items are open at a time, so
  // the selected card, its chevron and "Collapse All" always describe the
  // same state (body selects, chevron toggles once selected).
  // ------------------------------------------------------------------
  const openOnlySprint = (sprintId) => {
    const next = {};
    projectSprints.forEach((s) => {
      next[s.id] = s.id === sprintId;
    });
    setExpandedSprintIds(next);
  };

  const selectSprint = (sprintId) => {
    setSelectedSprintId(sprintId);
    openOnlySprint(sprintId);
    // Keep the selected-iteration summary in view when the user picks a card
    // from a scrolled list — the summary is the first block of the right
    // column, so scrolling the page to its top guarantees it sits above the
    // work-item table without any nested-scroll clipping.
    requestAnimationFrame(() => {
      const summary = document.querySelector('[data-iteration-summary]');
      const main = document.querySelector('main');
      if (!summary) return;
      const rect = summary.getBoundingClientRect();
      const mainRect = main?.getBoundingClientRect();
      const visibleTop = mainRect ? mainRect.top : 0;
      if (rect.top < visibleTop + 8 || rect.top > window.innerHeight * 0.65) {
        summary.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    });
  };

  const handleCardChevron = (sprintId) => {
    if (sprintId !== selectedSprintId) selectSprint(sprintId);else
    toggleSprintOpen(sprintId);
  };

  // Work Queue selection mirrors the iteration cards: selecting it folds every
  // iteration accordion and opens the queue; its chevron toggles the queue's
  // own work-item table once it is the selected subject.
  const selectWorkQueue = () => {
    setSelectedSprintId(WORK_QUEUE_SELECTION_ID);
    const next = {};
    projectSprints.forEach((s) => {
      next[s.id] = false;
    });
    next[WORK_QUEUE_SELECTION_ID] = true;
    setExpandedSprintIds(next);
    // Same scroll-into-view as selectSprint — the summary is the first block
    // of the right column, so it always sits above the work-item table.
    requestAnimationFrame(() => {
      const summary = document.querySelector('[data-iteration-summary]');
      const main = document.querySelector('main');
      if (!summary) return;
      const rect = summary.getBoundingClientRect();
      const mainRect = main?.getBoundingClientRect();
      const visibleTop = mainRect ? mainRect.top : 0;
      if (rect.top < visibleTop + 8 || rect.top > window.innerHeight * 0.65) {
        summary.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    });
  };

  const handleWorkQueueCardClick = () => {
    if (!isWorkQueueSelected) selectWorkQueue();
  };

  const handleWorkQueueChevron = () => {
    if (!isWorkQueueSelected) selectWorkQueue();else
    toggleSprintOpen(WORK_QUEUE_SELECTION_ID);
  };

  const showWorkQueueItems = () => {
    setExpandedSprintIds((prev) => ({ ...prev, [WORK_QUEUE_SELECTION_ID]: true }));
  };

  // ------------------------------------------------------------------
  // Drag & drop of work items — native HTML5 drag events, the same
  // mechanism TaskRow, KanbanBoard and SprintKanbanBoard already use (no
  // new dependency). A drop resolves through the SAME store path as the
  // existing "Move Work Item" row action: resolveIssueTaskId (materialises
  // seed rows into real tasks) → moveTask (appStore), so assignment rules,
  // preserved fields, permissions and side effects are identical to the
  // modal-based move. Destinations: any iteration card, the Work Queue
  // card (unassign), and PI drop targets (the left-panel PI filter control
  // + the PI group headers of the Completed view).
  // ------------------------------------------------------------------






  const [dndSource, setDndSource] = useState(null);
  const [dndTarget, setDndTarget] = useState(




    null);

  // Destination rules mirror the Move Work Item modal's destination list
  // (ACTIVE + PLANNED iterations): never the item's own sprint, never a
  // finished or archived iteration.
  const sprintDropValidity = (target, sourceSprintId) => {
    if (target.isArchived) return 'Archived iterations cannot receive work items';
    if (target.id === sourceSprintId) return 'Work item is already in this iteration';
    if (target.status === 'COMPLETED') return 'Completed iterations cannot receive work items';
    return true;
  };

  // A PI is NOT an iteration: dropping on a PI places the item inside that
  // PI's iteration — the ACTIVE one, else the earliest PLANNED one — so the
  // existing sprint → piId → PI hierarchy stays the only PI association.
  const resolvePiDropSprint = (piId) => {
    const inPi = projectSprints.filter((s) => s.piId === piId && !s.isArchived);
    const active = inPi.find((s) => s.status === 'ACTIVE');
    if (active) return active;
    return inPi.
    filter((s) => s.status === 'PLANNED').
    sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''))[0];
  };

  const piDropValidity = (piId, sourceSprintId) => {
    if (!piId) return 'This group has no Program Increment';
    const target = resolvePiDropSprint(piId);
    if (!target) return 'This PI has no active or planned iteration to receive work';
    if (target.id === sourceSprintId) return 'Work item is already in this PI';
    return true;
  };

  const workQueueDropValidity = (sourceSprintId) =>
  sourceSprintId === null ? 'Work item is already in the Work Queue' : true;

  const setDndHover = (kind, id, validity) => {
    const valid = validity === true;
    const reason = valid ? undefined : validity;
    setDndTarget((prev) =>
    prev && prev.kind === kind && prev.id === id && prev.valid === valid && prev.reason === reason ?
    prev :
    { kind, id, valid, reason }
    );
  };

  const handleDndDragOver = (
  e,
  kind,
  id,
  validity) =>
  {
    if (!dndSource) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = validity === true ? 'move' : 'none';
    setDndHover(kind, id, validity);
  };

  const handleDndDragLeave = (e, kind, id) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setDndTarget((prev) => prev && prev.kind === kind && prev.id === id ? null : prev);
  };

  // ------------------------------------------------------------------
  // Drag auto-scroll for the iteration list.
  //
  // The left column's cards (every iteration card + the Work Queue card)
  // live in ONE vertically scrolling container — `data-iteration-list`
  // below (`max-h-[600px] overflow-y-auto`), itself nested inside the
  // page-level scroll (IterationsModuleRoute) and IterationModuleLayout's
  // overflow-hidden wrapper. Chrome auto-scrolls only the WINDOW during a
  // native drag, never an inner overflow container, so aiming at a card
  // outside the visible area used to stall.
  //
  // While a drag is active we watch dragover on window in the CAPTURE
  // phase: capture on window fires before React's root-level synthetic
  // handlers, so no target's stopPropagation() can starve it, and no
  // overflow:hidden / pointer-event setting on ancestors matters (we
  // write scrollTop directly on the real scroll container — never the
  // window, and never a second scrollbar). A rAF loop scrolls the list
  // whenever the last pointer position sits inside an edge band, at a
  // speed proportional to how close to the edge the pointer is; it goes
  // idle the moment the pointer is away from the edges or outside the
  // list horizontally, and stops for good when the drag ends — dropped
  // or cancelled, dragend always fires on the source row.
  // ------------------------------------------------------------------
  const dndListRef = useRef(null);
  // Icon-only glass button pinned to the iteration list panel's bottom-right
  // corner; shown once the list itself (not the page) has scrolled past the
  // threshold, and resets only that container back to the top.
  const [listShowTop, setListShowTop] = useState(false);
  const dndListActiveRef = useRef(false);
  const dndPointerRef = useRef(null);
  const dndScrollRafRef = useRef(null);
  const lastDropAtRef = useRef(0);

  const stopDndListScroll = () => {
    dndListActiveRef.current = false;
    dndPointerRef.current = null;
  };

  // A drop must never leak into a click on the card under the pointer:
  // within this window after a drop attempt, card activation (select /
  // expand / PI menu) is suppressed.
  const dropJustHappened = () => Date.now() - lastDropAtRef.current < 300;

  // One scroll frame: direction AND speed come from the pointer's
  // distance to the nearest horizontal edge of the real list container.
  const dndScrollTick = () => {
    dndScrollRafRef.current = null;
    if (!dndListActiveRef.current) return;
    const list = dndListRef.current;
    const pointer = dndPointerRef.current;
    if (list && pointer) {
      const rect = list.getBoundingClientRect();
      const EDGE = 72;
      const MAX_SPEED = 14;
      const overList = pointer.x >= rect.left - 6 && pointer.x <= rect.right + 6;
      let speed = 0;
      if (overList && pointer.y >= rect.top && pointer.y < rect.top + EDGE) {
        speed = -Math.max(1, Math.round(MAX_SPEED * (1 - (pointer.y - rect.top) / EDGE)));
      } else if (overList && pointer.y > rect.bottom - EDGE && pointer.y <= rect.bottom) {
        speed = Math.max(1, Math.round(MAX_SPEED * (1 - (rect.bottom - pointer.y) / EDGE)));
      }
      if (speed !== 0) list.scrollTop += speed;
    }
    dndScrollRafRef.current = requestAnimationFrame(dndScrollTick);
  };

  // Permanent capture listener (early-out for every non-drag event). It
  // only records the pointer and keeps the rAF loop alive — drop
  // decisions stay with the per-target dragover/drop handlers below.
  //
  // Gesture-end stamps live on window in the BUBBLE phase. They run after
  // every React handler for the same event (React roots at the container,
  // window is the last stop), so they capture the true END of drop
  // processing — the row-level dragend stamp above can miss a successful
  // drop because the drop may unmount the source row first, leaving the
  // dragend event with no path to the document.
  useEffect(() => {
    const onDragOver = (e) => {
      if (!dndListActiveRef.current) return;
      dndPointerRef.current = { x: e.clientX, y: e.clientY };
      if (dndScrollRafRef.current === null) {
        dndScrollRafRef.current = requestAnimationFrame(dndScrollTick);
      }
    };
    const onGestureEnd = () => {
      lastDropAtRef.current = Date.now();
      stopDndListScroll();
      // The move's re-render may still be queued (React schedules its own
      // work out-of-band). Refresh the stamp once after the current task
      // so the suppression window also covers a click that only arrives
      // once the UI has visibly updated.
      setTimeout(() => {
        lastDropAtRef.current = Date.now();
      }, 0);
    };
    window.addEventListener('dragover', onDragOver, true);
    window.addEventListener('drop', onGestureEnd);
    window.addEventListener('dragend', onGestureEnd);
    return () => {
      window.removeEventListener('dragover', onDragOver, true);
      window.removeEventListener('drop', onGestureEnd);
      window.removeEventListener('dragend', onGestureEnd);
      dndListActiveRef.current = false;
      dndPointerRef.current = null;
      if (dndScrollRafRef.current !== null) {
        cancelAnimationFrame(dndScrollRafRef.current);
        dndScrollRafRef.current = null;
      }
    };
  }, []);

  const handleDndDragStart = (e, issue, sourceSprintId) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', issue.key || issue.title);
    e.dataTransfer.setData('application/x-flowexec-work-item', issue.id);
    dndListActiveRef.current = true;
    dndPointerRef.current = { x: e.clientX, y: e.clientY };
    setDndTarget(null);
    setDndSource({ issue, sourceSprintId });
  };

  const handleDndDragEnd = () => {
    // dragend is the LAST event of the gesture (drop then dragend, or a
    // cancel). Stamp here so the click-suppression window runs from the
    // END of the interaction — a trailing click from the drag burst
    // always lands after dragend, even when drop processing (moveTask +
    // re-render) took a few hundred milliseconds.
    lastDropAtRef.current = Date.now();
    stopDndListScroll();
    setDndSource(null);
    setDndTarget(null);
  };

  // The single move path — resolveIssueTaskId + moveTask, exactly what the
  // row menu's "Move Work Item" action resolves before the modal applies the
  // change. All UI re-render follows from the store (counts, progress, both
  // work-item tables, the Work Queue pool) — no page refresh needed.
  const performDndMove = (src, targetSprintId) => {
    const store = useAppStore.getState();
    const taskId = resolveIssueTaskId({
      issue: src.issue,
      projectId,
      sprintId: src.sourceSprintId,
      users,
      currentUser
    });
    const res = store.moveTask(taskId, { sprintId: targetSprintId }, currentUser?.id);
    if (!res.ok) {
      toast.error(res.reason || `Couldn't move ${src.issue.key || src.issue.title}`);
      return;
    }
    // Rows created during this session live only in localIssuesBySprint —
    // drop the source copy so the materialised store record is the single
    // canonical row and no duplicate stays behind in source or Work Queue.
    const localKey = src.sourceSprintId ?? WORK_QUEUE_SELECTION_ID;
    if (localIssuesBySprint[localKey]?.some((r) => r.id === src.issue.id)) {
      setLocalIssuesBySprint((prev) => ({
        ...prev,
        [localKey]: (prev[localKey] || []).filter((r) => r.id !== src.issue.id)
      }));
    }
    toast.success(`Moved "${src.issue.title}" successfully!`);
  };

  const finishDndDrop = (validity, targetSprintId) => {
    const src = dndSource;
    lastDropAtRef.current = Date.now();
    stopDndListScroll();
    setDndTarget(null);
    setDndSource(null);
    if (!src) return false;
    if (validity !== true) {
      toast.error(validity);
      return false;
    }
    performDndMove(src, targetSprintId);
    return true;
  };

  const handleSprintDrop = (e, sprint) => {
    e.preventDefault();
    e.stopPropagation();
    const src = dndSource;
    finishDndDrop(sprintDropValidity(sprint, src?.sourceSprintId ?? null), sprint.id);
  };

  const handleWorkQueueDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const src = dndSource;
    finishDndDrop(workQueueDropValidity(src?.sourceSprintId ?? null), undefined);
  };

  const handlePiDrop = (e, piId) => {
    e.preventDefault();
    e.stopPropagation();
    const src = dndSource;
    const validity = piDropValidity(piId, src?.sourceSprintId ?? null);
    if (validity !== true || !piId) {
      finishDndDrop(validity, undefined);
      return;
    }
    const target = resolvePiDropSprint(piId);
    finishDndDrop(validity, target?.id);
  };

  // Drop-target chrome: a subtle solid outline + tint (never the card's own
  // ring/border utilities, so selected-state styles keep working untouched).
  const dndRingClass = (kind, id) => {
    if (!dndSource || !dndTarget || dndTarget.kind !== kind || dndTarget.id !== id) return '';
    return dndTarget.valid ?
    ' outline-2 outline-[#0d9488] outline-offset-[-2px] bg-[#ecfdf5]' :
    ' outline-2 outline-dashed outline-[#e5484d] outline-offset-[-2px] bg-[#fff1f0]';
  };

  // Shared drag handlers for the three target flavours.
  const sprintDropProps = (sprint) => ({
    onDragOver: (e) =>
    handleDndDragOver(e, 'sprint', sprint.id, sprintDropValidity(sprint, dndSource?.sourceSprintId ?? null)),
    onDragLeave: (e) => handleDndDragLeave(e, 'sprint', sprint.id),
    onDrop: (e) => handleSprintDrop(e, sprint)
  });
  const workQueueDropProps = {
    onDragOver: (e) =>
    handleDndDragOver(e, 'work-queue', 'work-queue', workQueueDropValidity(dndSource?.sourceSprintId ?? null)),
    onDragLeave: (e) => handleDndDragLeave(e, 'work-queue', 'work-queue'),
    onDrop: (e) => handleWorkQueueDrop(e)
  };
  const piDropProps = (groupKey, piId) => ({
    onDragOver: (e) =>
    handleDndDragOver(e, 'pi', groupKey, piDropValidity(piId, dndSource?.sourceSprintId ?? null)),
    onDragLeave: (e) => handleDndDragLeave(e, 'pi', groupKey),
    onDrop: (e) => handlePiDrop(e, piId)
  });

  // Shared chrome for the toolbar's compact filter controls.
  const filterBtnClass = (active) =>
  `inline-flex items-center gap-1.5 h-7 px-2 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
  active ?
  'border-[#b3d4ff] bg-[#deebff] text-[#0052cc]' :
  'border-[#dfe1e6] bg-white text-[#42526e] hover:bg-[#f4f5f7] hover:text-[#172b4d]'}`;

  const filterMenuClass =
  'absolute left-0 top-full mt-1 min-w-[13rem] max-h-64 overflow-y-auto bg-white rounded-lg border border-[#dfe1e6] shadow-lg py-1.5 z-50 animate-scale-in';
  const menuItemClass = (active) =>
  `w-full text-left px-3 py-1.5 text-xs flex items-center justify-between gap-2 hover:bg-[#f4f5f7] transition-colors cursor-pointer ${
  active ? 'font-bold text-[#0052cc]' : 'text-[#42526e]'}`;


  // ------------------------------------------------------------------
  // Left-panel iteration card: number, status, dates, work-item counts,
  // completion progress and a clear selected-state indicator. The SELECTED
  // card additionally carries the secondary details moved out of the old
  // large summary panel: goal, comments, linked pages, point pills and the
  // completion percentage — other cards keep the original compact recipe.
  // ------------------------------------------------------------------
  const renderIterationCard = (sprint) => {
    const issues = getIssuesForSprint(sprint.id);
    const total = issues.length;
    const completed = issues.filter((i) => i.status === 'DONE' && !isCancelledWorkItem(i)).length;
    const pct = total > 0 ? Math.round(completed / total * 100) : 0;
    const isSelected = sprint.id === selectedSprintId;
    const isOpen = isSelected && isSprintOpen(sprint.id);
    const cardTitle = sprint.iterationNumber || getSprintIdentifier(sprint);
    const canStart = canManage && sprint.status === 'PLANNED';
    const accentColor =
    sprint.status === 'ACTIVE' ? 'bg-[#0d9488]' : sprint.status === 'COMPLETED' ? 'bg-[#059669]' : 'bg-[#94a3b8]';

    return (/*#__PURE__*/
      React.createElement("div", {
        key: sprint.id,
        "data-sprint-card": sprint.id,
        role: "button",
        tabIndex: 0,
        "aria-current": isSelected,
        onClick: () => {
          if (dropJustHappened()) return;
          selectSprint(sprint.id);
        },
        onKeyDown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            selectSprint(sprint.id);
          }
        }, ...
        sprintDropProps(sprint),
        className: `group relative rounded-lg border px-1.5 py-1 pl-2 cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-[#4c9aff]/40 ${
        isSelected ?
        'border-[#0052cc] bg-[#f7faff] ring-1 ring-[#0052cc]/30 shadow-xs' :
        'border-[#dfe1e6] bg-white hover:border-[#b3d4ff] hover:bg-[#fafbff]'}${
        dndRingClass('sprint', sprint.id)}` }, /*#__PURE__*/


      React.createElement("span", {
        "aria-hidden": "true",
        className: `absolute left-0 top-0 bottom-0 w-[3px] rounded-l-lg ${accentColor}` }
      ), /*#__PURE__*/
      React.createElement("div", { className: "flex items-start justify-between gap-2" }, /*#__PURE__*/
      React.createElement("div", { className: "min-w-0 flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
      React.createElement("span", { className: "text-xs font-bold text-[#172b4d] tracking-tight", title: cardTitle },
      cardTitle
      ), /*#__PURE__*/
      React.createElement(SprintStatusBadge, { status: sprint.status })
      ), /*#__PURE__*/
      React.createElement("button", {
        type: "button",
        onClick: (e) => {
          e.stopPropagation();
          if (dropJustHappened()) return;
          handleCardChevron(sprint.id);
        },
        className: "p-0.5 -m-0.5 rounded text-[#6b778c] hover:bg-[#ebecf0] hover:text-[#172b4d] transition-colors cursor-pointer flex-shrink-0",
        title: isOpen ? 'Collapse iteration work items' : 'View iteration work items',
        "aria-label": isOpen ? `Collapse ${cardTitle}` : `View ${cardTitle} work items`,
        "aria-expanded": isOpen },

      isOpen ? /*#__PURE__*/React.createElement(ChevronDown, { className: "w-3.5 h-3.5" }) : /*#__PURE__*/React.createElement(ChevronRight, { className: "w-3.5 h-3.5" })
      )
      ), /*#__PURE__*/

      React.createElement("div", { className: "mt-0.5 flex items-center gap-1.5 text-[10px] leading-tight text-[#6b778c]" }, /*#__PURE__*/
      React.createElement(Calendar, { className: "w-3 h-3 text-[#9aa0a6] flex-shrink-0" }), /*#__PURE__*/
      React.createElement("span", { className: "whitespace-nowrap" },
      formatDay(sprint.startDate), " → ", formatDay(sprint.endDate)
      )
      ), /*#__PURE__*/

      React.createElement("div", { className: "mt-0.5 flex items-center justify-between gap-2 text-[10px] leading-tight" }, /*#__PURE__*/
      React.createElement("span", { className: "inline-flex items-center gap-1 text-[#42526e] font-medium min-w-0" }, /*#__PURE__*/
      React.createElement(ListTree, { className: "w-3 h-3 text-[#9aa0a6] flex-shrink-0" }), /*#__PURE__*/
      React.createElement("span", { className: "tabular-nums" },
      total, " work item", total === 1 ? '' : 's'
      )
      ),
      (() => {
        const sprintMembers = getSprintMembers(sprint);
        return React.createElement("div", { className: "flex items-center -space-x-1 shrink-0", title: `${sprintMembers.length} team members` },
          sprintMembers.slice(0, 3).map((m) =>
            React.createElement("span", {
              key: m.id,
              className: "w-4 h-4 rounded-full text-white font-bold text-[8px] flex items-center justify-center ring-1 ring-white shrink-0",
              style: { backgroundColor: m.avatarColor || '#0052cc' }
            }, (m.name || 'U')[0])
          ),
          sprintMembers.length > 3 && React.createElement("span", {
            className: "w-4 h-4 rounded-full bg-slate-200 text-slate-600 font-bold text-[8px] flex items-center justify-center ring-1 ring-white shrink-0"
          }, `+${sprintMembers.length - 3}`)
        );
      })()
      ), /*#__PURE__*/

      React.createElement("div", { className: "mt-0.5 flex items-center gap-2" }, /*#__PURE__*/
      React.createElement(ProgressBar, { value: pct, height: "sm", animated: false, className: "flex-1 min-w-0" }), /*#__PURE__*/
      React.createElement("span", { className: "text-[10px] leading-tight font-semibold text-[#6b778c] tabular-nums whitespace-nowrap flex-shrink-0" },
      completed, " / ", total, " · ", pct, "%"
      )
      )
      ));

  };

  // ------------------------------------------------------------------
  // Left-panel Work Queue card — a separate item directly BELOW the
  // iteration cards (never inside an iteration), sharing their exact
  // card recipe so the two read as one list. Selecting it swaps the
  // right panel to the Work Queue summary + work-item table.
  // ------------------------------------------------------------------
  const renderWorkQueueCard = () => {
    const total = workQueueIssues.length;
    const isSelected = isWorkQueueSelected;
    const isOpen = isSelected && isWorkQueueOpen();

    return (/*#__PURE__*/
      React.createElement("div", {
        "data-work-queue-card": "",
        role: "button",
        tabIndex: 0,
        "aria-current": isSelected,
        onClick: () => {
          if (dropJustHappened()) return;
          handleWorkQueueCardClick();
        },
        onKeyDown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleWorkQueueCardClick();
          }
        }, ...
        workQueueDropProps,
        className: `group relative rounded-lg border px-1.5 py-1 pl-2 cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-[#4c9aff]/40 ${
        isSelected ?
        'border-[#0052cc] bg-[#f7faff] ring-1 ring-[#0052cc]/30 shadow-xs' :
        'border-[#dfe1e6] bg-white hover:border-[#b3d4ff] hover:bg-[#fafbff]'}${
        dndRingClass('work-queue', 'work-queue')}` }, /*#__PURE__*/


      React.createElement("span", { "aria-hidden": "true", className: "absolute left-0 top-0 bottom-0 w-[3px] rounded-l-lg bg-[#7c3aed]" }), /*#__PURE__*/
      React.createElement("div", { className: "flex items-start justify-between gap-2" }, /*#__PURE__*/
      React.createElement("div", { className: "min-w-0 flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
      React.createElement("span", {
        className: "inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#f3e8ff] text-[#7c3aed] flex-shrink-0",
        "aria-hidden": "true" }, /*#__PURE__*/

      React.createElement(ListTodo, { className: "w-3 h-3" })
      ), /*#__PURE__*/
      React.createElement("span", { className: "text-xs font-bold text-[#172b4d] tracking-tight" }, "Work Queue"),
      isSelected && /*#__PURE__*/
      React.createElement("span", { className: "text-[10px] font-black px-1.5 py-0.5 rounded tracking-wider uppercase bg-[#7c3aed] text-white shadow-2xs" }, "Selected"

      )

      ), /*#__PURE__*/
      React.createElement("button", {
        type: "button",
        onClick: (e) => {
          e.stopPropagation();
          if (dropJustHappened()) return;
          handleWorkQueueChevron();
        },
        className: "p-0.5 -m-0.5 rounded text-[#6b778c] hover:bg-[#ebecf0] hover:text-[#172b4d] transition-colors cursor-pointer flex-shrink-0",
        title: isOpen ? 'Collapse work queue' : 'View work queue items',
        "aria-label": isOpen ? 'Collapse work queue' : 'View work queue items',
        "aria-expanded": isOpen },

      isOpen ? /*#__PURE__*/React.createElement(ChevronDown, { className: "w-3.5 h-3.5" }) : /*#__PURE__*/React.createElement(ChevronRight, { className: "w-3.5 h-3.5" })
      )
      ), /*#__PURE__*/

      React.createElement("div", { className: "mt-0.5 flex items-center gap-1.5 text-[10px] leading-tight text-[#6b778c]" }, /*#__PURE__*/
      React.createElement(ListTree, { className: "w-3 h-3 text-[#9aa0a6] flex-shrink-0" }), /*#__PURE__*/
      React.createElement("span", { className: "tabular-nums" },
      total, " work item", total === 1 ? '' : 's'
      )
      ), /*#__PURE__*/

      React.createElement("div", { className: "mt-0.5 text-[10px] leading-snug text-[#9aa0a6]" }, "Unassigned work awaiting grooming and iteration planning"

      ), /*#__PURE__*/

      React.createElement("div", { className: "mt-0.5 flex items-center justify-between gap-2 leading-tight text-[10px] font-semibold text-[#6b778c]" }, /*#__PURE__*/
      React.createElement("span", { className: "tabular-nums whitespace-nowrap" },
      workQueueStats.totalPoints, " pts · ", workQueueStats.highPoints, " high · ", workQueueStats.groomedPoints, " ready"
      ), /*#__PURE__*/
      React.createElement("span", { className: "tabular-nums whitespace-nowrap flex-shrink-0", title: "Grooming readiness" },
      workQueueStats.readinessPct, "% groomed"
      )
      )
      ));

  };


  // Page action toolbar — [Collapse All] [Create ▾], registered into module
  // header row 2 (right of the tab strip) via IterationHeaderActionsContext.
  // Completed Iterations now has a single entry point — its navigation TAB
  // (same destination the removed button navigated to). Board and Create PI
  // buttons were removed from the header entirely; everything that remains
  // keeps its original components and handlers — no duplicate buttons.
  const headerActionsNode = /*#__PURE__*/
  React.createElement("div", { className: "flex items-center gap-2 flex-shrink-0 relative flex-wrap" }, /*#__PURE__*/
  React.createElement("button", {
    type: "button",
    onClick: isAllCollapsed ? expandAllSprints : collapseAllSprints,
    className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-white hover:bg-[#f4f5f7] text-[#172b4d] transition-colors border border-[#dfe1e6] shadow-xs cursor-pointer whitespace-nowrap",
    title: isAllCollapsed ? "Show all iterations and work items" : "Collapse all iterations",
    "aria-label": isAllCollapsed ? "Show all iterations" : "Collapse all iterations" }, /*#__PURE__*/

  React.createElement(isAllCollapsed ? ChevronsDown : ChevronsUp, { className: "w-3.5 h-3.5 text-[#6b778c]" }), /*#__PURE__*/
  React.createElement("span", null, isAllCollapsed ? "Show All" : "Collapse All")
  ), /*#__PURE__*/


  React.createElement("div", { className: "relative inline-flex items-stretch rounded-md shadow-xs" }, /*#__PURE__*/
  React.createElement("button", {
    onClick: () => setCreateDropdownOpen(!createDropdownOpen),
    className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-l-md text-xs font-bold bg-[#0d9488] hover:bg-[#0f766e] text-white transition-colors cursor-pointer whitespace-nowrap",
    title: "Create Iteration or Issue" }, /*#__PURE__*/

  React.createElement(Plus, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
  React.createElement("span", null, "Create")
  ), /*#__PURE__*/
  React.createElement("button", {
    onClick: () => setCreateDropdownOpen(!createDropdownOpen),
    className: "inline-flex items-center px-1 py-1 rounded-r-md text-xs font-bold bg-[#0d9488] hover:bg-[#0f766e] text-white/90 border-l border-white/20 transition-colors cursor-pointer",
    title: "Choose what to create" }, /*#__PURE__*/

  React.createElement(ChevronDown, { className: "w-3 h-3" })
  ),

  createDropdownOpen && /*#__PURE__*/
  React.createElement("div", { className: "absolute right-0 top-9 w-64 bg-white rounded-xl shadow-2xl border border-[#dfe1e6] py-1.5 z-50 animate-scale-in text-xs" }, /*#__PURE__*/
  React.createElement("div", { className: "px-3 py-1 text-[10px] font-bold text-[#6b778c] tracking-wider border-b border-[#ebecf0]" }, "Create in ",
  projectKey, " Cadence"
  ), /*#__PURE__*/

  canManage && /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setCreateDropdownOpen(false);
      openCreateIteration();
    },
    className: "w-full text-left px-3 py-2.5 hover:bg-[#deebff]/40 flex items-start gap-2.5 transition-colors group cursor-pointer" }, /*#__PURE__*/

  React.createElement("div", { className: "p-1.5 rounded-md bg-blue-50 text-[#0052cc] group-hover:bg-[#0052cc] group-hover:text-white transition-colors mt-0.5" }, /*#__PURE__*/
  React.createElement(CalendarRange, { className: "w-4 h-4" })
  ), /*#__PURE__*/
  React.createElement("div", null, /*#__PURE__*/
  React.createElement("div", { className: "font-bold text-[#172b4d] group-hover:text-[#0052cc] flex items-center gap-1.5" }, /*#__PURE__*/
  React.createElement("span", null, "Create Iteration"), /*#__PURE__*/
  React.createElement("span", { className: "text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded font-semibold" }, "Iteration")
  ), /*#__PURE__*/
  React.createElement("div", { className: "text-[11px] text-[#6b778c] line-clamp-1" }, "Generate an iteration under a PI with dates & goal"

  )
  )
  ),

  React.createElement("button", {
    onClick: () => {
      setCreateDropdownOpen(false);
      setIssueTargetSprintId(null);
      setShowCreateIssueModal(true);
    },
    className: `w-full text-left px-3 py-2.5 hover:bg-[#deebff]/40 flex items-start gap-2.5 transition-colors group cursor-pointer ${canManage ? 'border-t border-slate-100' : ''}` }, /*#__PURE__*/

  React.createElement("div", { className: "p-1.5 rounded-md bg-amber-50 text-amber-700 group-hover:bg-amber-600 group-hover:text-white transition-colors mt-0.5" }, /*#__PURE__*/
  React.createElement(Plus, { className: "w-4 h-4" })
  ), /*#__PURE__*/
  React.createElement("div", null, /*#__PURE__*/
  React.createElement("div", { className: "font-bold text-[#172b4d] group-hover:text-[#0052cc] flex items-center gap-1.5" }, /*#__PURE__*/
  React.createElement("span", null, "Create Work Item"), /*#__PURE__*/
  React.createElement("span", { className: "text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-semibold" }, "Work Item")
  ), /*#__PURE__*/
  React.createElement("div", { className: "text-[11px] text-[#6b778c] line-clamp-1" }, "Add Story, Task, or Epic to ",
  getSprintIdentifier(currentSprint)
  )
  )
  ), /*#__PURE__*/

  React.createElement("button", {
    type: "button",
    onClick: () => {
      setCreateDropdownOpen(false);
      setIssueTargetSprintId(isWorkQueueSelected ? WORK_QUEUE_SELECTION_ID : currentSprint.id);
      setNewIssueType('BUG');
      setNewIssuePriority('HIGH');
      setNewIssuePoints(1);
      setShowCreateIssueModal(true);
    },
    className: "w-full text-left px-3 py-2.5 hover:bg-rose-50/70 flex items-start gap-2.5 transition-colors group cursor-pointer border-t border-slate-100" }, /*#__PURE__*/

  React.createElement("div", { className: "p-1.5 rounded-md bg-rose-50 text-red-600 group-hover:bg-red-600 group-hover:text-white transition-colors mt-0.5" }, /*#__PURE__*/
  React.createElement(Bug, { className: "w-4 h-4" })
  ), /*#__PURE__*/
  React.createElement("div", null, /*#__PURE__*/
  React.createElement("div", { className: "font-bold text-[#172b4d] group-hover:text-red-700 flex items-center gap-1.5" }, /*#__PURE__*/
  React.createElement("span", null, "Raise Bug"), /*#__PURE__*/
  React.createElement("span", { className: "text-[10px] bg-red-100 text-red-800 px-1.5 py-0.2 rounded font-semibold" }, "Defect")
  ), /*#__PURE__*/
  React.createElement("div", { className: "text-[11px] text-[#6b778c] line-clamp-1" }, "Report a defect or issue in this iteration"
  )
  )
  )
  )

  )
  );


  // Re-register the node on every render so open dropdowns, permission-gated
  // visibility (Create PI) and live labels stay in sync with the header slot;
  // the cleanup clears the slot when this page unmounts.
  useLayoutEffect(() => {
    setHeaderActions?.(headerActionsNode);
    return () => setHeaderActions?.(null);
  });

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5 animate-fade-in font-sans text-[#172b4d]" },






    projectSprints.length === 0 || !hasVisibleSections ? /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-lg border border-[#dfe1e6] shadow-xs p-8 text-center" }, /*#__PURE__*/
    React.createElement("p", { className: "text-sm font-semibold text-[#172b4d]" },
    isCompletedView ?
    'No completed iterations yet' :
    planSections.completed.length > 0 ?
    'No active or planned iterations' :
    'No iterations yet'
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#6b778c] mt-1" },
    isCompletedView ?
    'Finished iterations will appear here, grouped under their PI, once they are completed.' :
    projectPis.length === 0 ?
    'Create the parent PI first — iterations are generated inside a PI and numbered from it.' :
    planSections.completed.length > 0 ?
    `All iterations of ${project?.name} are completed — open Completed Iterations to browse the history.` :
    `Create the first iteration of ${projectPis[0]?.name} for ${project?.name} to start planning.`
    ),
    !isCompletedView && (
    projectPis.length === 0 ? (
      canCreatePiAction ? /*#__PURE__*/
      React.createElement("button", {
        onClick: () => setShowCreatePIModal(true),
        className: "mt-4 px-4 py-2 rounded-lg bg-[#0d9488] text-white hover:bg-[#0f766e] text-xs font-bold cursor-pointer" },
      "+ Create PI"
      ) : null
    ) : /*#__PURE__*/
    React.createElement("button", {
      onClick: () => openCreateIteration(projectPis[0]?.id),
      className: "mt-4 px-4 py-2 rounded-lg bg-[#0d9488] text-white hover:bg-[#0f766e] text-xs font-bold cursor-pointer" },
    "+ Create Iteration"
    ))

    ) : /*#__PURE__*/

    React.createElement("div", {
      className: `flex flex-col lg:flex-row items-start transition-all duration-300 ease-in-out ${
        isSidebarCollapsed ? 'gap-0' : 'gap-2'
      }`
    }, /*#__PURE__*/

    React.createElement("aside", {
      className: `transition-all duration-300 ease-in-out overflow-hidden flex-shrink-0 ${
        isSidebarCollapsed
          ? 'max-h-0 lg:max-h-none lg:w-0 opacity-0 pointer-events-none'
          : 'w-full lg:w-[228px] max-h-[800px] opacity-100'
      }`
    }, /*#__PURE__*/

    React.createElement("div", { className: "w-full lg:w-[228px] flex flex-col gap-2" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-1" }, /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0 flex items-center gap-0.5 bg-[#f4f5f7] rounded-lg p-0.5" },
    [
    { key: 'ALL', label: 'All' },
    { key: 'ACTIVE', label: 'Active' },
    { key: 'UPCOMING', label: 'Upcoming' },
    { key: 'COMPLETED', label: 'Completed' }].
    map((tab) => {
      const active = statusTab === tab.key;
      return (/*#__PURE__*/
        React.createElement("button", {
          key: tab.key,
          type: "button",
          onClick: () => setStatusTab(tab.key),
          "aria-pressed": active,
          className: `flex-1 min-w-0 h-6 px-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 overflow-hidden ${
          active ?
          'bg-white text-[#172b4d] shadow-xs ring-1 ring-[#dfe1e6]' :
          'text-[#6b778c] hover:text-[#172b4d]'}`,

          title: `${tab.label} iterations (${statusCounts[tab.key]})` }, /*#__PURE__*/

        React.createElement("span", { className: "truncate min-w-0" }, tab.label), /*#__PURE__*/
        React.createElement("span", { className: "tabular-nums text-[10px] font-semibold text-[#9aa0a6] flex-shrink-0" },
        statusCounts[tab.key]
        )
        ));

    })
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: toggleSidebarCollapse,
      className: "h-7 w-7 flex items-center justify-center rounded-lg text-[#6b778c] hover:text-[#172b4d] hover:bg-[#f4f5f7] border border-transparent hover:border-[#dfe1e6] transition-colors flex-shrink-0 cursor-pointer",
      title: "Collapse iterations list",
      "aria-label": "Collapse iterations list" }, /*#__PURE__*/
    React.createElement(PanelLeftClose, { className: "w-3.5 h-3.5" })
    )
    ), /*#__PURE__*/







    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement("div", {
      ref: dndListRef,
      "data-iteration-list": "",
      onScroll: (e) => setListShowTop(e.currentTarget.scrollTop > 180),
      className: "flex flex-col gap-1.5 max-h-[600px] overflow-y-auto pr-0.5 pb-9 scrollbar-thin" },

    visibleIterations.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "rounded-lg border border-dashed border-[#dfe1e6] bg-white px-4 py-6 text-center" }, /*#__PURE__*/
    React.createElement("p", { className: "text-xs font-semibold text-[#5f6368]" }, "No iterations match your filters"), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-[#9aa0a6] mt-0.5" }, "Try another status, PI or search term."), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        setIterationQuery('');
        setPiGroupFilter('ALL');
        setStatusTab(isCompletedView ? 'COMPLETED' : 'ALL');
      },
      className: "mt-2 text-[11px] font-bold text-[#0052cc] hover:underline cursor-pointer" },
    "Clear iteration filters"

    )
    ) :
    isCompletedView ?
    visiblePiGroups.map((group) => /*#__PURE__*/
    React.createElement("div", { key: group.key, className: "flex flex-col gap-2" }, /*#__PURE__*/
    React.createElement("div", {
      className: "flex items-center gap-2 px-1 rounded-md transition-colors",
      "data-pi-group-header": group.key, ...
      piDropProps(group.key, group.piId) }, /*#__PURE__*/

    React.createElement("span", {
      className: `text-[10px] font-black px-2 py-1 rounded tracking-widest uppercase bg-[#f4f5f7] text-[#42526e] border border-[#ebecf0]${dndRingClass('pi', group.key)}` },

    group.label
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] text-[#6b778c]" }, (group.sprints || []).length, " iterations")
    ),
    (group.sprints || []).map((sprint) => renderIterationCard(sprint))
    )
    ) :
    visibleIterations.map((sprint) => renderIterationCard(sprint)),

    !isCompletedView && renderWorkQueueCard()
    ),
    listShowTop && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => dndListRef.current?.scrollTo({ top: 0, behavior: 'smooth' }),
      className: "absolute bottom-2 right-2 z-10 inline-flex items-center justify-center w-7 h-7 rounded-full bg-white/70 backdrop-blur-sm border border-[#dfe1e6] shadow-xs text-[#42526e] hover:bg-white hover:text-[#172b4d] transition-all cursor-pointer",
      title: "Scroll iteration list to top",
      "aria-label": "Scroll iteration list to top" }, /*#__PURE__*/

    React.createElement(ChevronUp, { className: "w-3.5 h-3.5" })
    )

    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between gap-2 px-1 text-[11px] text-[#6b778c]" }, /*#__PURE__*/
    React.createElement("span", { className: "tabular-nums" },
    visibleIterations.length, " of ", iterationSource.length, " iterations"
    ),
    (iterationQuery || piGroupFilter !== 'ALL' || statusTab !== (isCompletedView ? 'COMPLETED' : 'ALL')) && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        setIterationQuery('');
        setPiGroupFilter('ALL');
        setStatusTab(isCompletedView ? 'COMPLETED' : 'ALL');
      },
      className: "font-bold text-[#0052cc] hover:underline cursor-pointer" },
    "Reset"

    )

    )
    )
    ), /* closes aside */ /*#__PURE__*/


    React.createElement("section", {
      className: isTableFullscreen
        ? "fixed inset-0 z-50 bg-[#f4f5f7] p-3 sm:p-5 flex flex-col gap-2 overflow-hidden animate-fade-in"
        : "w-full flex-1 min-w-0 flex flex-col gap-2 transition-all duration-300 ease-in-out"
    }, /*#__PURE__*/








    React.createElement("div", { className: "bg-white rounded-lg border border-[#dfe1e6] shadow-xs" },
    isWorkQueueSelected ? /*#__PURE__*/
    React.createElement("div", {
      className: `px-3 py-2 flex flex-wrap items-start justify-between gap-2 ${currentOpen ? 'border-b border-[#ebecf0]' : ''}`,
      "data-iteration-summary": true }, /*#__PURE__*/

    React.createElement("div", { className: "min-w-0 flex flex-col gap-1" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
    isSidebarCollapsed && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: toggleSidebarCollapse,
      className: "inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-bold bg-[#f4f5f7] hover:bg-[#ebecf0] text-[#172b4d] border border-[#dfe1e6] shadow-2xs transition-all cursor-pointer flex-shrink-0 mr-0.5",
      title: "Show iterations list",
      "aria-label": "Show iterations list" }, /*#__PURE__*/
    React.createElement(PanelLeftOpen, { className: "w-3.5 h-3.5 text-[#0d9488]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] font-bold" }, "Iterations"), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#6b778c] bg-white px-1 rounded font-mono font-bold" }, projectSprints.length)
    ),
    React.createElement("h2", { className: "text-2xl font-bold text-[#172b4d] tracking-tight" }, "Work Queue"), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-black px-2.5 py-1 rounded-md tracking-wider uppercase bg-[#7c3aed] text-white shadow-2xs" }, "Backlog"

    ), /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1.5 text-[11px] text-[#6b778c] font-medium" }, /*#__PURE__*/
    React.createElement(ListTodo, { className: "w-3.5 h-3.5 text-[#9aa0a6]" }), /*#__PURE__*/
    React.createElement("span", { className: "font-bold text-[#42526e] tabular-nums" }, workQueueIssues.length), "work items"

    )
    ), /*#__PURE__*/

    React.createElement("p", { className: "text-xs text-[#42526e] line-clamp-2 max-w-2xl" }, "Unassigned work items awaiting grooming and iteration planning — move them into a live or upcoming iteration when they are ready."


    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-3 flex-wrap text-[11px] text-[#6b778c]" }, /*#__PURE__*/
    React.createElement("span", { className: "tabular-nums" }, /*#__PURE__*/
    React.createElement("span", { className: "font-bold text-[#42526e]" }, workQueueStats.totalPoints), " total points"
    ), /*#__PURE__*/
    React.createElement("span", { className: "tabular-nums" }, /*#__PURE__*/
    React.createElement("span", { className: "font-bold text-[#42526e]" }, workQueueStats.highPoints), " high-priority points"
    ), /*#__PURE__*/
    React.createElement("span", { className: "tabular-nums" }, /*#__PURE__*/
    React.createElement("span", { className: "font-bold text-[#42526e]" }, workQueueStats.groomedCount), " groomed"
    ), /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 tabular-nums", title: "Share of queue items estimated and ready for an iteration" }, /*#__PURE__*/
    React.createElement(CheckCircle, { className: "w-3 h-3 text-[#36b37e]" }),
    workQueueStats.readinessPct, "% ready for iteration"
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex flex-col items-end gap-1.5 flex-shrink-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 min-w-[160px] max-w-[220px]" }, /*#__PURE__*/
    React.createElement(ProgressBar, { value: workQueueStats.readinessPct, height: "sm", animated: false, className: "flex-1 min-w-0" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-[#42526e] tabular-nums w-8 text-right" },
    workQueueStats.readinessPct, "%"
    )
    ),

    workQueueIssues.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1" }, /*#__PURE__*/
    React.createElement("span", {
      className: "inline-flex items-center justify-center min-w-[18px] px-1.5 py-0 rounded-full text-[10px] leading-none font-bold bg-[#42526e] text-white",
      title: `To Do Points: ${computeStats(workQueueIssues).todoPoints}` },

    computeStats(workQueueIssues).todoPoints
    ), /*#__PURE__*/
    React.createElement("span", {
      className: "inline-flex items-center justify-center min-w-[18px] px-1.5 py-0 rounded-full text-[10px] leading-none font-bold bg-[#0052cc] text-white",
      title: `In Progress Points: ${computeStats(workQueueIssues).inProgPoints}` },

    computeStats(workQueueIssues).inProgPoints
    ), /*#__PURE__*/
    React.createElement("span", {
      className: "inline-flex items-center justify-center min-w-[18px] px-1.5 py-0 rounded-full text-[10px] leading-none font-bold bg-[#00875a] text-white",
      title: `Done Points: ${computeStats(workQueueIssues).donePoints}` },

    computeStats(workQueueIssues).donePoints
    )
    ), /*#__PURE__*/


    React.createElement("button", {
      type: "button",
      onClick: () => {
        setIssueTargetSprintId(WORK_QUEUE_SELECTION_ID);
        setShowCreateIssueModal(true);
      },
      className: "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-bold bg-[#0052cc] hover:bg-[#0747a6] text-white transition-colors shadow-xs cursor-pointer whitespace-nowrap",
      title: "Create a work item in the Work Queue" }, /*#__PURE__*/

    React.createElement(Plus, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Create work item")
    )
    )
    ) : /*#__PURE__*/

    React.createElement("div", {
      className: `px-3 py-1 min-h-[38px] flex items-center gap-x-2 gap-y-1 flex-wrap ${currentOpen ? 'border-b border-[#ebecf0]' : ''}`,
      "data-iteration-summary": true,
      "data-iteration-compact-header": true }, /*#__PURE__*/

    React.createElement("div", { className: "min-w-0 flex items-center gap-2 flex-nowrap" }, /*#__PURE__*/
    isSidebarCollapsed && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: toggleSidebarCollapse,
      className: "inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-bold bg-[#f4f5f7] hover:bg-[#ebecf0] text-[#172b4d] border border-[#dfe1e6] shadow-2xs transition-all cursor-pointer flex-shrink-0 mr-1",
      title: "Expand iterations list",
      "aria-label": "Expand iterations list" }, /*#__PURE__*/
    React.createElement(PanelLeftOpen, { className: "w-3.5 h-3.5 text-[#0d9488]" }), /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] font-bold" }, "Iterations"), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#6b778c] bg-white px-1 rounded font-mono font-bold" }, projectSprints.length)
    ),
    React.createElement("span", { className: "text-sm font-bold text-[#172b4d] tracking-tight whitespace-nowrap leading-none", title: getSprintIdentifier(currentSprint) },
      currentSprint.iterationNumber || getSprintIdentifier(currentSprint)
    ),

    (currentSprint.status === 'ACTIVE' || currentSprint.status === 'COMPLETED' || currentSprint.status === 'PLANNED') && /*#__PURE__*/
    React.createElement("div", { className: "relative inline-flex items-center" },
    canManage ? /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        closeAllRowUi();
        setStatusDropdownSprintId(statusMenuOpen ? null : currentSprint.id);
      },
      className: `text-[10px] font-black px-2 py-0.5 rounded tracking-wider uppercase shadow-2xs inline-flex items-center gap-1 transition-all cursor-pointer ${
      currentSprint.status === 'ACTIVE' ?
      'bg-[#00875a] hover:bg-[#006644] text-white' :
      'bg-slate-600 hover:bg-slate-700 text-white'}`,

      title: "Click to toggle iteration status",
      "aria-haspopup": "menu",
      "aria-expanded": statusMenuOpen }, /*#__PURE__*/

    React.createElement("span", null, currentSprint.status), /*#__PURE__*/
    React.createElement(ChevronDown, { className: "w-3 h-3 text-white/80" })
    ) : /*#__PURE__*/

    React.createElement("span", {
      className: `text-[10px] font-black px-2 py-0.5 rounded tracking-wider uppercase shadow-2xs inline-flex items-center gap-1 ${
      currentSprint.status === 'ACTIVE' ? 'bg-[#00875a] text-white' : 'bg-slate-600 text-white'}`,

      title: `Iteration status: ${currentSprint.status}` }, /*#__PURE__*/

    React.createElement("span", null, currentSprint.status)
    ),


    canManage && statusMenuOpen && /*#__PURE__*/
    React.createElement("div", { className: "absolute left-0 top-7 w-44 bg-white rounded-xl shadow-xl border border-[#dfe1e6] py-1 z-50 animate-scale-in" }, /*#__PURE__*/
    React.createElement("div", { className: "px-3 py-1 text-[9px] font-bold text-[#6b778c] tracking-wider border-b border-[#ebecf0]" }, "Set Iteration Status"

    ),
    ['ACTIVE', 'COMPLETED', 'PLANNED'].map((st) => /*#__PURE__*/
    React.createElement("button", {
      key: st,
      type: "button",
      onClick: () => {
        setStatusDropdownSprintId(null);
        if (st === 'COMPLETED') {
          handleCompleteSprint(currentSprint);
        } else if (st === 'ACTIVE') {
          handleStartSprint(currentSprint);
        } else {
          updateSprintStatus(currentSprint.id, st);
          toast.success(`${currentShortTitle} status set to ${st}`);
        }
      },
      className: `w-full text-left px-3 py-1.5 text-xs flex items-center justify-between hover:bg-slate-50 transition-colors ${
      currentSprint.status === st ? 'font-bold text-[#0052cc] bg-[#deebff]/40' : 'text-slate-700'}` }, /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("span", {
      className: `w-2 h-2 rounded-full ${
      st === 'ACTIVE' ? 'bg-[#00875a]' : st === 'COMPLETED' ? 'bg-slate-500' : 'bg-blue-500'}` }

    ), /*#__PURE__*/
    React.createElement("span", null, st)
    ),
    currentSprint.status === st && /*#__PURE__*/React.createElement(Check, { className: "w-3.5 h-3.5 text-[#0052cc]" })
    )
    )
    )

    ), /*#__PURE__*/


    React.createElement("span", { className: "inline-flex items-center gap-1 tabular-nums whitespace-nowrap text-[11px] text-[#6b778c] font-medium", title: `${currentFlagged} flagged work item(s)` }, /*#__PURE__*/
    React.createElement(Flag, { className: "w-3 h-3 fill-[#0052cc] text-[#0052cc]" }),
    currentFlagged, " flagged"
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => navigate(`/pm/issues/search?sprint=${toUrlId(currentSprint.id)}`),
      className: "inline-flex items-center gap-1 text-[11px] font-semibold text-[#0052cc] hover:underline cursor-pointer whitespace-nowrap",
      title: "Search work items in this iteration" }, /*#__PURE__*/

    React.createElement(ListTree, { className: "w-3 h-3" }), "Search work items"

    ),

    canManage && currentSprint.status === 'PLANNED' && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => handleStartSprint(currentSprint),
      className: "inline-flex items-center gap-1 text-[11px] font-bold text-white bg-[#0052cc] hover:bg-[#0747a6] px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap shadow-xs ml-1",
      title: "Start this iteration" }, /*#__PURE__*/
    React.createElement(Play, { className: "w-3 h-3 fill-current" }), /*#__PURE__*/
    React.createElement("span", null, "Start iteration")
    )
    ), /*#__PURE__*/







    React.createElement("div", { className: "ml-auto flex-shrink-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" },
    currentOpen && /*#__PURE__*/
    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] text-[#6b778c] tabular-nums whitespace-nowrap" },
    filteredIssues.length, " of ", currentIssues.length, " work items"
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        setIssueTargetSprintId(isWorkQueueSelected ? WORK_QUEUE_SELECTION_ID : currentSprint.id);
        if (!isWorkQueueSelected) setSelectedSprintId(currentSprint.id);
        setShowCreateIssueModal(true);
      },
      className: "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-bold bg-[#0052cc] hover:bg-[#0747a6] text-white transition-colors shadow-xs cursor-pointer whitespace-nowrap" }, /*#__PURE__*/

    React.createElement(Plus, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Create")
    )
    ), /*#__PURE__*/

    isTableFullscreen && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setIsTableFullscreen(false),
      className: "h-7 w-7 flex items-center justify-center rounded-md text-[#6b778c] hover:text-[#172b4d] hover:bg-[#ebecf0] border border-[#dfe1e6] bg-white shadow-2xs transition-colors cursor-pointer",
      title: "Exit fullscreen (Esc)",
      "aria-label": "Exit fullscreen" }, /*#__PURE__*/
    React.createElement(Minimize2, { className: "w-3.5 h-3.5" })
    ), /*#__PURE__*/

    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        const next = !rowMenuOpen;
        closeAllRowUi();
        if (next) setMoreMenuSprintId(currentSprint.id);
      },
      className: "p-1.5 rounded-md text-[#6b778c] hover:bg-[#ebecf0] hover:text-[#172b4d] transition-colors cursor-pointer",
      title: "Iteration Actions",
      "aria-haspopup": "menu",
      "aria-expanded": rowMenuOpen }, /*#__PURE__*/

    React.createElement(MoreHorizontal, { className: "w-4 h-4" })
    ),



    assigneesOpen && /*#__PURE__*/
    React.createElement("div", { className: "absolute right-0 top-9 w-64 bg-white rounded-xl shadow-2xl border border-[#dfe1e6] p-3 z-50 animate-scale-in text-left" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between pb-2 mb-2 border-b border-[#ebecf0]" }, /*#__PURE__*/
    React.createElement("span", { className: "font-bold text-xs text-[#172b4d]" },
    currentShortTitle, " Members (", currentMembers.length, ")"
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setAssigneesPopoverSprintId(null),
      className: "text-slate-400 hover:text-slate-600 cursor-pointer",
      "aria-label": "Close members" }, /*#__PURE__*/

    React.createElement(X, { className: "w-3.5 h-3.5" })
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "max-h-48 overflow-y-auto space-y-1.5 scrollbar-thin text-xs" },
    currentMembers.map((m) => /*#__PURE__*/
    React.createElement("div", { key: m.id, className: "flex items-center gap-2 py-0.5" }, /*#__PURE__*/
    React.createElement("span", {
      className: "w-5 h-5 rounded-full text-white font-bold text-[9px] flex items-center justify-center",
      style: { backgroundColor: m.avatarColor } },

    m.name[0]
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-800" }, m.name)
    )
    )
    )
    ),


    rowMenuOpen && /*#__PURE__*/
    React.createElement("div", { className: "absolute right-0 top-9 w-52 bg-white rounded-xl shadow-xl border border-[#dfe1e6] py-1 z-50 animate-scale-in text-xs" }, /*#__PURE__*/
    React.createElement("div", { className: "px-3 py-1 text-[9px] font-bold text-[#6b778c] tracking-wider border-b border-[#ebecf0]" }, "Iteration Actions"

    ),

    showStart && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        setMoreMenuSprintId(null);
        handleStartSprint(currentSprint);
      },
      className: "w-full text-left px-3 py-2 text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 font-semibold" }, /*#__PURE__*/

    React.createElement(Play, { className: "w-3.5 h-3.5 text-emerald-600" }), /*#__PURE__*/
    React.createElement("span", null, "Start Iteration")
    ),


    showComplete && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => handleCompleteSprint(currentSprint),
      className: "w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-semibold" }, /*#__PURE__*/

    React.createElement(CheckCircle, { className: "w-3.5 h-3.5 text-emerald-600" }), /*#__PURE__*/
    React.createElement("span", null, "Complete Iteration")
    ),


    showEdit && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        setMoreMenuSprintId(null);
        openEditSprintModal(currentSprint);
      },
      className: "w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-semibold" }, /*#__PURE__*/

    React.createElement(Edit3, { className: "w-3.5 h-3.5 text-slate-500" }), /*#__PURE__*/
    React.createElement("span", null, "Edit Iteration")
    ),


    (showStart || showComplete || showEdit) && /*#__PURE__*/React.createElement("div", { className: "my-1 border-t border-[#ebecf0]" }), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => {
        setMoreMenuSprintId(null);
        openOnlySprint(currentSprint.id);
      },
      className: "w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-semibold" }, /*#__PURE__*/

    React.createElement(ChevronRight, { className: "w-3.5 h-3.5 text-slate-500" }), /*#__PURE__*/
    React.createElement("span", null, "View Work Items")
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => {
        setMoreMenuSprintId(null);
        setAssigneesPopoverSprintId(currentSprint.id);
      },
      className: "w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-semibold" }, /*#__PURE__*/

    React.createElement(Users, { className: "w-3.5 h-3.5 text-slate-500" }), /*#__PURE__*/
    React.createElement("span", null, "View all assignees")
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => {
        setMoreMenuSprintId(null);
        setShowIterationDetailsModal(true);
      },
      className: "w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-semibold" }, /*#__PURE__*/

    React.createElement(Eye, { className: "w-3.5 h-3.5 text-slate-500" }), /*#__PURE__*/
    React.createElement("span", null, "Iteration Details")
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => {
        setMoreMenuSprintId(null);
        setShowLinkedPagesModal(true);
      },
      className: "w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-semibold" }, /*#__PURE__*/

    React.createElement(FileText, { className: "w-3.5 h-3.5 text-slate-500" }), /*#__PURE__*/
    React.createElement("span", null, "Linked Pages (", linkedPages.length, ")")
    ),

    showArchive && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => handleArchiveSprint(currentSprint),
      className: "w-full text-left px-3 py-2 text-amber-700 hover:bg-amber-50 flex items-center gap-2 font-semibold" }, /*#__PURE__*/

    React.createElement(Archive, { className: "w-3.5 h-3.5 text-amber-600" }), /*#__PURE__*/
    React.createElement("span", null, "Archive Iteration")
    ),


    showDelete && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        setMoreMenuSprintId(null);
        setShowDeleteSprintConfirm(true);
      },
      className: "w-full text-left px-3 py-2 text-red-700 hover:bg-red-50 flex items-center gap-2 font-semibold" }, /*#__PURE__*/

    React.createElement(Trash2, { className: "w-3.5 h-3.5 text-red-600" }), /*#__PURE__*/
    React.createElement("span", null, "Delete Iteration")
    )

    )

    )
    )
    )
    ),

    currentOpen && /*#__PURE__*/
    React.createElement("div", { className: "px-3 py-1 flex items-center gap-1.5 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "relative flex-1 min-w-[130px] max-w-[208px]" }, /*#__PURE__*/
    React.createElement(Search, { className: "w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6b778c]" }), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: searchQuery,
      onChange: (e) => setSearchQuery(e.target.value),
      placeholder: "Search work items...",
      "aria-label": "Search work items",
      className: "w-full pl-8 pr-7 py-1 text-xs bg-white border border-[#dfe1e6] rounded-md focus:border-[#4c9aff] focus:ring-1 focus:ring-[#4c9aff] outline-none transition-all placeholder:text-[#9aa0a6]" }
    ),
    searchQuery && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setSearchQuery(''),
      className: "absolute right-2 top-1/2 -translate-y-1/2 text-[#9aa0a6] hover:text-[#42526e] cursor-pointer",
      "aria-label": "Clear work item search" }, /*#__PURE__*/

    React.createElement(X, { className: "w-3 h-3" })
    )

    ), /*#__PURE__*/

    /* My Work quick button with user selector dropdown */
    React.createElement("button", {
      type: "button",
      onClick: () => {
        if (myWorkFilterActive) {
          setMyWorkFilterActive(false);
          toast.info('Showing all work items');
        } else {
          setMyWorkFilterActive(true);
          toast.success(`Viewing work for: ${currentUser?.name || 'You'}`);
        }
      },
      className: `inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
        myWorkFilterActive
          ? 'border-[#b3d4ff] bg-[#deebff] text-[#0052cc] font-bold shadow-2xs'
          : 'border-[#dfe1e6] bg-white text-[#42526e] hover:bg-[#f4f5f7] hover:text-[#172b4d]'
      }`,
      title: myWorkFilterActive
        ? `Viewing work for ${currentUser?.name || 'You'}. Click to show all.`
        : `Filter by My Work (${currentUser?.name || 'You'})`
    },
      React.createElement(myWorkFilterActive ? UserCheck : User, { className: "w-3.5 h-3.5" }),
      React.createElement("span", null, "My Work")
    ), /*#__PURE__*/


    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setAssigneeFilterOpen(!assigneeFilterOpen),
      className: filterBtnClass(activePersonFilters.length > 0),
      "aria-haspopup": "listbox",
      "aria-expanded": assigneeFilterOpen }, /*#__PURE__*/

    React.createElement(Users, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Assignee", activePersonFilters.length > 0 ? ` (${activePersonFilters.length})` : ''), /*#__PURE__*/
    React.createElement(ChevronDown, { className: "w-3 h-3 text-[#6b778c]" })
    ),
    assigneeFilterOpen && /*#__PURE__*/
    React.createElement("div", { className: filterMenuClass, role: "listbox" }, /*#__PURE__*/
    React.createElement("div", { className: "px-3 py-1 text-[9px] font-black tracking-wider text-[#6b778c] border-b border-[#ebecf0]" }, "Assignee"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        setActivePersonFilters([]);
        setAssigneeFilterOpen(false);
      },
      className: menuItemClass(activePersonFilters.length === 0) }, /*#__PURE__*/

    React.createElement("span", null, "Anyone"),
    activePersonFilters.length === 0 && /*#__PURE__*/React.createElement(Check, { className: "w-3.5 h-3.5 text-[#0052cc]" })
    ),
    projectTeamMembers.map((member) => {
      const active = activePersonFilters.includes(member.name);
      const isPinned = pinnedMembers.includes(member.name);
      return (/*#__PURE__*/
        React.createElement("div", {
          key: member.id,
          className: `w-full text-left px-3 py-1.5 text-xs flex items-center justify-between gap-2 hover:bg-[#f4f5f7] transition-colors ${
            active ? 'font-bold text-[#0052cc]' : 'text-[#42526e]'
          }`
        },
          React.createElement("button", {
            type: "button",
            onClick: () => togglePersonFilter(member.name),
            className: "flex-1 text-left flex items-center gap-1.5 cursor-pointer truncate"
          },
            React.createElement("span", { className: "truncate" }, member.name),
            active && /*#__PURE__*/React.createElement(Check, { className: "w-3.5 h-3.5 text-[#0052cc] flex-shrink-0" })
          ),
          React.createElement("button", {
            type: "button",
            onClick: (e) => {
              e.stopPropagation();
              togglePinMember(member.name);
            },
            className: `p-1 rounded hover:bg-slate-200/70 transition-colors cursor-pointer ${
              isPinned ? 'text-[#0052cc]' : 'text-slate-300 hover:text-slate-600'
            }`,
            title: isPinned ? "Unpin from Quick Filter queue" : "Pin to Quick Filter queue"
          }, /*#__PURE__*/React.createElement(Pin, { className: `w-3 h-3 ${isPinned ? 'fill-[#0052cc]' : ''}` }))
        ));

    })
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setComponentFilterOpen(!componentFilterOpen),
      className: filterBtnClass(Boolean(componentFilter)),
      "aria-haspopup": "listbox",
      "aria-expanded": componentFilterOpen }, /*#__PURE__*/

    React.createElement(Layers, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", { className: "max-w-[110px] truncate" }, componentFilter || 'Component'), /*#__PURE__*/
    React.createElement(ChevronDown, { className: "w-3 h-3 text-[#6b778c]" })
    ),
    componentFilterOpen && /*#__PURE__*/
    React.createElement("div", { className: filterMenuClass, role: "listbox" }, /*#__PURE__*/
    React.createElement("div", { className: "px-3 py-1 text-[9px] font-black tracking-wider text-[#6b778c] border-b border-[#ebecf0]" }, "Component"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        setComponentFilter('');
        setComponentFilterOpen(false);
      },
      className: menuItemClass(!componentFilter) }, /*#__PURE__*/

    React.createElement("span", null, "All components"),
    !componentFilter && /*#__PURE__*/React.createElement(Check, { className: "w-3.5 h-3.5 text-[#0052cc]" })
    ),
    workItemFilterOptions.components.map((option) => /*#__PURE__*/
    React.createElement("button", {
      key: option,
      type: "button",
      onClick: () => {
        setComponentFilter(option);
        setComponentFilterOpen(false);
      },
      className: menuItemClass(componentFilter === option) }, /*#__PURE__*/

    React.createElement("span", { className: "truncate" }, option),
    componentFilter === option && /*#__PURE__*/React.createElement(Check, { className: "w-3.5 h-3.5 text-[#0052cc] flex-shrink-0" })
    )
    ),
    workItemFilterOptions.components.length === 0 && /*#__PURE__*/
    React.createElement("div", { className: "px-3 py-2 text-[11px] text-[#9aa0a6]" }, "No components in this iteration")

    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setStatusFilterOpen(!statusFilterOpen),
      className: filterBtnClass(Boolean(statusFilter)),
      "aria-haspopup": "listbox",
      "aria-expanded": statusFilterOpen }, /*#__PURE__*/

    React.createElement(Check, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", { className: "max-w-[110px] truncate" },
    statusFilter ?
    workItemFilterOptions.statuses.find((s) => s.value === statusFilter)?.label || statusFilter :
    'Status'
    ), /*#__PURE__*/
    React.createElement(ChevronDown, { className: "w-3 h-3 text-[#6b778c]" })
    ),
    statusFilterOpen && /*#__PURE__*/
    React.createElement("div", { className: filterMenuClass, role: "listbox" }, /*#__PURE__*/
    React.createElement("div", { className: "px-3 py-1 text-[9px] font-black tracking-wider text-[#6b778c] border-b border-[#ebecf0]" }, "Status"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        setStatusFilter('');
        setStatusFilterOpen(false);
      },
      className: menuItemClass(!statusFilter) }, /*#__PURE__*/

    React.createElement("span", null, "All statuses"),
    !statusFilter && /*#__PURE__*/React.createElement(Check, { className: "w-3.5 h-3.5 text-[#0052cc]" })
    ),
    workItemFilterOptions.statuses.map((option) => /*#__PURE__*/
    React.createElement("button", {
      key: option.value,
      type: "button",
      onClick: () => {
        setStatusFilter(option.value);
        setStatusFilterOpen(false);
      },
      className: menuItemClass(statusFilter === option.value) }, /*#__PURE__*/

    React.createElement("span", { className: "truncate" }, option.label),
    statusFilter === option.value && /*#__PURE__*/React.createElement(Check, { className: "w-3.5 h-3.5 text-[#0052cc] flex-shrink-0" })
    )
    )
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setMoreFiltersOpen(!moreFiltersOpen),
      className: filterBtnClass(onlyMyIssues || recentlyUpdatedOnly),
      "aria-haspopup": "menu",
      "aria-expanded": moreFiltersOpen }, /*#__PURE__*/

    React.createElement(Filter, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "More Filters"),
    (onlyMyIssues || recentlyUpdatedOnly) && /*#__PURE__*/
    React.createElement("span", { className: "w-1.5 h-1.5 rounded-full bg-[#0052cc]", "aria-hidden": true }), /*#__PURE__*/

    React.createElement(ChevronDown, { className: "w-3 h-3 text-[#6b778c]" })
    ),
    moreFiltersOpen && /*#__PURE__*/
    React.createElement("div", { className: "absolute right-0 top-full mt-1 w-56 bg-white rounded-lg border border-[#dfe1e6] shadow-lg py-1.5 z-50 animate-scale-in" }, /*#__PURE__*/
    React.createElement("div", { className: "px-3 py-1 text-[9px] font-black tracking-wider text-[#6b778c] border-b border-[#ebecf0]" }, "Quick Filters"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setOnlyMyIssues(!onlyMyIssues),
      className: `w-full text-left px-3 py-1.5 text-xs flex items-center justify-between gap-2 hover:bg-[#f4f5f7] transition-colors cursor-pointer ${
      onlyMyIssues ? 'font-bold text-[#0052cc]' : 'text-[#42526e]'}` }, /*#__PURE__*/


    React.createElement("span", null, "Only My Work Items"),
    onlyMyIssues && /*#__PURE__*/React.createElement(Check, { className: "w-3.5 h-3.5 text-[#0052cc]" })
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setRecentlyUpdatedOnly(!recentlyUpdatedOnly),
      className: `w-full text-left px-3 py-1.5 text-xs flex items-center justify-between gap-2 hover:bg-[#f4f5f7] transition-colors cursor-pointer ${
      recentlyUpdatedOnly ? 'font-bold text-[#0052cc]' : 'text-[#42526e]'}` }, /*#__PURE__*/


    React.createElement("span", null, "Recently Updated"),
    recentlyUpdatedOnly && /*#__PURE__*/React.createElement(Check, { className: "w-3.5 h-3.5 text-[#0052cc]" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "my-1 border-t border-[#ebecf0]" }), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        clearAllFilters();
        setMoreFiltersOpen(false);
      },
      className: "w-full text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 flex items-center gap-1.5 font-bold transition-colors cursor-pointer" }, /*#__PURE__*/

    React.createElement(X, { className: "w-3 h-3" }), "Clear filters"

    )
    )

    ),

    React.createElement("button", {
      type: "button",
      onClick: toggleShowQuickFilterBar,
      className: `inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
        showQuickFilterBar || activePersonFilters.length > 0
          ? 'border-[#b3d4ff] bg-[#deebff] text-[#0052cc]'
          : 'border-[#dfe1e6] bg-white text-[#42526e] hover:bg-[#f4f5f7] hover:text-[#172b4d]'
      }`,
      title: showQuickFilterBar ? "Hide Quick Filter bar" : "Show Quick Filter bar" }, /*#__PURE__*/
    React.createElement(Pin, { className: "w-3 h-3" }),
    React.createElement("span", null, "Quick Filter", pinnedMembers.length > 0 ? ` (${pinnedMembers.length})` : '')
    ),

    React.createElement("button", {
      type: "button",
      onClick: clearAllFilters,
      className: `inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
        Boolean(searchQuery.trim() || componentFilter || statusFilter || piFilter || onlyMyIssues || myWorkFilterActive || recentlyUpdatedOnly || activePersonFilters.length > 0)
          ? 'border-rose-300 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-700 shadow-2xs font-bold'
          : 'border-[#dfe1e6] bg-white text-[#6b778c] hover:bg-[#f4f5f7] hover:text-[#172b4d]'
      }`,
      title: "Reset all filters" }, /*#__PURE__*/
    React.createElement(RotateCcw, { className: "w-3 h-3" }),
    React.createElement("span", null, "Reset")
    ),

    isWorkQueueSelected && /*#__PURE__*/
    React.createElement("div", { className: "ml-auto flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] text-[#6b778c] tabular-nums whitespace-nowrap" },
    filteredIssues.length, " of ", currentIssues.length, " work items"
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        setIssueTargetSprintId(isWorkQueueSelected ? WORK_QUEUE_SELECTION_ID : currentSprint.id);
        if (!isWorkQueueSelected) setSelectedSprintId(currentSprint.id);
        setShowCreateIssueModal(true);
      },
      className: "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-bold bg-[#0052cc] hover:bg-[#0747a6] text-white transition-colors shadow-xs cursor-pointer whitespace-nowrap" }, /*#__PURE__*/

    React.createElement(Plus, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Create")
    )
    )

    ),

    /* Quick Filter Queue Bar (pinned member pills, reorder, queue stepper, hide) */
    currentOpen && showQuickFilterBar && /*#__PURE__*/
    React.createElement("div", {
      className: "px-3 py-1.5 bg-[#f8fafc] border-t border-[#dfe1e6] flex items-center justify-between gap-2 flex-wrap transition-all animate-fade-in"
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
          const isSelected = activePersonFilters.includes(name);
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
              onClick: () => togglePersonFilter(name),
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
      ),

      // Right controls: Clear filter
      activePersonFilters.length > 0 && React.createElement("div", { className: "flex items-center gap-1.5 flex-shrink-0" },
        React.createElement("button", {
          type: "button",
          onClick: () => setActivePersonFilters([]),
          className: "text-[11px] font-semibold text-[#0052cc] hover:underline px-1.5 py-0.5 rounded hover:bg-[#deebff]/50 transition-colors cursor-pointer",
          title: "Clear active member filter"
        }, "Show all")
      )
    )

    ),








    currentOpen ? /*#__PURE__*/
    React.createElement("div", {
      className: isTableFullscreen
        ? "bg-white rounded-lg border border-[#dfe1e6] shadow-md flex-1 min-h-0 flex flex-col overflow-hidden"
        : "bg-white rounded-lg border border-[#dfe1e6] shadow-xs"
    }, /*#__PURE__*/





    React.createElement("div", {
      className: isTableFullscreen ? "overflow-auto flex-1 min-h-0" : "overflow-x-auto"
    }, /*#__PURE__*/
    React.createElement("table", { className: "w-full table-fixed text-xs" }, /*#__PURE__*/
    React.createElement("colgroup", null, /*#__PURE__*/
    React.createElement("col", { className: "w-[28px]" }), /*#__PURE__*/
    React.createElement("col", { className: "w-[40px]" }), /*#__PURE__*/
    React.createElement("col", { className: "w-[112px]" }), /*#__PURE__*/
    React.createElement("col", null), /*#__PURE__*/
    React.createElement("col", { className: "w-[86px]" }), /*#__PURE__*/
    React.createElement("col", { className: "w-[78px]" }), /*#__PURE__*/
    React.createElement("col", { className: "w-[105px]" }), /*#__PURE__*/
    React.createElement("col", { className: "w-[36px]" })
    ), /*#__PURE__*/
    React.createElement("thead", {
      className: isTableFullscreen ? "sticky top-0 bg-[#fafbfc] z-10 shadow-2xs" : undefined
    }, /*#__PURE__*/
    React.createElement("tr", { className: "bg-[#fafbfc] border-b border-[#dfe1e6] text-[10px] tracking-wider text-[#6b778c]" }, /*#__PURE__*/
    React.createElement("th", { className: "px-3 py-1.5 text-left font-bold" }, /*#__PURE__*/
    React.createElement("input", {
      type: "checkbox",
      "aria-label": "Select all work items",
      checked:
      filteredIssues.length > 0 && filteredIssues.every((issue) => selectedIssueIds.includes(issue.id)),

      onChange: (e) => {
        const visibleIds = filteredIssues.map((issue) => issue.id);
        setSelectedIssueIds((prev) =>
        e.target.checked ?
        Array.from(new Set([...prev, ...visibleIds])) :
        prev.filter((id) => !visibleIds.includes(id))
        );
      },
      className: "rounded border-[#dfe1e6] text-[#0052cc] focus:ring-[#0052cc] cursor-pointer" }
    )
    ), /*#__PURE__*/
    React.createElement("th", { className: "px-2 py-1.5 text-left font-bold", title: "Type" }, /*#__PURE__*/
    React.createElement("span", { className: "sr-only" }, "Type")
    ), /*#__PURE__*/
    React.createElement("th", { className: "px-2 py-1.5 text-left font-bold" }, "Key"), /*#__PURE__*/
    React.createElement("th", { className: "px-2 py-1.5 text-left font-bold" }, "Summary"), /*#__PURE__*/
    React.createElement("th", { className: "px-1.5 py-1.5 text-left font-bold" }, "Status"), /*#__PURE__*/
    React.createElement("th", { className: "px-1.5 py-1.5 text-left font-bold" }, "Component"), /*#__PURE__*/
    React.createElement("th", { className: "px-1.5 py-1.5 text-left font-bold w-[105px]", title: "Assignee" }, "Assignee"

    ), /*#__PURE__*/
    React.createElement("th", { className: "px-1 py-1.5 text-center font-bold w-[36px]" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setIsTableFullscreen((prev) => !prev),
      className: "p-0.5 rounded text-[#6b778c] hover:text-[#172b4d] hover:bg-[#ebecf0] transition-colors cursor-pointer inline-flex items-center justify-center",
      title: isTableFullscreen ? "Exit fullscreen (Esc)" : "Expand to fullscreen",
      "aria-label": isTableFullscreen ? "Exit fullscreen" : "Expand to fullscreen" }, /*#__PURE__*/
    React.createElement(isTableFullscreen ? Minimize2 : Maximize2, { className: "w-3 h-3" })
    )
    )
    )
    ), /*#__PURE__*/
    React.createElement("tbody", null,
    filteredIssues.length === 0 ? /*#__PURE__*/
    React.createElement("tr", null, /*#__PURE__*/
    React.createElement("td", { colSpan: 8, className: "px-4 py-8 text-center" }, /*#__PURE__*/
    React.createElement(Search, { className: "w-7 h-7 mx-auto text-[#c5c8ce] mb-2" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs font-semibold text-[#5f6368]" }, "No work items match your filters"), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-[#9aa0a6] mt-0.5" }, "Try changing the search or clearing a filter."

    )
    )
    ) :

    filteredIssues.map((issue) => {
      const isDone = issue.status === 'DONE';
      const isSelected = selectedIssueIds.includes(issue.id);

      return (/*#__PURE__*/
        React.createElement("tr", {
          key: issue.id,
          "data-work-item-row": issue.id,
          draggable: true,
          onDragStart: (e) =>
          handleDndDragStart(
            e,
            issue,
            isWorkQueueSelected ? null : currentSprint.id
          ),

          onDragEnd: handleDndDragEnd,
          onClick: (e) =>
          handleOpenTask(
            issue,
            e.ctrlKey || e.metaKey,
            isWorkQueueSelected ? null : currentSprint.id
          ),

          className: `border-b border-[#f1f2f4] transition-colors cursor-grab active:cursor-grabbing ${
          dndSource?.issue.id === issue.id ? 'opacity-40' : ''} ${
          isSelected ? 'bg-[#deebff]/40' : 'bg-white hover:bg-[#f7f9fc]'}` }, /*#__PURE__*/

        React.createElement("td", {
          className: `px-2 py-1 align-middle border-l-[3px] ${typeAccent[String(issue.type).toUpperCase().replace(/_/g, '-')] || 'border-l-[#94a3b8]'}`,
          onClick: (e) => e.stopPropagation() }, /*#__PURE__*/

        React.createElement("input", {
          type: "checkbox",
          checked: isSelected,
          onChange: (e) => {
            setSelectedIssueIds((prev) =>
            prev.includes(issue.id) ?
            prev.filter((id) => id !== issue.id) :
            [...prev, issue.id]
            );
          },
          "aria-label": `Select ${issue.key || issue.title}`,
          className: "rounded border-[#dfe1e6] text-[#0052cc] focus:ring-[#0052cc] cursor-pointer" }
        )
        ), /*#__PURE__*/

        React.createElement("td", { className: "px-1 py-1 align-middle", title: issue.type }, /*#__PURE__*/
        React.createElement(WorkItemIcon, { typeLabel: issue.type })
        ), /*#__PURE__*/

        React.createElement("td", { className: "px-1.5 py-1 align-middle", onClick: (e) => e.stopPropagation() }, /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: (e) => {
            e.stopPropagation();
            handleOpenTask(
              issue,
              e.ctrlKey || e.metaKey,
              isWorkQueueSelected ? null : currentSprint.id
            );
          },
          className: `font-semibold tracking-tight text-[#0052cc] hover:underline cursor-pointer text-left truncate max-w-full ${
          isDone ? 'line-through' : ''}`,

          title: `Priority: ${issue.priority}` },

        issue.key
        )
        ), /*#__PURE__*/

        React.createElement("td", {
          className: "px-2 py-1 align-middle overflow-hidden",
          onClick: (e) => e.stopPropagation() }, /*#__PURE__*/

        React.createElement("button", {
          type: "button",
          onClick: (e) => {
            e.stopPropagation();
            handleOpenTask(
              issue,
              e.ctrlKey || e.metaKey,
              isWorkQueueSelected ? null : currentSprint.id
            );
          },
          className: `w-full text-left truncate font-semibold text-[#172b4d] hover:text-[#0052cc] transition-colors cursor-pointer leading-tight ${
          isDone ? 'text-[#42526e] line-through' : ''}`,

          title: `Click to open work item: ${issue.title}` },

        issue.title
        ), /*#__PURE__*/
        React.createElement("div", { className: "text-[10px] text-[#6b778c] truncate leading-tight mt-0.5 flex items-center gap-1.5 flex-wrap" },
          React.createElement("span", null, typeLabelShort[String(issue.type).toUpperCase().replace(/_/g, '-')] || issue.type),
          issue.storyPoints ? React.createElement("span", null, ` · ${issue.storyPoints} pt`) : null,
          (issue.attachments && issue.attachments.length > 0) && React.createElement("button", {
            type: "button",
            onClick: (e) => {
              e.stopPropagation();
              const first = issue.attachments[0];
              const item = typeof first === 'string' ? { fileName: 'attachment.png', url: first, dataUrl: first } : first;
              setPreviewScreenshot(item);
            },
            className: "inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-[#0052cc] border border-blue-200 hover:bg-blue-100 text-[10px] font-semibold cursor-pointer transition-colors shadow-2xs",
            title: `Click to view ${issue.attachments.length} attached image(s)`
          },
            React.createElement(ImageIcon, { className: "w-3 h-3 text-[#0052cc]" }),
            `${issue.attachments.length} image${issue.attachments.length > 1 ? 's' : ''}`
          )
        )
        ), /*#__PURE__*/

        React.createElement("td", { className: "px-1.5 py-1 align-middle" },
        (() => {
          const isCancelledRow =
          issue.status === 'CANCELLED' ||
          issue.status === 'DONE' && issue.resolution === 'CANCELLED';
          const tone = isCancelledRow ?
          'bg-[#f1f5f9] text-[#475569] border-[#e2e8f0]' :
          issue.status === 'DONE' ?
          'bg-[#d1fae5] text-[#047857] border-[#a7f3d0]' :
          issue.status === 'IN_PROGRESS' || issue.status === 'IN_REVIEW' ?
          'bg-[#ccfbf1] text-[#0f766e] border-[#99f6e4]' :
          issue.status === 'BLOCKED' ?
          'bg-[#fee2e2] text-[#b91c1c] border-[#fecaca]' :
          'bg-[#f1f5f9] text-[#475569] border-[#e2e8f0]';
          const label = isCancelledRow ?
          'Cancelled' :
          issue.status === 'DONE' ?
          'Done' :
          issue.status === 'IN_PROGRESS' ?
          'In Progress' :
          issue.status === 'IN_REVIEW' ?
          'In Review' :
          issue.status === 'BLOCKED' ?
          'Blocked' :
          issue.status === 'TODO' ?
          'To Do' :
          issue.status;
          return (/*#__PURE__*/
            React.createElement("span", {
              className: `inline-flex items-center whitespace-nowrap px-1.5 py-0.5 rounded text-[10px] font-bold border ${tone}` },

            label
            ));

        })()
        ), /*#__PURE__*/

        React.createElement("td", { className: "px-1.5 py-1 align-middle" },
        issue.epicName && /*#__PURE__*/
        React.createElement("span", {
          className: `block px-1.5 py-0.5 rounded text-[10px] font-bold truncate border ${issue.epicColor || 'bg-[#f4f5f7] text-[#42526e] border-[#dfe1e6]'}`,
          title: issue.epicName },

        issue.epicName
        )

        ), /*#__PURE__*/

        React.createElement("td", {
          className: "px-1.5 py-1 align-middle w-[105px]",
          onClick: (e) => e.stopPropagation()
        }, /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          "data-assignee-trigger": "",
          onClick: (e) => {
            e.stopPropagation();
            if (activeAssigneeDropdown && activeAssigneeDropdown.issueId === issue.id) {
              setActiveAssigneeDropdown(null);
              return;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            setActiveAssigneeDropdown({
              issueId: issue.id,
              issue,
              x: Math.max(8, Math.min(rect.left, window.innerWidth - 190)),
              y: rect.bottom + 4
            });
          },
          className: "group/assignee inline-flex items-center gap-1.5 px-1.5 py-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer max-w-full text-left",
          title: `Assignee: ${issue.assigneeName}. Click to change.`
        },
          issue.avatarUrl ? /*#__PURE__*/
          React.createElement("img", {
            src: issue.avatarUrl,
            alt: issue.assigneeName,
            className: "w-5 h-5 rounded-full object-cover ring-1 ring-slate-200 shrink-0"
          }) : /*#__PURE__*/
          React.createElement("div", {
            className: "w-5 h-5 rounded-full text-white text-[9px] font-bold flex items-center justify-center ring-1 ring-slate-200 shrink-0",
            style: { backgroundColor: issue.assigneeAvatarColor || '#3b82f6' }
          }, issue.assigneeInitial || 'U'),

          React.createElement("span", {
            className: "text-[11px] font-semibold text-slate-700 truncate group-hover/assignee:text-[#0052cc] max-w-[55px]"
          }, (issue.assigneeName || 'Unassigned').split(' ')[0]),

          React.createElement(ChevronDown, {
            className: "w-3 h-3 text-slate-400 group-hover/assignee:text-slate-600 shrink-0"
          })
        ),

        activeAssigneeDropdown && activeAssigneeDropdown.issueId === issue.id && /*#__PURE__*/
        React.createElement("div", {
          "data-assignee-dropdown": "",
          role: "menu",
          className: "fixed z-50 w-44 bg-white rounded-xl shadow-2xl border border-slate-200 py-1.5 animate-scale-in max-h-56 overflow-y-auto",
          style: { left: activeAssigneeDropdown.x, top: activeAssigneeDropdown.y },
          onClick: (e) => e.stopPropagation()
        },
          React.createElement("button", {
            type: "button",
            role: "menuitem",
            onClick: () => handleQuickAssign(issue, null),
            className: `w-full flex items-center gap-2 px-2.5 py-1.5 text-left text-xs hover:bg-slate-50 transition-colors cursor-pointer ${
              issue.assigneeName === 'Unassigned' ? 'bg-blue-50 font-bold text-[#0052cc]' : 'text-slate-700'
            }`
          },
            React.createElement("div", { className: "w-5 h-5 rounded-full bg-slate-200 text-slate-600 text-[9px] font-bold flex items-center justify-center shrink-0" }, "U"),
            React.createElement("span", { className: "italic text-slate-500 flex-1 truncate" }, "Unassigned"),
            issue.assigneeName === 'Unassigned' && React.createElement(Check, { className: "w-3.5 h-3.5 text-[#0052cc] shrink-0 font-bold" })
          ),
          users.filter((u) => !isSystemAdminUser(u)).map((u) => {
            const isAssigned = (issue.assigneeName || '').toLowerCase() === (u.name || '').toLowerCase();
            return React.createElement("button", {
              key: u.id,
              type: "button",
              role: "menuitem",
              onClick: () => handleQuickAssign(issue, u),
              className: `w-full flex items-center gap-2 px-2.5 py-1.5 text-left text-xs hover:bg-slate-50 transition-colors cursor-pointer ${
                isAssigned ? 'bg-blue-50 font-bold text-[#0052cc]' : 'text-slate-700'
              }`
            },
              React.createElement(Avatar, { name: u.name, color: u.avatarColor, size: "xs" }),
              React.createElement("span", { className: "flex-1 truncate font-medium text-slate-800" }, u.name),
              isAssigned && React.createElement(Check, { className: "w-3.5 h-3.5 text-[#0052cc] shrink-0 font-bold" })
            );
          })
        )
        ), /*#__PURE__*/

        React.createElement("td", { className: "px-1 py-1 align-middle text-center w-[36px]", onClick: (e) => e.stopPropagation() }, /*#__PURE__*/
        React.createElement("span", { className: "relative inline-flex", "data-row-menu": "" }, /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: (e) =>
          toggleRowActionMenu(
            e,
            issue,
            isWorkQueueSelected ? null : currentSprint.id
          ),

          className: "p-1 rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer",
          title: "Row actions",
          "aria-label": `Actions for ${issue.key || issue.title}`,
          "aria-haspopup": "menu",
          "aria-expanded": !!rowActionMenu && rowActionMenu.issue.id === issue.id }, /*#__PURE__*/

        React.createElement(MoreHorizontal, { className: "w-4 h-4" })
        ),
        rowActionMenu && rowActionMenu.issue.id === issue.id && /*#__PURE__*/
        React.createElement("div", {
          "data-row-menu": "",
          role: "menu",
          className: "fixed z-50 w-44 bg-white rounded-xl shadow-2xl border border-slate-200 py-1.5 animate-scale-in",
          style: { left: rowActionMenu.x, top: rowActionMenu.y },
          onClick: (e) => e.stopPropagation() }, /*#__PURE__*/

        React.createElement("button", {
          type: "button",
          role: "menuitem",
          onClick: rowActionOpen,
          className: "w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" }, /*#__PURE__*/

        React.createElement(ExternalLink, { className: "w-3.5 h-3.5 text-slate-400" }), "Open"

        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          role: "menuitem",
          onClick: rowActionMove,
          className: "w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2" }, /*#__PURE__*/

        React.createElement(FolderInput, { className: "w-3.5 h-3.5 text-slate-400" }), "Move Work Item"

        ),

        (rowActionMenu.issue.status !== 'DONE' && rowActionMenu.issue.status !== 'COMPLETED') && /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          role: "menuitem",
          onClick: rowActionPassToNextSprint,
          className: "w-full text-left px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 flex items-center gap-2" }, /*#__PURE__*/
        React.createElement(ArrowRight, { className: "w-3.5 h-3.5 text-indigo-600" }), "Pass to Next Sprint"
        ),

        canDeleteWorkItem(currentUser?.role) && /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          role: "menuitem",
          onClick: rowActionDelete,
          className: "w-full text-left px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 border-t border-slate-100 cursor-pointer" }, /*#__PURE__*/
        React.createElement(Trash2, { className: "w-3.5 h-3.5 text-rose-500" }), "Delete Work Item"
        )
        )

        )
        )
        ));

    })

    )
    )
    ),


    selectedIssueIds.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "px-3 py-1.5 border-t border-[#ebecf0] bg-[#fafbfc] rounded-b-lg flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("span", { className: "tabular-nums whitespace-nowrap text-[11px] text-[#0052cc] font-semibold" },
    selectedIssueIds.length, " selected"
    ),
    canDeleteWorkItem(currentUser?.role) && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setBulkDeleteConfirmOpen(true),
      className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
    }, /*#__PURE__*/
    React.createElement(Trash2, { className: "w-3.5 h-3.5 text-rose-500" }),
    `Delete Selected (${selectedIssueIds.length})`
    )
    )

    ) : /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => isWorkQueueSelected ? showWorkQueueItems() : openOnlySprint(currentSprint.id),
      className: "w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-[#dfe1e6] bg-white shadow-xs text-xs font-bold text-[#0052cc] hover:bg-[#f7faff] hover:border-[#b3d4ff] transition-colors cursor-pointer" }, /*#__PURE__*/

    React.createElement(ChevronDown, { className: "w-4 h-4" }), /*#__PURE__*/
    React.createElement("span", null, "Show work items (", currentIssues.length, ")")
    )

    )
    ),




    (moreMenuSprintId ||
    statusDropdownSprintId ||
    assigneesPopoverSprintId ||
    boardDropdownOpen ||
    createDropdownOpen ||
    assigneeFilterOpen ||
    componentFilterOpen ||
    statusFilterOpen ||
    piFilterOpen ||
    moreFiltersOpen ||
    iterFilterOpen ||
    addPinDropdownOpen) && /*#__PURE__*/
    React.createElement("div", {
      className: "fixed inset-0 z-40",
      onClick: () => {
        setMoreMenuSprintId(null);
        setStatusDropdownSprintId(null);
        setAssigneesPopoverSprintId(null);
        setBoardDropdownOpen(false);
        setCreateDropdownOpen(false);
        setAddPinDropdownOpen(false);
        closeWorkItemMenus();
      } }
    ), /*#__PURE__*/








    React.createElement(MoveTaskModal, {
      isOpen: !!movingTask,
      task: movingTask,
      onClose: () => setMovingTask(null) }
    ),


    showLinkedPagesModal && /*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-scale-in" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between pb-3 border-b border-slate-200" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(FileText, { className: "w-5 h-5 text-[#0052cc]" }), /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-[#172b4d]" }, "Linked Documentation Pages")
    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setShowLinkedPagesModal(false),
      className: "p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )
    ), /*#__PURE__*/

    React.createElement("p", { className: "text-xs text-slate-600" }, "Documentation, runbooks, and PRD specifications linked to ", /*#__PURE__*/
    React.createElement("strong", null, project?.name, " (", sprintDisplayTitle.split(' ')[0], ")"), "."
    ), /*#__PURE__*/

    React.createElement("div", { className: "space-y-2 max-h-60 overflow-y-auto pr-1" },
    linkedPages.map((page) => /*#__PURE__*/
    React.createElement("div", {
      key: page.id,
      className: "p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white hover:border-[#0052cc] transition-all flex items-center justify-between gap-3" }, /*#__PURE__*/

    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("a", {
      href: page.url,
      target: "_blank",
      rel: "noreferrer",
      className: "text-xs font-bold text-[#0052cc] hover:underline flex items-center gap-1.5" }, /*#__PURE__*/

    React.createElement("span", null, page.title), /*#__PURE__*/
    React.createElement(ExternalLink, { className: "w-3 h-3 text-[#0052cc]" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500 mt-0.5" }, "Space: ",
    page.space, " • Updated ", page.updatedAt
    )
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("form", { onSubmit: handleAddLinkedPage, className: "pt-2 border-t border-slate-200 space-y-2" }, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-slate-800" }, "Add Linked Document"), /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-2" }, /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: newPageTitle,
      onChange: (e) => setNewPageTitle(e.target.value),
      placeholder: "e.g. Architecture Signoff Runbook",
      className: "px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-[#0052cc]",
      required: true }
    ), /*#__PURE__*/
    React.createElement("input", {
      type: "url",
      value: newPageUrl,
      onChange: (e) => setNewPageUrl(e.target.value),
      placeholder: "https://confluence.internal/...",
      className: "px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-[#0052cc]" }
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex justify-end gap-2 pt-1" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setShowLinkedPagesModal(false),
      className: "px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100" },
    "Close"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "submit",
      className: "px-3 py-1.5 rounded-lg text-xs font-bold bg-[#0052cc] text-white hover:bg-[#0747a6]" },
    "+ Link Document"

    )
    )
    )
    )
    ), /*#__PURE__*/



    React.createElement(CreateIterationModal, {
      projectId: projectId,
      isOpen: showCreateSprintModal,
      initialPiId: createIterationPiId,
      onClose: () => setShowCreateSprintModal(false),
      onCreated: (created) => {
        const firstCreated = Array.isArray(created) ? created[0] : created;
        if (!firstCreated?.id) return;
        setSelectedSprintId(firstCreated.id);
        // Accordion: fold every iteration the page already knew about, then
        // open the newly created one so it is the visible work-item panel.
        setExpandedSprintIds((prev) => {
          const next = {};
          Object.keys(prev).forEach((id) => {
            next[id] = false;
          });
          if (defaultSprint?.id) next[defaultSprint.id] = false;
          next[firstCreated.id] = true;
          return next;
        });
      } }
    ), /*#__PURE__*/


    React.createElement(CreatePIModal, {
      projectId: projectId,
      isOpen: showCreatePIModal,
      onClose: () => setShowCreatePIModal(false) }
    ),


    showEditSprintModal && /*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-scale-in text-xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between pb-3 border-b border-slate-200" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Edit3, { className: "w-5 h-5 text-[#0052cc]" }), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-[#172b4d]" }, "Edit Iteration"), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-slate-500" }, "Update ", getSprintIdentifier(currentSprint), " for ", project?.name)
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setShowEditSprintModal(false),
      className: "p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )
    ), /*#__PURE__*/

    React.createElement("form", { onSubmit: handleEditSprintSubmit, className: "space-y-3.5" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block font-bold text-slate-700 mb-1" }, "Iteration Name"), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: editSprintName,
      onChange: (e) => setEditSprintName(e.target.value),
      className: "w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#0052cc]",
      required: true }
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-2 gap-3" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block font-bold text-slate-700 mb-1" }, "Start Date"), /*#__PURE__*/
    React.createElement("input", {
      type: "date",
      value: editSprintStartDate,
      onChange: (e) => setEditSprintStartDate(e.target.value),
      className: "w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#0052cc]",
      required: true }
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block font-bold text-slate-700 mb-1" }, "End Date"), /*#__PURE__*/
    React.createElement("input", {
      type: "date",
      value: editSprintEndDate,
      onChange: (e) => setEditSprintEndDate(e.target.value),
      className: "w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#0052cc]",
      required: true }
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block font-bold text-slate-700 mb-1" }, "Iteration Goal / Deliverables"), /*#__PURE__*/
    React.createElement("textarea", {
      value: editSprintGoal,
      onChange: (e) => setEditSprintGoal(e.target.value),
      placeholder: "What is the objective or commitment of this iteration cadence?",
      className: "w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#0052cc]",
      rows: 2 }
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex justify-end gap-2 pt-3 border-t border-slate-200" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setShowEditSprintModal(false),
      className: "px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer" },
    "Cancel"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "submit",
      className: "px-4 py-2 rounded-lg bg-[#0052cc] text-white hover:bg-[#0747a6] font-bold cursor-pointer" },
    "Save Changes"

    )
    )
    )
    )
    ),



    showIterationDetailsModal && /*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-scale-in text-xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between pb-3 border-b border-slate-200" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Eye, { className: "w-5 h-5 text-[#0052cc]" }), /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-[#172b4d]" }, "Iteration Details")
    ), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setShowIterationDetailsModal(false),
      className: "p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "space-y-0.5" },
    (() => {
      const parentPi = (pis || []).find((p) => p.id === currentSprint?.piId || (currentSprint?.iterationNumber && p.number === Number(currentSprint.iterationNumber.split('.')[0])));
      const teamLeader = users.find((u) => u.id === currentSprint.teamLeaderId);
      const createdBy = users.find((u) => u.id === currentSprint.createdById);
      const memberNames = (currentSprint.memberIds || []).
      map((id) => users.find((u) => u.id === id)?.name).
      filter((n) => Boolean(n));

      const fields = [
      { label: 'Parent PI', value: parentPi ? `PI ${parentPi.number}${parentPi.title ? ` · ${parentPi.title}` : ''}` : 'Unassigned' },
      ...(parentPi ? [
        { label: 'PI Status', value: parentPi.status || null },
        { label: 'PI Duration', value: (parentPi.startDate && parentPi.endDate) ? `${formatDay(parentPi.startDate)} → ${formatDay(parentPi.endDate)}` : null },
        { label: 'PI Goal', value: parentPi.goal || null }
      ] : []),
      { label: 'Iteration Name', value: getSprintIdentifier(currentSprint) || null },
      { label: 'Iteration Number', value: currentSprint.iterationNumber || null },
      { label: 'Iteration Status', value: currentSprint.status || null },
      { label: 'Start Date', value: currentSprint.startDate || null },
      { label: 'End Date', value: currentSprint.endDate || null },
      { label: 'Iteration Goal', value: currentSprint.goal || null },
      { label: 'Team Leader', value: teamLeader?.name || null },
      { label: 'Team Members', value: memberNames.length > 0 ? memberNames.join(', ') : null },
      { label: 'Created By', value: createdBy?.name || null },
      {
        label: 'Created Date',
        value: currentSprint.createdAt ?
        new Date(currentSprint.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) :
        null
      }];


      return fields.map((f) => /*#__PURE__*/
      React.createElement("div", { key: f.label, className: "flex items-start justify-between gap-3 py-1.5 border-b border-[#ebecf0] last:border-0" }, /*#__PURE__*/
      React.createElement("span", { className: "text-slate-500 font-medium flex-shrink-0" }, f.label),
      f.value ? /*#__PURE__*/
      React.createElement("span", { className: "text-slate-800 font-semibold text-right break-words" }, f.value) : /*#__PURE__*/

      React.createElement("span", { className: "text-slate-400 italic text-right" }, "Not set")

      )
      );
    })()
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex justify-end gap-2 pt-3 border-t border-slate-200" }, /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setShowIterationDetailsModal(false),
      className: "px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer" },
    "Close"

    ),
    canManage && /*#__PURE__*/React.createElement("button", {
      onClick: () => {
        setShowIterationDetailsModal(false);
        openEditSprintModal();
      },
      className: "px-4 py-2 rounded-lg bg-[#0052cc] text-white hover:bg-[#0747a6] font-bold cursor-pointer" },
    "Edit"

    )
    )
    )
    ), /*#__PURE__*/



    React.createElement(ConfirmDialog, {
      isOpen: showDeleteSprintConfirm,
      onClose: () => setShowDeleteSprintConfirm(false),
      onConfirm: handleDeleteSprintConfirmed,
      title: "Delete Iteration",
      message: `Are you sure you want to delete "${getSprintIdentifier(currentSprint)}"? Its tasks will be moved back to the project work queue. This action cannot be undone.`,
      confirmLabel: "Delete Iteration",
      danger: true }
    ), /*#__PURE__*/

    React.createElement(ConfirmDialog, {
      isOpen: !!taskToDelete,
      onClose: () => setTaskToDelete(null),
      onConfirm: handleConfirmDeleteTask,
      title: `Delete ${taskToDelete?.type ? String(taskToDelete.type).toLowerCase() : 'Work Item'}`,
      message: taskToDelete ? `Are you sure you want to delete "${taskToDelete.key || ''} ${taskToDelete.title}"? This action cannot be undone.` : '',
      confirmLabel: "Delete",
      danger: true }
    ), /*#__PURE__*/

    React.createElement(ConfirmDialog, {
      isOpen: bulkDeleteConfirmOpen,
      onClose: () => setBulkDeleteConfirmOpen(false),
      onConfirm: handleConfirmBulkDelete,
      title: "Delete Selected Work Items",
      message: `Are you sure you want to delete ${selectedIssueIds.length} selected work items? This action cannot be undone.`,
      confirmLabel: `Delete (${selectedIssueIds.length})`,
      danger: true }
    ), /*#__PURE__*/


    React.createElement(ConfirmDialog, {
      isOpen: !!startConflict,
      onClose: () => setStartConflict(null),
      onConfirm: handleStartSprintConfirmed,
      title: "Start Iteration",
      message:
      startConflict ?
      `Another iteration is already active. Complete it before starting this one? "${getSprintIdentifier(startConflict.active)}" will be completed and "${getSprintIdentifier(startConflict.target)}" will start.` :
      '',

      confirmLabel: "Complete & Start" }
    ),



    completingSprint && /*#__PURE__*/
    React.createElement(SprintCompletionModal, {
      sprint: completingSprint,
      isOpen: true,
      onClose: () => setCompletingSprint(null),
      onComplete: () => {
        // Find next planned sprint to automatically focus on the new iteration!
        const nextSprint = projectSprints.find(
          (s) => s.id !== completingSprint.id && s.status === 'PLANNED'
        ) || projectSprints.find((s) => s.id !== completingSprint.id && s.status === 'ACTIVE');

        if (nextSprint) {
          setSelectedSprintId(nextSprint.id);
          setExpandedSprintIds({ [nextSprint.id]: true });
          if (nextSprint.iterationNumber) {
            setSearchParams((prev) => {
              const p = new URLSearchParams(prev);
              p.set('iteration', nextSprint.iterationNumber);
              return p;
            }, { replace: true });
          }
          toast.success(`Completed ${completingSprint.name}. Switched to new iteration ${nextSprint.iterationNumber || nextSprint.name}!`);
        } else {
          setExpandedSprintIds({ [completingSprint.id]: true });
        }
      } }
    ),



    showCreateIssueModal && (() => {
      const isEpic = newIssueType === 'EPIC';
      const isStory = newIssueType === 'STORY';
      const isTask = newIssueType === 'TASK';
      const isSubTask = newIssueType === 'SUB-TASK';
      const isBug = newIssueType === 'BUG';
      const inputClass = "w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#0052cc]";
      const labelClass = "block font-bold text-slate-700 mb-1";

      const renderModulesField = () => React.createElement("div", null,
        React.createElement("label", { className: labelClass }, "Modules"),
        React.createElement("input", {
          type: "text",
          value: newIssueComponent,
          onChange: (e) => setNewIssueComponent(e.target.value),
          placeholder: "e.g. Core Platform, Checkout",
          className: inputClass
        })
      );

      const renderLabelsField = () => React.createElement("div", null,
        React.createElement("label", { className: labelClass }, "Labels / Tags"),
        React.createElement("input", {
          type: "text",
          value: newIssueLabels,
          onChange: (e) => setNewIssueLabels(e.target.value),
          placeholder: "e.g. frontend, checkout (comma separated)",
          className: inputClass
        })
      );

      const renderSprintField = () => React.createElement("div", null,
        React.createElement("label", { className: labelClass }, "Sprint / Iteration"),
        React.createElement("select", {
          value: newIssueSprintId,
          onChange: (e) => setNewIssueSprintId(e.target.value),
          className: inputClass
        },
          React.createElement("option", { value: WORK_QUEUE_SELECTION_ID }, "Work Queue (Backlog)"),
          projectSprints.map((s) => React.createElement("option", { key: s.id, value: s.id },
            `${formatSprintTitle(s).split(' [')[0]} (${s.status})`
          ))
        )
      );

      const renderStatusField = () => React.createElement("div", null,
        React.createElement("label", { className: labelClass }, "Status"),
        React.createElement("select", {
          value: newIssueStatus,
          onChange: (e) => setNewIssueStatus(e.target.value),
          className: inputClass
        },
          React.createElement("option", { value: "TODO" }, "To Do"),
          React.createElement("option", { value: "IN_PROGRESS" }, "In Progress"),
          React.createElement("option", { value: "IN_REVIEW" }, "In Review"),
          React.createElement("option", { value: "TESTING" }, "QA / Testing"),
          React.createElement("option", { value: "BLOCKED" }, "Blocked"),
          React.createElement("option", { value: "DONE" }, "Done")
        )
      );

      const renderResolutionField = () => React.createElement("div", null,
        React.createElement("label", { className: labelClass }, "Resolution"),
        React.createElement("select", {
          value: newIssueResolution,
          onChange: (e) => setNewIssueResolution(e.target.value),
          className: inputClass
        },
          React.createElement("option", { value: "" }, "Unresolved"),
          React.createElement("option", { value: "DONE" }, "Done"),
          React.createElement("option", { value: "FIXED" }, "Fixed"),
          React.createElement("option", { value: "WONT_DO" }, "Won't Do"),
          React.createElement("option", { value: "DUPLICATE" }, "Duplicate"),
          React.createElement("option", { value: "CANNOT_REPRODUCE" }, "Cannot Reproduce"),
          React.createElement("option", { value: "CANCELLED" }, "Cancelled")
        )
      );

      const renderDueDateField = () => React.createElement("div", null,
        React.createElement("label", { className: labelClass }, "Due Date"),
        React.createElement("input", {
          type: "date",
          value: newIssueDueDate,
          onChange: (e) => setNewIssueDueDate(e.target.value),
          className: inputClass
        })
      );

      const renderHoursFields = () => React.createElement("div", { className: "grid grid-cols-2 gap-3" },
        React.createElement("div", null,
          React.createElement("label", { className: labelClass }, "Estimated Hours"),
          React.createElement("input", {
            type: "number",
            min: "0",
            step: "0.5",
            value: newIssueEstimatedHours,
            onChange: (e) => setNewIssueEstimatedHours(e.target.value),
            placeholder: "e.g. 4, 8",
            className: inputClass
          })
        ),
        React.createElement("div", null,
          React.createElement("label", { className: labelClass }, "Logged Hours"),
          React.createElement("input", {
            type: "number",
            min: "0",
            step: "0.5",
            value: newIssueLoggedHours,
            onChange: (e) => setNewIssueLoggedHours(e.target.value),
            placeholder: "e.g. 0, 2.5",
            className: inputClass
          })
        )
      );

      const addAcChecklistItem = () => {
        const text = newIssueAcChecklistInput.trim();
        if (!text) return;
        setNewIssueAcChecklist((prev) => [...prev, { id: `ac-${Date.now()}-${prev.length}`, text, completed: false }]);
        setNewIssueAcChecklistInput('');
      };

      return React.createElement("div", {
        className: "fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in",
        onPaste: handleBugScreenshotPaste
      },
      React.createElement("div", { className: "bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-scale-in max-h-[90vh] overflow-y-auto" },
      React.createElement("div", { className: "flex items-center justify-between pb-3 border-b border-slate-200" },
        React.createElement("div", { className: "flex items-center gap-2" },
          React.createElement(Plus, { className: "w-5 h-5 text-[#0052cc]" }),
          React.createElement("h3", { className: "text-base font-bold text-[#172b4d]" },
            `Create Work Item in ${issueTargetSprintId === WORK_QUEUE_SELECTION_ID ? 'the Work Queue' : `${projectKey} Iteration`}`
          )
        ),
        React.createElement("button", {
          type: "button",
          onClick: () => {
            resetCreateIssueForm();
            setShowCreateIssueModal(false);
          },
          className: "p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
        },
          React.createElement(X, { className: "w-4 h-4" })
        )
      ),

      React.createElement("form", { onSubmit: handleCreateIssue, className: "space-y-3.5 text-xs" },
        // Item Type Selector
        React.createElement("div", null,
          React.createElement("label", { className: labelClass }, "Item Type"),
          React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-5 gap-2" },
            [
              { id: 'EPIC', label: 'Epic', sub: 'Feature Group' },
              { id: 'STORY', label: 'Story', sub: 'User Story + AC' },
              { id: 'TASK', label: 'Task', sub: 'Dev / QA Task' },
              { id: 'SUB-TASK', label: 'Sub-task', sub: 'Child Work Item' },
              { id: 'BUG', label: 'Bug', sub: 'Defect / Fix' }
            ].map((t) =>
              React.createElement("button", {
                key: t.id,
                type: "button",
                onClick: () => {
                  setNewIssueType(t.id);
                  if (t.id === 'BUG') setNewIssuePriority('HIGH');
                },
                className: `px-2.5 py-2 rounded-lg border text-left cursor-pointer transition-all ${
                  newIssueType === t.id
                    ? 'border-[#0052cc] bg-[#deebff]/40 text-[#0052cc] font-bold shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 font-medium'
                }`
              },
                React.createElement("div", { className: "flex items-center gap-1.5" },
                  React.createElement("span", {
                    className: `w-2 h-2 rounded-full inline-block flex-shrink-0 ${
                      newIssueType === t.id ? 'bg-[#0052cc]' : 'bg-slate-300'
                    }`
                  }),
                  React.createElement("div", { className: "text-xs font-semibold truncate" }, t.label)
                ),
                React.createElement("div", { className: "text-[10px] text-slate-400 font-normal mt-0.5 truncate" }, t.sub)
              )
            )
          )
        ),

        // Summary (Required)
        React.createElement("div", null,
          React.createElement("label", { className: labelClass },
            isEpic ? "Epic Name / Summary *" : "Summary *"
          ),
          React.createElement("input", {
            type: "text",
            value: newIssueSummary,
            onChange: (e) => setNewIssueSummary(e.target.value),
            placeholder: isEpic
              ? "e.g. Checkout & Payments Modernization"
              : isStory
              ? "e.g. As a customer, I want to checkout with multiple shipping addresses"
              : isTask
              ? "e.g. Implement webhook retry logic for payment gateway"
              : isSubTask
              ? "e.g. Add unit tests for webhook retry handler"
              : "e.g. Checkout button unresponsive on mobile Safari when coupon applied",
            className: inputClass,
            required: true
          })
        ),

        // Description
        React.createElement("div", { className: "space-y-1.5" },
          React.createElement("label", { className: labelClass }, "Description"),
          React.createElement("textarea", {
            rows: 2,
            value: newIssueDescription,
            onChange: (e) => setNewIssueDescription(e.target.value),
            onPaste: (e) => {
              const items = Array.from(e.clipboardData?.items || []);
              const imgItems = items.filter((it) => it.type && it.type.startsWith('image/'));
              if (imgItems.length === 0) return;
              e.preventDefault();
              imgItems.forEach((it) => {
                const file = it.getAsFile();
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result !== 'string') return;
                  setNewIssueDescriptionImages((prev) => [
                    ...prev,
                    {
                      id: `desc-img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                      fileName: file.name || 'pasted-screenshot.png',
                      dataUrl: reader.result
                    }
                  ]);
                  toast.success('Screenshot pasted into Description');
                };
                reader.readAsDataURL(file);
              });
            },
            placeholder: "Add technical context or requirements (Ctrl+V to paste screenshots)...",
            className: `${inputClass} resize-y`
          }),
          newIssueDescriptionImages.length > 0 && React.createElement("div", { className: "flex flex-wrap gap-2 pt-1" },
            newIssueDescriptionImages.map((img) =>
              React.createElement("div", { key: img.id, className: "relative w-20 h-14 rounded-lg overflow-hidden border border-teal-200 bg-white shadow-2xs" },
                React.createElement("img", { src: img.dataUrl, alt: img.fileName, className: "w-full h-full object-cover" }),
                React.createElement("button", {
                  type: "button",
                  onClick: () => setNewIssueDescriptionImages((prev) => prev.filter((i) => i.id !== img.id)),
                  className: "absolute top-0.5 right-0.5 p-0.5 rounded-full bg-black/70 text-white hover:bg-red-600 cursor-pointer",
                  title: "Remove screenshot"
                }, React.createElement(X, { className: "w-2.5 h-2.5" }))
              )
            )
          )
        ),

        // Story Acceptance Criteria (Given/When/Then + Checklist)
        isStory && React.createElement("div", { className: "p-3 bg-slate-50/70 border border-slate-200 rounded-xl space-y-2.5" },
          React.createElement("label", { className: "block font-bold text-slate-700" }, "Acceptance Criteria (Given/When/Then + Checklist)"),
          React.createElement("textarea", {
            rows: 3,
            value: newIssueAcceptanceCriteria,
            onChange: (e) => setNewIssueAcceptanceCriteria(e.target.value),
            placeholder: "Given [context]...\nWhen [action takes place]...\nThen [expected outcome]...",
            className: `${inputClass} resize-y font-mono`
          }),
          React.createElement("div", { className: "space-y-1.5" },
            React.createElement("div", { className: "flex gap-2" },
              React.createElement("input", {
                type: "text",
                value: newIssueAcChecklistInput,
                onChange: (e) => setNewIssueAcChecklistInput(e.target.value),
                onKeyDown: (e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addAcChecklistItem();
                  }
                },
                placeholder: "Add checklist item...",
                className: inputClass
              }),
              React.createElement("button", {
                type: "button",
                onClick: addAcChecklistItem,
                className: "px-3 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold shrink-0 cursor-pointer"
              }, "+ Add")
            ),
            newIssueAcChecklist.length > 0 && React.createElement("div", { className: "space-y-1 pt-1" },
              newIssueAcChecklist.map((item) =>
                React.createElement("div", { key: item.id, className: "flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200" },
                  React.createElement("label", { className: "flex items-center gap-2 flex-1 min-w-0 cursor-pointer" },
                    React.createElement("input", {
                      type: "checkbox",
                      checked: item.completed,
                      onChange: () => setNewIssueAcChecklist((prev) => prev.map((c) => c.id === item.id ? { ...c, completed: !c.completed } : c))
                    }),
                    React.createElement("span", { className: `truncate ${item.completed ? 'line-through text-slate-400' : 'text-slate-700'}` }, item.text)
                  ),
                  React.createElement("button", {
                    type: "button",
                    onClick: () => setNewIssueAcChecklist((prev) => prev.filter((c) => c.id !== item.id)),
                    className: "text-slate-400 hover:text-rose-600 cursor-pointer"
                  }, React.createElement(X, { className: "w-3.5 h-3.5" }))
                )
              )
            )
          )
        ),

        // Sub-task Required Parent Story / Task
        isSubTask && React.createElement("div", null,
          React.createElement("label", { className: labelClass }, "Parent Story / Task *"),
          React.createElement("select", {
            value: newIssueParentStory,
            onChange: (e) => setNewIssueParentStory(e.target.value),
            required: true,
            className: inputClass
          },
            React.createElement("option", { value: "" }, "Select Parent Story or Task..."),
            availableParentStoriesAndTasks.map((parent) =>
              React.createElement("option", { key: parent.id || parent.key, value: parent.id || parent.key },
                `${parent.key ? `[${parent.key}] ` : ''}${parent.title} (${parent.type})`
              )
            )
          )
        ),

        // Assignee & Reporter (Auto)
        React.createElement("div", { className: "grid grid-cols-2 gap-3" },
          React.createElement("div", null,
            React.createElement("label", { className: labelClass }, isEpic ? "Assignee (Epic Owner)" : "Assignee"),
            React.createElement("select", {
              value: newIssueAssignee,
              onChange: (e) => setNewIssueAssignee(e.target.value),
              className: inputClass
            },
              React.createElement("option", { value: "" }, "Unassigned"),
              projectTeamMembers.map((user) =>
                React.createElement("option", { key: user.id, value: user.name }, user.name)
              )
            )
          ),
          React.createElement("div", null,
            React.createElement("label", { className: labelClass }, "Reporter (Auto)"),
            React.createElement("input", {
              type: "text",
              value: currentUser?.name || 'System User',
              readOnly: true,
              disabled: true,
              className: "w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed"
            })
          )
        ),

        // Priority (+ Status for Epic/Sub-task, + Parent Epic for Story, + Parent/Linked Story for Task, + Severity for Bug)
        React.createElement("div", { className: "grid grid-cols-2 gap-3" },
          React.createElement("div", null,
            React.createElement("label", { className: labelClass }, "Priority"),
            React.createElement("select", {
              value: newIssuePriority,
              onChange: (e) => setNewIssuePriority(e.target.value),
              className: inputClass
            },
              React.createElement("option", { value: "LOW" }, "Low"),
              React.createElement("option", { value: "MEDIUM" }, "Medium"),
              React.createElement("option", { value: "HIGH" }, "High"),
              React.createElement("option", { value: "CRITICAL" }, "Critical")
            )
          ),
          (isEpic || isSubTask) && renderStatusField(),
          isStory && React.createElement("div", null,
            React.createElement("label", { className: labelClass }, "Parent Epic"),
            React.createElement("select", {
              value: newIssueParentEpic,
              onChange: (e) => setNewIssueParentEpic(e.target.value),
              className: inputClass
            },
              React.createElement("option", { value: "" }, "None / Standalone"),
              availableEpics.map((epic) =>
                React.createElement("option", { key: epic.id, value: epic.id }, epic.title)
              )
            )
          ),
          isTask && React.createElement("div", null,
            React.createElement("label", { className: labelClass }, "Parent / Linked Story"),
            React.createElement("select", {
              value: newIssueParentStory,
              onChange: (e) => setNewIssueParentStory(e.target.value),
              className: inputClass
            },
              React.createElement("option", { value: "" }, "None / Standalone"),
              availableStories.map((st) =>
                React.createElement("option", { key: st.id || st.key, value: st.id || st.key },
                  `${st.key ? `[${st.key}] ` : ''}${st.title}`
                )
              )
            )
          ),
          isBug && React.createElement("div", null,
            React.createElement("label", { className: labelClass }, "Severity (S1–S4)"),
            React.createElement("select", {
              value: newIssueSeverity,
              onChange: (e) => setNewIssueSeverity(e.target.value),
              className: inputClass
            },
              React.createElement("option", { value: "S1 - Critical" }, "S1 - Critical"),
              React.createElement("option", { value: "S2 - Major" }, "S2 - Major"),
              React.createElement("option", { value: "S3 - Moderate" }, "S3 - Moderate"),
              React.createElement("option", { value: "S4 - Low" }, "S4 - Low")
            )
          )
        ),

        // EPIC: Start Date & Due Date, Modules, Labels / Tags
        isEpic && React.createElement("div", { className: "space-y-3" },
          React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            React.createElement("div", null,
              React.createElement("label", { className: labelClass }, "Start Date"),
              React.createElement("input", {
                type: "date",
                value: newIssueTargetStartDate,
                onChange: (e) => setNewIssueTargetStartDate(e.target.value),
                className: inputClass
              })
            ),
            renderDueDateField()
          ),
          React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            renderModulesField(),
            renderLabelsField()
          )
        ),

        // STORY: Sprint/Iteration, Story Points, Modules, Due Date, Status & Resolution, Labels/Tags
        isStory && React.createElement("div", { className: "space-y-3" },
          React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            renderSprintField(),
            React.createElement("div", null,
              React.createElement("label", { className: labelClass }, "Story Points"),
              React.createElement("input", {
                type: "number",
                min: "1",
                max: "100",
                value: newIssuePoints,
                onChange: (e) => setNewIssuePoints(Number(e.target.value)),
                className: inputClass
              })
            )
          ),
          React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            renderModulesField(),
            renderDueDateField()
          ),
          React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            renderStatusField(),
            renderResolutionField()
          ),
          renderLabelsField()
        ),

        // TASK: Sprint/Iteration, Estimated & Logged Hours, Modules, Due Date, Status & Resolution, Labels/Tags
        isTask && React.createElement("div", { className: "space-y-3" },
          React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            renderSprintField(),
            renderModulesField()
          ),
          renderHoursFields(),
          React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            renderDueDateField(),
            renderLabelsField()
          ),
          React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            renderStatusField(),
            renderResolutionField()
          )
        ),

        // SUB-TASK: Estimated Hours & Logged Hours, Due Date
        isSubTask && React.createElement("div", { className: "space-y-3" },
          renderHoursFields(),
          renderDueDateField()
        ),

        // BUG: Environment, Reproducible, RCA, Functionality Issue, Steps to Reproduce, Expected/Actual, Sprint, Modules, Status & Resolution, Labels
        isBug && React.createElement("div", { className: "space-y-3" },
          React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            React.createElement("div", null,
              React.createElement("label", { className: labelClass }, "Environment"),
              React.createElement("select", {
                value: newIssueEnvironment,
                onChange: (e) => setNewIssueEnvironment(e.target.value),
                className: inputClass
              },
                React.createElement("option", { value: "DEV" }, "DEV"),
                React.createElement("option", { value: "PRE-PROD" }, "PRE-PROD"),
                React.createElement("option", { value: "PROD" }, "PROD")
              )
            ),
            React.createElement("div", null,
              React.createElement("label", { className: labelClass }, "Reproducible"),
              React.createElement("select", {
                value: newIssueReproducible,
                onChange: (e) => setNewIssueReproducible(e.target.value),
                className: inputClass
              },
                React.createElement("option", { value: "Yes" }, "Yes"),
                React.createElement("option", { value: "No" }, "No"),
                React.createElement("option", { value: "Intermittent" }, "Intermittent")
              )
            )
          ),
          React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            React.createElement("div", null,
              React.createElement("label", { className: labelClass }, "Root Cause (RCA)"),
              React.createElement("input", {
                type: "text",
                value: newIssueRootCause,
                onChange: (e) => setNewIssueRootCause(e.target.value),
                placeholder: "e.g. Null pointer on empty cart",
                className: inputClass
              })
            ),
            React.createElement("div", null,
              React.createElement("label", { className: labelClass }, "Functionality Issue"),
              React.createElement("input", {
                type: "text",
                value: newIssueFunctionalityIssue,
                onChange: (e) => setNewIssueFunctionalityIssue(e.target.value),
                placeholder: "e.g. Checkout submission fails",
                className: inputClass
              })
            )
          ),
          React.createElement("div", null,
            React.createElement("label", { className: labelClass }, "Steps to Reproduce"),
            React.createElement("textarea", {
              rows: 3,
              value: newIssueStepsToReproduce,
              onChange: (e) => setNewIssueStepsToReproduce(e.target.value),
              placeholder: "1. Go to...\n2. Click on...\n3. Observe error...",
              className: `${inputClass} resize-y font-mono`
            })
          ),
          React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            React.createElement("div", null,
              React.createElement("label", { className: labelClass }, "Expected Result"),
              React.createElement("textarea", {
                rows: 2,
                value: newIssueExpectedResult,
                onChange: (e) => setNewIssueExpectedResult(e.target.value),
                placeholder: "What should happen...",
                className: `${inputClass} resize-y`
              })
            ),
            React.createElement("div", null,
              React.createElement("label", { className: labelClass }, "Actual Result"),
              React.createElement("textarea", {
                rows: 2,
                value: newIssueActualResult,
                onChange: (e) => setNewIssueActualResult(e.target.value),
                placeholder: "What actually happened...",
                className: `${inputClass} resize-y`
              })
            )
          ),
          React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            renderSprintField(),
            renderModulesField()
          ),
          React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            renderStatusField(),
            renderResolutionField()
          ),
          renderLabelsField(),
          React.createElement("div", { className: "space-y-2 pt-1" },
            React.createElement("div", { className: "flex items-center justify-between" },
              React.createElement("label", { className: "block font-bold text-slate-700 flex items-center gap-1.5" },
                React.createElement(ImageIcon, { className: "w-4 h-4 text-[#0052cc]" }),
                "Screenshots (Upload / Paste)"
              ),
              newIssueScreenshots.length > 0 && React.createElement("span", { className: "text-[10px] text-slate-500 font-medium" },
                `${newIssueScreenshots.length} attached`
              )
            ),
            React.createElement("div", {
              tabIndex: 0,
              onDragOver: (e) => { e.preventDefault(); setIsDraggingOverDropzone(true); },
              onDragLeave: (e) => { e.preventDefault(); setIsDraggingOverDropzone(false); },
              onDrop: (e) => {
                e.preventDefault();
                setIsDraggingOverDropzone(false);
                if (e.dataTransfer && e.dataTransfer.files) processBugScreenshotFiles(e.dataTransfer.files);
              },
              onClick: () => screenshotInputRef.current && screenshotInputRef.current.click(),
              className: `border border-dashed rounded-lg py-2.5 px-3 text-center cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-[#0052cc]/30 ${
                isDraggingOverDropzone
                  ? 'border-[#0052cc] bg-[#deebff]/40 shadow-inner'
                  : 'border-slate-300 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-400'
              }`
            },
              React.createElement("input", {
                type: "file",
                ref: screenshotInputRef,
                accept: "image/*",
                multiple: true,
                className: "hidden",
                onChange: (e) => {
                  if (e.target.files) processBugScreenshotFiles(e.target.files);
                }
              }),
              React.createElement("div", { className: "flex items-center justify-center gap-2 pointer-events-none text-xs text-slate-600" },
                React.createElement(Upload, { className: "w-3.5 h-3.5 text-[#0052cc] shrink-0" }),
                React.createElement("span", { className: "font-medium" }, "Click to upload, drag & drop, or paste (Ctrl+V) screenshot")
              )
            ),
            newIssueScreenshots.length > 0 && React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1" },
              newIssueScreenshots.map((item, idx) =>
                React.createElement("div", {
                  key: item.id || idx,
                  className: "group border border-slate-200 rounded-xl p-2 bg-white shadow-xs flex items-center gap-2.5 overflow-hidden hover:border-[#0052cc] transition-colors"
                },
                  React.createElement("img", {
                    src: item.url || item.dataUrl,
                    alt: item.fileName,
                    className: "w-10 h-10 object-cover rounded-lg border border-slate-200 shrink-0 cursor-pointer bg-slate-50",
                    onClick: () => setPreviewScreenshot(item)
                  }),
                  React.createElement("div", { className: "min-w-0 flex-1" },
                    React.createElement("p", { className: "text-[11px] font-semibold text-slate-700 truncate", title: item.fileName }, item.fileName),
                    React.createElement("p", { className: "text-[10px] text-slate-400" }, item.fileSize ? `${(item.fileSize / 1024).toFixed(0)} KB` : 'Image')
                  ),
                  React.createElement("div", { className: "flex items-center gap-1 shrink-0" },
                    React.createElement("button", {
                      type: "button",
                      title: "Preview",
                      onClick: () => setPreviewScreenshot(item),
                      className: "p-1.5 rounded-lg text-slate-400 hover:text-[#0052cc] hover:bg-slate-100 cursor-pointer transition-colors"
                    }, React.createElement(Eye, { className: "w-3.5 h-3.5" })),
                    React.createElement("button", {
                      type: "button",
                      title: "Delete image",
                      onClick: () => {
                        setNewIssueScreenshots((prev) => prev.filter((s) => s.id !== item.id));
                        toast.info('Screenshot removed');
                      },
                      className: "p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                    }, React.createElement(Trash2, { className: "w-3.5 h-3.5" }))
                  )
                )
              )
            )
          )
        ),

        React.createElement("div", { className: "flex justify-end gap-2 pt-3 border-t border-slate-200" },
          React.createElement("button", {
            type: "button",
            onClick: () => {
              resetCreateIssueForm();
              setShowCreateIssueModal(false);
            },
            className: "px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
          }, "Cancel"),
          React.createElement("button", {
            type: "submit",
            className: "px-4 py-2 rounded-lg bg-[#0052cc] text-white hover:bg-[#0747a6] font-bold cursor-pointer transition-colors shadow-xs"
          }, "Create Work Item")
        )
      )
      )
      );
    })(),


    previewScreenshot && /*#__PURE__*/
    React.createElement("div", {
      className: "fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-[70] animate-fade-in",
      onClick: () => setPreviewScreenshot(null)
    },
      React.createElement("div", {
        className: "bg-white rounded-2xl max-w-3xl w-full p-4 shadow-2xl space-y-3 animate-scale-in max-h-[90vh] flex flex-col",
        onClick: (e) => e.stopPropagation()
      },
        React.createElement("div", { className: "flex items-center justify-between pb-2 border-b border-slate-200" },
          React.createElement("div", { className: "flex items-center gap-2 truncate pr-2" },
            React.createElement(ImageIcon, { className: "w-4 h-4 text-[#0052cc] shrink-0" }),
            React.createElement("span", { className: "font-bold text-sm text-slate-800 truncate" }, previewScreenshot.fileName),
            React.createElement("span", { className: "text-xs text-slate-400 shrink-0" },
              previewScreenshot.fileSize ? `(${(previewScreenshot.fileSize / 1024).toFixed(0)} KB)` : ''
            )
          ),
          React.createElement("button", {
            type: "button",
            onClick: () => setPreviewScreenshot(null),
            className: "p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          },
            React.createElement(X, { className: "w-4 h-4" })
          )
        ),
        React.createElement("div", { className: "flex-1 overflow-auto flex items-center justify-center bg-slate-900/95 rounded-xl p-3 min-h-[250px]" },
          React.createElement("img", {
            src: previewScreenshot.url || previewScreenshot.dataUrl,
            alt: previewScreenshot.fileName,
            className: "max-w-full max-h-[70vh] object-contain rounded-lg shadow-lg"
          })
        )
      )
    )

    ));

};