import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ReactFlow, Background, Controls } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  ArrowLeft, GitBranch, X, History, ListChecks, AlertCircle, ArrowRight,
  ChevronDown, MessageSquare, RotateCcw, Ban, Clock, CheckSquare, Copy, Share2, FileText,
  Layers, Link2, Calendar, Pencil, UserCheck, Milestone, GitFork, ExternalLink, Check, Search,
  AlertTriangle, Puzzle, Target, Briefcase, ShieldCheck,
  Server, RotateCw, CheckCircle2, ClipboardCheck, Paperclip, UploadCloud, Pin, Download,
  Plus, Trash2, Tag, SlidersHorizontal, LayoutGrid, List,
  Image as ImageIcon, Eye, Upload, MoreHorizontal } from
'lucide-react';
import { toast } from 'sonner';
import { EditTaskModal } from '../shared/tasks/EditTaskModal';
import { useAppStore, normalizeAttachment } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { Avatar } from '../../components/common/Avatar';
import { CommentContent, RichTextEditor } from '../../components/common/RichTextEditor';
import { isEmptyHtml } from '../../utils/sanitize';
import { commentTextToHtml, isBlankCommentHtml } from '../../utils/commentText';
import { getProjectUrl, matchId } from '../../utils/idUtils';
import { resolveTaskByIssueKey, resolveIssueKey } from '../../utils/issueKeyResolver';
import { issuePath } from '../../utils/issueUrl';
import { getStatusColor, getStatusLabel, isCancelledWorkItem, canDeleteWorkItem } from '../../utils/roleUtils';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import {
  INITIATIVE_WORKFLOW_CHAIN, initiativeBoardColumn,
  getAllowedInitiativeTransitions, evaluateInitiativeStatusChange,
  explainInitiativeTransition } from
'../../utils/initiativeWorkflow';
import { formatTransitionDateTime, formatDuration } from '../../utils/statusTransitions';
import { formatDate, isOverdue } from '../../utils/dateUtils';
import {
  IssueDetailsSection,
  PeoplePanel,
  DatesPanel,
  IssueLinks,
  ChildIssueList,
  CommentsThread,
  InlineAssigneePicker,
  InlineDueDatePicker,
  InlinePriorityPicker,
  InlineEpicPicker,
  InlinePiPicker,
  InlineSprintPicker } from
'../../components/issues';
import { collectChildRows } from '../../utils/workItemHierarchy';
import { collectSprintWorkItems, sortProjectSprints } from '../../utils/sprintIssues';
import {
  BOARD_COLUMNS, columnLabel, columnOfStatus,
  canTransition, needsComment, statusForColumn } from
'./sprintBoardTransitions';
import { EditorStageNode, EditorStartNode, EditorDoneNode, EditorAnyNode } from './workflow/nodes/EditorNodes';
import { EditorEdge, EDGE_COLORS } from './workflow/components/EditorEdge';
import { workflowToFlowElements, buildStandardWorkflow } from './workflow/workflowUtils';

const nodeTypes = {
  stageNode: EditorStageNode,
  startNode: EditorStartNode,
  doneNode: EditorDoneNode,
  anyNode: EditorAnyNode,
};
const edgeTypes = {
  editorEdge: EditorEdge,
  smoothstep: EditorEdge,
};

// The Activity section's tabs: the combined feed, each source on its own, the
// activity history as a table, and the dedicated status-transition records.


const ACTIVITY_TABS = [
  ['all', 'All'],
  ['comments', 'Comments'],
  ['worklog', 'Work Logs'],
  ['activitylog', 'Activity Log'],
  ['transitions', 'Status Changes']
];


// Status badge text, exactly as the board columns spell them (To Do / In Review ...).
const STATUS_BADGE_LABEL = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  IN_REVIEW: 'In Review',
  TESTING: 'Testing',
  BUG_FIX: 'Bug Fix',
  RETEST: 'Re-test',
  BLOCKED: 'Blocked',
  DONE: 'Done',
  CANCELLED: 'Cancelled',
  'IN TEAM BACKLOG': 'In Team Backlog',
  IMPLEMENT: 'Implement',
  FUNNEL: 'Funnel',
  BACKLOG: 'Backlog',
  ASSESSMENT: 'Assessment',
  ON_BOARD: 'On Board',
  READY_FOR_DEVELOPMENT: 'Ready for Development',
  IN_DEVELOPMENT: 'In Development',
  ON_HOLD: 'On Hold',
  DEVELOPMENT_COMPLETE: 'Development Complete',
  READY_FOR_DEPLOYMENT: 'Ready for Deployment',
  DEPLOYMENT: 'Deployment',
  VALIDATION: 'Validation',
  COMPLETED: 'Completed'
};

const formatSeverity = (sev) => {
  if (!sev) return '';
  return String(sev)
    .replace(/\bCRITICAL\b/gi, 'Critical')
    .replace(/\bMAJOR\b/gi, 'Major')
    .replace(/\bMODERATE\b/gi, 'Moderate')
    .replace(/\bLOW\b/gi, 'Low')
    .replace(/\b(s[1-4])\b/gi, (m) => m.toUpperCase());
};

const formatEnvironment = (env) => {
  if (!env) return '';
  const str = String(env).trim();
  if (/^pre[-_ ]?prod$/i.test(str)) return 'Pre-Prod';
  if (/^prod$/i.test(str)) return 'Prod';
  if (/^staging$/i.test(str)) return 'Staging';
  if (/^qa\s*\/\s*test$/i.test(str)) return 'QA / Test';
  if (/^dev$/i.test(str)) return 'Dev';
  return formatTitleCase(str);
};

const KNOWN_ACRONYMS = new Set(['SP', 'ID', 'API', 'SDK', 'DB', 'UI', 'RCA', 'QA', 'PCI-DSS', 'FM', 'PM']);

const formatTitleCase = (str) => {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/[_\s]+/g, ' ')
    .trim()
    .split(' ')
    .map((part) => {
      if (!part) return '';
      if (/^S[1-4]$/i.test(part)) return part.toUpperCase();
      const upper = part.toUpperCase();
      if (KNOWN_ACRONYMS.has(upper)) return upper;
      if (part.includes('-')) {
        return part
          .split('-')
          .map((sub) => {
            if (/^S[1-4]$/i.test(sub)) return sub.toUpperCase();
            const subUpper = sub.toUpperCase();
            if (KNOWN_ACRONYMS.has(subUpper)) return subUpper;
            return sub.charAt(0).toUpperCase() + sub.slice(1).toLowerCase();
          })
          .join('-');
      }
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    })
    .join(' ');
};

const UserHoverCard = ({ user, roleLabel, isEditorOpen, children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const timeoutRef = useRef(null);

  const handleMouseEnter = () => {
    if (isEditorOpen) return;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setIsOpen(true), 120);
  };

  const handleMouseLeave = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setIsOpen(false), 150);
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!user || user.name === 'Unassigned') {
    return children;
  }

  const roleDisplay = user.role === 'ADMIN' ? 'Administrator' :
    user.role === 'PROJECT_MANAGER' ? 'Project Manager' :
    user.role === 'TEAM_LEADER' ? 'Team Leader' :
    user.role === 'MEMBER' ? 'Team Member' : (user.role ? formatTitleCase(user.role.replace(/_/g, ' ')) : 'Team Member');

  const formattedName = formatTitleCase(user.name);

  return React.createElement("div", {
    className: "relative inline-block",
    onMouseEnter: handleMouseEnter,
    onMouseLeave: handleMouseLeave
  },
    children,
    isOpen && !isEditorOpen && React.createElement("div", {
      className: "absolute left-0 top-full mt-2 z-50 w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3.5 animate-in fade-in zoom-in-95 duration-100 pointer-events-auto text-left",
      onClick: (e) => e.stopPropagation()
    },
      React.createElement("div", { className: "flex items-start gap-3" },
        React.createElement(Avatar, { name: user.name, color: user.avatarColor, size: "md", className: "shadow-2xs ring-2 ring-slate-100 shrink-0" }),
        React.createElement("div", { className: "flex-1 min-w-0" },
          React.createElement("div", { className: "flex items-center justify-between gap-1" },
            React.createElement("h4", { className: "font-bold text-sm text-slate-800 truncate" }, formattedName),
            React.createElement("span", { className: "text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 shrink-0" },
              user.status ? formatTitleCase(user.status) : 'Active'
            )
          ),
          React.createElement("p", { className: "text-xs font-medium text-slate-500 mt-0.5" }, roleDisplay),
          roleLabel && React.createElement("span", {
            className: "inline-block mt-1 text-[10.5px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100/80"
          }, roleLabel)
        )
      ),
      React.createElement("div", { className: "mt-3 pt-2.5 border-t border-slate-100 space-y-1.5 text-xs text-slate-600" },
        user.email ? React.createElement("div", { className: "flex items-center gap-2" },
          React.createElement("span", { className: "text-slate-400 text-[11px] font-medium w-12 shrink-0" }, "Email:"),
          React.createElement("span", { className: "font-mono text-[11px] text-slate-800 truncate select-all", title: user.email }, user.email)
        ) : null,
        React.createElement("div", { className: "flex items-center gap-2" },
          React.createElement("span", { className: "text-slate-400 text-[11px] font-medium w-12 shrink-0" }, "Role:"),
          React.createElement("span", { className: "font-semibold text-[11px] text-slate-700" }, roleDisplay)
        ),
        user.department ? React.createElement("div", { className: "flex items-center gap-2" },
          React.createElement("span", { className: "text-slate-400 text-[11px] font-medium w-12 shrink-0" }, "Dept:"),
          React.createElement("span", { className: "text-[11px] text-slate-700 truncate" }, formatTitleCase(user.department))
        ) : null
      )
    )
  );
};

const isTransitionAction = (action) => action.toLowerCase().includes('status');


export const IssueDetailsPage = () => {
  const { issueKey, taskId } = useParams();
  const navigate = useNavigate();
  const { currentUser, token } = useAuthStore();
  const {
    tasks, projects, users, teams, workflows, activities, sprints, pis,
    issueStatusTransitions, updateTask, updateTaskStatus, addComment, taskDependencies,
    deleteTask, fetchTasks, fetchProjects, fetchSprints, fetchWorkflows, updateWorkflow
  } = useAppStore();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (fetchTasks) fetchTasks(token);
    if (fetchProjects) fetchProjects(token);
    if (fetchSprints) fetchSprints(token);
    if (fetchWorkflows) fetchWorkflows(token);
  }, [fetchTasks, fetchProjects, fetchSprints, fetchWorkflows, token]);

  // The issue to show always comes from the URL/navigation state - never from a
  // hardcoded key. Two entry shapes render this same canonical component:
  //   - /browse/:issueKey          -> the Jira-style issue key
  //   - /:role/tasks/:issueKey     -> the same Jira-style issue key (My Tasks,
  //     My Iteration, Iterations, Live Iteration, search, dashboards,
  //     notifications, ...) - the URL shape every listing navigates with;
  //     legacy internal-id URLs still resolve as a fallback.
  // There is exactly one issue-detail page; every route below renders this one.
  const locator = issueKey?.trim() || taskId?.trim() || '';

  const handleConfirmDelete = () => {
    if (!task) return;
    if (!canDeleteWorkItem(currentUser?.role)) {
      toast.error('Only Admin and Project Manager can delete work items');
      setShowDeleteConfirm(false);
      return;
    }
    const itemKey = task.key || task.title;
    deleteTask(task.id);
    toast.success(`Deleted ${itemKey}`);
    setShowDeleteConfirm(false);
    navigate(-1);
  };

  const [resolved, setResolved] = useState(null);
  const [notFoundFor, setNotFoundFor] = useState(null);

  // Resolution (and on-demand materialisation of a seed issue into a real task)
  // happens in an effect, never during render, so it never fights React for
  // the current render pass. It re-runs whenever the URL identifier changes, and
  // the resolved ids are tagged with the identifier they were resolved for, so a
  // previously opened issue can never be rendered under the new URL.
  // The identifier is tried as the public issue key first (the shape the app
  // navigates with: ECOMM-500), then as a legacy internal task id.
  useEffect(() => {
    if (!locator) return;
    const byKey = resolveTaskByIssueKey(locator, currentUser);
    if (byKey) {
      setResolved({ taskId: byKey.task.id, projectId: byKey.project.id, locator, via: 'key' });
      setNotFoundFor(null);
      return;
    }
    const target = tasks.find(
      (t) =>
        matchId(t.id, locator) ||
        (t.key && t.key.toUpperCase() === locator.toUpperCase()) ||
        (t.issueKey && t.issueKey.toUpperCase() === locator.toUpperCase())
    );
    const targetProject = target && projects.find((p) => p.id === target.projectId);
    if (target && targetProject) {
      setResolved({ taskId: target.id, projectId: targetProject.id, locator, via: 'id' });
      setNotFoundFor(null);
    } else {
      if (tasks.length === 0 || projects.length === 0) {
        // Store data is still loading from backend
        return;
      }
      setNotFoundFor(locator);
    }
  }, [locator, tasks, projects, sprints, currentUser]);

  const current = resolved && resolved.locator === locator ? resolved : null;
  const task = current ? tasks.find((t) => t.id === current.taskId) : undefined;
  const project = current ? projects.find((p) => p.id === current.projectId) : undefined;
  const notFound = notFoundFor === locator;

  // Canonical Jira-style URL: the address bar always carries the issue's own
  // public key (/member/tasks/ECOMM-500), so the URL segment, the key in the
  // header and any copied link agree. Legacy internal-id URLs are replaced in
  // place (replace: true, so Back keeps working), and key URLs are normalised
  // to upper case; once the URL already holds the canonical key this is a
  // no-op, so /browse/ECOMM-510 keeps rendering exactly as before.
  const location = useLocation();
  useEffect(() => {
    if (!task || !project || !current || notFound) return;
    const canonicalKey =
    current.via === 'id' ? resolveIssueKey(project, task) : locator.toUpperCase();
    if (!canonicalKey || canonicalKey === locator) return;
    const segments = location.pathname.split('/');
    segments[segments.length - 1] = canonicalKey;
    const canonical = segments.join('/');
    if (canonical !== location.pathname) navigate(canonical, { replace: true });
  }, [task, project, current, notFound, locator, location.pathname, navigate]);

  // Work Items in Epic — one canonical, dynamically derived list:
  //  1. the epic's real child hierarchy from the store (parentId chain, depth 2
  //     so Stories AND the Tasks under them show, indented), and
  //  2. not-yet-materialised board/seed issues whose Epic Link (epicName) is
  //     this epic — clicking one opens it through its own issue key, which
  //     materialises it through the same resolver the boards already use.
  // Rows therefore update automatically when an issue is created under the
  // epic, its epic/parent changes, or its status/assignee changes.
  const epicChildRows = useMemo(() => {
    if (!task || !project) return [];
    const rows = collectChildRows(tasks, task.id, 2);
    const claimedIds = new Set(rows.map((r) => r.task.id));
    const claimedKeys = new Set(rows.map((r) => resolveIssueKey(project, r.task).toUpperCase()));
    const claimedTitles = new Set(rows.map((r) => r.task.title.trim().toLowerCase()));
    const storeIds = new Set(tasks.map((t) => t.id));
    const extras = [];

    sortProjectSprints(sprints, project.id).forEach((sprint) => {
      collectSprintWorkItems({ sprintId: sprint.id, projectId: project.id }).forEach((card) => {
        if (storeIds.has(card.id)) return;
        if ((card.epicName || '').trim().toLowerCase() !== task.title.trim().toLowerCase()) return;
        const key = (card.issueKey || '').toUpperCase();
        if (claimedIds.has(card.id) || key && claimedKeys.has(key) ||
        claimedTitles.has(card.title.trim().toLowerCase())) return;
        claimedIds.add(card.id);
        if (key) claimedKeys.add(key);
        claimedTitles.add(card.title.trim().toLowerCase());
        extras.push({ task: card, depth: 1 });
      });
    });

    return [...rows, ...extras];
  }, [task, project, tasks, sprints]);

  const [showWorkflowModal, setShowWorkflowModal] = useState(false);
  const [isEditingIterationWorkflow, setIsEditingIterationWorkflow] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [editDescriptionHtml, setEditDescriptionHtml] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [activityTab, setActivityTab] = useState('transitions');
  const [mainTab, setMainTab] = useState('overview');
  const [activeCardEditor, setActiveCardEditor] = useState(null);
  const [editAssigneeSearch, setEditAssigneeSearch] = useState('');
  const [editReporterSearch, setEditReporterSearch] = useState('');
  const [editPriority, setEditPriority] = useState('MEDIUM');
  const [editStatusValue, setEditStatusValue] = useState('TODO');
  const [editResolution, setEditResolution] = useState('');
  const [editParentId, setEditParentId] = useState('');
  const [editSprintId, setEditSprintId] = useState(null);
  const [editStoryPoints, setEditStoryPoints] = useState('');
  const [editEstimatedHours, setEditEstimatedHours] = useState('');
  const [editLoggedHours, setEditLoggedHours] = useState('');
  const [editTargetStartDate, setEditTargetStartDate] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editModules, setEditModules] = useState('');
  const [editLabels, setEditLabels] = useState('');
  const [editSeverity, setEditSeverity] = useState('');
  const [editEnvironment, setEditEnvironment] = useState('');
  const [editReproducible, setEditReproducible] = useState('');
  const [editRootCause, setEditRootCause] = useState('');
  const [editFunctionalityIssue, setEditFunctionalityIssue] = useState('');
  const [editStepsToReproduce, setEditStepsToReproduce] = useState('');
  const [editExpectedResult, setEditExpectedResult] = useState('');
  const [editActualResult, setEditActualResult] = useState('');
  const [editFieldDescription, setEditFieldDescription] = useState('');
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [newCriteriaText, setNewCriteriaText] = useState('');
  const [showAddCriteria, setShowAddCriteria] = useState(false);
  const [isEditingAcText, setIsEditingAcText] = useState(false);
  const [editAcText, setEditAcText] = useState('');
  const [criteriaList, setCriteriaList] = useState([]);

  useEffect(() => {
    if (task) {
      if (Array.isArray(task.acChecklist) && task.acChecklist.length > 0) {
        setCriteriaList(task.acChecklist);
      } else if (Array.isArray(task.acceptanceCriteria) && task.acceptanceCriteria.length > 0) {
        setCriteriaList(task.acceptanceCriteria);
      } else {
        setCriteriaList([]);
      }
      setEditAcText(
        typeof task.acceptanceCriteriaText === 'string'
          ? task.acceptanceCriteriaText
          : (typeof task.acceptanceCriteria === 'string' ? task.acceptanceCriteria : '')
      );
      setIsEditingAcText(false);
    }
  }, [task?.id]);
  const [fieldViewMode, setFieldViewMode] = useState('grid');
  const [showAddCardModal, setShowAddCardModal] = useState(false);
  const [newCardTitle, setNewCardTitle] = useState('');
  const [newCardValue, setNewCardValue] = useState('');
  const [newCardCategory, setNewCardCategory] = useState('');
  const [newCardDescription, setNewCardDescription] = useState('');
  const [editCustomCardId, setEditCustomCardId] = useState(null);
  const [editCustomCardValue, setEditCustomCardValue] = useState('');
  const [showAddFieldModal, setShowAddFieldModal] = useState(false);
  const [addFieldKey, setAddFieldKey] = useState('');
  const [addFieldValue, setAddFieldValue] = useState('');

  const [previewImage, setPreviewImage] = useState(null);
  const [isDraggingOverImages, setIsDraggingOverImages] = useState(false);
  const imageInputRef = useRef(null);

  const taskAttachments = useMemo(() => {
    if (!task || !Array.isArray(task.attachments)) return [];
    return task.attachments.map(normalizeAttachment).filter(Boolean);
  }, [task?.attachments]);

  const processIssueImages = (files) => {
    if (!files || files.length === 0 || !task) return;
    const imageFiles = Array.from(files).filter((f) => f.type && f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      toast.error('Please select image files (PNG, JPG, WebP, GIF, SVG)');
      return;
    }

    let processed = 0;
    const newAttachments = [];
    imageFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target.result;
        newAttachments.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          fileName: file.name || `image_${Date.now()}.png`,
          fileSize: file.size,
          fileType: file.type || 'image/png',
          url: dataUrl,
          dataUrl: dataUrl,
          createdAt: new Date().toISOString()
        });
        processed++;
        if (processed === imageFiles.length) {
          const updated = [...taskAttachments, ...newAttachments];
          updateTask(task.id, { attachments: updated }, currentUser?.id);
          toast.success(`Attached ${newAttachments.length} image${newAttachments.length > 1 ? 's' : ''}`);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handlePasteIssueImages = (e) => {
    if (!task) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf('image') !== -1) {
        const f = items[i].getAsFile();
        if (f) imageFiles.push(f);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      processIssueImages(imageFiles);
    }
  };

  const handleDeleteImage = (attId) => {
    if (!task) return;
    const updated = taskAttachments.filter((a) => a.id !== attId);
    updateTask(task.id, { attachments: updated }, currentUser?.id);
    toast.info('Image removed');
    if (previewImage && previewImage.id === attId) {
      setPreviewImage(null);
    }
  };

  const handleDownloadImage = (att) => {
    const link = document.createElement('a');
    link.href = att.url || att.dataUrl;
    link.download = att.fileName || 'image.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleAddCustomCard = () => {
    if (!newCardTitle.trim() || !newCardValue.trim()) {
      toast.error('Please enter field name and value');
      return;
    }
    const existing = task?.customCards || [];
    const formattedTitle = formatTitleCase(newCardTitle.trim());
    const rawCategory = (newCardCategory || '').trim();
    const formattedBadge = rawCategory && rawCategory.toLowerCase() !== 'custom' ? formatTitleCase(rawCategory) : '';
    const newCard = {
      id: `card-${Date.now()}`,
      title: formattedTitle,
      value: newCardValue.trim(),
      badge: formattedBadge,
      description: newCardDescription.trim() || ''
    };
    const updates = { customCards: [...existing, newCard] };
    if (formattedTitle.toLowerCase() === 'bug severity' || formattedTitle.toLowerCase() === 'severity') {
      updates.severity = newCardValue.trim();
    }
    updateTask(task.id, updates, currentUser?.id);
    setNewCardTitle('');
    setNewCardValue('');
    setNewCardCategory('');
    setNewCardDescription('');
    setShowAddCardModal(false);
    toast.success(`Added field: ${newCard.title}`);
  };

  const handleSaveCustomCard = (cardId) => {
    const existing = task?.customCards || [];
    const targetCard = existing.find((c) => c.id === cardId);
    if (!targetCard) return;
    const newCards = existing.map((c) => (c.id === cardId ? { ...c, value: editCustomCardValue } : c));
    const updates = { customCards: newCards };
    if (targetCard.title?.toLowerCase() === 'bug severity' || targetCard.title?.toLowerCase() === 'severity') {
      updates.severity = editCustomCardValue.trim();
    }
    updateTask(task.id, updates, currentUser?.id);
    setActiveCardEditor(null);
    toast.success(`${targetCard.title} updated`);
  };

  const handleDeleteCustomCard = (cardId) => {
    const existing = task?.customCards || [];
    const targetCard = existing.find((c) => c.id === cardId);
    const updates = { customCards: existing.filter((c) => c.id !== cardId) };
    if (targetCard && (targetCard.title?.toLowerCase() === 'bug severity' || targetCard.title?.toLowerCase() === 'severity')) {
      updates.severity = null;
    }
    updateTask(task.id, updates, currentUser?.id);
    toast.success('Field removed');
  };

  const handleDeleteStandardField = (fieldKey, fieldLabel) => {
    const updates = {};
    if (fieldKey === 'sprint') {
      updates.sprintId = null;
    } else if (fieldKey === 'modules') {
      updates.component = null;
      updates.components = [];
    } else if (fieldKey === 'labels') {
      updates.tags = [];
    } else {
      updates[fieldKey] = null;
    }
    updateTask(task.id, updates, currentUser?.id);
    toast.success(`Cleared ${fieldLabel || 'field'}`);
  };

  const projectSprints = useMemo(
    () => (project ? sortProjectSprints(sprints, project.id) : []),
    [sprints, project]
  );

  const filteredAssigneeUsers = useMemo(() => {
    const q = (editAssigneeSearch || '').trim().toLowerCase();
    const candidateUsers = users.filter((u) => {
      const isSystemAdmin =
        u.role === 'ADMIN' ||
        u.role?.toUpperCase() === 'ADMIN' ||
        (u.name || '').trim().toLowerCase() === 'administrator' ||
        (u.name || '').trim().toLowerCase() === 'admin' ||
        (u.email || '').toLowerCase().startsWith('admin@');
      return !isSystemAdmin;
    });
    if (!q) return candidateUsers;
    return candidateUsers.filter(
      (u) =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
    );
  }, [users, editAssigneeSearch]);

  const filteredReporterUsers = useMemo(() => {
    const q = (editReporterSearch || '').trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
    );
  }, [users, editReporterSearch]);

  useEffect(() => {
    if (!activeCardEditor) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setActiveCardEditor(null);
    };
    const handleClickOutside = (e) => {
      const target = e.target;
      if (!target?.closest?.('[data-card-popover]')) {
        setActiveCardEditor(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [activeCardEditor]);

  const linkedCount = useMemo(() => {
    if (!task) return 0;
    return (taskDependencies || []).filter(
      (dep) => dep.taskId === task.id || dep.dependsOnTaskId === task.id
    ).length;
  }, [task, taskDependencies]);

  // Editable status control (top-right): a menu of the workflow's valid
  // transitions, plus the optional-comment dialog for the moves the board
  // also gates the same way (needsComment).
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [pendingColumn, setPendingColumn] = useState(null);
  const [transitionComment, setTransitionComment] = useState('');

  // Close the status menu on outside click or Escape (keyboard accessible).
  useEffect(() => {
    if (!showStatusMenu) return;
    const onPointerDown = (e) => {
      const target = e.target;
      if (!target?.closest?.('[data-status-menu]')) setShowStatusMenu(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowStatusMenu(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showStatusMenu]);

  useEffect(() => {
    if (!showMoreMenu) return;
    const onPointerDown = (e) => {
      if (!e.target?.closest?.('[data-more-menu]')) {
        setShowMoreMenu(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowMoreMenu(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showMoreMenu]);

  const threeParagraphDescription = useMemo(() => {
    if (!task) return '';
    if (task.descriptionHtml && /<[a-z][\s\S]*>/i.test(task.descriptionHtml)) {
      return task.descriptionHtml;
    }
    const raw = (task.description || '').trim();
    if (!raw) return '';
    if (/<[a-z][\s\S]*>/i.test(raw)) {
      return raw;
    }
    const escapeHtml = (str) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const paragraphs = raw.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    return paragraphs
      .map((p, idx) => `<p${idx < paragraphs.length - 1 ? ' class="mb-2"' : ''}>${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`)
      .join('');
  }, [task]);

  // ---- Workflow visualisation (Project Workspace workflow vs Iteration Default Workflow) ----
  const targetProjectId = project?.id || task?.projectId || 'default';
  const targetProjectName = project?.name || 'Project';
  const workflow =
    workflows.find((w) => project?.workflowId && w.id === project.workflowId && !w.id?.startsWith('wf-iter-')) ||
    workflows.find((w) => targetProjectId && w.projectId === targetProjectId && !w.id?.startsWith('wf-iter-')) ||
    buildStandardWorkflow(targetProjectId, targetProjectName, teams);

  const iterationWorkflow = useMemo(() => {
    const iterId = `wf-iter-${targetProjectId}`;
    const existing = workflows.find((w) => w.id === iterId);
    if (existing && Array.isArray(existing.stages) && existing.stages.length > 0) {
      return existing;
    }
    return {
      id: iterId,
      projectId: targetProjectId,
      name: `${targetProjectName} — Default Workflow`,
      description: 'Iteration Default Workflow',
      status: 'ACTIVE',
      stages: [
        { id: 'iter-todo', name: 'To Do', type: 'TODO', order: 0 },
        { id: 'iter-in-progress', name: 'In Progress', type: 'IN_PROGRESS', order: 1 },
        { id: 'iter-done', name: 'Done', type: 'DONE', order: 2 },
      ],
      transitions: [
        { id: 'iter-tr-1', from: 'iter-todo', to: 'iter-in-progress', label: 'Start Work' },
        { id: 'iter-tr-2', from: 'iter-in-progress', to: 'iter-done', label: 'Complete' },
      ],
      nodePositions: {},
    };
  }, [workflows, targetProjectId, targetProjectName]);

  const handleSaveIterationWorkflow = async (nextStages) => {
    const iterId = `wf-iter-${targetProjectId}`;
    const cleanedStages = (nextStages || [])
      .map((s, idx) => ({
        id: s.id || `iter-stage-${Date.now()}-${idx}`,
        name: String(s.name || '').trim() || 'Stage',
        type: String(s.type || 'IN_PROGRESS').toUpperCase(),
        order: idx,
      }))
      .filter((s) => s.name);
    if (cleanedStages.length < 2) {
      return { ok: false, error: 'At least 2 stages are required.' };
    }
    const linearTransitions = cleanedStages.slice(0, -1).map((s, idx) => ({
      id: `iter-tr-${idx + 1}`,
      from: s.id,
      to: cleanedStages[idx + 1].id,
      label: `Move to ${cleanedStages[idx + 1].name}`,
    }));
    if (!updateWorkflow) {
      return { ok: false, error: 'Workflow updater is unavailable.' };
    }
    return updateWorkflow(iterId, {
      projectId: targetProjectId,
      name: `${targetProjectName} — Default Workflow`,
      description: 'Iteration Default Workflow',
      status: 'ACTIVE',
      stages: cleanedStages,
      transitions: linearTransitions,
      nodePositions: {},
    });
  };

  const handleSelectIterationWorkflowStage = (stage) => {
    if (!task || !stage?.type) return;
    const targetStatus = String(stage.type).toUpperCase();
    const actorId = currentUser?.id || '';
    const res = updateTaskStatus(
      task.id,
      targetStatus,
      actorId,
      targetStatus === 'DONE' ? 'DONE' : undefined
    );
    if (res?.ok && targetStatus !== 'DONE') {
      updateTask(task.id, { resolution: undefined, resolvedAt: undefined }, actorId);
    }
    return res;
  };

  useEffect(() => {
    if (showWorkflowModal && fetchWorkflows && targetProjectId && targetProjectId !== 'default') {
      fetchWorkflows(token, targetProjectId);
    }
  }, [showWorkflowModal, fetchWorkflows, token, targetProjectId]);

  if (!locator) return null;

  if (notFound) {
    return (/*#__PURE__*/
      React.createElement("div", { className: "card p-8 text-center max-w-lg mx-auto mt-10" }, /*#__PURE__*/
      React.createElement(AlertCircle, { className: "w-12 h-12 text-red-400 mx-auto mb-3" }), /*#__PURE__*/
      React.createElement("h2", { className: "text-[14.4px] font-semibold text-[#343A40]" }, "Issue ", locator, " not found"), /*#__PURE__*/
      React.createElement("p", { className: "fe-meta mt-1" }, "No issue with this key exists in this organisation."), /*#__PURE__*/
      React.createElement("button", { className: "btn-secondary mt-4", onClick: () => navigate(-1) }, /*#__PURE__*/
      React.createElement(ArrowLeft, { className: "w-4 h-4" }), " Go Back"
      )
      ));

  }

  if (!task || !project) {
    return /*#__PURE__*/React.createElement("div", { className: "p-8 text-center fe-meta" }, "Loading issue…");
  }

  const currentColumn = columnOfStatus(task.status);
  const isCancelled = isCancelledWorkItem(task);

  // Initiatives run on the centralised Initiative workflow, not the board
  // column matrix.
  const isInitiative = task.type === 'INITIATIVE';

  // ---- Editable status control (top-right) ----
  // Standard items move through the board's shared BoardColumn matrix
  // (sprintBoardTransitions.ts) so the details page offers exactly the same
  // valid transitions as the Kanban board; Initiatives use the centralised
  // chain rules (the store gates them too — the UI just mirrors what is
  // legal).
  const initiativeTransitions = isInitiative ?
  getAllowedInitiativeTransitions(task.status, task.initiativePreviousStatus) :
  [];

  const applyColumnChange = (
  to,
  resolution,
  commentText = '') =>
  {
    const actorId = currentUser?.id || '';
    const res = updateTaskStatus(
      task.id,
      statusForColumn(to),
      actorId,
      to === 'DONE' ? resolution || 'DONE' : undefined
    );
    if (!res.ok) {
      toast.error(res.reason || 'That move is not allowed.');
      return;
    }
    // Leaving DONE clears any stored resolution so lists/reports never show a
    // stale Done/Cancelled resolution on an open item.
    if (to !== 'DONE') {
      updateTask(task.id, { resolution: undefined, resolvedAt: undefined }, actorId);
    }
    const body = commentText.trim();
    if (body) {
      addComment(task.id, actorId, commentTextToHtml(body), []);
    }
    toast.success(`Moved to ${columnLabel[to]}`);
  };

  const handleStatusOptionClick = (to) => {
    setShowStatusMenu(false);
    if (!canTransition(currentColumn, to)) return;
    if (needsComment(currentColumn, to)) {
      setPendingColumn(to);
      setTransitionComment('');
    } else {
      applyColumnChange(to);
    }
  };

  const confirmPendingTransition = () => {
    if (!pendingColumn) return;
    applyColumnChange(pendingColumn, undefined, transitionComment);
    setPendingColumn(null);
    setTransitionComment('');
  };

  const handleInitiativeTransition = (to) => {
    setShowStatusMenu(false);
    const res = updateTaskStatus(task.id, to, currentUser?.id || '');
    if (!res.ok) {
      toast.error(res.reason || 'That move is not allowed.');
      return;
    }
    toast.success(`Moved to ${getStatusLabel(to)}`);
  };

  const toggleCancelled = () => {
    setShowStatusMenu(false);
    const actorId = currentUser?.id || '';
    if (isCancelled) {
      const now = new Date().toISOString();
      updateTask(
        task.id,
        { status: 'DONE', resolution: 'DONE', resolvedAt: now, completedAt: now },
        actorId
      );
      toast.success('Restored to Done');
    } else {
      updateTask(
        task.id,
        { status: 'CANCELLED', resolution: undefined, resolvedAt: undefined, completedAt: undefined },
        actorId
      );
      toast.success('Marked as Cancelled');
    }
  };

  const openByTaskId = (id) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    // Navigate with the target's own Jira-style key (board/seed key when one
    // exists) so the URL, breadcrumb and issue data stay on the same issue.
    navigate(issuePath(target));
  };

  // Opens a row of "Work Items in Epic": store issues by their canonical key;
  // seed issues (not tasks yet) by their own issue key, which materialises
  // them on the detail page through resolveTaskByIssueKey.
  const openEpicChild = (id) => {
    const target = tasks.find((t) => t.id === id);
    if (target) {
      navigate(issuePath(target));
      return;
    }
    const row = epicChildRows.find((r) => r.task.id === id);
    if (row) navigate(issuePath(row.task));
  };

  // ---- Activity feed: All / Comments / Work Log / History / Activity / Grid History / Transitions ----
  const taskActivities = activities.filter((a) => a.entityId === task.id);
  const timeLogs = task.timeLogs || [];
  // Status transition records: the Task's own history plus any records
  // keyed by this issue in the shared override map, deduplicated newest first.
  const statusTransitions = (() => {
    const merged = new Map();
    (task.statusTransitions || []).forEach((t) => merged.set(t.id, t));
    (issueStatusTransitions[task.id] || []).forEach((t) => merged.set(t.id, t));
    return Array.from(merged.values()).sort((a, b) => b.changedAt.localeCompare(a.changedAt));
  })();


  const buildCommentEntry = (comment) => {
    const author = users.find((u) => u.id === comment.userId);
    return {
      id: `c-${comment.id}`,
      createdAt: comment.createdAt,
      node: /*#__PURE__*/
      React.createElement("div", { className: "flex items-start gap-3 p-3 rounded-xl bg-[#f8fafc] border border-[#e2e5ea]" }, /*#__PURE__*/
      React.createElement(Avatar, { name: author?.name || 'User', color: author?.avatarColor, size: "sm" }), /*#__PURE__*/
      React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
      React.createElement("div", { className: "flex items-center justify-between mb-1 gap-2" }, /*#__PURE__*/
      React.createElement("span", { className: "fe-control" }, author?.name || 'Unknown user'), /*#__PURE__*/
      React.createElement("span", { className: "fe-meta flex-shrink-0" },
      new Date(comment.createdAt).toLocaleString()
      )
      ), /*#__PURE__*/
      React.createElement(CommentContent, {
        html: comment.content,
        onImageClick: (src) => setPreviewImage({ url: src, fileName: 'Comment Screenshot.png' })
      })
      )
      )

    };
  };

  const buildActivityEntry = (activity) => {
    const actor = users.find((u) => u.id === activity.userId);
    return {
      id: `a-${activity.id}`,
      createdAt: activity.createdAt,
      node: /*#__PURE__*/
      React.createElement("div", { className: "flex items-center gap-3 p-2.5 rounded-xl bg-white border border-[#e2e5ea]" }, /*#__PURE__*/
      React.createElement("div", { className: "w-7 h-7 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center flex-shrink-0" },
      isTransitionAction(activity.action) ? /*#__PURE__*/React.createElement(GitBranch, { className: "w-3.5 h-3.5" }) : /*#__PURE__*/React.createElement(History, { className: "w-3.5 h-3.5" })
      ), /*#__PURE__*/
      React.createElement("div", { className: "min-w-0 flex-1" }, /*#__PURE__*/
      React.createElement("p", { className: "fe-control" }, /*#__PURE__*/
      React.createElement("span", { className: "font-medium" }, actor?.name || 'System'), " ", activity.action
      ), /*#__PURE__*/
      React.createElement("p", { className: "fe-meta" }, new Date(activity.createdAt).toLocaleString())
      )
      )

    };
  };

  const buildWorkLogEntry = (log) => {
    const author = users.find((u) => u.id === log.userId);
    return {
      id: `tl-${log.id}`,
      createdAt: log.createdAt,
      node: /*#__PURE__*/
      React.createElement("div", { className: "flex items-start gap-3 p-3 rounded-xl bg-[#f8fafc] border border-[#e2e5ea]" }, /*#__PURE__*/
      React.createElement(Avatar, { name: author?.name || 'User', color: author?.avatarColor, size: "sm" }), /*#__PURE__*/
      React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
      React.createElement("div", { className: "flex items-center justify-between mb-1 gap-2" }, /*#__PURE__*/
      React.createElement("span", { className: "fe-control" }, /*#__PURE__*/
      React.createElement("span", { className: "font-medium" }, author?.name || 'Unknown user'), " logged", ' ', /*#__PURE__*/
      React.createElement("span", { className: "font-medium" }, log.hours, "h")
      ), /*#__PURE__*/
      React.createElement("span", { className: "fe-meta flex-shrink-0" }, formatTransitionDateTime(log.createdAt))
      ),
      log.description && /*#__PURE__*/React.createElement("p", { className: "fe-meta" }, log.description)
      )
      )

    };
  };

  // When the issue entered the source status of a record: the timestamp the
  // record itself carries (`sourceEnteredAt`, written when the transition was
  // recorded), else the previous record's timestamp, else the issue's creation
  // for the first one - so every view recomputes the same value from real
  // timestamps instead of trusting a fixed string.
  const sourceEnteredAtFor = (transition) => {
    if (transition.sourceEnteredAt) return transition.sourceEnteredAt;
    const chronological = [...(task.statusTransitions || [])].sort((a, b) => a.changedAt.localeCompare(b.changedAt));
    const position = chronological.findIndex((t) => t.id === transition.id);
    return position > 0 ? chronological[position - 1].changedAt : task.createdAt;
  };

  const timeInSourceStatusFor = (transition) => {
    const startedAt = new Date(sourceEnteredAtFor(transition)).getTime();
    const changedAt = new Date(transition.changedAt).getTime();
    if (Number.isNaN(startedAt) || Number.isNaN(changedAt) || changedAt < startedAt) return transition.timeInSourceStatus;
    return formatDuration(changedAt - startedAt);
  };

  // Compact Jira-style status label: 11px text, 8px/4px padding, 18px line
  // height (~22px tall), slight rounding — existing status colors and labels,
  // no changes to the underlying status values.
  const transitionPill = (status) => /*#__PURE__*/
  React.createElement("span", {
    className: `inline-flex items-center px-2 py-0.5 rounded text-[11px] leading-[18px] font-bold tracking-wide ${getStatusColor(status)}`,
    "data-testid": "transition-status" },

  STATUS_BADGE_LABEL[status]
  );


  // Row content of a transition record — the Jira-style hierarchy:
  //   [avatar] <user> made transition - <date/time>        (line 1, ~14px)
  //            FROM → TO                                   (line 2, below)
  const renderTransitionDetails = (transition) => /*#__PURE__*/
  React.createElement("div", { className: "flex items-start gap-3 min-w-0", "data-testid": "transition-record" }, /*#__PURE__*/
  React.createElement(Avatar, {
    name: transition.userName || 'System',
    color: transition.userAvatarColor,
    size: "sm",
    imageUrl: transition.userAvatar }
  ), /*#__PURE__*/
  React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
  React.createElement("p", { className: "text-xs text-slate-800 leading-snug" }, /*#__PURE__*/
  React.createElement("span", { className: "font-semibold text-slate-900" }, transition.userName), ' ', /*#__PURE__*/
  React.createElement("span", { className: "text-slate-500" }, "moved status ·",
  ' ', /*#__PURE__*/
  React.createElement("span", { className: "tabular-nums font-mono text-[11px] text-slate-400" }, formatTransitionDateTime(transition.changedAt))
  )
  ), /*#__PURE__*/
  React.createElement("div", { className: "mt-1.5 flex items-center gap-2 flex-wrap" },
  transitionPill(transition.fromStatus), /*#__PURE__*/
  React.createElement(ArrowRight, { className: "w-3.5 h-3.5 text-slate-400 flex-shrink-0" }),
  transitionPill(transition.toStatus)
  )
  )
  );


  const feedFor = (tab) => {
    const entries =
    tab === 'all' ?
    [
    ...(task?.comments || []).map(buildCommentEntry),
    ...taskActivities.map(buildActivityEntry),
    ...timeLogs.map(buildWorkLogEntry)] :

    tab === 'comments' ?
    (task?.comments || []).map(buildCommentEntry) :
    tab === 'worklog' ?
    timeLogs.map(buildWorkLogEntry) :
    tab === 'activitylog' || tab === 'activity' ?
    taskActivities.map(buildActivityEntry) :
    [];
    return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  };

  const activityFeed = feedFor(activityTab);
  const gridRows = [...taskActivities].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const tabLabel = ACTIVITY_TABS.find(([key]) => key === activityTab)?.[1] || 'All';
  const emptyLabel =
  activityTab === 'transitions'
  // The Transitions tab renders its own compact empty state inside the
  // ~700px content column (never stretched across the Activity width).
  ? '' :
  activityTab === 'grid' ?
  gridRows.length === 0 ?
  `Nothing to show in ${tabLabel} yet.` :
  '' :
  activityFeed.length === 0 ?
  `Nothing to show in ${tabLabel} yet.` :
  '';

  // The public display key is the canonical Jira-style key of the issue the URL
  // points at: the requested key when the URL already carries a key, otherwise
  // the issue's OWN key resolved from a legacy internal-id URL (which the
  // canonicalising redirect above is replacing with this very key, so the
  // header and the address bar always agree). The internal Task id is never a
  // display key - it must never replace the issue key here, otherwise ECOMM-501
  // could render as a different, unrelated key.
  const issueKeyDisplay =
  current?.via === 'id' || !issueKey ?
  resolveIssueKey(project, task) :
  issueKey.trim().toUpperCase();

  const descriptionHtml = task ? task.descriptionHtml || task.description || '' : '';
  const assigneeUser = task ? users.find((u) => u.id === task.assigneeId) : undefined;
  const reporterUser = task ? (
    users.find((u) => u.id === (task.reporterId || task.createdById))
    || (task.reporterId === 'u-admin-01' ? users.find((u) => u.role === 'ADMIN') : undefined)
    || (currentUser && (task.reporterId === currentUser.id || task.createdById === currentUser.id) ? currentUser : undefined)
    || (project?.projectManagerId ? users.find((u) => u.id === project.projectManagerId) : undefined)
    || (task.assigneeId ? users.find((u) => u.id === task.assigneeId) : undefined)
    || users.find((u) => u.role === 'PROJECT_MANAGER' || u.role === 'ADMIN')
    || currentUser
  ) : undefined;
  const parentTask = task && task.parentId ? tasks.find((t) => t.id === task.parentId) : undefined;
  const currentSprint = task?.sprintId
    ? sprints.find((s) => s.id === task.sprintId)
    : (task?.id ? sprints.find((s) => s.taskIds && s.taskIds.includes(task.id)) : undefined);
  const completedChildCount = epicChildRows.filter((r) => r.task.status === 'DONE').length;
  const totalChildCount = epicChildRows.length;
  const progressPercent = totalChildCount > 0 ? Math.round((completedChildCount / totalChildCount) * 100) : 0;

  const handleBack = () => {
    if (window.history.state && typeof window.history.state.idx === 'number' && window.history.state.idx > 0) {
      navigate(-1);
      return;
    }
    if (currentSprint && project) {
      navigate(`${getProjectUrl(project, currentUser?.role)}/iterations`);
      return;
    }
    if (project) {
      navigate(getProjectUrl(project, currentUser?.role));
      return;
    }
    navigate('/member/tasks');
  };

  // ---- Type-specific Details fields (shared by Details grid + "+ Add Field" dropdown) ----
  const normType = String(task.type || 'TASK').toUpperCase();
  const isEpic = normType === 'EPIC';
  const isStory = normType === 'STORY';
  const isTask = normType === 'TASK';
  const isSubTask = normType === 'SUB-TASK' || normType === 'SUB_TASK' || normType === 'SUBTASK';
  const isBug = normType === 'BUG' || normType === 'BUG_FIX';

  const RESOLUTION_LABELS = {
    DONE: 'Done',
    FIXED: 'Fixed',
    WONT_DO: "Won't Do",
    DUPLICATE: 'Duplicate',
    CANNOT_REPRODUCE: 'Cannot Reproduce',
    CANCELLED: 'Cancelled'
  };

  const dashNode = React.createElement("span", { className: "text-slate-400 font-medium text-xs" }, "-");

  const openFieldEditor = (fieldKey) => {
    setActiveCardEditor(activeCardEditor === fieldKey ? null : fieldKey);
  };

  const saveFieldUpdates = (updates, successMsg) => {
    updateTask(task.id, updates, currentUser?.id);
    setActiveCardEditor(null);
    toast.success(successMsg || 'Field updated');
  };

  const popoverShell = (title, bodyNode, onSave) => React.createElement("div", {
    "data-card-popover": true,
    onClick: (e) => e.stopPropagation(),
    className: "absolute left-0 top-full mt-1.5 w-80 bg-white rounded-xl border border-slate-200 shadow-2xl z-50 p-3 flex flex-col gap-2.5 animate-in fade-in zoom-in-95 duration-100"
  },
    React.createElement("div", { className: "flex items-center justify-between border-b border-slate-100 pb-1.5" },
      React.createElement("span", { className: "text-xs font-bold text-slate-700" }, formatTitleCase(title)),
      React.createElement("button", {
        type: "button",
        onClick: () => setActiveCardEditor(null),
        className: "text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
      }, React.createElement(X, { className: "w-3.5 h-3.5" }))
    ),
    bodyNode,
    onSave && React.createElement("div", { className: "flex items-center justify-end gap-2 pt-1.5 border-t border-slate-100" },
      React.createElement("button", {
        type: "button",
        onClick: () => setActiveCardEditor(null),
        className: "px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
      }, "Cancel"),
      React.createElement("button", {
        type: "button",
        onClick: onSave,
        className: "inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-2xs cursor-pointer"
      },
        React.createElement(Check, { className: "w-3 h-3" }),
        "Save"
      )
    )
  );

  const effectiveReporter = reporterUser
    || (project?.projectManagerId ? users.find((u) => u.id === project.projectManagerId) : undefined)
    || (currentUser && currentUser.name !== 'Arun Kumar' ? currentUser : undefined)
    || users.find((u) => u.role === 'PROJECT_MANAGER' || u.role === 'ADMIN')
    || { name: currentUser?.name || 'Administrator', email: '', avatarColor: '#0d9488' };
  const effectiveAssignee = assigneeUser;

  const makeAssigneeField = (label = 'Assignee') => ({
    key: 'assignee',
    label,
    isFilled: Boolean(effectiveAssignee),
    value: effectiveAssignee
      ? React.createElement(UserHoverCard, {
          user: effectiveAssignee,
          roleLabel: isEpic ? 'Epic Owner' : 'Assigned Team Member',
          isEditorOpen: activeCardEditor === 'assignee'
        },
          React.createElement("div", { className: "flex items-center gap-2 truncate cursor-pointer" },
            React.createElement(Avatar, { name: effectiveAssignee.name, color: effectiveAssignee.avatarColor, size: "xs" }),
            React.createElement("span", { className: "font-semibold text-slate-800 text-xs truncate group-hover:text-teal-700 transition-colors" },
              formatTitleCase(effectiveAssignee.name)
            )
          )
        )
      : dashNode,
    onClick: () => {
      setEditAssigneeSearch('');
      openFieldEditor('assignee');
    },
    popover: activeCardEditor === 'assignee' && popoverShell(
      `Edit ${label}`,
      React.createElement("div", { className: "space-y-2" },
        React.createElement("div", { className: "relative" },
          React.createElement(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" }),
          React.createElement("input", {
            type: "text",
            placeholder: "Search Team Member...",
            value: editAssigneeSearch,
            onChange: (e) => setEditAssigneeSearch(e.target.value),
            className: "w-full pl-8 pr-3 py-1 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
          })
        ),
        React.createElement("div", { className: "max-h-48 overflow-y-auto divide-y divide-slate-50" },
          React.createElement("button", {
            type: "button",
            onClick: () => saveFieldUpdates({ assigneeId: null, ...(isEpic ? { ownerId: null } : {}) }, `${label} cleared`),
            className: `w-full flex items-center gap-2 px-2 py-1.5 text-left text-xs rounded-lg cursor-pointer ${!task.assigneeId ? 'bg-teal-50 font-bold text-teal-900' : 'hover:bg-slate-50 text-slate-700'}`
          },
            React.createElement(Avatar, { name: "Unassigned", color: "#94a3b8", size: "xs" }),
            React.createElement("span", { className: "text-slate-500" }, "Unassigned"),
            !task.assigneeId && React.createElement(Check, { className: "w-3.5 h-3.5 text-teal-600 ml-auto" })
          ),
          filteredAssigneeUsers.map((u) => {
            const isSelected = u.id === task.assigneeId;
            return React.createElement("button", {
              key: u.id,
              type: "button",
              onClick: () => saveFieldUpdates({ assigneeId: u.id, ...(isEpic ? { ownerId: u.id } : {}) }, `${label} updated`),
              className: `w-full flex items-center gap-2 px-2 py-1.5 text-left text-xs rounded-lg cursor-pointer ${isSelected ? 'bg-teal-50 font-bold text-teal-900' : 'hover:bg-slate-50 text-slate-700'}`
            },
              React.createElement(Avatar, { name: u.name, color: u.avatarColor, size: "xs" }),
              React.createElement("span", { className: "truncate font-semibold flex-1" }, formatTitleCase(u.name)),
              isSelected && React.createElement(Check, { className: "w-3.5 h-3.5 text-teal-600 shrink-0" })
            );
          })
        )
      )
    )
  });

  const makeReporterField = () => ({
    key: 'reporter',
    label: 'Reporter',
    isFilled: Boolean(effectiveReporter?.name),
    value: effectiveReporter?.name
      ? React.createElement(UserHoverCard, {
          user: effectiveReporter,
          roleLabel: 'Work Item Reporter',
          isEditorOpen: activeCardEditor === 'reporter'
        },
          React.createElement("div", { className: "flex items-center gap-2 truncate cursor-pointer" },
            React.createElement(Avatar, { name: effectiveReporter.name, color: effectiveReporter.avatarColor, size: "xs" }),
            React.createElement("span", { className: "font-semibold text-slate-800 text-xs truncate group-hover:text-teal-700 transition-colors" },
              formatTitleCase(effectiveReporter.name)
            )
          )
        )
      : dashNode,
    onClick: () => {
      setEditReporterSearch('');
      openFieldEditor('reporter');
    },
    popover: activeCardEditor === 'reporter' && popoverShell(
      'Edit Reporter',
      React.createElement("div", { className: "space-y-2" },
        React.createElement("div", { className: "relative" },
          React.createElement(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" }),
          React.createElement("input", {
            type: "text",
            placeholder: "Search Team Member...",
            value: editReporterSearch,
            onChange: (e) => setEditReporterSearch(e.target.value),
            className: "w-full pl-8 pr-3 py-1 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
          })
        ),
        React.createElement("div", { className: "max-h-48 overflow-y-auto divide-y divide-slate-50" },
          filteredReporterUsers.map((u) => {
            const isSelected = u.id === (task.reporterId || task.createdById);
            return React.createElement("button", {
              key: u.id,
              type: "button",
              onClick: () => saveFieldUpdates({ reporterId: u.id }, 'Reporter updated'),
              className: `w-full flex items-center gap-2 px-2 py-1.5 text-left text-xs rounded-lg cursor-pointer ${isSelected ? 'bg-teal-50 font-bold text-teal-900' : 'hover:bg-slate-50 text-slate-700'}`
            },
              React.createElement(Avatar, { name: u.name, color: u.avatarColor, size: "xs" }),
              React.createElement("span", { className: "truncate font-semibold flex-1" }, formatTitleCase(u.name)),
              isSelected && React.createElement(Check, { className: "w-3.5 h-3.5 text-teal-600 shrink-0" })
            );
          })
        )
      )
    )
  });

  const makePriorityField = () => ({
    key: 'priority',
    label: 'Priority',
    isFilled: Boolean(task.priority && String(task.priority).trim() !== ''),
    value: task.priority
      ? React.createElement("span", { className: "font-semibold text-slate-800 text-xs" }, formatTitleCase(task.priority))
      : dashNode,
    onClick: () => {
      setEditPriority(task.priority || 'MEDIUM');
      openFieldEditor('priority');
    },
    popover: activeCardEditor === 'priority' && popoverShell(
      'Edit Priority',
      React.createElement("div", { className: "space-y-1" },
        ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) =>
          React.createElement("button", {
            key: p,
            type: "button",
            onClick: () => saveFieldUpdates({ priority: p }, `Priority set to ${formatTitleCase(p)}`),
            className: `w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left cursor-pointer ${
              (task.priority || '').toUpperCase() === p ? 'bg-teal-50 text-teal-900 font-bold border border-teal-200' : 'hover:bg-slate-50 text-slate-700 font-medium'
            }`
          },
            React.createElement("span", null, formatTitleCase(p)),
            (task.priority || '').toUpperCase() === p && React.createElement(Check, { className: "w-3.5 h-3.5 text-teal-600" })
          )
        )
      )
    )
  });

  const makeStatusField = () => ({
    key: 'status',
    label: 'Status',
    isFilled: Boolean(task.status && String(task.status).trim() !== ''),
    value: task.status
      ? React.createElement("span", { className: "font-semibold text-slate-800 text-xs" }, formatTitleCase(STATUS_BADGE_LABEL[task.status] || task.status))
      : dashNode,
    onClick: () => {
      setEditStatusValue(task.status || 'TODO');
      openFieldEditor('status');
    },
    popover: activeCardEditor === 'status' && popoverShell(
      'Edit Status',
      React.createElement("div", { className: "space-y-1" },
        ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'TESTING', 'BLOCKED', 'DONE'].map((st) =>
          React.createElement("button", {
            key: st,
            type: "button",
            onClick: () => saveFieldUpdates({ status: st }, `Status set to ${formatTitleCase(STATUS_BADGE_LABEL[st] || st)}`),
            className: `w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left cursor-pointer ${
              task.status === st ? 'bg-teal-50 text-teal-900 font-bold border border-teal-200' : 'hover:bg-slate-50 text-slate-700 font-medium'
            }`
          },
            React.createElement("span", null, formatTitleCase(STATUS_BADGE_LABEL[st] || st)),
            task.status === st && React.createElement(Check, { className: "w-3.5 h-3.5 text-teal-600" })
          )
        )
      )
    )
  });

  const makeResolutionField = () => ({
    key: 'resolution',
    label: 'Resolution',
    isFilled: Boolean(task.resolution && String(task.resolution).trim() !== ''),
    value: task.resolution
      ? React.createElement("span", { className: "font-semibold text-slate-800 text-xs" }, formatTitleCase(RESOLUTION_LABELS[task.resolution] || task.resolution))
      : dashNode,
    onClick: () => {
      setEditResolution(task.resolution || '');
      openFieldEditor('resolution');
    },
    popover: activeCardEditor === 'resolution' && popoverShell(
      'Edit Resolution',
      React.createElement("div", { className: "space-y-1" },
        [
          { val: '', label: 'Unresolved' },
          { val: 'DONE', label: 'Done' },
          { val: 'FIXED', label: 'Fixed' },
          { val: 'WONT_DO', label: "Won't Do" },
          { val: 'DUPLICATE', label: 'Duplicate' },
          { val: 'CANNOT_REPRODUCE', label: 'Cannot Reproduce' },
          { val: 'CANCELLED', label: 'Cancelled' }
        ].map((opt) =>
          React.createElement("button", {
            key: opt.val || 'UNRESOLVED',
            type: "button",
            onClick: () => saveFieldUpdates({ resolution: opt.val || null }, `Resolution set to ${opt.label}`),
            className: `w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left cursor-pointer ${
              (task.resolution || '') === opt.val ? 'bg-teal-50 text-teal-900 font-bold border border-teal-200' : 'hover:bg-slate-50 text-slate-700 font-medium'
            }`
          },
            React.createElement("span", null, opt.label),
            (task.resolution || '') === opt.val && React.createElement(Check, { className: "w-3.5 h-3.5 text-teal-600" })
          )
        )
      )
    )
  });

  const makeParentField = (label, allowedTypes, required = false) => {
    const candidateParents = tasks.filter((t) =>
      t.projectId === task.projectId &&
      t.id !== task.id &&
      allowedTypes.includes(String(t.type || '').toUpperCase())
    );
    const parentKey = parentTask ? resolveIssueKey(project, parentTask) : '';
    return {
      key: 'parentId',
      label,
      allowedTypes,
      required,
      isFilled: Boolean(parentTask),
      value: parentTask
        ? React.createElement("span", { className: "font-semibold text-slate-800 text-xs truncate" },
            `${parentKey ? `[${parentKey.toUpperCase()}] ` : ''}${formatTitleCase(parentTask.title)}`
          )
        : dashNode,
      onClick: () => {
        setEditParentId(task.parentId || '');
        openFieldEditor('parentId');
      },
      popover: activeCardEditor === 'parentId' && popoverShell(
        `Edit ${label}`,
        React.createElement("select", {
          value: editParentId,
          onChange: (e) => setEditParentId(e.target.value),
          className: "w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-500"
        },
          !required && React.createElement("option", { value: "" }, "None"),
          required && React.createElement("option", { value: "" }, "Select Parent..."),
          candidateParents.map((p) => {
            const pk = resolveIssueKey(project, p);
            return React.createElement("option", { key: p.id, value: p.id },
              `${pk ? `[${pk.toUpperCase()}] ` : ''}${formatTitleCase(p.title)}`
            );
          })
        ),
        () => {
          if (required && !editParentId) {
            toast.error(`${label} is required`);
            return;
          }
          saveFieldUpdates({ parentId: editParentId || null }, `${label} updated`);
        }
      )
    };
  };

  const makeSprintField = () => ({
    key: 'sprint',
    label: 'Sprint / Iteration',
    isFilled: Boolean(currentSprint),
    value: currentSprint
      ? React.createElement("span", { className: "font-semibold text-slate-800 text-xs truncate" },
          formatTitleCase(/^\d+(\.\d+)?$/.test((currentSprint.name || '').trim()) ? `Sprint ${currentSprint.name}` : currentSprint.name)
        )
      : dashNode,
    onClick: () => {
      setEditSprintId(task.sprintId || '');
      openFieldEditor('sprint');
    },
    popover: activeCardEditor === 'sprint' && popoverShell(
      'Edit Sprint / Iteration',
      React.createElement("select", {
        value: editSprintId || '',
        onChange: (e) => setEditSprintId(e.target.value || ''),
        className: "w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-500"
      },
        React.createElement("option", { value: "" }, "Backlog (No Sprint)"),
        projectSprints.map((s) => {
          const formattedName = /^\d+(\.\d+)?$/.test((s.name || '').trim()) ? `Sprint ${s.name}` : formatTitleCase(s.name);
          return React.createElement("option", { key: s.id, value: s.id },
            `${formattedName} (${formatTitleCase(s.status || 'Planned')})`
          );
        })
      ),
      () => saveFieldUpdates({ sprintId: editSprintId || null }, 'Sprint / Iteration updated')
    )
  });

  const makeStoryPointsField = () => ({
    key: 'storyPoints',
    label: 'Story Points',
    isFilled: task.storyPoints !== undefined && task.storyPoints !== null && task.storyPoints !== '',
    value: (task.storyPoints !== undefined && task.storyPoints !== null && task.storyPoints !== '')
      ? React.createElement("span", { className: "font-bold text-slate-900 text-[13px]" }, `${task.storyPoints} pts`)
      : dashNode,
    onClick: () => {
      setEditStoryPoints(task.storyPoints !== undefined && task.storyPoints !== null ? String(task.storyPoints) : '');
      openFieldEditor('storyPoints');
    },
    popover: activeCardEditor === 'storyPoints' && popoverShell(
      'Edit Story Points',
      React.createElement("div", { className: "space-y-2" },
        React.createElement("input", {
          type: "number",
          min: 0,
          max: 100,
          value: editStoryPoints,
          onChange: (e) => setEditStoryPoints(e.target.value),
          placeholder: "e.g. 3, 5, 8",
          className: "w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
        }),
        React.createElement("div", { className: "flex flex-wrap gap-1" },
          [1, 2, 3, 5, 8, 13, 21].map((pts) => React.createElement("button", {
            key: pts,
            type: "button",
            onClick: () => setEditStoryPoints(String(pts)),
            className: `text-[10px] px-2 py-0.5 rounded border cursor-pointer ${
              String(editStoryPoints) === String(pts)
                ? 'bg-teal-600 text-white font-bold border-teal-600'
                : 'bg-slate-50 text-slate-700 hover:bg-teal-50 border-slate-200'
            }`
          }, `${pts} SP`))
        )
      ),
      () => saveFieldUpdates({ storyPoints: editStoryPoints.trim() === '' ? null : Number(editStoryPoints) }, 'Story Points updated')
    )
  });

  const makeHoursField = (key, label, propName, stateVal, setStateVal) => ({
    key,
    label,
    isFilled: task[propName] !== undefined && task[propName] !== null && task[propName] !== '' && Number(task[propName]) > 0,
    value: (task[propName] !== undefined && task[propName] !== null && task[propName] !== '' && Number(task[propName]) > 0)
      ? React.createElement("span", { className: "font-semibold text-slate-800 text-xs" }, `${task[propName]} Hrs`)
      : dashNode,
    onClick: () => {
      setStateVal(task[propName] !== undefined && task[propName] !== null && Number(task[propName]) > 0 ? String(task[propName]) : '');
      openFieldEditor(key);
    },
    popover: activeCardEditor === key && popoverShell(
      `Edit ${label}`,
      React.createElement("input", {
        type: "number",
        min: 0,
        step: "0.5",
        value: stateVal,
        onChange: (e) => setStateVal(e.target.value),
        placeholder: "e.g. 4, 8",
        className: "w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
      }),
      () => saveFieldUpdates(
        { [propName]: stateVal.trim() === '' ? (propName === 'loggedHours' ? 0 : null) : Number(stateVal) },
        `${label} updated`
      )
    )
  });

  const makeDateField = (key, label, propName, stateVal, setStateVal) => {
    const rawVal = task[propName];
    const dateInputVal = rawVal ? String(rawVal).slice(0, 10) : '';
    return {
      key,
      label,
      isFilled: Boolean(rawVal && String(rawVal).trim() !== ''),
      value: rawVal
        ? React.createElement("span", { className: "font-semibold text-slate-800 text-xs" }, formatDate(rawVal))
        : dashNode,
      onClick: () => {
        setStateVal(dateInputVal);
        openFieldEditor(key);
      },
      popover: activeCardEditor === key && popoverShell(
        `Edit ${label}`,
        React.createElement("div", { className: "space-y-2" },
          React.createElement("input", {
            type: "date",
            value: stateVal,
            onChange: (e) => setStateVal(e.target.value),
            className: "w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
          }),
          stateVal && React.createElement("button", {
            type: "button",
            onClick: () => saveFieldUpdates({ [propName]: null, ...(propName === 'dueDate' && isEpic ? { targetEndDate: null } : {}) }, `${label} cleared`),
            className: "text-[11px] text-rose-600 hover:underline cursor-pointer"
          }, "Clear Date")
        ),
        () => saveFieldUpdates(
          { [propName]: stateVal || null, ...(propName === 'dueDate' && isEpic ? { targetEndDate: stateVal || null } : {}) },
          `${label} updated`
        )
      )
    };
  };

  const makeModulesField = () => {
    const modText = (task.components && task.components.length > 0)
      ? task.components.join(', ')
      : (task.component || '');
    return {
      key: 'modules',
      label: 'Modules',
      isFilled: Boolean(modText && modText.trim() !== ''),
      value: modText
        ? React.createElement("span", { className: "font-semibold text-slate-800 text-xs" }, formatTitleCase(modText))
        : dashNode,
      onClick: () => {
        setEditModules(modText);
        openFieldEditor('modules');
      },
      popover: activeCardEditor === 'modules' && popoverShell(
        'Edit Modules',
        React.createElement("input", {
          type: "text",
          value: editModules,
          onChange: (e) => setEditModules(e.target.value),
          placeholder: "e.g. Core Platform, Checkout",
          className: "w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
        }),
        () => {
          const arr = editModules.split(',').map((s) => formatTitleCase(s.trim())).filter(Boolean);
          saveFieldUpdates({ components: arr, component: arr.join(', ') || null }, 'Modules updated');
        }
      )
    };
  };

  const makeLabelsField = () => {
    const tagText = Array.isArray(task.tags) && task.tags.length > 0 ? task.tags.join(', ') : '';
    return {
      key: 'labels',
      label: 'Labels / Tags',
      isFilled: Boolean(tagText && tagText.trim() !== ''),
      value: tagText
        ? React.createElement("span", { className: "font-semibold text-slate-800 text-xs" },
            task.tags.map((t) => formatTitleCase(t)).join(', ')
          )
        : dashNode,
      onClick: () => {
        setEditLabels(tagText);
        openFieldEditor('labels');
      },
      popover: activeCardEditor === 'labels' && popoverShell(
        'Edit Labels / Tags',
        React.createElement("input", {
          type: "text",
          value: editLabels,
          onChange: (e) => setEditLabels(e.target.value),
          placeholder: "e.g. Frontend, Checkout",
          className: "w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
        }),
        () => {
          const arr = editLabels.split(',').map((s) => formatTitleCase(s.trim())).filter(Boolean);
          saveFieldUpdates({ tags: arr }, 'Labels / Tags updated');
        }
      )
    };
  };

  const makeTextField = (key, label, propName, stateVal, setStateVal, placeholder, multiline = false) => ({
    key,
    label,
    isFilled: Boolean(task[propName] && String(task[propName]).trim() !== ''),
    value: task[propName] && String(task[propName]).trim() !== ''
      ? React.createElement("span", { className: "font-semibold text-slate-800 text-xs whitespace-pre-wrap break-words" },
          formatTitleCase(task[propName])
        )
      : dashNode,
    onClick: () => {
      setStateVal(task[propName] || '');
      openFieldEditor(key);
    },
    popover: activeCardEditor === key && popoverShell(
      `Edit ${label}`,
      multiline
        ? React.createElement("textarea", {
            rows: 3,
            value: stateVal,
            onChange: (e) => setStateVal(e.target.value),
            placeholder,
            className: "w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 resize-y"
          })
        : React.createElement("input", {
            type: "text",
            value: stateVal,
            onChange: (e) => setStateVal(e.target.value),
            placeholder,
            className: "w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
          }),
      () => saveFieldUpdates({ [propName]: stateVal.trim() || null }, `${label} updated`)
    )
  });

  const makeOptionField = (key, label, propName, options, formatter, stateVal, setStateVal) => ({
    key,
    label,
    isFilled: Boolean(task[propName] && String(task[propName]).trim() !== ''),
    value: task[propName] && String(task[propName]).trim() !== ''
      ? React.createElement("span", { className: "font-semibold text-slate-800 text-xs" },
          formatter(task[propName])
        )
      : dashNode,
    onClick: () => {
      setStateVal(task[propName] ? formatter(task[propName]) : '');
      openFieldEditor(key);
    },
    popover: activeCardEditor === key && popoverShell(
      `Edit ${label}`,
      React.createElement("div", { className: "space-y-1" },
        options.map((opt) => {
          const isSel = formatter(task[propName] || '') === opt;
          return React.createElement("button", {
            key: opt,
            type: "button",
            onClick: () => saveFieldUpdates({ [propName]: opt }, `${label} set to ${opt}`),
            className: `w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left cursor-pointer ${
              isSel ? 'bg-teal-50 text-teal-900 font-bold border border-teal-200' : 'hover:bg-slate-50 text-slate-700 font-medium'
            }`
          },
            React.createElement("span", null, opt),
            isSel && React.createElement(Check, { className: "w-3.5 h-3.5 text-teal-600" })
          );
        })
      )
    )
  });

  let typeFields = [];
  if (isEpic) {
    typeFields = [
      makeAssigneeField('Assignee (Epic Owner)'),
      makeReporterField(),
      makePriorityField(),
      makeStatusField(),
      makeDateField('targetStartDate', 'Start Date', 'targetStartDate', editTargetStartDate, setEditTargetStartDate),
      makeDateField('dueDate', 'Due Date', 'dueDate', editDueDate, setEditDueDate),
      makeModulesField(),
      makeLabelsField()
    ];
  } else if (isStory) {
    typeFields = [
      makeAssigneeField('Assignee'),
      makeReporterField(),
      makePriorityField(),
      makeParentField('Parent Epic', ['EPIC'], false),
      makeSprintField(),
      makeStoryPointsField(),
      makeModulesField(),
      makeDateField('dueDate', 'Due Date', 'dueDate', editDueDate, setEditDueDate),
      makeStatusField(),
      makeResolutionField(),
      makeLabelsField()
    ];
  } else if (isTask) {
    typeFields = [
      makeAssigneeField('Assignee'),
      makeReporterField(),
      makePriorityField(),
      makeParentField('Parent / Linked Story', ['STORY'], false),
      makeSprintField(),
      makeHoursField('estimatedHours', 'Estimated Hours', 'estimatedHours', editEstimatedHours, setEditEstimatedHours),
      makeHoursField('loggedHours', 'Logged Hours', 'loggedHours', editLoggedHours, setEditLoggedHours),
      makeModulesField(),
      makeDateField('dueDate', 'Due Date', 'dueDate', editDueDate, setEditDueDate),
      makeStatusField(),
      makeResolutionField(),
      makeLabelsField()
    ];
  } else if (isSubTask) {
    typeFields = [
      makeParentField('Parent Story / Task', ['STORY', 'TASK'], true),
      makeAssigneeField('Assignee'),
      makeReporterField(),
      makePriorityField(),
      makeHoursField('estimatedHours', 'Estimated Hours', 'estimatedHours', editEstimatedHours, setEditEstimatedHours),
      makeHoursField('loggedHours', 'Logged Hours', 'loggedHours', editLoggedHours, setEditLoggedHours),
      makeDateField('dueDate', 'Due Date', 'dueDate', editDueDate, setEditDueDate),
      makeStatusField()
    ];
  } else if (isBug) {
    typeFields = [
      makeAssigneeField('Assignee'),
      makeReporterField(),
      makePriorityField(),
      makeOptionField('severity', 'Severity', 'severity', ['S1 - Critical', 'S2 - Major', 'S3 - Moderate', 'S4 - Low'], formatSeverity, editSeverity, setEditSeverity),
      makeOptionField('environment', 'Environment', 'environment', ['Dev', 'Pre-Prod', 'Prod'], formatEnvironment, editEnvironment, setEditEnvironment),
      makeOptionField('reproducible', 'Reproducible', 'reproducible', ['Yes', 'No', 'Intermittent'], formatTitleCase, editReproducible, setEditReproducible),
      makeTextField('rootCause', 'Root Cause (RCA)', 'rootCause', editRootCause, setEditRootCause, 'Enter Root Cause...', true),
      makeTextField('functionalityIssue', 'Functionality Issue', 'functionalityIssue', editFunctionalityIssue, setEditFunctionalityIssue, 'Enter Functionality Issue...', false),
      makeTextField('stepsToReproduce', 'Steps To Reproduce', 'stepsToReproduce', editStepsToReproduce, setEditStepsToReproduce, '1. Go To...\n2. Click...', true),
      makeTextField('expectedResult', 'Expected Result', 'expectedResult', editExpectedResult, setEditExpectedResult, 'Enter Expected Result...', true),
      makeTextField('actualResult', 'Actual Result', 'actualResult', editActualResult, setEditActualResult, 'Enter Actual Result...', true),
      makeSprintField(),
      makeModulesField(),
      makeStatusField(),
      makeResolutionField(),
      makeLabelsField()
    ];
  } else {
    typeFields = [
      makeAssigneeField('Assignee'),
      makeReporterField(),
      makePriorityField(),
      makeStatusField(),
      makeModulesField(),
      makeDateField('dueDate', 'Due Date', 'dueDate', editDueDate, setEditDueDate),
      makeLabelsField()
    ];
  }

  const filledTypeFields = typeFields.filter((f) => f.isFilled);
  const unfilledTypeFields = typeFields.filter((f) => !f.isFilled);

  const handleSaveAddedField = (e) => {
    e.preventDefault();
    const targetField = unfilledTypeFields.find((f) => f.key === addFieldKey);
    if (!targetField) {
      toast.error('Please select a field');
      return;
    }
    const rawVal = typeof addFieldValue === 'string' ? addFieldValue.trim() : addFieldValue;
    if (rawVal === '' || rawVal === null || rawVal === undefined) {
      toast.error(`Please provide a value for ${targetField.label}`);
      return;
    }

    const updates = {};
    switch (targetField.key) {
      case 'assignee':
        updates.assigneeId = rawVal;
        if (isEpic) updates.ownerId = rawVal;
        break;
      case 'reporter':
        updates.reporterId = rawVal;
        break;
      case 'priority':
        updates.priority = rawVal;
        break;
      case 'status':
        updates.status = rawVal;
        break;
      case 'resolution':
        updates.resolution = rawVal;
        break;
      case 'parentId':
        updates.parentId = rawVal;
        break;
      case 'sprint':
        updates.sprintId = rawVal;
        break;
      case 'storyPoints':
        updates.storyPoints = Number(rawVal);
        break;
      case 'estimatedHours':
      case 'loggedHours': {
        const hrs = Number(rawVal);
        if (Number.isNaN(hrs) || hrs <= 0) {
          toast.error(`${targetField.label} must be greater than 0`);
          return;
        }
        updates[targetField.key] = hrs;
        break;
      }
      case 'targetStartDate':
        updates.targetStartDate = rawVal;
        break;
      case 'dueDate':
        updates.dueDate = rawVal;
        if (isEpic) updates.targetEndDate = rawVal;
        break;
      case 'modules': {
        const arr = String(rawVal).split(',').map((s) => formatTitleCase(s.trim())).filter(Boolean);
        if (arr.length === 0) {
          toast.error('Please enter at least one module');
          return;
        }
        updates.components = arr;
        updates.component = arr.join(', ');
        break;
      }
      case 'labels': {
        const arr = String(rawVal).split(',').map((s) => formatTitleCase(s.trim())).filter(Boolean);
        if (arr.length === 0) {
          toast.error('Please enter at least one label / tag');
          return;
        }
        updates.tags = arr;
        break;
      }
      default:
        updates[targetField.key] = rawVal;
        break;
    }

    updateTask(task.id, updates, currentUser?.id);
    setShowAddFieldModal(false);
    setAddFieldKey('');
    setAddFieldValue('');
    toast.success(`${targetField.label} added`);
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "w-full space-y-4 animate-fade-in font-sans" }, /*#__PURE__*/

    React.createElement("div", { className: "bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-visible" }, /*#__PURE__*/

    /* BAND 1: Header Breadcrumb + Actions + Title Row with Inline Context Pickers */
    React.createElement("div", { className: "px-4 sm:px-7 pt-4 pb-3.5 border-b border-slate-100 space-y-2.5 bg-white rounded-t-2xl" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between gap-2.5 flex-wrap" }, /*#__PURE__*/
    React.createElement("nav", { className: "flex items-center gap-1.5 text-xs" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: handleBack,
      className: "flex items-center gap-1 px-2 py-1 -ml-1 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#0052cc] hover:bg-slate-100 transition-colors cursor-pointer mr-0.5",
      title: "Go back" },
      React.createElement(ArrowLeft, { className: "w-3.5 h-3.5" }),
      React.createElement("span", null, "Back")
    ), /*#__PURE__*/
    React.createElement("div", { className: "w-px h-3.5 bg-slate-200 mr-1 flex-shrink-0" }), /*#__PURE__*/
    React.createElement("span", {
      className: "flex h-4 w-4 flex-shrink-0 items-center justify-center rounded bg-[#0052cc] text-[8.5px] font-extrabold uppercase leading-none text-white shadow-2xs",
      "aria-hidden": "true" },

    (project.key || project.name).slice(0, 2)
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex min-w-0 items-center gap-1.5" },
      React.createElement("button", {
        type: "button",
        onClick: () => currentUser && navigate(getProjectUrl(project, currentUser.role)),
        className: "font-semibold text-slate-700 hover:text-[#0052cc] text-[12px] transition cursor-pointer truncate"
      }, formatTitleCase(project.name)),
      React.createElement("span", { className: "text-slate-300 font-bold text-xs" }, "/"),
      React.createElement("div", {
        className: "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 font-bold text-[11px] tracking-wide select-none shadow-2xs cursor-default",
        title: formatTitleCase(task.type === 'BUG_FIX' ? 'Bug' : task.type === 'SUB_TASK' ? 'Sub-Task' : (task.type || 'Task'))
      },
        React.createElement("span", { className: "w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" }),
        React.createElement("span", null, formatTitleCase(task.type === 'BUG_FIX' ? 'Bug' : task.type === 'SUB_TASK' ? 'Sub-Task' : (task.type || 'Task')))
      ),
      React.createElement("button", {
        type: "button",
        onClick: () => {
          navigator.clipboard?.
          writeText(`${window.location.origin}${location.pathname}`).
          then(() => toast.success('Issue link copied'));
        },
        className: "font-mono font-bold text-[#0052cc] bg-blue-50/80 hover:bg-blue-100/80 px-2 py-0.5 rounded-md text-[11px] transition cursor-pointer flex items-center gap-1 border border-blue-200/50 shadow-2xs",
        title: "Copy link to this issue"
      },
        React.createElement("span", null, issueKeyDisplay),
        React.createElement(Copy, { className: "w-2.5 h-2.5 text-[#0052cc] opacity-70" })
      )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("div", { className: "relative flex-shrink-0", "data-status-menu": true }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setShowStatusMenu((v) => !v),
      "aria-haspopup": "menu",
      "aria-expanded": showStatusMenu,
      "aria-label": "Change status",
      "data-testid": "status-menu-button",
      className: `inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white shadow-2xs transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
      isCancelled ?
      'bg-slate-600 hover:bg-slate-700' :
      task.status === 'DONE' ?
      'bg-emerald-600 hover:bg-emerald-700' :
      task.status === 'IN_PROGRESS' ?
      'bg-orange-600 hover:bg-orange-700' :
      task.status === 'IN_REVIEW' ?
      'bg-purple-600 hover:bg-purple-700' :
      'bg-[#0052cc] hover:bg-[#0747a6]'}` }, /*#__PURE__*/

    React.createElement("span", null,
    isCancelled ?
    'Cancelled' :
    isInitiative ?
    getStatusLabel(task.status) :
    columnLabel[currentColumn]
    ), /*#__PURE__*/
    React.createElement(ChevronDown, { className: "w-3.5 h-3.5", "aria-hidden": "true" })
    ),

    showStatusMenu && /*#__PURE__*/
    React.createElement("div", {
      role: "menu",
      "aria-label": "Valid transitions",
      "data-testid": "status-menu",
      className: "absolute right-0 top-full mt-1 z-30 w-60 bg-white rounded-xl shadow-xl border border-slate-200 p-1 animate-scale-in" }, /*#__PURE__*/

    React.createElement("div", { className: "px-2.5 pt-1 pb-1 text-[10px] font-bold tracking-wider text-slate-400 border-b border-slate-100 mb-1" }, "Valid Transitions"

    ),

    isInitiative ?
    initiativeTransitions.length === 0 ? /*#__PURE__*/
    React.createElement("p", { className: "px-2.5 py-1.5 text-xs text-slate-400" }, "No valid transitions.") :

    initiativeTransitions.map((to) => /*#__PURE__*/
    React.createElement("button", {
      key: to,
      type: "button",
      role: "menuitem",
      onClick: () => handleInitiativeTransition(to),
      "data-testid": "status-option",
      className: "w-full text-left px-2.5 py-1.5 rounded-md text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-between gap-2 transition" }, /*#__PURE__*/

    React.createElement("span", { className: "flex items-center gap-1.5 min-w-0" },
    task.status === 'ON_HOLD' && /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] text-slate-400 flex-shrink-0" }, "Resume to"), /*#__PURE__*/

    React.createElement("span", {
      className: `inline-flex items-center px-2 py-0.5 rounded text-[11px] leading-[18px] font-bold tracking-wide ${getStatusColor(to)}` },

    getStatusLabel(to)
    )
    )
    )
    ) : /*#__PURE__*/

    React.createElement(React.Fragment, null,
    BOARD_COLUMNS.filter((c) => canTransition(currentColumn, c)).length === 0 &&
    currentColumn !== 'DONE' ? /*#__PURE__*/
    React.createElement("p", { className: "px-2.5 py-1.5 text-xs text-slate-400" }, "No valid transitions.") :

    BOARD_COLUMNS.filter((c) => canTransition(currentColumn, c)).map((c) => /*#__PURE__*/
    React.createElement("button", {
      key: c,
      type: "button",
      role: "menuitem",
      onClick: () => handleStatusOptionClick(c),
      "data-testid": "status-option",
      className: "w-full text-left px-2.5 py-1.5 rounded-md text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-between gap-2 transition" }, /*#__PURE__*/

    React.createElement("span", {
      className: `inline-flex items-center px-2 py-0.5 rounded text-[11px] leading-[18px] font-bold tracking-wide ${getStatusColor(statusForColumn(c))}` },

    columnLabel[c]
    ),
    needsComment(currentColumn, c) && /*#__PURE__*/
    React.createElement("span", { className: "flex items-center gap-1 text-[11px] text-slate-400 flex-shrink-0" }, /*#__PURE__*/
    React.createElement(MessageSquare, { className: "w-3 h-3", "aria-hidden": "true" }), " comment"
    )

    )
    ),

    currentColumn === 'DONE' && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      role: "menuitem",
      onClick: toggleCancelled,
      "data-testid": "status-option-cancel",
      className: "w-full text-left px-2.5 py-1.5 rounded-md text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 border-t border-slate-100 mt-1 transition" },

    isCancelled ? /*#__PURE__*/
    React.createElement(RotateCcw, { className: "w-3.5 h-3.5 text-slate-400", "aria-hidden": "true" }) : /*#__PURE__*/

    React.createElement(Ban, { className: "w-3.5 h-3.5 text-slate-400", "aria-hidden": "true" }),

    isCancelled ? 'Restore to Done' : 'Mark as Cancelled'
    )

    )

    )

    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => setShowWorkflowModal(true),
      className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer" }, /*#__PURE__*/

    React.createElement(GitBranch, { className: "w-3.5 h-3.5 text-teal-600" }), /*#__PURE__*/
    React.createElement("span", null, "Workflow")
    ),

    /* Calmed ··· Overflow Menu (Share · Export · Delete) */
    React.createElement("div", { className: "relative", "data-more-menu": true },
      React.createElement("button", {
        type: "button",
        onClick: () => setShowMoreMenu((v) => !v),
        title: "More actions (Share, Export, Delete)",
        "aria-haspopup": "menu",
        "aria-expanded": showMoreMenu,
        className: "inline-flex items-center justify-center w-8 h-7 rounded-lg text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
      },
        React.createElement(MoreHorizontal, { className: "w-4 h-4" })
      ),
      showMoreMenu && React.createElement("div", {
        role: "menu",
        className: "absolute right-0 top-full mt-1.5 w-48 bg-white rounded-xl shadow-xl border border-slate-200 p-1.5 z-50 text-xs animate-in fade-in zoom-in-95 duration-100"
      },
        React.createElement("button", {
          type: "button",
          role: "menuitem",
          onClick: () => {
            navigator.clipboard?.writeText(window.location.href);
            toast.success('Shareable link copied to clipboard');
            setShowMoreMenu(false);
          },
          className: "w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-slate-700 font-semibold flex items-center gap-2 cursor-pointer"
        },
          React.createElement(Share2, { className: "w-3.5 h-3.5 text-slate-500" }),
          "Share Link"
        ),
        React.createElement("div", { className: "px-2.5 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-t border-slate-100 mt-1" },
          "Export"
        ),
        React.createElement("button", {
          type: "button",
          role: "menuitem",
          onClick: () => { setShowMoreMenu(false); window.print(); },
          className: "w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-slate-700 font-medium flex items-center gap-2 cursor-pointer"
        },
          React.createElement(Download, { className: "w-3.5 h-3.5 text-slate-400" }),
          "Printable View"
        ),
        React.createElement("button", {
          type: "button",
          role: "menuitem",
          onClick: () => { setShowMoreMenu(false); toast.success('Exporting to Excel (.xlsx)...'); },
          className: "w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-slate-700 font-medium pl-8 cursor-pointer"
        }, "Export to Excel"),
        React.createElement("button", {
          type: "button",
          role: "menuitem",
          onClick: () => { setShowMoreMenu(false); toast.success('Exporting to PDF...'); },
          className: "w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-slate-700 font-medium pl-8 cursor-pointer"
        }, "Export to PDF"),
        React.createElement("button", {
          type: "button",
          role: "menuitem",
          onClick: () => { setShowMoreMenu(false); toast.success('Exporting XML/JSON payload...'); },
          className: "w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-slate-700 font-medium pl-8 cursor-pointer"
        }, "Export as XML / JSON"),
        canDeleteWorkItem(currentUser?.role) && React.createElement("div", { className: "border-t border-slate-100 mt-1 pt-1" },
          React.createElement("button", {
            type: "button",
            role: "menuitem",
            onClick: () => { setShowMoreMenu(false); setShowDeleteConfirm(true); },
            className: "w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-rose-50 text-rose-600 font-semibold flex items-center gap-2 cursor-pointer"
          },
            React.createElement(Trash2, { className: "w-3.5 h-3.5 text-rose-500" }),
            "Delete Work Item"
          )
        )
      )
    )
    )
    ), /*#__PURE__*/

    /* Issue Title + Inline Context Pills Row (Priority · PI · Sprint · Link Epic) */
    React.createElement("div", { className: "flex items-center justify-between gap-3 flex-wrap pt-0.5" },
      React.createElement("div", { className: "min-w-0 flex-1" },
        !isEditingTitle ? (
          React.createElement("div", {
            className: "group relative inline-flex items-center gap-2 cursor-pointer max-w-full",
            onClick: () => {
              setEditTitle(task.title);
              setIsEditingTitle(true);
            },
            onDoubleClick: () => {
              setEditTitle(task.title);
              setIsEditingTitle(true);
            },
            title: "Click or double-click to edit title"
          },
            React.createElement("h1", {
              className: "text-xl sm:text-[23px] font-extrabold text-slate-900 tracking-tight leading-snug break-words group-hover:text-teal-700 transition-colors"
            }, task.title),
            React.createElement(Pencil, {
              className: "w-3.5 h-3.5 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
            })
          )
        ) : (
          React.createElement("form", {
            onSubmit: (e) => {
              e.preventDefault();
              const trimmed = (editTitle || '').trim();
              if (!trimmed) {
                toast.error('Title cannot be empty');
                return;
              }
              updateTask(task.id, { title: trimmed }, currentUser?.id);
              setIsEditingTitle(false);
              toast.success('Title updated successfully');
            },
            className: "flex items-center gap-2 flex-1 min-w-0"
          },
            React.createElement("input", {
              type: "text",
              autoFocus: true,
              value: editTitle,
              onChange: (e) => setEditTitle(e.target.value),
              onKeyDown: (e) => {
                if (e.key === 'Escape') {
                  setIsEditingTitle(false);
                  setEditTitle(task.title);
                }
              },
              className: "text-lg sm:text-xl font-bold text-slate-900 border-2 border-teal-500 rounded-lg px-2.5 py-1 bg-white shadow-inner focus:outline-none focus:ring-2 focus:ring-teal-500/20 w-full"
            }),
            React.createElement("button", {
              type: "submit",
              className: "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-xs transition shrink-0 cursor-pointer",
              title: "Save title (Enter)"
            },
              React.createElement(Check, { className: "w-3.5 h-3.5" }),
              "Save"
            ),
            React.createElement("button", {
              type: "button",
              onClick: () => {
                setIsEditingTitle(false);
                setEditTitle(task.title);
              },
              className: "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 transition shrink-0 cursor-pointer",
              title: "Cancel (Esc)"
            },
              React.createElement(X, { className: "w-3.5 h-3.5" }),
              "Cancel"
            )
          )
        )
      ),
      React.createElement("div", { className: "flex items-center flex-wrap gap-2 shrink-0" },
        React.createElement(InlinePriorityPicker, {
          priority: task.priority,
          onSelect: (priority) => {
            updateTask(task.id, { priority }, currentUser?.id);
            toast.success(`Priority updated to ${priority}`);
          }
        }),
        React.createElement(InlinePiPicker, {
          piId: task.piId || task.pi,
          sprintId: task.sprintId,
          sprints: sprints,
          pis: pis,
          projectId: task.projectId,
          onSelect: (piId) => updateTask(task.id, { piId: piId || null, pi: piId || null }, currentUser?.id)
        }),
        React.createElement(InlineSprintPicker, {
          sprintId: task.sprintId,
          sprints: sprints,
          projectId: task.projectId,
          onSelect: (sprintId) => {
            const selectedSprint = sprints.find((s) => s.id === sprintId);
            const updates = { sprintId: sprintId || null };
            if (selectedSprint?.piId) {
              updates.piId = selectedSprint.piId;
              updates.pi = selectedSprint.piId;
            }
            updateTask(task.id, updates, currentUser?.id);
          }
        }),
        !isEpic && React.createElement(InlineEpicPicker, {
          task: task,
          tasks: tasks,
          onSelect: (parentId) => {
            updateTask(task.id, { parentId: parentId || undefined }, currentUser?.id);
            toast.success(parentId ? 'Epic linked' : 'Epic unlinked');
          },
          onNavigate: (epicId) => openByTaskId(epicId)
        })
      )
    )
    ), /*#__PURE__*/

    /* BAND 2: Soft Tinted Horizontal Ledger Strip (Strictly type-specific non-header fields for Epic / Story / Task / Sub-Task / Bug) */
    (() => {
      const LEDGER_HEADER_KEYS = new Set(['priority', 'sprint', 'status']);
      const MULTILINE_KEYS = new Set(['stepsToReproduce', 'rootCause', 'expectedResult', 'actualResult']);

      const nonHeaderTypeFields = filledTypeFields.filter((f) => {
        if (LEDGER_HEADER_KEYS.has(f.key)) return false;
        if (f.key === 'parentId' && !isTask && !isSubTask) return false;
        return true;
      });

      const allLedgerFields = nonHeaderTypeFields.map((f) => ({ ...f, isCustom: false }));

      const compactLedgerFields = allLedgerFields.filter((f) => !MULTILINE_KEYS.has(f.key));
      const longLedgerFields = allLedgerFields.filter((f) => MULTILINE_KEYS.has(f.key));

      const renderSemanticLedgerValue = (field) => {
        const labelLower = (field.label || '').toLowerCase();
        const isSeverity = field.key === 'severity' || labelLower.includes('severity');
        if (isSeverity) {
          const rawVal = field.rawText || (field.key === 'severity' && task.severity ? formatSeverity(task.severity) : '');
          if (rawVal) {
            const isCriticalUrgent = /urgent|critical|s1|blocker/i.test(rawVal);
            const isHighMajor = /high|major|s2/i.test(rawVal);
            const isLow = /low|minor|s4/i.test(rawVal);
            const pillClass = isCriticalUrgent
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : isHighMajor
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : isLow
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200';
            const dotClass = isCriticalUrgent
              ? 'bg-rose-600'
              : isHighMajor
                ? 'bg-amber-500'
                : isLow
                  ? 'bg-emerald-600'
                  : 'bg-slate-500';
            return React.createElement("span", {
              className: `inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${pillClass}`
            },
              React.createElement("span", { className: `w-1.5 h-1.5 rounded-full ${dotClass}` }),
              rawVal
            );
          }
        }
        return field.value;
      };

      return React.createElement("div", { className: "px-4 sm:px-7 py-3 bg-slate-50/90 border-b border-slate-200/80 space-y-2.5" },
        React.createElement("div", { className: "flex items-center justify-between gap-4 flex-wrap" },
          compactLedgerFields.length === 0 ? (
            React.createElement("div", { className: "text-xs text-slate-400 italic" },
              "No dynamic fields yet — click + Add Field to attach attributes."
            )
          ) : (
            React.createElement("div", { className: "flex items-start flex-wrap gap-x-7 gap-y-2.5 flex-1 min-w-0" },
              compactLedgerFields.map((field) =>
                React.createElement("div", { key: field.key, className: "relative group flex flex-col gap-0.5 min-w-0" },
                  React.createElement("div", { className: "flex items-center gap-1" },
                    React.createElement("span", { className: "text-[10px] font-extrabold uppercase tracking-wider text-slate-400 select-none" },
                      formatTitleCase(field.label)
                    ),
                    field.isCustom && React.createElement("button", {
                      type: "button",
                      onClick: (e) => {
                        e.stopPropagation();
                        handleDeleteCustomCard(field.cardId);
                      },
                      className: "text-slate-300 hover:text-rose-500 transition cursor-pointer opacity-0 group-hover:opacity-100",
                      title: `Delete ${formatTitleCase(field.label)}`
                    }, React.createElement(Trash2, { className: "w-2.5 h-2.5" }))
                  ),
                  React.createElement("div", {
                    onClick: field.onClick || undefined,
                    title: field.onClick ? `Click to edit ${formatTitleCase(field.label)}` : undefined,
                    className: `inline-flex items-center gap-1.5 text-[13px] font-bold text-slate-900 ${
                      field.onClick ? 'cursor-pointer hover:text-teal-700 transition-colors' : ''
                    }`
                  },
                    renderSemanticLedgerValue(field),
                    field.isCustom && field.badge && React.createElement("span", {
                      className: "text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70"
                    }, field.badge),
                    field.onClick && React.createElement(Pencil, {
                      className: "w-2.5 h-2.5 text-teal-600 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                    })
                  ),
                  field.popover
                )
              )
            )
          ),
          React.createElement("button", {
            type: "button",
            disabled: unfilledTypeFields.length === 0,
            onClick: () => {
              if (unfilledTypeFields.length === 0) return;
              setAddFieldKey(unfilledTypeFields[0].key);
              setAddFieldValue('');
              setShowAddFieldModal(true);
            },
            title: unfilledTypeFields.length === 0 ? 'All fields have already been added' : 'Add unfilled field to this work item',
            className: `inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border transition shrink-0 whitespace-nowrap ${
              unfilledTypeFields.length === 0
                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                : 'bg-teal-50 text-teal-700 hover:bg-teal-100 border-teal-200 cursor-pointer shadow-2xs'
            }`
          },
            React.createElement(Plus, { className: "w-3.5 h-3.5" }),
            "Add Field"
          )
        ),

        isEpic && epicChildRows.length > 0 && React.createElement("div", {
          className: "pt-2 border-t border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
        },
          React.createElement("div", { className: "flex items-center gap-2" },
            React.createElement(GitFork, { className: "w-3.5 h-3.5 text-purple-600" }),
            React.createElement("span", { className: "font-bold text-purple-900 text-[11px] uppercase tracking-wider" }, "Child Work Items Progress:"),
            React.createElement("span", { className: "text-purple-700 font-semibold" }, `${completedChildCount} Of ${totalChildCount} Completed`)
          ),
          React.createElement("div", { className: "flex items-center gap-2.5 sm:w-64" },
            React.createElement("div", { className: "flex-1 bg-purple-100 h-2 rounded-full overflow-hidden" },
              React.createElement("div", { className: "bg-purple-600 h-full rounded-full transition-all duration-300", style: { width: `${progressPercent}%` } })
            ),
            React.createElement("span", { className: "font-bold text-purple-800 text-xs shrink-0" }, `${progressPercent}%`)
          )
        ),

        longLedgerFields.length > 0 && React.createElement("div", {
          className: "pt-2.5 border-t border-slate-200/70 space-y-2"
        },
          longLedgerFields.map((field) =>
            React.createElement("div", { key: field.key, className: "relative group" },
              React.createElement("div", { className: "text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-0.5" },
                formatTitleCase(field.label)
              ),
              React.createElement("div", {
                onClick: field.onClick || undefined,
                className: `text-xs text-slate-800 ${field.onClick ? 'cursor-pointer hover:text-teal-700' : ''}`
              }, field.value),
              field.popover
            )
          )
        )
      );
    })(),

    /* Clean Horizontal Underline Tabs Bar */
    React.createElement("div", { className: "flex items-center gap-6 px-4 sm:px-7 bg-white border-b border-slate-200/80 text-xs font-semibold text-slate-600 overflow-x-auto no-scrollbar" },
      React.createElement("button", {
        type: "button",
        onClick: () => setMainTab('overview'),
        className: `py-2.5 flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap border-b-2 -mb-[1px] ${
          mainTab === 'overview'
            ? 'border-teal-600 text-teal-800 font-bold'
            : 'border-transparent text-slate-500 hover:text-slate-900'
        }`
      },
        React.createElement("span", null, "Overview & Details"),
        taskAttachments.length > 0 && React.createElement("span", {
          className: "px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800"
        }, taskAttachments.length)
      ),

      React.createElement("button", {
        type: "button",
        onClick: () => setMainTab('links'),
        className: `py-2.5 flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap border-b-2 -mb-[1px] ${
          mainTab === 'links'
            ? 'border-teal-600 text-teal-800 font-bold'
            : 'border-transparent text-slate-500 hover:text-slate-900'
        }`
      },
        React.createElement("span", null,
          `${task.type === 'EPIC' ? 'Work Items & Links' : 'Linked Work Items'} (${task.type === 'EPIC' ? epicChildRows.length + linkedCount : linkedCount})`
        )
      ),

      React.createElement("button", {
        type: "button",
        onClick: () => setMainTab('transitions'),
        className: `py-2.5 flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap border-b-2 -mb-[1px] ${
          mainTab === 'transitions'
            ? 'border-teal-600 text-teal-800 font-bold'
            : 'border-transparent text-slate-500 hover:text-slate-900'
        }`
      },
        React.createElement("span", null, `Transitions & Lifecycle (${statusTransitions.length})`)
      ),

      React.createElement("button", {
        type: "button",
        onClick: () => setMainTab('comments'),
        className: `py-2.5 flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap border-b-2 -mb-[1px] ${
          mainTab === 'comments'
            ? 'border-teal-600 text-teal-800 font-bold'
            : 'border-transparent text-slate-500 hover:text-slate-900'
        }`
      },
        React.createElement("span", null, `Comments (${(task?.comments || []).length})`)
      )
    ),

    /* Tab Active Body */
    React.createElement("div", { className: mainTab === 'overview' ? "min-h-[220px]" : "p-4 sm:p-7 min-h-[220px]" },
      /* TAB 1: SINGLE-COLUMN HORIZONTAL BANDS (Description -> Acceptance Criteria -> Screenshots) */
      mainTab === 'overview' && React.createElement("div", { className: "flex flex-col" },

        /* BAND 3: Work Item Description (Open, Card-Free Single Column) */
        React.createElement("div", { className: "px-4 sm:px-7 py-5 bg-white space-y-2.5" },
          React.createElement("div", { className: "flex items-center justify-between" },
            React.createElement("h3", { className: "text-sm font-bold text-slate-900 flex items-center gap-1.5" },
              "Work Item Description"
            ),
            !isEditingDescription ? (
              React.createElement("button", {
                type: "button",
                onClick: () => {
                  setEditDescriptionHtml(threeParagraphDescription);
                  setIsEditingDescription(true);
                },
                className: "inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-bold text-teal-700 hover:text-teal-800 hover:bg-teal-50 transition cursor-pointer"
              },
                React.createElement(Pencil, { className: "w-3 h-3 text-teal-600" }),
                "Edit Description"
              )
            ) : (
              React.createElement("div", { className: "flex items-center gap-2" },
                React.createElement("button", {
                  type: "button",
                  onClick: () => setIsEditingDescription(false),
                  className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
                },
                  React.createElement(X, { className: "w-3 h-3" }),
                  "Cancel"
                ),
                React.createElement("button", {
                  type: "button",
                  onClick: () => {
                    const cleanHtml = (editDescriptionHtml || '').trim();
                    const plainText = cleanHtml.replace(/<[^>]*>?/gm, '').trim();
                    updateTask(task.id, {
                      description: plainText,
                      descriptionHtml: cleanHtml
                    }, currentUser?.id);
                    setIsEditingDescription(false);
                    toast.success('Description updated successfully');
                  },
                  className: "inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-2xs transition cursor-pointer"
                },
                  React.createElement(Check, { className: "w-3 h-3" }),
                  "Save"
                )
              )
            )
          ),
          !isEditingDescription ? (
            React.createElement("div", {
              className: "text-[13.8px] text-slate-700 leading-relaxed hover:bg-slate-50/70 px-2 py-1 -mx-2 rounded-lg cursor-pointer transition-colors",
              onClick: () => {
                setEditDescriptionHtml(threeParagraphDescription);
                setIsEditingDescription(true);
              }
            },
              threeParagraphDescription
                ? React.createElement(CommentContent, {
                    html: threeParagraphDescription,
                    onImageClick: (src) => setPreviewImage({ url: src, fileName: 'Description Screenshot.png' })
                  })
                : React.createElement("span", { className: "text-slate-400 text-xs" }, "- (Click To Add Description)")
            )
          ) : (
            React.createElement("div", { className: "rounded-xl border-2 border-teal-500/70 shadow-sm bg-white overflow-hidden p-3.5 space-y-3" },
              React.createElement(RichTextEditor, {
                content: editDescriptionHtml,
                onChange: (html) => setEditDescriptionHtml(html),
                placeholder: "Write description...",
                minHeight: "180px",
                autoFocus: true
              }),
              React.createElement("div", { className: "flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-400" },
                React.createElement("span", null, "Full rich text editing (bold, italic, lists, paragraphs)"),
                React.createElement("div", { className: "flex items-center gap-2" },
                  React.createElement("button", {
                    type: "button",
                    onClick: () => setIsEditingDescription(false),
                    className: "px-3 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                  }, "Cancel"),
                  React.createElement("button", {
                    type: "button",
                    onClick: () => {
                      const cleanHtml = (editDescriptionHtml || '').trim();
                      const plainText = cleanHtml.replace(/<[^>]*>?/gm, '').trim();
                      updateTask(task.id, {
                        description: plainText,
                        descriptionHtml: cleanHtml
                      }, currentUser?.id);
                      setIsEditingDescription(false);
                      toast.success('Description updated successfully');
                    },
                    className: "inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-2xs transition cursor-pointer"
                  },
                    React.createElement(Check, { className: "w-3 h-3" }),
                    "Save Description"
                  )
                )
              )
            )
          )
        ),

        /* BAND 4: Acceptance Criteria (Soft Tinted Open Horizontal Band — Story Only) */
        String(task.type || '').toUpperCase() === 'STORY' && (() => {
          const completedCount = criteriaList.filter(c => c.completed).length;
          const totalCount = criteriaList.length;
          const criteriaPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
          const acTextDisplay = typeof task.acceptanceCriteriaText === 'string'
            ? task.acceptanceCriteriaText
            : (typeof task.acceptanceCriteria === 'string' ? task.acceptanceCriteria : '');

          return React.createElement("div", { className: "px-4 sm:px-7 py-5 bg-[#fafbff] border-t border-indigo-100/80 space-y-3 rounded-b-2xl" },
            React.createElement("div", { className: "flex items-center justify-between flex-wrap gap-2" },
              React.createElement("div", { className: "flex items-center gap-3" },
                React.createElement("h3", { className: "text-sm font-bold text-slate-900" }, "Acceptance Criteria"),
                React.createElement("span", { className: "text-xs font-semibold text-slate-500 tabular-nums" },
                  `${completedCount} / ${totalCount} (${criteriaPercent}%)`
                ),
                totalCount > 0 && React.createElement("div", { className: "w-28 bg-slate-200/80 h-1.5 rounded-full overflow-hidden hidden sm:block" },
                  React.createElement("div", {
                    className: "bg-emerald-500 h-full rounded-full transition-all duration-300",
                    style: { width: `${criteriaPercent}%` }
                  })
                )
              ),
              React.createElement("button", {
                type: "button",
                onClick: () => setShowAddCriteria(!showAddCriteria),
                className: "inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold text-indigo-700 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 transition cursor-pointer"
              },
                "+ Add Criteria"
              )
            ),

            /* Given/When/Then Acceptance Criteria Text (Editable, Open Single-Column Band) */
            !isEditingAcText ? (
              React.createElement("div", {
                onClick: () => {
                  setEditAcText(acTextDisplay || '');
                  setIsEditingAcText(true);
                },
                className: "text-[13px] text-slate-700 hover:bg-indigo-50/40 px-2 py-1 -mx-2 rounded-lg cursor-pointer transition-colors",
                title: "Click To Edit Acceptance Criteria"
              },
                acTextDisplay && acTextDisplay.trim() !== ''
                  ? React.createElement("pre", { className: "font-mono text-xs whitespace-pre-wrap text-slate-800" }, acTextDisplay)
                  : React.createElement("span", { className: "text-slate-500 font-normal" }, "Single full-width band ready for Given / When / Then acceptance rules & verification items.")
              )
            ) : (
              React.createElement("div", { className: "p-3 bg-white rounded-xl border-2 border-indigo-400 space-y-2" },
                React.createElement("textarea", {
                  rows: 3,
                  autoFocus: true,
                  value: editAcText,
                  onChange: (e) => setEditAcText(e.target.value),
                  placeholder: "Given [context]...\nWhen [action]...\nThen [outcome]...",
                  className: "w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500 resize-y"
                }),
                React.createElement("div", { className: "flex justify-end gap-2" },
                  React.createElement("button", {
                    type: "button",
                    onClick: () => setIsEditingAcText(false),
                    className: "px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                  }, "Cancel"),
                  React.createElement("button", {
                    type: "button",
                    onClick: () => {
                      updateTask(task.id, { acceptanceCriteriaText: editAcText.trim() || null, acceptanceCriteria: criteriaList.length > 0 ? criteriaList : (editAcText.trim() || null) }, currentUser?.id);
                      setIsEditingAcText(false);
                      toast.success('Acceptance criteria updated');
                    },
                    className: "px-3 py-1 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
                  }, "Save")
                )
              )
            ),

            showAddCriteria && React.createElement("div", { className: "flex items-center gap-2 pt-1 animate-in fade-in duration-100" },
              React.createElement("input", {
                type: "text",
                autoFocus: true,
                placeholder: "Enter New Acceptance Criterion...",
                value: newCriteriaText,
                onChange: (e) => setNewCriteriaText(e.target.value),
                onKeyDown: (e) => {
                  if (e.key === 'Enter' && newCriteriaText.trim()) {
                    const updated = [...criteriaList, { id: `ac-${Date.now()}`, text: formatTitleCase(newCriteriaText.trim()), completed: false }];
                    setCriteriaList(updated);
                    updateTask(task.id, { acChecklist: updated, acceptanceCriteria: updated }, currentUser?.id);
                    setNewCriteriaText('');
                    setShowAddCriteria(false);
                    toast.success('Acceptance criterion added');
                  }
                },
                className: "flex-1 px-3 py-1.5 text-xs bg-white border border-indigo-200 rounded-lg focus:outline-none focus:border-indigo-500"
              }),
              React.createElement("button", {
                type: "button",
                onClick: () => {
                  if (newCriteriaText.trim()) {
                    const updated = [...criteriaList, { id: `ac-${Date.now()}`, text: formatTitleCase(newCriteriaText.trim()), completed: false }];
                    setCriteriaList(updated);
                    updateTask(task.id, { acChecklist: updated, acceptanceCriteria: updated }, currentUser?.id);
                    setNewCriteriaText('');
                    setShowAddCriteria(false);
                    toast.success('Acceptance criterion added');
                  }
                },
                className: "px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-2xs cursor-pointer"
              }, "Add"),
              React.createElement("button", {
                type: "button",
                onClick: () => setShowAddCriteria(false),
                className: "px-2.5 py-1.5 text-xs text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
              }, "Cancel")
            ),
            criteriaList.length > 0 && (
              React.createElement("div", { className: "divide-y divide-indigo-100/70 border-t border-indigo-100/70" },
                criteriaList.map((crit) => React.createElement("div", {
                  key: crit.id,
                  onClick: () => {
                    const updated = criteriaList.map(c => c.id === crit.id ? { ...c, completed: !c.completed } : c);
                    setCriteriaList(updated);
                    updateTask(task.id, { acChecklist: updated, acceptanceCriteria: updated }, currentUser?.id);
                  },
                  className: "flex items-start gap-3 py-2.5 px-1 hover:bg-indigo-50/40 cursor-pointer transition-colors group"
                },
                  React.createElement("input", {
                    type: "checkbox",
                    checked: crit.completed,
                    onChange: () => {},
                    className: "mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  }),
                  React.createElement("span", {
                    className: `text-xs leading-relaxed flex-1 ${crit.completed ? 'text-slate-400 line-through' : 'text-slate-800 font-medium'}`
                  }, formatTitleCase(crit.text)),
                  React.createElement("span", {
                    className: `text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-full ${
                      crit.completed ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' : 'bg-slate-100 text-slate-500'
                    }`
                  }, crit.completed ? 'Passed' : 'Pending'),
                  React.createElement("button", {
                    type: "button",
                    onClick: (e) => {
                      e.stopPropagation();
                      const updated = criteriaList.filter(c => c.id !== crit.id);
                      setCriteriaList(updated);
                      updateTask(task.id, { acChecklist: updated, acceptanceCriteria: updated }, currentUser?.id);
                      toast.success('Criterion removed');
                    },
                    className: "text-slate-300 hover:text-rose-500 p-1 opacity-0 group-hover:opacity-100 transition cursor-pointer shrink-0",
                    title: "Delete Criterion"
                  }, React.createElement(Trash2, { className: "w-3 h-3" }))
                ))
              )
            )
          );
        })(),

        /* BAND 5: Screenshots (Upload / Paste) — Shown for Bugs or when attachments exist */
        (['BUG', 'BUG_FIX'].includes(String(task.type || '').toUpperCase()) || taskAttachments.length > 0) && React.createElement("div", {
          className: "px-4 sm:px-7 py-5 bg-white border-t border-slate-100 space-y-2 rounded-b-2xl",
          onPaste: handlePasteIssueImages
        },
          React.createElement("div", { className: "flex items-center justify-between flex-wrap gap-2" },
            React.createElement("h3", { className: "text-xs font-bold text-slate-500 tracking-wider flex items-center gap-1.5" },
              React.createElement(ImageIcon, { className: "w-3.5 h-3.5 text-teal-600" }),
              "Screenshots (Upload / Paste)",
              taskAttachments.length > 0 && React.createElement("span", {
                className: "px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200"
              }, taskAttachments.length)
            ),
            React.createElement("button", {
              type: "button",
              onClick: () => imageInputRef.current && imageInputRef.current.click(),
              className: "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100/80 border border-teal-200/80 transition shadow-2xs cursor-pointer"
            },
              React.createElement(Upload, { className: "w-3 h-3" }),
              "Upload Screenshot"
            )
          ),

          /* Combined Dropzone + Clipboard Paste Target */
          React.createElement("div", {
            tabIndex: 0,
            onDragOver: (e) => { e.preventDefault(); setIsDraggingOverImages(true); },
            onDragLeave: (e) => { e.preventDefault(); setIsDraggingOverImages(false); },
            onDrop: (e) => {
              e.preventDefault();
              setIsDraggingOverImages(false);
              if (e.dataTransfer && e.dataTransfer.files) processIssueImages(e.dataTransfer.files);
            },
            onClick: () => imageInputRef.current && imageInputRef.current.click(),
            className: `border border-dashed rounded-lg px-3 py-2 cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${
              isDraggingOverImages
                ? 'border-teal-500 bg-teal-50/50 shadow-inner'
                : 'border-slate-300 bg-slate-50/50 hover:bg-slate-50 hover:border-teal-400'
            }`
          },
            React.createElement("input", {
              type: "file",
              ref: imageInputRef,
              accept: "image/*",
              multiple: true,
              className: "hidden",
              onChange: (e) => {
                if (e.target.files) processIssueImages(e.target.files);
              }
            }),
            React.createElement("div", { className: "flex items-center justify-center gap-2.5 pointer-events-none flex-wrap" },
              React.createElement("div", { className: "w-6 h-6 rounded-md bg-teal-50 text-teal-600 flex items-center justify-center shrink-0" },
                React.createElement(ImageIcon, { className: "w-3.5 h-3.5" })
              ),
              React.createElement("span", { className: "text-xs font-semibold text-slate-700" },
                "Click To Upload, Drag & Drop, Or Paste (Ctrl+V)"
              ),
              React.createElement("span", { className: "text-[10.5px] text-slate-400" },
                "• PNG, JPG, WebP, GIF, SVG"
              )
            )
          ),

          /* Gallery */
          taskAttachments.length > 0 && React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 pt-1" },
            taskAttachments.map((att, idx) =>
              React.createElement("div", {
                key: att.id || idx,
                className: "group relative bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs hover:shadow-md hover:border-teal-500 transition-all flex flex-col"
              },
                React.createElement("div", {
                  className: "h-20 bg-slate-100 flex items-center justify-center overflow-hidden cursor-pointer relative",
                  onClick: () => setPreviewImage(att)
                },
                  React.createElement("img", {
                    src: att.url || att.dataUrl,
                    alt: att.fileName,
                    className: "w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  }),
                  React.createElement("div", {
                    className: "absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2"
                  },
                    React.createElement("span", { className: "p-1 bg-white/90 rounded-full text-slate-800 shadow hover:bg-white transition" },
                      React.createElement(Eye, { className: "w-3 h-3" })
                    )
                  )
                ),
                React.createElement("div", { className: "px-2 py-1.5 bg-white flex items-center justify-between gap-1 border-t border-slate-100" },
                  React.createElement("div", { className: "min-w-0 flex-1" },
                    React.createElement("p", { className: "text-xs font-medium text-slate-800 truncate", title: att.fileName }, att.fileName),
                    React.createElement("p", { className: "text-[10px] text-slate-400" },
                      att.fileSize ? `${(att.fileSize / 1024).toFixed(0)} KB` : 'Image'
                    )
                  ),
                  React.createElement("div", { className: "flex items-center gap-1 shrink-0" },
                    React.createElement("button", {
                      type: "button",
                      title: "Download image",
                      onClick: () => handleDownloadImage(att),
                      className: "p-1 text-slate-400 hover:text-teal-600 rounded hover:bg-slate-100 cursor-pointer"
                    },
                      React.createElement(Download, { className: "w-3 h-3" })
                    ),
                    React.createElement("button", {
                      type: "button",
                      title: "Delete image",
                      onClick: () => handleDeleteImage(att.id),
                      className: "p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                    },
                      React.createElement(Trash2, { className: "w-3 h-3" })
                    )
                  )
                )
              )
            )
          )
        )
      ),

      /* TAB 2: LINKED WORK ITEMS */
      mainTab === 'links' && React.createElement("div", { className: "space-y-6" },
        task.type === 'EPIC' && React.createElement(ChildIssueList, {
          title: "Work Items in Epic",
          rows: epicChildRows,
          onOpen: openEpicChild,
          emptyMessage: "No work items in this epic."
        }),
        React.createElement(IssueLinks, { task: task, onOpen: openByTaskId })
      ),

      /* TAB 3: TRANSITIONS & LIFECYCLE */
      mainTab === 'transitions' && React.createElement("div", { className: "space-y-4" },
        React.createElement("div", { className: "flex items-center justify-between pb-2 border-b border-slate-100 flex-wrap gap-2" },
          React.createElement("div", null,
            React.createElement("h3", { className: "text-sm font-bold text-slate-800" }, "Workflow Transition History"),
            React.createElement("p", { className: "text-xs text-slate-500" }, "Chronological audit trail of all state transitions and durations in status.")
          ),
          React.createElement("button", {
            type: "button",
            onClick: () => setShowWorkflowModal(true),
            className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200/60 transition cursor-pointer"
          },
            React.createElement(GitBranch, { className: "w-3.5 h-3.5" }),
            "View Visual Workflow"
          )
        ),
        statusTransitions.length === 0 ? (
          React.createElement("div", { className: "text-center py-10 bg-slate-50/50 rounded-xl border border-dashed border-slate-200" },
            React.createElement(Clock, { className: "w-8 h-8 text-slate-300 mx-auto mb-2" }),
            React.createElement("p", { className: "text-xs text-slate-500 font-medium" }, "No state transitions recorded yet for this issue.")
          )
        ) : (
          React.createElement("div", { className: "space-y-2.5" },
            React.createElement("div", { className: "grid grid-cols-[minmax(0,1fr)_180px] max-sm:grid-cols-1 text-xs font-semibold text-slate-500 pb-1.5 border-b border-slate-200/80 px-1" },
              React.createElement("div", null, "Transition Lifecycle"),
              React.createElement("div", { className: "whitespace-nowrap flex items-center gap-1.5" },
                React.createElement(Clock, { className: "w-3.5 h-3.5 text-slate-400" }),
                " Time in Source Status"
              )
            ),
            statusTransitions.map((transition) => (
              React.createElement("div", {
                key: transition.id,
                className: "grid grid-cols-[minmax(0,1fr)_180px] max-sm:grid-cols-1 items-center p-3 rounded-xl bg-slate-50/60 hover:bg-slate-50 border border-slate-200/80 transition-colors gap-2"
              },
                React.createElement("div", { className: "flex items-center min-w-0" }, renderTransitionDetails(transition)),
                React.createElement("div", { className: "flex items-center pt-1 sm:pt-0" },
                  React.createElement("span", { className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white text-slate-700 font-mono text-[11px] font-bold tabular-nums border border-slate-200/80 shadow-2xs" },
                    timeInSourceStatusFor(transition)
                  )
                )
              )
            ))
          )
        )
      ),

      /* TAB 4: COMMENTS & DISCUSSION */
      mainTab === 'comments' && React.createElement("div", { className: "space-y-4" },
        React.createElement("div", { className: "pb-2 border-b border-slate-100" },
          React.createElement("h3", { className: "text-sm font-bold text-slate-800" }, "Discussion & Activity Feed"),
          React.createElement("p", { className: "text-xs text-slate-500" }, "Collaborate, leave remarks, and mention team members.")
        ),
        /* Pinned Comments Banner (as seen in Emirates Jira video 46:30) */
        React.createElement("div", {
          className: "p-3 rounded-xl bg-blue-50/80 border border-blue-200/70 text-xs text-blue-800 flex items-start gap-2.5 shadow-2xs"
        },
          React.createElement(Pin, { className: "w-4 h-4 text-blue-600 shrink-0 mt-0.5" }),
          React.createElement("div", { className: "leading-relaxed" },
            React.createElement("span", { className: "font-bold text-blue-900" }, "Pinned Comments: "),
            "You can pin up to five comments to highlight key decisions or root cause notes. Pinned comments appear above all other comments."
          )
        ),
        React.createElement(CommentsThread, {
          task: task,
          onImageClick: (src) => setPreviewImage({ url: src, fileName: 'Comment Screenshot.png' })
        })
      )
    )
    ),

    pendingColumn && /*#__PURE__*/
    React.createElement("div", {
      className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm",
      onClick: () => setPendingColumn(null) }, /*#__PURE__*/

    React.createElement("div", {
      className: "w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden",
      onClick: (e) => e.stopPropagation(),
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Confirm status transition" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between px-5 py-3.5 border-b border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 min-w-0" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold tracking-wider text-slate-400" }, "New Status"

    ), /*#__PURE__*/
    React.createElement("span", {
      className: `inline-flex items-center px-2 py-0.5 rounded text-[11px] leading-[18px] font-bold tracking-wide ${getStatusColor(statusForColumn(pendingColumn))}` },

    columnLabel[pendingColumn]
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setPendingColumn(null),
      "aria-label": "Close",
      className: "text-slate-400 hover:text-slate-600" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "p-5 space-y-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", {
      htmlFor: "transition-comment",
      className: "block text-[10px] font-bold tracking-wider text-slate-500 mb-1.5" },
    "Comment"
    ), /*#__PURE__*/
    React.createElement("textarea", {
      id: "transition-comment",
      value: transitionComment,
      onChange: (e) => setTransitionComment(e.target.value),
      onKeyDown: (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
          e.preventDefault();
          confirmPendingTransition();
        }
      },
      placeholder: "Add a comment…",
      rows: 3,
      autoFocus: true,
      "data-testid": "transition-comment-input",
      className: "w-full rounded-xl border border-[#e2e5ea] bg-white px-3 py-2 fe-control resize-y focus:outline-none focus:border-[#0052cc] focus:ring-2 focus:ring-[#0052cc]/15" }
    )
    ), /*#__PURE__*/
    React.createElement("p", { className: "fe-meta" }, "This move follows the project workflow:",
    ' ',
    isCancelled ? 'Cancelled' : columnLabel[currentColumn], " →", ' ',
    columnLabel[pendingColumn], "."
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-100 bg-slate-50" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setPendingColumn(null),
      className: "btn-secondary btn-sm" },
    "Cancel"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: confirmPendingTransition,
      className: "btn-primary btn-sm",
      "data-testid": "transition-confirm" },
    "Continue"

    )
    )
    )
    ),



    showWorkflowModal && /*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm", onClick: () => { setShowWorkflowModal(false); setIsEditingIterationWorkflow(false); } }, /*#__PURE__*/
    React.createElement("div", { className: `w-full ${isInitiative ? 'max-w-4xl h-[80vh]' : 'max-w-3xl min-h-[340px] max-h-[85vh]'} bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col`, onClick: (e) => e.stopPropagation() }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between px-5 py-3.5 border-b border-slate-100 flex-shrink-0" },
      React.createElement("div", { className: "flex items-center gap-3" },
        React.createElement("h3", { className: "fe-control flex items-center gap-2" },
          React.createElement(GitBranch, { className: "w-4 h-4 text-[#0052cc]" }),
          isInitiative ? 'Initiative Workflow' : `${formatTitleCase(project?.name || 'Project')} — Default Workflow`
        ),
        !isInitiative && React.createElement("button", {
          type: "button",
          onClick: () => setIsEditingIterationWorkflow((prev) => !prev),
          className: `inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition cursor-pointer ${
            isEditingIterationWorkflow
              ? 'text-slate-700 bg-slate-100 hover:bg-slate-200 border-slate-200'
              : 'text-[#0747a6] bg-[#deebff] hover:bg-[#cde1ff] border-[#0052cc]/30'
          }`
        },
          React.createElement(isEditingIterationWorkflow ? X : Pencil, { className: "w-3 h-3" }),
          isEditingIterationWorkflow ? "Cancel Edit" : "Modify"
        )
      ),
      React.createElement("button", { type: "button", onClick: () => { setShowWorkflowModal(false); setIsEditingIterationWorkflow(false); }, className: "text-slate-400 hover:text-slate-600 cursor-pointer" },
        React.createElement(X, { className: "w-4 h-4" })
      )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-h-0 overflow-y-auto" },
    isInitiative ? /*#__PURE__*/
    React.createElement(InitiativeWorkflowDiagram, { status: task.status, previousStatus: task.initiativePreviousStatus }) :
    React.createElement(DefaultIterationWorkflowView, {
      workflow: iterationWorkflow,
      currentStatus: task.status,
      isEditing: isEditingIterationWorkflow,
      onDoneEditing: () => setIsEditingIterationWorkflow(false),
      onSelectStage: handleSelectIterationWorkflowStage,
      onSaveWorkflow: handleSaveIterationWorkflow
    })
    )
    )
    ),

    React.createElement(EditTaskModal, {
      isOpen: showEditModal,
      task: task,
      onClose: () => setShowEditModal(false)
    }),

    React.createElement(ConfirmDialog, {
      isOpen: showDeleteConfirm,
      onClose: () => setShowDeleteConfirm(false),
      onConfirm: handleConfirmDelete,
      title: `Delete ${task?.type ? String(task.type).toLowerCase() : 'Work Item'}`,
      message: `Are you sure you want to delete "${task?.key || ''} ${task?.title || ''}"? This action cannot be undone.`,
      confirmLabel: "Delete",
      danger: true
    }),

    showAddFieldModal && unfilledTypeFields.length > 0 && React.createElement("div", {
      className: "fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in",
      onClick: () => setShowAddFieldModal(false)
    },
      React.createElement("div", {
        className: "bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4 animate-scale-in",
        onClick: (e) => e.stopPropagation()
      },
        React.createElement("div", { className: "flex items-center justify-between pb-2.5 border-b border-slate-100" },
          React.createElement("div", { className: "flex items-center gap-2" },
            React.createElement("div", { className: "w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center border border-teal-200/70" },
              React.createElement(Plus, { className: "w-4 h-4" })
            ),
            React.createElement("div", null,
              React.createElement("h3", { className: "text-sm font-bold text-slate-800" }, "Add Field"),
              React.createElement("p", { className: "text-[11px] text-slate-500" },
                `Select An Unfilled ${formatTitleCase((task.type || 'TASK').replace(/_/g, ' '))} Field`
              )
            )
          ),
          React.createElement("button", {
            type: "button",
            onClick: () => setShowAddFieldModal(false),
            className: "p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          }, React.createElement(X, { className: "w-4 h-4" }))
        ),

        React.createElement("form", { onSubmit: handleSaveAddedField, className: "space-y-3.5" },
          React.createElement("div", { className: "space-y-1" },
            React.createElement("label", { className: "block text-xs font-semibold text-slate-700" }, "Field Name"),
            React.createElement("select", {
              value: addFieldKey,
              onChange: (e) => {
                setAddFieldKey(e.target.value);
                setAddFieldValue('');
              },
              className: "w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-teal-500"
            },
              unfilledTypeFields.map((f) =>
                React.createElement("option", { key: f.key, value: f.key }, formatTitleCase(f.label))
              )
            )
          ),

          React.createElement("div", { className: "space-y-1" },
            React.createElement("label", { className: "block text-xs font-semibold text-slate-700" }, "Field Value"),
            (() => {
              const selectedDef = unfilledTypeFields.find((f) => f.key === addFieldKey) || unfilledTypeFields[0];
              const activeKey = selectedDef?.key || addFieldKey;
              if (activeKey === 'assignee' || activeKey === 'reporter') {
                const list = activeKey === 'assignee' ? filteredAssigneeUsers : filteredReporterUsers;
                return React.createElement("select", {
                  value: addFieldValue,
                  onChange: (e) => setAddFieldValue(e.target.value),
                  className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-teal-500"
                },
                  React.createElement("option", { value: "" }, `Select ${formatTitleCase(selectedDef?.label || 'Member')}...`),
                  list.map((u) => React.createElement("option", { key: u.id, value: u.id }, formatTitleCase(u.name)))
                );
              }
              if (activeKey === 'priority') {
                return React.createElement("select", {
                  value: addFieldValue,
                  onChange: (e) => setAddFieldValue(e.target.value),
                  className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-teal-500"
                },
                  React.createElement("option", { value: "" }, "Select Priority..."),
                  ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) =>
                    React.createElement("option", { key: p, value: p }, formatTitleCase(p))
                  )
                );
              }
              if (activeKey === 'status') {
                return React.createElement("select", {
                  value: addFieldValue,
                  onChange: (e) => setAddFieldValue(e.target.value),
                  className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-teal-500"
                },
                  React.createElement("option", { value: "" }, "Select Status..."),
                  ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'TESTING', 'BLOCKED', 'DONE'].map((st) =>
                    React.createElement("option", { key: st, value: st }, formatTitleCase(STATUS_BADGE_LABEL[st] || st))
                  )
                );
              }
              if (activeKey === 'resolution') {
                return React.createElement("select", {
                  value: addFieldValue,
                  onChange: (e) => setAddFieldValue(e.target.value),
                  className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-teal-500"
                },
                  React.createElement("option", { value: "" }, "Select Resolution..."),
                  [
                    { val: 'DONE', label: 'Done' },
                    { val: 'FIXED', label: 'Fixed' },
                    { val: 'WONT_DO', label: "Won't Do" },
                    { val: 'DUPLICATE', label: 'Duplicate' },
                    { val: 'CANNOT_REPRODUCE', label: 'Cannot Reproduce' },
                    { val: 'CANCELLED', label: 'Cancelled' }
                  ].map((opt) => React.createElement("option", { key: opt.val, value: opt.val }, opt.label))
                );
              }
              if (activeKey === 'parentId') {
                const allowedTypes = selectedDef?.allowedTypes || ['EPIC', 'STORY', 'TASK'];
                const candidateParents = tasks.filter((t) =>
                  t.projectId === task.projectId &&
                  t.id !== task.id &&
                  allowedTypes.includes(String(t.type || '').toUpperCase())
                );
                return React.createElement("select", {
                  value: addFieldValue,
                  onChange: (e) => setAddFieldValue(e.target.value),
                  className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-teal-500"
                },
                  React.createElement("option", { value: "" }, `Select ${formatTitleCase(selectedDef?.label || 'Parent')}...`),
                  candidateParents.map((p) => {
                    const pk = resolveIssueKey(project, p);
                    return React.createElement("option", { key: p.id, value: p.id },
                      `${pk ? `[${pk.toUpperCase()}] ` : ''}${formatTitleCase(p.title)}`
                    );
                  })
                );
              }
              if (activeKey === 'sprint') {
                return React.createElement("select", {
                  value: addFieldValue,
                  onChange: (e) => setAddFieldValue(e.target.value),
                  className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-teal-500"
                },
                  React.createElement("option", { value: "" }, "Select Sprint / Iteration..."),
                  projectSprints.map((s) => {
                    const formattedName = /^\d+(\.\d+)?$/.test((s.name || '').trim()) ? `Sprint ${s.name}` : formatTitleCase(s.name);
                    return React.createElement("option", { key: s.id, value: s.id },
                      `${formattedName} (${formatTitleCase(s.status || 'Planned')})`
                    );
                  })
                );
              }
              if (activeKey === 'severity') {
                return React.createElement("select", {
                  value: addFieldValue,
                  onChange: (e) => setAddFieldValue(e.target.value),
                  className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-teal-500"
                },
                  React.createElement("option", { value: "" }, "Select Severity..."),
                  ['S1 - Critical', 'S2 - Major', 'S3 - Moderate', 'S4 - Low'].map((opt) =>
                    React.createElement("option", { key: opt, value: opt }, opt)
                  )
                );
              }
              if (activeKey === 'environment') {
                return React.createElement("select", {
                  value: addFieldValue,
                  onChange: (e) => setAddFieldValue(e.target.value),
                  className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-teal-500"
                },
                  React.createElement("option", { value: "" }, "Select Environment..."),
                  ['Dev', 'Pre-Prod', 'Prod'].map((opt) =>
                    React.createElement("option", { key: opt, value: opt }, opt)
                  )
                );
              }
              if (activeKey === 'reproducible') {
                return React.createElement("select", {
                  value: addFieldValue,
                  onChange: (e) => setAddFieldValue(e.target.value),
                  className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-teal-500"
                },
                  React.createElement("option", { value: "" }, "Select Reproducible..."),
                  ['Yes', 'No', 'Intermittent'].map((opt) =>
                    React.createElement("option", { key: opt, value: opt }, opt)
                  )
                );
              }
              if (activeKey === 'targetStartDate' || activeKey === 'dueDate') {
                return React.createElement("input", {
                  type: "date",
                  value: addFieldValue,
                  onChange: (e) => setAddFieldValue(e.target.value),
                  className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                });
              }
              if (activeKey === 'storyPoints') {
                return React.createElement("div", { className: "space-y-2" },
                  React.createElement("input", {
                    type: "number",
                    min: 0,
                    max: 100,
                    value: addFieldValue,
                    onChange: (e) => setAddFieldValue(e.target.value),
                    placeholder: "e.g. 3, 5, 8",
                    className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                  }),
                  React.createElement("div", { className: "flex flex-wrap gap-1" },
                    [1, 2, 3, 5, 8, 13, 21].map((pts) => React.createElement("button", {
                      key: pts,
                      type: "button",
                      onClick: () => setAddFieldValue(String(pts)),
                      className: `text-[10px] px-2 py-0.5 rounded border cursor-pointer ${
                        String(addFieldValue) === String(pts)
                          ? 'bg-teal-600 text-white font-bold border-teal-600'
                          : 'bg-slate-50 text-slate-700 hover:bg-teal-50 border-slate-200'
                      }`
                    }, `${pts} SP`))
                  )
                );
              }
              if (activeKey === 'estimatedHours' || activeKey === 'loggedHours') {
                return React.createElement("input", {
                  type: "number",
                  min: 0.5,
                  step: "0.5",
                  value: addFieldValue,
                  onChange: (e) => setAddFieldValue(e.target.value),
                  placeholder: "e.g. 4, 8",
                  className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                });
              }
              if (['rootCause', 'stepsToReproduce', 'expectedResult', 'actualResult'].includes(activeKey)) {
                return React.createElement("textarea", {
                  rows: 3,
                  value: addFieldValue,
                  onChange: (e) => setAddFieldValue(e.target.value),
                  placeholder: `Enter ${formatTitleCase(selectedDef?.label || 'Value')}...`,
                  className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500 resize-y"
                });
              }
              return React.createElement("input", {
                type: "text",
                value: addFieldValue,
                onChange: (e) => setAddFieldValue(e.target.value),
                placeholder: activeKey === 'modules'
                  ? 'e.g. Core Platform, Checkout (comma separated)'
                  : activeKey === 'labels'
                  ? 'e.g. Frontend, Checkout (comma separated)'
                  : `Enter ${formatTitleCase(selectedDef?.label || 'Value')}...`,
                className: "w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
              });
            })()
          ),

          React.createElement("div", { className: "flex items-center justify-end gap-2 pt-2 border-t border-slate-100" },
            React.createElement("button", {
              type: "button",
              onClick: () => setShowAddFieldModal(false),
              className: "px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            }, "Cancel"),
            React.createElement("button", {
              type: "submit",
              className: "inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-2xs cursor-pointer"
            },
              React.createElement(Check, { className: "w-3.5 h-3.5" }),
              "Save Field"
            )
          )
        )
      )
    ),

    previewImage && React.createElement("div", {
      className: "fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-[80] animate-fade-in",
      onClick: () => setPreviewImage(null)
    },
      React.createElement("div", {
        className: "bg-white rounded-2xl max-w-4xl w-full p-4 shadow-2xl space-y-3 animate-scale-in max-h-[92vh] flex flex-col",
        onClick: (e) => e.stopPropagation()
      },
        React.createElement("div", { className: "flex items-center justify-between pb-2 border-b border-slate-200" },
          React.createElement("div", { className: "flex items-center gap-2 truncate pr-2" },
            React.createElement(ImageIcon, { className: "w-4 h-4 text-teal-600 shrink-0" }),
            React.createElement("span", { className: "font-bold text-sm text-slate-800 truncate" }, previewImage.fileName),
            React.createElement("span", { className: "text-xs text-slate-400 shrink-0" },
              previewImage.fileSize ? `(${(previewImage.fileSize / 1024).toFixed(0)} KB)` : ''
            )
          ),
          React.createElement("div", { className: "flex items-center gap-2" },
            React.createElement("button", {
              type: "button",
              onClick: () => handleDownloadImage(previewImage),
              className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer transition"
            },
              React.createElement(Download, { className: "w-3.5 h-3.5" }),
              "Download"
            ),
            React.createElement("button", {
              type: "button",
              onClick: () => setPreviewImage(null),
              className: "p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            },
              React.createElement(X, { className: "w-4 h-4" })
            )
          )
        ),
        React.createElement("div", { className: "flex-1 overflow-auto flex items-center justify-center bg-slate-900/95 rounded-xl p-3 min-h-[300px]" },
          React.createElement("img", {
            src: previewImage.url || previewImage.dataUrl,
            alt: previewImage.fileName,
            className: "max-w-full max-h-[75vh] object-contain rounded-lg shadow-xl"
          })
        )
      )
    )

    ));

};

const WorkflowDiagram = ({ workflow, teams, users }) => {
  const { nodes, edges } = useMemo(() => workflowToFlowElements(workflow, teams, users, null), [workflow, teams, users]);
  return (
    <div className="relative w-full h-full flex flex-col bg-[#f8fafc]">
      <div className="flex-1 min-h-0">
        <ReactFlow
          key={`${workflow?.id || 'wf'}-${workflow?.updatedAt || ''}`}
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView={true}
          fitViewOptions={{ padding: 0.15 }}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          panOnScroll={true}
          zoomOnScroll={true}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant="dots" gap={18} size={1.2} color="#cbd3dd" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <div className="border-t border-[#eef0f3] bg-white px-4 py-2 flex flex-wrap items-center justify-between text-[10.5px] text-[#64748b]">
        <span>Standard Jira-style Workflow</span>
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <li className="flex items-center gap-1.5">
            <svg width="18" height="6" aria-hidden="true"><line x1="1" y1="3" x2="17" y2="3" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round"/></svg>
            Transition
          </li>
          <li className="flex items-center gap-1.5">
            <svg width="18" height="6" aria-hidden="true"><line x1="1" y1="3" x2="17" y2="3" stroke="#10b981" strokeWidth="2" strokeLinecap="round"/></svg>
            To Done
          </li>
          <li className="flex items-center gap-1.5">
            <svg width="18" height="6" aria-hidden="true"><line x1="1" y1="3" x2="17" y2="3" stroke="#dc2626" strokeWidth="2" strokeLinecap="round"/></svg>
            To a Bug Fix stage
          </li>
          <li className="flex items-center gap-1.5">
            <svg width="18" height="6" aria-hidden="true"><line x1="1" y1="3" x2="17" y2="3" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 3" strokeLinecap="round"/></svg>
            Back to an earlier stage
          </li>
        </ul>
      </div>
    </div>
  );
};

// Shown when a project has no dedicated Workflow record: a literal, read-only
// rendering of the same TO DO / IN PROGRESS / DONE matrix that governs the
// Live Iteration board (sprintBoardTransitions.ts) — never a fabricated flow.
const DefaultTransitionDiagram = () => /*#__PURE__*/
React.createElement("div", { className: "h-full flex items-center justify-center p-8" }, /*#__PURE__*/
React.createElement("div", { className: "flex items-center gap-4" },
BOARD_COLUMNS.map((col, idx) => /*#__PURE__*/
React.createElement(React.Fragment, { key: col }, /*#__PURE__*/
React.createElement("div", { className: "px-5 py-3 rounded-xl border-2 border-[#0052cc] bg-[#deebff] text-[#0747a6] font-bold text-sm" },
columnLabel[col]
),
idx < BOARD_COLUMNS.length - 1 && /*#__PURE__*/React.createElement("span", { className: "text-slate-400 text-lg" }, "→")
)
)
)
);

const ITERATION_STAGE_STATUS_OPTIONS = [
  { value: 'TODO', label: 'To Do' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'IN_REVIEW', label: 'In Review' },
  { value: 'TESTING', label: 'Testing' },
  { value: 'BUG_FIX', label: 'Bug Fix' },
  { value: 'RETEST', label: 'Re-test' },
  { value: 'BLOCKED', label: 'Blocked' },
  { value: 'DONE', label: 'Done' },
];

const DEFAULT_ITERATION_STAGES = [
  { id: 'iter-todo', name: 'To Do', type: 'TODO', order: 0 },
  { id: 'iter-in-progress', name: 'In Progress', type: 'IN_PROGRESS', order: 1 },
  { id: 'iter-done', name: 'Done', type: 'DONE', order: 2 },
];

/**
 * Iteration work-item Default Workflow view (2nd image layout: To Do -> In Progress -> Done)
 * with inline stage customization and DB persistence (wf-iter-${projectId} + work item status).
 */
const DefaultIterationWorkflowView = ({
  workflow,
  currentStatus,
  isEditing,
  onDoneEditing,
  onSelectStage,
  onSaveWorkflow,
}) => {
  const orderedStages = useMemo(() => {
    const raw = Array.isArray(workflow?.stages) && workflow.stages.length > 0
      ? workflow.stages
      : DEFAULT_ITERATION_STAGES;
    return [...raw].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [workflow]);

  const [stagesDraft, setStagesDraft] = useState(orderedStages);
  const [newStageName, setNewStageName] = useState('');
  const [newStageType, setNewStageType] = useState('IN_REVIEW');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setStagesDraft(orderedStages);
    if (isEditing) setFeedback(null);
  }, [orderedStages, isEditing]);

  const activeStageId = useMemo(() => {
    const normalized = String(currentStatus || 'TODO').toUpperCase();
    const exactMatch = orderedStages.find(
      (s) => String(s.type || '').toUpperCase() === normalized
    );
    if (exactMatch) return exactMatch.id;
    const col = columnOfStatus(normalized);
    const colMatch = orderedStages.find(
      (s) => columnOfStatus(String(s.type || '').toUpperCase()) === col
    );
    return colMatch?.id || null;
  }, [orderedStages, currentStatus]);

  const handleStageClick = (stage) => {
    if (!onSelectStage) return;
    const res = onSelectStage(stage);
    if (res && res.ok === false) {
      setFeedback({ type: 'error', text: res.reason || 'Could not update status.' });
    } else {
      setFeedback({ type: 'success', text: `Status updated to "${stage.name}".` });
    }
  };

  const handleMoveDraft = (idx, dir) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= stagesDraft.length) return;
    const copy = [...stagesDraft];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    setStagesDraft(copy.map((s, i) => ({ ...s, order: i })));
  };

  const handleUpdateDraft = (idx, patch) => {
    setStagesDraft((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    );
  };

  const handleRemoveDraft = (idx) => {
    if (stagesDraft.length <= 2) return;
    setStagesDraft((prev) =>
      prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order: i }))
    );
  };

  const handleAddDraftStage = () => {
    const trimmed = newStageName.trim();
    if (!trimmed) return;
    const nextStage = {
      id: `iter-${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'stage'}-${Date.now().toString(36)}`,
      name: trimmed,
      type: newStageType,
      order: stagesDraft.length,
    };
    setStagesDraft((prev) => [...prev, nextStage]);
    setNewStageName('');
  };

  const handleSave = async () => {
    if (!onSaveWorkflow) return;
    const hasBlank = stagesDraft.some((s) => !String(s.name || '').trim());
    if (hasBlank) {
      setFeedback({ type: 'error', text: 'All stage names must be non-empty.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    const res = await onSaveWorkflow(stagesDraft);
    setSaving(false);
    if (res && res.ok === false) {
      setFeedback({ type: 'error', text: res.error || 'Failed to save workflow changes.' });
      return;
    }
    setFeedback({ type: 'success', text: 'Default workflow saved to database.' });
    if (onDoneEditing) onDoneEditing();
  };

  if (isEditing) {
    return (/*#__PURE__*/
      React.createElement("div", { className: "p-6 space-y-5" },
        React.createElement("div", { className: "flex items-center justify-between gap-3 flex-wrap" },
          React.createElement("div", null,
            React.createElement("h4", { className: "text-sm font-bold text-slate-800" }, "Customize Default Iteration Workflow"),
            React.createElement("p", { className: "text-xs text-slate-500 mt-0.5" }, "Changes here apply to iteration work-item workflows and are saved to the database without changing the Project Workspace pipeline.")
          ),
          React.createElement("button", {
            type: "button",
            onClick: () => setStagesDraft(DEFAULT_ITERATION_STAGES),
            className: "px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
          }, "Reset Default")
        ),
        feedback && React.createElement("div", {
          className: `px-3 py-2 rounded-lg text-xs font-medium border ${
            feedback.type === 'error'
              ? 'bg-red-50 text-red-700 border-red-200'
              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
          }`
        }, feedback.text),
        React.createElement("div", { className: "space-y-2.5" },
          stagesDraft.map((stage, idx) =>
            React.createElement("div", {
              key: stage.id || idx,
              className: "flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50/70"
            },
              React.createElement("div", { className: "flex items-center gap-1" },
                React.createElement("button", {
                  type: "button",
                  disabled: idx === 0,
                  onClick: () => handleMoveDraft(idx, -1),
                  title: "Move left",
                  className: "p-1 rounded bg-white border border-slate-200 text-slate-500 hover:text-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                }, React.createElement(ArrowLeft, { className: "w-3.5 h-3.5" })),
                React.createElement("button", {
                  type: "button",
                  disabled: idx === stagesDraft.length - 1,
                  onClick: () => handleMoveDraft(idx, 1),
                  title: "Move right",
                  className: "p-1 rounded bg-white border border-slate-200 text-slate-500 hover:text-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                }, React.createElement(ArrowRight, { className: "w-3.5 h-3.5" }))
              ),
              React.createElement("input", {
                type: "text",
                value: stage.name,
                onChange: (e) => handleUpdateDraft(idx, { name: e.target.value }),
                placeholder: "Stage label",
                className: "flex-1 min-w-[140px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0052cc]/30 focus:border-[#0052cc]"
              }),
              React.createElement("select", {
                value: String(stage.type || 'IN_PROGRESS').toUpperCase(),
                onChange: (e) => handleUpdateDraft(idx, { type: e.target.value }),
                className: "px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0052cc]/30 focus:border-[#0052cc]"
              },
                ITERATION_STAGE_STATUS_OPTIONS.map((opt) =>
                  React.createElement("option", { key: opt.value, value: opt.value }, opt.label)
                )
              ),
              React.createElement("button", {
                type: "button",
                disabled: stagesDraft.length <= 2,
                onClick: () => handleRemoveDraft(idx),
                title: stagesDraft.length <= 2 ? "At least 2 stages required" : "Remove stage",
                className: "p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition"
              }, React.createElement(Trash2, { className: "w-4 h-4" }))
            )
          )
        ),
        React.createElement("div", { className: "flex items-center gap-2 pt-2 border-t border-slate-100 flex-wrap" },
          React.createElement("input", {
            type: "text",
            value: newStageName,
            onChange: (e) => setNewStageName(e.target.value),
            onKeyDown: (e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddDraftStage();
              }
            },
            placeholder: "New stage name (e.g. In Review)",
            className: "flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0052cc]/30 focus:border-[#0052cc]"
          }),
          React.createElement("select", {
            value: newStageType,
            onChange: (e) => setNewStageType(e.target.value),
            className: "px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
          },
            ITERATION_STAGE_STATUS_OPTIONS.map((opt) =>
              React.createElement("option", { key: opt.value, value: opt.value }, opt.label)
            )
          ),
          React.createElement("button", {
            type: "button",
            disabled: !newStageName.trim(),
            onClick: handleAddDraftStage,
            className: "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#0747a6] bg-[#deebff] hover:bg-[#cde1ff] border border-[#0052cc]/30 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed transition"
          },
            React.createElement(Plus, { className: "w-3.5 h-3.5" }),
            "Add Stage"
          )
        ),
        React.createElement("div", { className: "flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100" },
          React.createElement("button", {
            type: "button",
            onClick: onDoneEditing,
            className: "px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
          }, "Cancel"),
          React.createElement("button", {
            type: "button",
            disabled: saving,
            onClick: handleSave,
            className: "inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#0052cc] hover:bg-[#0747a6] disabled:opacity-60 transition cursor-pointer"
          },
            React.createElement(Check, { className: "w-3.5 h-3.5" }),
            saving ? "Saving..." : "Save Workflow"
          )
        )
      )
    );
  }

  return (/*#__PURE__*/
    React.createElement("div", { className: "h-full min-h-[300px] flex flex-col items-center justify-center p-8 gap-5" },
      React.createElement("div", { className: "flex flex-col items-center justify-center gap-2.5" },
        orderedStages.map((stage, idx) => {
          const isActive = stage.id === activeStageId;
          return React.createElement(React.Fragment, { key: stage.id || `${stage.name}-${idx}` },
            React.createElement("button", {
              type: "button",
              onClick: () => handleStageClick(stage),
              title: isActive ? `Current status: ${stage.name}` : `Move work item to ${stage.name}`,
              className: `min-w-[180px] text-center px-6 py-3 rounded-xl border-2 border-[#0052cc] bg-[#deebff] text-[#0747a6] font-bold text-sm transition cursor-pointer hover:bg-[#cfe2ff] ${
                isActive ? 'ring-2 ring-offset-2 ring-[#0052cc] shadow-sm' : ''
              }`
            }, stage.name),
            idx < orderedStages.length - 1 &&
              React.createElement("span", { className: "text-slate-400 text-lg leading-none select-none" }, "↓")
          );
        })
      ),
      feedback ? React.createElement("p", {
        className: `text-xs font-medium ${feedback.type === 'error' ? 'text-red-600' : 'text-emerald-700'}`
      }, feedback.text) : React.createElement("p", { className: "text-[11px] text-slate-400" },
        "Click a stage to update work item status • Click Modify above to customize stages"
      )
    )
  );
};


/**
 * Read-only rendering of the Initiative workflow: the linear 10-stage chain
 * with the current stage highlighted, the On Hold side branch (with its resume
 * target) and the terminal Completed state.
 */
const InitiativeWorkflowDiagram =


({ status, previousStatus }) => {
  const onHold = status === 'ON_HOLD';
  const activeStatus = onHold ?
  undefined :
  initiativeBoardColumn(status);
  const activeIdx = activeStatus ? INITIATIVE_WORKFLOW_CHAIN.indexOf(activeStatus) : -1;
  const pausedFrom = onHold && previousStatus ? initiativeBoardColumn(previousStatus) : undefined;

  return (/*#__PURE__*/
    React.createElement("div", { className: "h-full overflow-auto p-6 space-y-6" }, /*#__PURE__*/
    React.createElement("div", { className: "flex flex-wrap items-center gap-2" },
    INITIATIVE_WORKFLOW_CHAIN.map((s, i) => {
      const isCurrent = !onHold && s === activeStatus;
      const isPausedSource = onHold && pausedFrom !== undefined && s === pausedFrom;
      const isPast = activeIdx >= 0 && i < activeIdx;
      const isTerminal = s === 'COMPLETED';
      return (/*#__PURE__*/
        React.createElement(React.Fragment, { key: s }, /*#__PURE__*/
        React.createElement("div", {
          className: `px-4 py-2.5 rounded-xl border-2 text-xs font-bold text-center ${
          isCurrent ?
          'border-[#0052cc] bg-[#deebff] text-[#0747a6] shadow-md' :
          isPausedSource ?
          'border-amber-400 bg-amber-50 text-amber-800 shadow-md' :
          isPast ?
          'border-emerald-300 bg-emerald-50 text-emerald-700' :
          'border-slate-200 bg-slate-50 text-slate-500'}` }, /*#__PURE__*/


        React.createElement("div", null, getStatusLabel(s)), /*#__PURE__*/
        React.createElement("div", { className: "text-[9px] font-bold tracking-wide mt-0.5" },
        isCurrent ? /*#__PURE__*/
        React.createElement("span", { className: "text-[#0052cc]" }, "Current stage") :
        isPausedSource ? /*#__PURE__*/
        React.createElement("span", { className: "text-amber-600" }, "Paused here") :
        isTerminal ? /*#__PURE__*/
        React.createElement("span", { className: "text-slate-400" }, "Terminal") :
        isPast ? /*#__PURE__*/
        React.createElement("span", { className: "text-emerald-500" }, "Done") : /*#__PURE__*/

        React.createElement("span", { className: "text-slate-300" }, "Pending")

        )
        ),
        i < INITIATIVE_WORKFLOW_CHAIN.length - 1 && /*#__PURE__*/React.createElement(ArrowRight, { className: "w-4 h-4 text-slate-300 flex-shrink-0" })
        ));

    })
    ), /*#__PURE__*/


    React.createElement("div", {
      className: `rounded-xl border-2 border-dashed p-4 ${
      onHold ? 'border-amber-400 bg-amber-50' : 'border-slate-200 bg-slate-50'}` }, /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-3 flex-wrap" }, /*#__PURE__*/
    React.createElement("span", {
      className: `px-3 py-1.5 rounded-lg border-2 text-xs font-bold ${
      onHold ? 'border-amber-400 bg-amber-100 text-amber-800' : 'border-slate-300 bg-white text-slate-500'}` },

    "On Hold",

    onHold && /*#__PURE__*/React.createElement("span", { className: "block text-[9px] font-bold tracking-wide" }, "Current stage")
    ), /*#__PURE__*/
    React.createElement(ArrowRight, { className: "w-4 h-4 text-slate-300" }), /*#__PURE__*/
    React.createElement("span", { className: "fe-meta leading-relaxed" },
    onHold ?
    pausedFrom ?
    `Paused from ${getStatusLabel(pausedFrom)} — the only move is back to ${getStatusLabel(pausedFrom)}.` :
    'Paused — no stage recorded to resume to.' :
    'Entered from Assessment through Validation; it always resumes to the exact stage it was paused from. Never available from Backlog or Completed.'
    )
    )
    ), /*#__PURE__*/

    React.createElement("p", { className: "fe-meta" }, "Initiatives advance exactly one stage forward or back per move. Completed is final."

    )
    ));

};