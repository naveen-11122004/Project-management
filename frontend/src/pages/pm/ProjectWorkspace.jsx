import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import {
  ArrowLeft, GitBranch, CalendarRange, ClipboardList, Users, Activity,
  LayoutDashboard, Columns, Plus, Settings, ChevronRight, ChevronLeft, ChevronUp, ChevronDown, AlertCircle,
  MoreVertical, Pencil, ArrowRight, Star, Check, RotateCcw, X,
  PieChart as PieIcon, CheckCircle2, ShieldAlert, Calendar as CalendarIcon,
  BarChart3, Flag, Package, Link2, Zap, Search, Download, Clock,
  AlertTriangle, MessageSquare, EyeOff, SlidersHorizontal, Filter,
  HardDrive, Layers, ListTodo, ListTree, UserPlus } from
'lucide-react';
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts';
import { toast } from 'sonner';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { canManageWorkflow, getEffectiveProjectRole } from '../../utils/roleUtils';
import { matchId, toUrlId, matchProject, getProjectUrl } from '../../utils/idUtils';
import { ProgressBar } from '../../components/common/ProgressBar';
import { Avatar } from '../../components/common/Avatar';
import { WorkflowBuilder } from './WorkflowBuilder';
import { SprintManager } from './SprintManager';
import { ProjectCalendar } from './ProjectCalendar';
import { ActivityFeed } from '../../components/common/ActivityFeed';
import { StatCard } from '../../components/common/StatCard';
import { KanbanBoard } from '../shared/KanbanBoard';
import { TasksListPage } from '../shared/TasksListPage';
import { ReportsPage } from './reports/ReportsPage';
import { ProjectRoadmap } from './reports/ProjectRoadmap';
import { ReleaseManagement } from './reports/ReleaseManagement';
import { ProjectChatTab } from './chat/ProjectChatTab';
import { ProjectChatDrawer } from './chat/ProjectChatDrawer';
import { formatDate } from '../../utils/dateUtils';
import { computeProjectCardMetrics } from '../../utils/sprintIssues';
import { DependenciesView } from './DependenciesView';
import { AutomationRulesPage } from './AutomationRulesPage';
import { AdvancedSearchPage } from './AdvancedSearchPage';
import { ExportPanel } from './ExportPanel';
import { ProjectAssetVaultTab } from './assets/ProjectAssetVaultTab';
import { BacklogOverviewTab } from './BacklogOverviewTab';
import { WorkloadCapacityTab } from './WorkloadCapacityTab';
import { EmbeddedIterationsModule } from './EmbeddedIterationsModule';
import { ManageProjectMembersModal } from './ManageProjectMembersModal';



const WORKLOAD_TAB_ID = 'workload';
/** Inserts the Workload tab right after Iterations when absent. */
const withPiTab = (ids) => {
  const res = ids.filter((id) => id !== 'product-increments');
  if (!res.includes(WORKLOAD_TAB_ID)) {
    const at = res.indexOf('iterations');
    return at >= 0 ? [...res.slice(0, at + 1), WORKLOAD_TAB_ID, ...res.slice(at + 1)] : [...res, WORKLOAD_TAB_ID];
  }
  return res;
};








const DEFAULT_TABS_CONFIG = [
{ id: 'command-center', defaultLabel: 'Command Center', icon: LayoutDashboard, category: 'core' },
{ id: 'workflow', defaultLabel: 'Workflow', icon: GitBranch, category: 'core' },
{ id: 'work-queue', defaultLabel: 'Work Queue', icon: ClipboardList, category: 'execution' },
{ id: 'iterations', defaultLabel: 'Iterations', icon: CalendarRange, category: 'planning' },
{ id: 'workload', defaultLabel: 'Workload & Capacity', icon: Users, category: 'planning' },
{ id: 'backlog-overview', defaultLabel: 'Work Queue Overview', icon: ListTodo, category: 'planning' },
{ id: 'execution-board', defaultLabel: 'Execution Board', icon: Columns, category: 'execution' },
{ id: 'work-items', defaultLabel: 'Work Items', icon: ClipboardList, category: 'execution' },
{ id: 'asset-vault', defaultLabel: 'Asset Vault', icon: HardDrive, category: 'execution' },
{ id: 'delivery-risk', defaultLabel: 'Delivery Risk', icon: Link2, category: 'insights' },
{ id: 'calendar', defaultLabel: 'Calendar', icon: CalendarIcon, category: 'planning' },
{ id: 'team-hub', defaultLabel: 'Team Hub', icon: Users, category: 'core' },
{ id: 'activity-pulse', defaultLabel: 'Activity Pulse', icon: Activity, category: 'insights' },
{ id: 'insights', defaultLabel: 'Insights', icon: BarChart3, category: 'insights' },
{ id: 'delivery-timeline', defaultLabel: 'Delivery Timeline', icon: Flag, category: 'planning' },
{ id: 'delivery-releases', defaultLabel: 'Delivery Releases', icon: Package, category: 'planning' },
{ id: 'automation-studio', defaultLabel: 'Automation Studio', icon: Zap, category: 'tools' },
{ id: 'query-builder', defaultLabel: 'Query Builder', icon: Search, category: 'tools' },
{ id: 'export', defaultLabel: 'Export Center', icon: Download, category: 'tools' },
{ id: 'chat', defaultLabel: 'Live Chat', icon: MessageSquare, category: 'tools' }];









export const ProjectWorkspace = () => {
  const { projectId, projectKey, projectName } = useParams(



  );
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { projects, users, workflows, tasks, sprints, teams, activities, userPreferences, setUserPreference } = useAppStore();
  const { currentUser } = useAuthStore();

  const urlProjectId = searchParams.get('projectId');
  const project = projects.find((p) => {
    if (urlProjectId && (p.id === urlProjectId || matchId(p.id, urlProjectId))) return true;
    return matchProject(p, { projectId, projectKey: projectKey === 'workflow' ? undefined : projectKey, projectName });
  }) || (urlProjectId ? projects.find((p) => p.id === urlProjectId || matchId(p.id, urlProjectId)) : null) || projects[0];
  const canonicalProjectId = project?.id || urlProjectId || projectId;
  const projectRole = getEffectiveProjectRole(project, currentUser);

  // Project configuration (workflow) follows the contextual permission model:
  // Admin and Project Manager for this project only.
  const canConfigureWorkflow = canManageWorkflow(projectRole);

  const initialSprintId = searchParams.get('sprintId') || undefined;
  const initialView = searchParams.get('view') || undefined;
  const tabParam = searchParams.get('tab');

  // Project tabs preferences stored in PostgreSQL user_preferences
  const storageKey = `pm_tabs_prefs_${canonicalProjectId}`;
  const savedPrefs = userPreferences?.[storageKey];
  const [tabOrder, setTabOrder] = useState(() => {
    if (savedPrefs && Array.isArray(savedPrefs.tabOrder) && savedPrefs.tabOrder.length > 0) {
      const validSaved = savedPrefs.tabOrder.filter((id) => DEFAULT_TABS_CONFIG.some((t) => t.id === id));
      const withPi = withPiTab(validSaved);
      const missing = DEFAULT_TABS_CONFIG.map((t) => t.id).filter((id) => !withPi.includes(id));
      return [...withPi, ...missing];
    }
    return DEFAULT_TABS_CONFIG.map((t) => t.id);
  });

  const [visibleTabIds, setVisibleTabIds] = useState(() => {
    if (savedPrefs && Array.isArray(savedPrefs.visibleTabIds) && savedPrefs.visibleTabIds.length > 0) {
      const valid = savedPrefs.visibleTabIds.filter((id) => DEFAULT_TABS_CONFIG.some((t) => t.id === id));
      if (valid.length > 0) {
        const withPi = withPiTab(valid);
        if (!withPi.includes('backlog-overview')) {
          withPi.splice(5, 0, 'backlog-overview');
        }
        if (tabParam && DEFAULT_TABS_CONFIG.some((t) => t.id === tabParam) && !withPi.includes(tabParam)) {
          return [...withPi, tabParam];
        }
        return withPi;
      }
    }
    const initialTabs = withPiTab(DEFAULT_TABS_CONFIG.slice(0, 7).map((t) => t.id));
    if (tabParam && DEFAULT_TABS_CONFIG.some((t) => t.id === tabParam) && !initialTabs.includes(tabParam)) {
      return [...initialTabs, tabParam];
    }
    return initialTabs;
  });

  const [customLabels, setCustomLabels] = useState(() => (savedPrefs?.customLabels || {}));

  const [defaultTab, setDefaultTab] = useState(() => {
    if (savedPrefs?.defaultTab && DEFAULT_TABS_CONFIG.some((t) => t.id === savedPrefs.defaultTab)) {
      return savedPrefs.defaultTab;
    }
    return 'iterations';
  });

  useEffect(() => {
    if (!savedPrefs || typeof savedPrefs !== 'object') return;
    if (Array.isArray(savedPrefs.tabOrder) && savedPrefs.tabOrder.length > 0) {
      const validSaved = savedPrefs.tabOrder.filter((id) => DEFAULT_TABS_CONFIG.some((t) => t.id === id));
      const withPi = withPiTab(validSaved);
      const missing = DEFAULT_TABS_CONFIG.map((t) => t.id).filter((id) => !withPi.includes(id));
      setTabOrder([...withPi, ...missing]);
    }
    if (Array.isArray(savedPrefs.visibleTabIds) && savedPrefs.visibleTabIds.length > 0) {
      const valid = savedPrefs.visibleTabIds.filter((id) => DEFAULT_TABS_CONFIG.some((t) => t.id === id));
      if (valid.length > 0) {
        const withPi = withPiTab(valid);
        if (!withPi.includes('backlog-overview')) withPi.splice(5, 0, 'backlog-overview');
        setVisibleTabIds(withPi);
      }
    }
    if (savedPrefs.customLabels && typeof savedPrefs.customLabels === 'object') {
      setCustomLabels(savedPrefs.customLabels);
    }
    if (savedPrefs.defaultTab && DEFAULT_TABS_CONFIG.some((t) => t.id === savedPrefs.defaultTab)) {
      setDefaultTab(savedPrefs.defaultTab);
    }
  }, [savedPrefs]);

  const [activeTab, setActiveTab] = useState(() => {
    if (tabParam && DEFAULT_TABS_CONFIG.some((t) => t.id === tabParam)) {
      return tabParam;
    }
    return 'iterations';
  });

  // Start with compact header minimized so the iterations workspace gets maximum room
  const [isHeaderMinimized, setIsHeaderMinimized] = useState(true);
  const [isManageMembersOpen, setIsManageMembersOpen] = useState(false);

  const [isWorkspaceHeaderCollapsed, setIsWorkspaceHeaderCollapsed] = useState(() =>
    Boolean(userPreferences?.flowexec_workspace_header_collapsed)
  );

  useEffect(() => {
    if (userPreferences?.flowexec_workspace_header_collapsed !== undefined) {
      setIsWorkspaceHeaderCollapsed(Boolean(userPreferences.flowexec_workspace_header_collapsed));
    }
  }, [userPreferences?.flowexec_workspace_header_collapsed]);

  const toggleWorkspaceHeaderCollapsed = () => {
    setIsWorkspaceHeaderCollapsed((prev) => {
      const next = !prev;
      if (setUserPreference) setUserPreference('flowexec_workspace_header_collapsed', next);
      return next;
    });
  };

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    setIsHeaderMinimized(true);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', tabId);
      return next;
    }, { replace: true });
  };

  useEffect(() => {
    const currentTabInUrl = searchParams.get('tab');
    if (currentTabInUrl && DEFAULT_TABS_CONFIG.some((t) => t.id === currentTabInUrl)) {
      if (currentTabInUrl !== activeTab) {
        setActiveTab(currentTabInUrl);
      }
      setVisibleTabIds((prev) => (prev.includes(currentTabInUrl) ? prev : [...prev, currentTabInUrl]));
    }
  }, [searchParams]);

  const handleBackToProjects = () => {
    if (location.pathname.startsWith('/admin')) {
      navigate('/admin/projects');
      return;
    }
    if (location.pathname.startsWith('/pm')) {
      navigate('/pm/projects');
      return;
    }
    if (location.pathname.startsWith('/tl')) {
      navigate('/tl/projects');
      return;
    }
    if (location.pathname.startsWith('/member')) {
      navigate('/member/projects');
      return;
    }
    if (currentUser?.role === 'ADMIN') {
      navigate('/admin/projects');
      return;
    }
    if (projectRole === 'PROJECT_MANAGER' || currentUser?.role === 'PROJECT_MANAGER') {
      navigate('/pm/projects');
      return;
    }
    navigate('/member/projects');
  };

  const [openPopupTabId, setOpenPopupTabId] = useState(null);
  const [popupPos, setPopupPos] = useState(null);
  const [renamingTabId, setRenamingTabId] = useState(null);
  const [renameInput, setRenameInput] = useState('');

  // Add Tab popup & filter states
  const [isAddTabMenuOpen, setIsAddTabMenuOpen] = useState(false);
  const [addTabMenuPos, setAddTabMenuPos] = useState(null);
  const [tabSearchQuery, setTabSearchQuery] = useState('');
  const [selectedTabCategory, setSelectedTabCategory] = useState('all');

  const tabsContainerRef = useRef(null);
  const popupRef = useRef(null);
  const addTabBtnRef = useRef(null);
  const addTabMenuRef = useRef(null);

  // Sync tab preferences to PostgreSQL user_preferences only when changed
  const hasMountedTabsRef = useRef(false);
  useEffect(() => {
    if (!hasMountedTabsRef.current) {
      hasMountedTabsRef.current = true;
      return;
    }
    if (!canonicalProjectId || !setUserPreference) return;
    const nextPrefs = { tabOrder, visibleTabIds, customLabels, defaultTab };
    if (JSON.stringify(savedPrefs) !== JSON.stringify(nextPrefs)) {
      setUserPreference(storageKey, nextPrefs);
    }
  }, [tabOrder, visibleTabIds, customLabels, defaultTab, storageKey, canonicalProjectId, savedPrefs, setUserPreference]);

  // Scroll visibility controls for tab bar
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkTabScroll = () => {
    const el = tabsContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 6);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 6);
  };

  const scrollTabs = (direction) => {
    const el = tabsContainerRef.current;
    if (!el) return;
    const offset = direction === 'left' ? -240 : 240;
    el.scrollBy({ left: offset, behavior: 'smooth' });
  };

  // Support mouse wheel horizontal scrolling over the tab bar
  useEffect(() => {
    const el = tabsContainerRef.current;
    if (!el) return;
    const handleWheel = (e) => {
      if (e.deltaY !== 0 && el.scrollWidth > el.clientWidth) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
        checkTabScroll();
      }
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  // Update scroll bounds on resize or visible tab count change
  useEffect(() => {
    checkTabScroll();
    const el = tabsContainerRef.current;
    if (!el) return;
    el.addEventListener('scroll', checkTabScroll, { passive: true });
    window.addEventListener('resize', checkTabScroll);
    return () => {
      el.removeEventListener('scroll', checkTabScroll);
      window.removeEventListener('resize', checkTabScroll);
    };
  }, [visibleTabIds.length]);

  // Auto-scroll active tab into view
  useEffect(() => {
    const el = tabsContainerRef.current;
    if (!el) return;
    const activeEl = el.querySelector(`[data-tab-id="${activeTab}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }, [activeTab]);

  // Click outside or scroll/resize to close active popups
  useEffect(() => {
    const handleClickOutside = (event) => {
      const target = event.target;
      const isInsidePopup = popupRef.current && popupRef.current.contains(target);
      const isInsideAddMenu = addTabMenuRef.current && addTabMenuRef.current.contains(target);
      const isInsideAddBtn = addTabBtnRef.current && addTabBtnRef.current.contains(target);
      const isInsideTabs = tabsContainerRef.current && tabsContainerRef.current.contains(target);

      if (!isInsidePopup && !isInsideTabs && !isInsideAddMenu && !isInsideAddBtn) {
        setOpenPopupTabId(null);
        setRenamingTabId(null);
        setPopupPos(null);
        setIsAddTabMenuOpen(false);
        setAddTabMenuPos(null);
      }
    };
    const handleScrollOrResize = (e) => {
      const target = e.target;
      // CRITICAL: Do NOT close if the scroll occurred inside the Add Tab menu or inside tab popup!
      if (popupRef.current && (popupRef.current === target || popupRef.current.contains(target))) return;
      if (addTabMenuRef.current && (addTabMenuRef.current === target || addTabMenuRef.current.contains(target))) return;

      if (e.type === 'resize') {
        if (openPopupTabId) {
          setOpenPopupTabId(null);
          setRenamingTabId(null);
          setPopupPos(null);
        }
        if (isAddTabMenuOpen) {
          setIsAddTabMenuOpen(false);
          setAddTabMenuPos(null);
        }
        return;
      }

      // If document/window scrolled, close popups
      if (openPopupTabId) {
        setOpenPopupTabId(null);
        setRenamingTabId(null);
        setPopupPos(null);
      }
      if (isAddTabMenuOpen) {
        setIsAddTabMenuOpen(false);
        setAddTabMenuPos(null);
      }
    };
    if (openPopupTabId || isAddTabMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('scroll', handleScrollOrResize, true);
      window.addEventListener('resize', handleScrollOrResize);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [openPopupTabId, isAddTabMenuOpen]);

  // Iteration automation on mount — completion runs first so an outgoing iteration is
  // replaced by its PLANNED successor in the same pass (one active sprint at a time).
  useEffect(() => {
    try {
      const { checkAndAutoStartSprints, checkAndAutoCompleteSprints } = useAppStore.getState();
      checkAndAutoCompleteSprints();
      checkAndAutoStartSprints();
    } catch (err) {
      console.error('Error during sprint automation:', err);
    }
  }, []);

  if (!project) {
    return (/*#__PURE__*/
      React.createElement("div", { className: "card p-8 text-center" }, /*#__PURE__*/
      React.createElement(AlertCircle, { className: "w-12 h-12 text-red-400 mx-auto mb-3" }), /*#__PURE__*/
      React.createElement("h2", { className: "text-lg font-semibold text-slate-800" }, "Project not found"), /*#__PURE__*/
      React.createElement("button", { className: "btn-secondary mt-4", onClick: handleBackToProjects }, /*#__PURE__*/
      React.createElement(ArrowLeft, { className: "w-4 h-4" }), " Go Back"
      )
      ));

  }

  const workflow = workflows.find((w) => w.id === project.workflowId);
  const pm = users.find((u) => u.id === project.projectManagerId);
  const currentStage = workflow?.stages.find((s) => s.id === project.currentStageId);
  const projectTasks = tasks.filter((t) => t.projectId === project.id);
  const projectSprints = sprints.filter((s) => s.projectId === project.id);
  const projectTeams = teams.filter((t) => project.teamIds.includes(t.id));
  const projectActivities = activities.filter((a) =>
  a.entityId === project.id || projectTasks.some((t) => t.id === a.entityId)
  );

  const {
    doneTasks: activeDoneTasks,
    totalTasks: activeTotalTasks,
    completionRate
  } = computeProjectCardMetrics(project, tasks, sprints);
  const doneTasks = activeDoneTasks;
  const inProgressTasks = projectTasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const blockedTasks = projectTasks.filter((t) => t.status === 'BLOCKED').length;

  // Build current ordered visible tabs list
  const visibleTabs = tabOrder.
  filter((id) => visibleTabIds.includes(id)).
  map((tabId) => {
    const def = DEFAULT_TABS_CONFIG.find((t) => t.id === tabId);
    if (!def) return null;
    return {
      id: def.id,
      label: customLabels[def.id] || def.defaultLabel,
      defaultLabel: def.defaultLabel,
      icon: def.icon,
      category: def.category
    };
  }).
  filter(Boolean);

  // Remaining tabs that are not currently visible
  const remainingTabs = tabOrder.
  filter((id) => !visibleTabIds.includes(id)).
  map((tabId) => {
    const def = DEFAULT_TABS_CONFIG.find((t) => t.id === tabId);
    if (!def) return null;
    return {
      id: def.id,
      label: customLabels[def.id] || def.defaultLabel,
      defaultLabel: def.defaultLabel,
      icon: def.icon,
      category: def.category
    };
  }).
  filter(Boolean);

  // Tab action handlers
  const handleSetAsDefault = (tabId, tabLabel) => {
    setDefaultTab(tabId);
    toast.success(`"${tabLabel}" set as default tab`);
  };

  const handleSaveRename = (tabId) => {
    const trimmed = renameInput.trim();
    const def = DEFAULT_TABS_CONFIG.find((t) => t.id === tabId);
    const finalName = trimmed || def?.defaultLabel || tabId;

    setCustomLabels((prev) => ({
      ...prev,
      [tabId]: finalName
    }));
    toast.success(`Tab renamed to "${finalName}"`);
  };

  const handleMoveTabLeft = (index) => {
    if (index <= 0) return;
    const newVisible = [...visibleTabIds];
    const temp = newVisible[index - 1];
    newVisible[index - 1] = newVisible[index];
    newVisible[index] = temp;
    setVisibleTabIds(newVisible);
    const movedTab = visibleTabs[index];
    toast.success(`Moved "${movedTab.label}" left`);
  };

  const handleMoveTabRight = (index) => {
    if (index >= visibleTabIds.length - 1) return;
    const newVisible = [...visibleTabIds];
    const temp = newVisible[index + 1];
    newVisible[index + 1] = newVisible[index];
    newVisible[index] = temp;
    setVisibleTabIds(newVisible);
    const movedTab = visibleTabs[index];
    toast.success(`Moved "${movedTab.label}" right`);
  };

  const handleAddTab = (tabId) => {
    if (!visibleTabIds.includes(tabId)) {
      setVisibleTabIds((prev) => [...prev, tabId]);
    }
    setActiveTab(tabId);
    setIsHeaderMinimized(true);
    const def = DEFAULT_TABS_CONFIG.find((t) => t.id === tabId);
    const label = customLabels[tabId] || def?.defaultLabel || tabId;
    toast.success(`Added "${label}" to tabs`);

    setTimeout(() => {
      if (tabsContainerRef.current) {
        tabsContainerRef.current.scrollTo({
          left: tabsContainerRef.current.scrollWidth,
          behavior: 'smooth'
        });
        checkTabScroll();
      }
    }, 60);
  };

  const handleHideTab = (tabId) => {
    if (visibleTabIds.length <= 1) {
      toast.error('At least one tab must remain visible in the project');
      return;
    }
    const newVisible = visibleTabIds.filter((id) => id !== tabId);
    setVisibleTabIds(newVisible);
    const def = DEFAULT_TABS_CONFIG.find((t) => t.id === tabId);
    const label = customLabels[tabId] || def?.defaultLabel || tabId;
    toast.info(`Removed "${label}" from visible tabs`);

    if (activeTab === tabId) {
      setActiveTab(newVisible[0]);
    }
  };

  const handleResetToDefaultSixTabs = () => {
    const defaultSix = DEFAULT_TABS_CONFIG.slice(0, 6).map((t) => t.id);
    setVisibleTabIds(defaultSix);
    if (!defaultSix.includes(activeTab)) {
      setActiveTab(defaultSix[0]);
    }
    toast.success('Reset tab bar to default 6 tabs');
    setIsAddTabMenuOpen(false);
    setAddTabMenuPos(null);
  };

  const handleResetTab = (tabId) => {
    setCustomLabels((prev) => {
      const next = { ...prev };
      delete next[tabId];
      return next;
    });
    toast.info('Tab reset to default name');
  };

  const handleTogglePopup = (e, tabId) => {
    e.stopPropagation();
    if (isAddTabMenuOpen) {
      setIsAddTabMenuOpen(false);
      setAddTabMenuPos(null);
    }
    if (openPopupTabId === tabId) {
      setOpenPopupTabId(null);
      setRenamingTabId(null);
      setPopupPos(null);
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const popupWidth = 240;
      const left = Math.max(10, Math.min(window.innerWidth - popupWidth - 16, rect.right - popupWidth));
      const top = rect.bottom + 6;
      setPopupPos({ top, left });
      setOpenPopupTabId(tabId);
      setRenamingTabId(null);
      const currentTab = visibleTabs.find((t) => t.id === tabId);
      if (currentTab) setRenameInput(currentTab.label);
    }
  };

  const handleToggleAddTabMenu = (e) => {
    e.stopPropagation();
    if (openPopupTabId) {
      setOpenPopupTabId(null);
      setRenamingTabId(null);
      setPopupPos(null);
    }
    if (isAddTabMenuOpen) {
      setIsAddTabMenuOpen(false);
      setAddTabMenuPos(null);
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const menuWidth = 350;
      const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 16, rect.left));
      const top = rect.bottom + 6;
      setAddTabMenuPos({ top, left });
      setIsAddTabMenuOpen(true);
      setTabSearchQuery('');
      setSelectedTabCategory('all');
    }
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: isWorkspaceHeaderCollapsed ? 'space-y-0.5 animate-fade-in' : isHeaderMinimized ? 'space-y-1 animate-fade-in' : 'space-y-1.5 animate-fade-in' },

    isWorkspaceHeaderCollapsed ? /*#__PURE__*/
    React.createElement("div", { className: "flex-shrink-0 flex items-center justify-between gap-x-4 gap-y-2 flex-wrap min-w-0 pb-1 pt-0.5 border-b border-slate-200/80 mb-1 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3 flex-wrap min-w-0" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: toggleWorkspaceHeaderCollapsed,
      className: "flex items-center gap-1.5 text-xs font-medium text-[#5f6368] hover:text-[#1a73e8] transition-colors flex-shrink-0 cursor-pointer",
      title: "Back to Project (show full header & tabs)" }, /*#__PURE__*/
    React.createElement(ArrowLeft, { className: "w-3.5 h-3.5" }), "Back to Project"
    ), /*#__PURE__*/
    React.createElement("div", { className: "w-px h-4 bg-slate-300 flex-shrink-0 mx-1" }), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: toggleWorkspaceHeaderCollapsed,
      className: "text-sm font-medium text-[#5f6368] hover:text-[#1a73e8] transition-colors truncate max-w-[220px] flex-shrink-0 cursor-pointer text-left",
      title: "Click to expand project header" },
    project.name
    ), /*#__PURE__*/
    React.createElement("div", { className: "w-px h-4 bg-slate-300 flex-shrink-0 mx-1" }), /*#__PURE__*/
    React.createElement("span", { className: "text-sm font-bold text-[#172b4d] flex-shrink-0" },
    customLabels[activeTab] || DEFAULT_TABS_CONFIG.find((t) => t.id === activeTab)?.defaultLabel || 'Iterations'
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: toggleWorkspaceHeaderCollapsed,
      "aria-label": "Expand project header",
      title: "Expand project header & tabs",
      className: "p-1 rounded-md text-[#5f6368] hover:text-[#1a73e8] hover:bg-[#f0f7ff] transition-colors cursor-pointer flex-shrink-0 ml-0.5" }, /*#__PURE__*/
    React.createElement(ChevronDown, { className: "w-4 h-4 rotate-180" })
    )
    )
    ) : /*#__PURE__*/
    React.createElement(React.Fragment, null,

    isHeaderMinimized ? /*#__PURE__*/
    React.createElement("div", { className: "px-2.5 py-1 bg-white rounded-lg border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-2 animate-fade-in" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2 flex-wrap min-w-0" }, /*#__PURE__*/
    React.createElement("button", {
      onClick: handleBackToProjects,
      className: "hover:text-slate-800 text-slate-500 transition-colors flex items-center gap-1 text-xs font-medium cursor-pointer" }, /*#__PURE__*/

    React.createElement(ArrowLeft, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "My Projects")
    ), /*#__PURE__*/
    React.createElement(ChevronRight, { className: "w-3 h-3 text-slate-400" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs sm:text-sm font-bold text-slate-900 truncate max-w-[180px] md:max-w-[260px]" },
    project.name
    ),
    project.key && /*#__PURE__*/
    React.createElement("span", { className: "px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-2xs" },
    project.key
    ), /*#__PURE__*/

    React.createElement("span", { className: `badge text-[10px] py-0.2 px-2 ${project.status === 'ACTIVE' ? 'badge-green' : 'badge-blue'}` },
    project.status
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-3 flex-wrap text-xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 min-w-[120px] sm:min-w-[160px]" }, /*#__PURE__*/
    React.createElement("span", { className: "text-slate-500 font-medium text-[11px]" }, "Progress"), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 w-20 sm:w-24" }, /*#__PURE__*/
    React.createElement(ProgressBar, { value: completionRate, height: "sm" })
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-800 font-bold text-xs" }, completionRate, "%")
    ), /*#__PURE__*/

    React.createElement("div", { className: "hidden sm:flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "w-2 h-2 rounded-full", style: { backgroundColor: currentStage?.color || '#94a3b8' } }), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-500 text-[11px]" }, "Stage:"), /*#__PURE__*/
    React.createElement("span", { className: "font-semibold text-slate-800 text-xs" }, currentStage?.name || 'Not configured')
    ), /*#__PURE__*/

    React.createElement("span", { className: "hidden md:inline text-slate-400 text-[11px]" },
    projectTasks.length, " tasks"
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-2" },
    pm && /*#__PURE__*/
    React.createElement("div", { className: "hidden lg:flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-50 border border-slate-100", title: `Project Manager: ${pm.name}` }, /*#__PURE__*/
    React.createElement(Avatar, { name: pm.name, color: pm.avatarColor, size: "xs" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-medium text-slate-700 max-w-[80px] truncate" }, pm.name.split(' ')[0])
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => setIsManageMembersOpen(true),
      className: "btn-secondary btn-sm flex items-center gap-1.5 text-xs py-0.5 px-2 text-teal-700 bg-teal-50/70 hover:bg-teal-100/80 border-teal-200 cursor-pointer shadow-2xs font-medium rounded-lg",
      title: "Assign & Manage Project Members" }, /*#__PURE__*/
    React.createElement(UserPlus, { className: "w-3.5 h-3.5 text-teal-600" }), /*#__PURE__*/
    React.createElement("span", null, "Assign Member")
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => setIsHeaderMinimized(false),
      className: "btn-secondary btn-sm flex items-center gap-1 text-xs py-0.5 px-2 text-slate-600 hover:text-slate-900 border-slate-200 hover:bg-slate-50 cursor-pointer shadow-2xs",
      title: "Expand project details" }, /*#__PURE__*/

    React.createElement(ChevronDown, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Details")
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: toggleWorkspaceHeaderCollapsed,
      className: "btn-secondary btn-sm flex items-center gap-1 text-xs py-0.5 px-2 text-slate-600 hover:text-slate-900 border-slate-200 hover:bg-slate-50 cursor-pointer shadow-2xs",
      title: "Collapse header & tabs (compact view)" }, /*#__PURE__*/
    React.createElement(ChevronUp, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Collapse")
    )
    )
    ) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/

    React.createElement("div", { className: "card px-3 sm:px-3.5 pt-1 sm:pt-1.5 pb-2.5 sm:pb-3 relative animate-fade-in shadow-2xs" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-slate-200/80 text-xs text-slate-500" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 flex-wrap min-w-0" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: handleBackToProjects,
      className: "hover:text-slate-800 text-slate-500 transition-colors flex items-center gap-1 text-xs font-medium cursor-pointer" }, /*#__PURE__*/
    React.createElement(ArrowLeft, { className: "w-3.5 h-3.5" }),
    React.createElement("span", null, "My Projects")
    ), /*#__PURE__*/
    React.createElement(ChevronRight, { className: "w-3 h-3 text-slate-400" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-slate-800 truncate" }, project.name)
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 flex-shrink-0" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setIsHeaderMinimized(true),
      className: "btn-secondary btn-sm flex items-center gap-1 text-xs py-0.5 px-2 text-slate-600 hover:text-slate-900 border-slate-200 hover:bg-slate-50 cursor-pointer shadow-2xs rounded-lg flex-shrink-0",
      title: "Minimize project details" }, /*#__PURE__*/
    React.createElement(ChevronUp, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Minimize")
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: toggleWorkspaceHeaderCollapsed,
      className: "btn-secondary btn-sm flex items-center gap-1 text-xs py-0.5 px-2 text-slate-600 hover:text-slate-900 border-slate-200 hover:bg-slate-50 cursor-pointer shadow-2xs rounded-lg flex-shrink-0",
      title: "Collapse header & tabs" }, /*#__PURE__*/
    React.createElement(ChevronUp, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Collapse")
    )
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-start justify-between gap-3 flex-wrap mb-2.5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 mb-1 flex-wrap" },
    project.key && /*#__PURE__*/
    React.createElement("span", { className: "px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-2xs" },
    project.key
    ), /*#__PURE__*/

    React.createElement("span", { className: `badge text-[10px] py-0.5 px-2 ${project.status === 'ACTIVE' ? 'badge-green' : 'badge-blue'}` }, project.status), /*#__PURE__*/
    React.createElement("span", { className: "badge-gray text-[10px] py-0.5 px-2" }, project.type),
    project.category && /*#__PURE__*/
    React.createElement("span", { className: "px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200" },
    project.category
    ), /*#__PURE__*/

    React.createElement("span", { className: "text-[10px] font-mono text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200" },
    project.id
    )
    ), /*#__PURE__*/
    React.createElement("h1", { className: "text-lg sm:text-xl font-bold text-slate-900 mb-0.5 tracking-tight" }, project.name), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 max-w-3xl line-clamp-2" }, project.description)
    ),
    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" },
    pm && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5 p-2 sm:p-2.5 rounded-lg bg-slate-50 border border-slate-100 min-w-[190px]" }, /*#__PURE__*/
    React.createElement(Avatar, { name: pm.name, color: pm.avatarColor, size: "sm" }), /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold text-slate-400 uppercase tracking-wider" }, "Project Manager"), /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-slate-900 truncate" }, pm.name), /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] text-slate-500 truncate" }, pm.email)
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2.5 p-2 sm:p-2.5 rounded-lg bg-teal-50/60 border border-teal-100 min-w-[200px]" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-lg bg-teal-100/80 flex items-center justify-center text-teal-700 flex-shrink-0" }, /*#__PURE__*/
    React.createElement(Users, { className: "w-4 h-4" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "min-w-0 flex-1" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] font-bold text-teal-800 uppercase tracking-wider" },
      "Members (", ((project.memberships?.length || 0) + (pm ? 1 : 0)), ")"
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setIsManageMembersOpen(true),
      className: "text-xs font-bold text-teal-700 hover:text-teal-900 flex items-center gap-1 cursor-pointer mt-0.5" }, /*#__PURE__*/
    React.createElement(UserPlus, { className: "w-3 h-3 text-teal-600" }), /*#__PURE__*/
    React.createElement("span", null, "Assign / Manage")
    )
    )
    )
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-3 mb-2.5" }, /*#__PURE__*/
    React.createElement("div", { className: "md:col-span-2" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-1 text-xs" }, /*#__PURE__*/
    React.createElement("span", { className: "font-medium text-slate-600" }, "Overall Progress"), /*#__PURE__*/
    React.createElement("span", { className: "font-bold text-slate-800" }, completionRate, "%")
    ), /*#__PURE__*/
    React.createElement(ProgressBar, { value: completionRate, height: "sm" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5 p-2 rounded-lg bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "w-2.5 h-2.5 rounded-full flex-shrink-0", style: { backgroundColor: currentStage?.color || '#94a3b8' } }), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-400" }, "Current Stage"), /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-slate-800" }, currentStage?.name || 'Not configured')
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-3 text-[11px] text-slate-400" }, /*#__PURE__*/
    React.createElement("span", null, "Started ", formatDate(project.startDate)), /*#__PURE__*/
    React.createElement("span", null, "·"), /*#__PURE__*/
    React.createElement("span", null, "Target ", formatDate(project.targetDate)), /*#__PURE__*/
    React.createElement("span", null, "·"), /*#__PURE__*/
    React.createElement("span", null, projectTasks.length, " total tasks")
    )
    )
    ), /*#__PURE__*/



    React.createElement("div", { className: "relative flex items-center border-b border-[#e2e5ea] pb-0" },
    canScrollLeft && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => scrollTabs('left'),
      className: "absolute left-0 z-40 h-full px-1 bg-gradient-to-r from-white via-white/95 to-transparent flex items-center justify-center text-slate-600 hover:text-teal-700 transition-all cursor-pointer shadow-xs",
      title: "Scroll tabs left",
      "aria-label": "Scroll tabs left" }, /*#__PURE__*/

    React.createElement("div", { className: "p-0.5 rounded-full bg-white/95 hover:bg-teal-50 border border-slate-200 shadow-xs" }, /*#__PURE__*/
    React.createElement(ChevronLeft, { className: "w-3 h-3" })
    )
    ), /*#__PURE__*/


    React.createElement("div", {
      ref: tabsContainerRef,
      className: "flex items-center gap-0.5 relative z-30 overflow-x-auto no-scrollbar min-w-0 flex-1 px-0.5 scroll-smooth" },

    visibleTabs.map((tab, index) => {
      const Icon = tab.icon;
      const isActive = activeTab === tab.id;
      const isPopupOpen = openPopupTabId === tab.id;

      return (/*#__PURE__*/
        React.createElement("div", {
          key: tab.id,
          "data-tab-id": tab.id,
          className: `relative group flex items-center border-b-2 transition-all select-none rounded-t-md flex-shrink-0 whitespace-nowrap ${
          isActive ?
          'border-[#0d9488] bg-[#f0fdfa] text-[#0d9488] font-semibold' :
          'border-transparent text-[#64748b] hover:text-[#1a1d23] hover:border-[#cbd5e1] hover:bg-[#f8fafc]'}` }, /*#__PURE__*/



        React.createElement("button", {
          type: "button",
          onClick: () => handleSelectTab(tab.id),
          className: "flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-inherit focus:outline-none cursor-pointer" }, /*#__PURE__*/

        React.createElement(Icon, { className: "w-3.5 h-3.5 flex-shrink-0" }), /*#__PURE__*/
        React.createElement("span", null, tab.label)
        ), /*#__PURE__*/


        React.createElement("button", {
          type: "button",
          onClick: (e) => handleTogglePopup(e, tab.id),
          className: `w-4 h-4 mr-1 flex items-center justify-center rounded cursor-pointer transition-all ${
          isPopupOpen ?
          'opacity-100 bg-[#ccfbf1] text-[#0d9488] shadow-xs' :
          'opacity-0 group-hover:opacity-100 hover:bg-slate-200/80 text-slate-400 hover:text-slate-800'}`,

          title: `Tab options for ${tab.label}`,
          "aria-label": `Tab options for ${tab.label}` }, /*#__PURE__*/

        React.createElement(MoreVertical, { className: "w-3 h-3 pointer-events-none" })
        )
        ));

    }), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center py-0.5 flex-shrink-0 ml-1" }, /*#__PURE__*/
    React.createElement("button", {
      ref: addTabBtnRef,
      type: "button",
      onClick: handleToggleAddTabMenu,
      className: `flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap border ${
      isAddTabMenuOpen ?
      'bg-teal-700 text-white border-teal-700 shadow-sm' :
      'bg-white hover:bg-teal-50 text-teal-700 hover:text-teal-800 border-teal-200 hover:border-teal-300 shadow-2xs'}`,

      title: "Add more tabs to tab bar" }, /*#__PURE__*/

    React.createElement(Plus, { className: `w-3 h-3 transition-transform duration-200 ${isAddTabMenuOpen ? 'rotate-45' : ''}` }), /*#__PURE__*/
    React.createElement("span", null, "Add Tab"),
    remainingTabs.length > 0 && /*#__PURE__*/
    React.createElement("span", { className: `px-1.5 py-0.2 rounded-full text-[9px] font-bold ${
      isAddTabMenuOpen ? 'bg-teal-800 text-teal-100' : 'bg-teal-100 text-teal-800'}` },
    "+",
    remainingTabs.length
    )

    )
    )
    ),

    canScrollRight && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => scrollTabs('right'),
      className: "absolute right-0 z-40 h-full px-1 bg-gradient-to-l from-white via-white/95 to-transparent flex items-center justify-center text-slate-600 hover:text-teal-700 transition-all cursor-pointer shadow-xs",
      title: "Scroll tabs right",
      "aria-label": "Scroll tabs right" }, /*#__PURE__*/

    React.createElement("div", { className: "p-0.5 rounded-full bg-white/95 hover:bg-teal-50 border border-slate-200 shadow-xs" }, /*#__PURE__*/
    React.createElement(ChevronRight, { className: "w-3 h-3" })
    )
    )

    )
    ),


    openPopupTabId && popupPos && (() => {
      const tab = visibleTabs.find((t) => t.id === openPopupTabId);
      const index = visibleTabs.findIndex((t) => t.id === openPopupTabId);
      if (!tab || index === -1) return null;

      return (/*#__PURE__*/
        React.createElement("div", {
          ref: popupRef,
          style: {
            top: `${popupPos.top}px`,
            left: `${popupPos.left}px`
          },
          className: "fixed z-50 w-60 bg-white rounded-xl shadow-2xl border border-slate-200/90 py-1.5 text-xs animate-in fade-in-0 zoom-in-95 backdrop-blur-md select-none",
          onClick: (e) => e.stopPropagation() }, /*#__PURE__*/

        React.createElement("div", { className: "px-3 py-1.5 border-b border-slate-100 mb-1 flex items-center justify-between" }, /*#__PURE__*/
        React.createElement("span", { className: "font-bold text-slate-800 truncate max-w-[150px]" },
        tab.label
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            setOpenPopupTabId(null);
            setRenamingTabId(null);
            setPopupPos(null);
          },
          className: "p-1 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors",
          title: "Close" }, /*#__PURE__*/

        React.createElement(X, { className: "w-3.5 h-3.5" })
        )
        ), /*#__PURE__*/


        React.createElement("button", {
          type: "button",
          onClick: () => {
            handleSetAsDefault(tab.id, tab.label);
            setOpenPopupTabId(null);
            setPopupPos(null);
          },
          className: `w-full flex items-center justify-between px-3 py-2 text-left hover:bg-slate-50 transition-colors ${
          defaultTab === tab.id ? 'text-[#0d9488] font-semibold bg-[#f0fdfa]' : 'text-slate-700'}` }, /*#__PURE__*/


        React.createElement("span", { className: "flex items-center gap-2" }, /*#__PURE__*/
        React.createElement(Star, { className: `w-3.5 h-3.5 ${defaultTab === tab.id ? 'fill-[#0d9488] text-[#0d9488]' : 'text-slate-400'}` }), /*#__PURE__*/
        React.createElement("span", null, "Set as default")
        ),
        defaultTab === tab.id && /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] bg-[#ccfbf1] text-[#0d9488] px-1.5 py-0.5 rounded-full font-semibold" }, "Active"

        )

        ),


        renamingTabId === tab.id ? /*#__PURE__*/
        React.createElement("div", { className: "px-3 py-2 bg-slate-50 border-y border-slate-100 my-1 space-y-1.5" }, /*#__PURE__*/
        React.createElement("div", { className: "text-[11px] font-semibold text-slate-600" }, "Rename Tab:"), /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
        React.createElement("input", {
          type: "text",
          autoFocus: true,
          value: renameInput,
          onChange: (e) => setRenameInput(e.target.value),
          onKeyDown: (e) => {
            if (e.key === 'Enter') {
              handleSaveRename(tab.id);
              setRenamingTabId(null);
              setOpenPopupTabId(null);
              setPopupPos(null);
            }
            if (e.key === 'Escape') setRenamingTabId(null);
          },
          className: "px-2 py-1 text-xs rounded-md border border-[#0d9488] bg-white text-slate-900 outline-none flex-1 focus:ring-1 focus:ring-[#0d9488] shadow-xs",
          placeholder: "Tab name" }
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            handleSaveRename(tab.id);
            setRenamingTabId(null);
            setOpenPopupTabId(null);
            setPopupPos(null);
          },
          className: "p-1 rounded-md bg-[#0d9488] hover:bg-[#0f766e] text-white transition-colors",
          title: "Save name" }, /*#__PURE__*/

        React.createElement(Check, { className: "w-3.5 h-3.5" })
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => setRenamingTabId(null),
          className: "p-1 rounded-md hover:bg-slate-200 text-slate-500 transition-colors",
          title: "Cancel" }, /*#__PURE__*/

        React.createElement(X, { className: "w-3.5 h-3.5" })
        )
        )
        ) : /*#__PURE__*/

        React.createElement("button", {
          type: "button",
          onClick: () => {
            setRenamingTabId(tab.id);
            setRenameInput(tab.label);
          },
          className: "w-full flex items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50 transition-colors" }, /*#__PURE__*/

        React.createElement(Pencil, { className: "w-3.5 h-3.5 text-slate-400" }), /*#__PURE__*/
        React.createElement("span", null, "Rename tab")
        ), /*#__PURE__*/



        React.createElement("button", {
          type: "button",
          disabled: index === visibleTabs.length - 1,
          onClick: () => {
            handleMoveTabRight(index);
            setOpenPopupTabId(null);
            setPopupPos(null);
          },
          className: `w-full flex items-center gap-2 px-3 py-2 text-left transition-colors ${
          index === visibleTabs.length - 1 ?
          'text-slate-300 cursor-not-allowed' :
          'text-slate-700 hover:bg-slate-50'}` }, /*#__PURE__*/


        React.createElement(ArrowRight, { className: "w-3.5 h-3.5 text-slate-400" }), /*#__PURE__*/
        React.createElement("span", null, "Move tab right")
        ), /*#__PURE__*/


        React.createElement("button", {
          type: "button",
          disabled: index === 0,
          onClick: () => {
            handleMoveTabLeft(index);
            setOpenPopupTabId(null);
            setPopupPos(null);
          },
          className: `w-full flex items-center gap-2 px-3 py-2 text-left transition-colors ${
          index === 0 ?
          'text-slate-300 cursor-not-allowed' :
          'text-slate-700 hover:bg-slate-50'}` }, /*#__PURE__*/


        React.createElement(ArrowLeft, { className: "w-3.5 h-3.5 text-slate-400" }), /*#__PURE__*/
        React.createElement("span", null, "Move tab left")
        ),


        visibleTabs.length > 1 && /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            handleHideTab(tab.id);
            setOpenPopupTabId(null);
            setPopupPos(null);
          },
          className: "w-full flex items-center gap-2 px-3 py-2 text-left text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors" }, /*#__PURE__*/

        React.createElement(EyeOff, { className: "w-3.5 h-3.5 text-rose-500" }), /*#__PURE__*/
        React.createElement("span", null, "Hide tab from bar")
        ),



        customLabels[tab.id] && /*#__PURE__*/
        React.createElement(React.Fragment, null, /*#__PURE__*/
        React.createElement("div", { className: "border-t border-slate-100 my-1" }), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            handleResetTab(tab.id);
            setRenamingTabId(null);
            setOpenPopupTabId(null);
            setPopupPos(null);
          },
          className: "w-full flex items-center gap-2 px-3 py-1.5 text-left text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors" }, /*#__PURE__*/

        React.createElement(RotateCcw, { className: "w-3 h-3 text-slate-400" }), /*#__PURE__*/
        React.createElement("span", null, "Reset to original name")
        )
        )

        ));

    })(),


    isAddTabMenuOpen && addTabMenuPos && (() => {
      const categories = ['all', 'core', 'execution', 'planning', 'insights', 'tools'];
      const filteredRemainingTabs = remainingTabs.filter((tab) => {
        const query = tabSearchQuery.trim().toLowerCase();
        const matchesQuery =
        !query ||
        tab.label.toLowerCase().includes(query) ||
        tab.defaultLabel.toLowerCase().includes(query) ||
        tab.category.toLowerCase().includes(query);
        const matchesCategory = selectedTabCategory === 'all' || tab.category === selectedTabCategory;
        return matchesQuery && matchesCategory;
      });

      return (/*#__PURE__*/
        React.createElement("div", {
          ref: addTabMenuRef,
          style: {
            top: `${addTabMenuPos.top}px`,
            left: `${addTabMenuPos.left}px`
          },
          className: "fixed z-50 w-88 bg-white rounded-2xl shadow-2xl border border-slate-200/95 py-3 px-3 text-xs animate-in fade-in-0 zoom-in-95 backdrop-blur-md select-none",
          onClick: (e) => e.stopPropagation() }, /*#__PURE__*/


        React.createElement("div", { className: "flex items-center justify-between pb-2.5 border-b border-slate-100 mb-2.5" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
        React.createElement("div", { className: "w-6 h-6 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center font-bold" }, /*#__PURE__*/
        React.createElement(SlidersHorizontal, { className: "w-3.5 h-3.5" })
        ), /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("div", { className: "font-bold text-slate-900 leading-none" }, "More Project Tabs"), /*#__PURE__*/
        React.createElement("div", { className: "text-[10px] text-slate-400 mt-0.5" },
        remainingTabs.length, " available · click to add to your tab bar"
        )
        )
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => {
            setIsAddTabMenuOpen(false);
            setAddTabMenuPos(null);
          },
          className: "p-1 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors",
          title: "Close" }, /*#__PURE__*/

        React.createElement(X, { className: "w-4 h-4" })
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "relative mb-2" }, /*#__PURE__*/
        React.createElement(Search, { className: "w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" }), /*#__PURE__*/
        React.createElement("input", {
          type: "text",
          autoFocus: true,
          value: tabSearchQuery,
          onChange: (e) => setTabSearchQuery(e.target.value),
          placeholder: "Filter tabs by name or category...",
          className: "w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-all bg-slate-50/50" }
        ),
        tabSearchQuery && /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => setTabSearchQuery(''),
          className: "absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5" }, /*#__PURE__*/

        React.createElement(X, { className: "w-3 h-3" })
        )

        ), /*#__PURE__*/


        React.createElement("div", { className: "flex items-center gap-1 overflow-x-auto scrollbar-none pb-1 mb-2" },
        categories.map((cat) => /*#__PURE__*/
        React.createElement("button", {
          key: cat,
          type: "button",
          onClick: () => setSelectedTabCategory(cat),
          className: `px-2 py-0.8 rounded-md text-[10px] font-medium capitalize whitespace-nowrap transition-colors cursor-pointer ${
          selectedTabCategory === cat ?
          'bg-teal-700 text-white font-semibold' :
          'bg-slate-100 hover:bg-slate-200 text-slate-600'}` },


        cat
        )
        )
        ), /*#__PURE__*/


        React.createElement("div", {
          className: "max-h-64 overflow-y-auto space-y-1 pr-1 scrollbar-thin overscroll-contain",
          onWheel: (e) => e.stopPropagation() },

        remainingTabs.length === 0 ? /*#__PURE__*/
        React.createElement("div", { className: "p-4 text-center text-slate-500" }, /*#__PURE__*/
        React.createElement("div", { className: "text-xs font-semibold text-slate-700 mb-1" }, "All tabs added!"), /*#__PURE__*/
        React.createElement("p", { className: "text-[11px] text-slate-400 mb-3" }, "All available project tabs are currently visible in your top bar."), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: handleResetToDefaultSixTabs,
          className: "px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors" },
        "Reset to default 6 tabs"

        )
        ) :
        filteredRemainingTabs.length === 0 ? /*#__PURE__*/
        React.createElement("div", { className: "p-4 text-center text-slate-400 text-xs" }, "No tabs found matching “",
        tabSearchQuery, "”"
        ) :

        filteredRemainingTabs.map((tab) => {
          const TabIcon = tab.icon;
          return (/*#__PURE__*/
            React.createElement("div", {
              key: tab.id,
              className: "flex items-center justify-between p-2 rounded-xl hover:bg-teal-50/60 border border-transparent hover:border-teal-100 transition-colors group cursor-pointer",
              onClick: () => handleAddTab(tab.id) }, /*#__PURE__*/

            React.createElement("div", { className: "flex items-center gap-2.5 min-w-0" }, /*#__PURE__*/
            React.createElement("div", { className: "w-7 h-7 rounded-lg bg-slate-100 group-hover:bg-teal-100 text-slate-600 group-hover:text-teal-800 flex items-center justify-center flex-shrink-0 transition-colors" }, /*#__PURE__*/
            React.createElement(TabIcon, { className: "w-3.5 h-3.5" })
            ), /*#__PURE__*/
            React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
            React.createElement("div", { className: "font-semibold text-slate-800 group-hover:text-teal-900 truncate text-xs" },
            tab.label
            ), /*#__PURE__*/
            React.createElement("div", { className: "text-[10px] text-slate-400 capitalize truncate" },
            tab.category
            )
            )
            ), /*#__PURE__*/
            React.createElement("button", {
              type: "button",
              onClick: (e) => {
                e.stopPropagation();
                handleAddTab(tab.id);
              },
              className: "flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white group-hover:bg-teal-600 text-slate-700 group-hover:text-white border border-slate-200 group-hover:border-teal-600 font-semibold text-[11px] transition-all shadow-2xs hover:shadow-xs flex-shrink-0 ml-2" }, /*#__PURE__*/

            React.createElement(Plus, { className: "w-3 h-3" }), /*#__PURE__*/
            React.createElement("span", null, "Add")
            )
            ));

        })

        ), /*#__PURE__*/


        React.createElement("div", { className: "pt-2.5 mt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500" }, /*#__PURE__*/
        React.createElement("span", null, visibleTabs.length, " of ", DEFAULT_TABS_CONFIG.length, " tabs in bar"),
        visibleTabs.length !== 6 && /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: handleResetToDefaultSixTabs,
          className: "text-teal-700 hover:text-teal-800 hover:underline font-medium cursor-pointer" },
        "Reset to default 6"

        )

        )
        ));

    })(), /*#__PURE__*/


    React.createElement("div", { className: "animate-fade-in" },
    activeTab === 'command-center' && /*#__PURE__*/
    React.createElement("div", { className: "space-y-3" }, /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-2 lg:grid-cols-4 gap-3" }, /*#__PURE__*/
    React.createElement(StatCard, { compact: true, title: "Work Items", value: projectTasks.length, icon: ClipboardList, iconColor: "#0d9488", iconBg: "#ccfbf1" }), /*#__PURE__*/
    React.createElement(StatCard, { compact: true, title: "Completed", value: doneTasks, icon: CheckCircle2, iconColor: "#10b981", iconBg: "#d1fae5" }), /*#__PURE__*/
    React.createElement(StatCard, { compact: true, title: "In Progress", value: inProgressTasks, icon: Clock, iconColor: "#06b6d4", iconBg: "#cffafe" }), /*#__PURE__*/
    React.createElement(StatCard, { compact: true, title: "Blocked", value: blockedTasks, icon: AlertCircle,
      iconColor: blockedTasks > 0 ? '#ef4444' : '#10b981',
      iconBg: blockedTasks > 0 ? '#fee2e2' : '#d1fae5' }
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-2 gap-3" }, /*#__PURE__*/

    React.createElement("div", { className: "card p-3 sm:p-3.5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between pb-2 border-b border-slate-100 mb-2.5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("div", { className: "w-7 h-7 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(PieIcon, { className: "w-3.5 h-3.5" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-xs sm:text-sm font-bold text-slate-900" }, "Task Status Distribution"), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-slate-400" }, "Breakdown of tasks by workflow status")
    )
    ), /*#__PURE__*/
    React.createElement("span", { className: "badge badge-blue font-semibold text-[11px] py-0.5 px-2" },
    projectTasks.length > 0 ? `${Math.round(doneTasks / projectTasks.length * 100)}% Done` : '0 Tasks'
    )
    ),

    projectTasks.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "h-40 flex flex-col items-center justify-center text-slate-400 text-xs" }, /*#__PURE__*/
    React.createElement(ClipboardList, { className: "w-7 h-7 text-slate-300 mb-1.5" }), "No tasks created in this project yet."

    ) : /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3 items-center" }, /*#__PURE__*/

    React.createElement("div", { className: "h-36 sm:h-40 relative flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(ResponsiveContainer, { width: "100%", height: "100%" }, /*#__PURE__*/
    React.createElement(PieChart, null, /*#__PURE__*/
    React.createElement(RechartsTooltip, {
      formatter: (value, name) => [
      `${value} tasks (${Math.round(value / projectTasks.length * 100)}%)`,
      name],

      contentStyle: {
        backgroundColor: '#ffffff',
        borderRadius: '10px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
        fontSize: '11px'
      } }
    ), /*#__PURE__*/
    React.createElement(Pie, {
      data: [
      { name: 'Completed', value: projectTasks.filter((t) => t.status === 'DONE').length, color: '#10b981' },
      { name: 'In Progress', value: projectTasks.filter((t) => t.status === 'IN_PROGRESS').length, color: '#3b82f6' },
      { name: 'In Review', value: projectTasks.filter((t) => t.status === 'IN_REVIEW').length, color: '#8b5cf6' },
      { name: 'Testing', value: projectTasks.filter((t) => t.status === 'TESTING' || t.status === 'RETEST').length, color: '#06b6d4' },
      { name: 'Bug Fix', value: projectTasks.filter((t) => t.status === 'BUG_FIX').length, color: '#f97316' },
      { name: 'Blocked', value: projectTasks.filter((t) => t.status === 'BLOCKED').length, color: '#ef4444' },
      { name: 'To Do', value: projectTasks.filter((t) => t.status === 'TODO').length, color: '#94a3b8' }].
      filter((d) => d.value > 0),
      cx: "50%",
      cy: "50%",
      innerRadius: 38,
      outerRadius: 58,
      paddingAngle: 3,
      dataKey: "value" },

    [
    { name: 'Completed', value: projectTasks.filter((t) => t.status === 'DONE').length, color: '#10b981' },
    { name: 'In Progress', value: projectTasks.filter((t) => t.status === 'IN_PROGRESS').length, color: '#3b82f6' },
    { name: 'In Review', value: projectTasks.filter((t) => t.status === 'IN_REVIEW').length, color: '#8b5cf6' },
    { name: 'Testing', value: projectTasks.filter((t) => t.status === 'TESTING' || t.status === 'RETEST').length, color: '#06b6d4' },
    { name: 'Bug Fix', value: projectTasks.filter((t) => t.status === 'BUG_FIX').length, color: '#f97316' },
    { name: 'Blocked', value: projectTasks.filter((t) => t.status === 'BLOCKED').length, color: '#ef4444' },
    { name: 'To Do', value: projectTasks.filter((t) => t.status === 'TODO').length, color: '#94a3b8' }].
    filter((d) => d.value > 0).map((entry, index) => /*#__PURE__*/
    React.createElement(Cell, { key: `status-cell-${index}`, fill: entry.color })
    )
    )
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "absolute inset-0 flex flex-col items-center justify-center pointer-events-none" }, /*#__PURE__*/
    React.createElement("span", { className: "text-lg font-bold text-slate-900 leading-none" }, projectTasks.length), /*#__PURE__*/
    React.createElement("span", { className: "text-[9px] uppercase font-semibold tracking-wider text-slate-400 mt-0.5" }, "Tasks")
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "space-y-1 max-h-36 sm:max-h-40 overflow-y-auto pr-1" },
    [
    { name: 'Completed', value: projectTasks.filter((t) => t.status === 'DONE').length, color: '#10b981' },
    { name: 'In Progress', value: projectTasks.filter((t) => t.status === 'IN_PROGRESS').length, color: '#3b82f6' },
    { name: 'In Review', value: projectTasks.filter((t) => t.status === 'IN_REVIEW').length, color: '#8b5cf6' },
    { name: 'Testing', value: projectTasks.filter((t) => t.status === 'TESTING' || t.status === 'RETEST').length, color: '#06b6d4' },
    { name: 'Bug Fix', value: projectTasks.filter((t) => t.status === 'BUG_FIX').length, color: '#f97316' },
    { name: 'Blocked', value: projectTasks.filter((t) => t.status === 'BLOCKED').length, color: '#ef4444' },
    { name: 'To Do', value: projectTasks.filter((t) => t.status === 'TODO').length, color: '#94a3b8' }].
    filter((d) => d.value > 0).map((item) => /*#__PURE__*/
    React.createElement("div", { key: item.name, className: "flex items-center justify-between text-xs py-1 px-1.5 rounded-md hover:bg-slate-50" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 min-w-0" }, /*#__PURE__*/
    React.createElement("span", { className: "w-2 h-2 rounded-full flex-shrink-0", style: { backgroundColor: item.color } }), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-700 font-medium truncate text-[11px]" }, item.name)
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 font-semibold text-slate-900 text-xs" }, /*#__PURE__*/
    React.createElement("span", null, item.value), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-slate-400 font-normal" }, "(",
    Math.round(item.value / projectTasks.length * 100), "%)"
    )
    )
    )
    )
    )
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "card p-3 sm:p-3.5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between pb-2 border-b border-slate-100 mb-2.5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("div", { className: "w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(ShieldAlert, { className: "w-3.5 h-3.5" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-xs sm:text-sm font-bold text-slate-900" }, "Tasks by Priority"), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-slate-400" }, "Urgency level distribution")
    )
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-slate-500" },
    projectTasks.filter((t) => t.priority === 'CRITICAL' || t.priority === 'HIGH').length, " High/Critical"
    )
    ),

    projectTasks.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "h-40 flex flex-col items-center justify-center text-slate-400 text-xs" }, /*#__PURE__*/
    React.createElement(ClipboardList, { className: "w-7 h-7 text-slate-300 mb-1.5" }), "No tasks created in this project yet."

    ) : /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3 items-center" }, /*#__PURE__*/

    React.createElement("div", { className: "h-36 sm:h-40 relative flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(ResponsiveContainer, { width: "100%", height: "100%" }, /*#__PURE__*/
    React.createElement(PieChart, null, /*#__PURE__*/
    React.createElement(RechartsTooltip, {
      formatter: (value, name) => [
      `${value} tasks (${Math.round(value / projectTasks.length * 100)}%)`,
      name],

      contentStyle: {
        backgroundColor: '#ffffff',
        borderRadius: '10px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
        fontSize: '11px'
      } }
    ), /*#__PURE__*/
    React.createElement(Pie, {
      data: [
      { name: 'Critical', value: projectTasks.filter((t) => t.priority === 'CRITICAL').length, color: '#ef4444' },
      { name: 'High', value: projectTasks.filter((t) => t.priority === 'HIGH').length, color: '#f97316' },
      { name: 'Medium', value: projectTasks.filter((t) => t.priority === 'MEDIUM').length, color: '#eab308' },
      { name: 'Low', value: projectTasks.filter((t) => t.priority === 'LOW').length, color: '#10b981' }].
      filter((d) => d.value > 0),
      cx: "50%",
      cy: "50%",
      innerRadius: 38,
      outerRadius: 58,
      paddingAngle: 3,
      dataKey: "value" },

    [
    { name: 'Critical', value: projectTasks.filter((t) => t.priority === 'CRITICAL').length, color: '#ef4444' },
    { name: 'High', value: projectTasks.filter((t) => t.priority === 'HIGH').length, color: '#f97316' },
    { name: 'Medium', value: projectTasks.filter((t) => t.priority === 'MEDIUM').length, color: '#eab308' },
    { name: 'Low', value: projectTasks.filter((t) => t.priority === 'LOW').length, color: '#10b981' }].
    filter((d) => d.value > 0).map((entry, index) => /*#__PURE__*/
    React.createElement(Cell, { key: `priority-cell-${index}`, fill: entry.color })
    )
    )
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "absolute inset-0 flex flex-col items-center justify-center pointer-events-none" }, /*#__PURE__*/
    React.createElement("span", { className: "text-lg font-bold text-slate-900 leading-none" }, projectTasks.length), /*#__PURE__*/
    React.createElement("span", { className: "text-[9px] uppercase font-semibold tracking-wider text-slate-400 mt-0.5" }, "Total")
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "space-y-1 max-h-36 sm:max-h-40 overflow-y-auto pr-1" },
    [
    { name: 'Critical', value: projectTasks.filter((t) => t.priority === 'CRITICAL').length, color: '#ef4444' },
    { name: 'High', value: projectTasks.filter((t) => t.priority === 'HIGH').length, color: '#f97316' },
    { name: 'Medium', value: projectTasks.filter((t) => t.priority === 'MEDIUM').length, color: '#eab308' },
    { name: 'Low', value: projectTasks.filter((t) => t.priority === 'LOW').length, color: '#10b981' }].
    filter((d) => d.value > 0).map((item) => /*#__PURE__*/
    React.createElement("div", { key: item.name, className: "flex items-center justify-between text-xs py-1 px-1.5 rounded-md hover:bg-slate-50" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 min-w-0" }, /*#__PURE__*/
    React.createElement("span", { className: "w-2 h-2 rounded-full flex-shrink-0", style: { backgroundColor: item.color } }), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-700 font-medium truncate text-[11px]" }, item.name)
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5 font-semibold text-slate-900 text-xs" }, /*#__PURE__*/
    React.createElement("span", null, item.value), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-slate-400 font-normal" }, "(",
    Math.round(item.value / projectTasks.length * 100), "%)"
    )
    )
    )
    )
    )
    )

    )
    ),


    (() => {
      const totalTasks = projectTasks.length;
      const doneTasksCount = projectTasks.filter((t) => t.status === 'DONE').length;
      const overdueTasksList = projectTasks.filter((t) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'DONE');
      const blockedTasksList = projectTasks.filter((t) => t.status === 'BLOCKED');
      const highCriticalTasks = projectTasks.filter((t) => (t.priority === 'CRITICAL' || t.priority === 'HIGH') && t.status !== 'DONE');
      const completionRate = totalTasks > 0 ? doneTasksCount / totalTasks * 100 : 0;
      const riskPenalty = totalTasks > 0 ? (overdueTasksList.length + blockedTasksList.length * 2) / totalTasks * 30 : 0;
      const confidence = Math.max(0, Math.min(100, Math.round(completionRate - riskPenalty)));
      const upcomingDeadlines = projectTasks.filter((t) => t.dueDate && new Date(t.dueDate) > new Date() && t.status !== 'DONE').sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()).slice(0, 5);
      const uniqueAssignees = [...new Set(projectTasks.filter((t) => t.assigneeId).map((t) => t.assigneeId))];
      const allProjectMemberIds = [
        ...new Set([
          ...(project.projectManagerId ? [project.projectManagerId] : []),
          ...((project.memberships || []).map((m) => m.userId)),
          ...(teams.filter((t) => project.teamIds?.includes(t.id)).flatMap((t) => t.memberIds)),
          ...uniqueAssignees
        ])
      ].filter(Boolean);

      return (/*#__PURE__*/
        React.createElement(React.Fragment, null, /*#__PURE__*/

        React.createElement("div", { className: "card p-3 sm:p-3.5" }, /*#__PURE__*/
        React.createElement("h3", { className: "text-xs sm:text-sm font-bold text-slate-800 mb-2" }, "How Delivery Confidence is Calculated"), /*#__PURE__*/
        React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs" }, /*#__PURE__*/
        React.createElement("div", { className: "p-2.5 rounded-lg bg-emerald-50 border border-emerald-100" }, /*#__PURE__*/
        React.createElement("div", { className: "font-bold text-emerald-700 mb-0.5 text-[11px] sm:text-xs" }, "Completion: ", Math.round(completionRate), "%"), /*#__PURE__*/
        React.createElement("div", { className: "text-emerald-600 text-[11px]" }, doneTasksCount, " of ", totalTasks, " tasks done")
        ), /*#__PURE__*/
        React.createElement("div", { className: "p-2.5 rounded-lg bg-red-50 border border-red-100" }, /*#__PURE__*/
        React.createElement("div", { className: "font-bold text-red-700 mb-0.5 text-[11px] sm:text-xs" }, "Overdue Penalty: -", overdueTasksList.length > 0 ? Math.round(overdueTasksList.length / totalTasks * 30) : 0, "%"), /*#__PURE__*/
        React.createElement("div", { className: "text-red-600 text-[11px]" }, overdueTasksList.length, " overdue tasks")
        ), /*#__PURE__*/
        React.createElement("div", { className: "p-2.5 rounded-lg bg-amber-50 border border-amber-100" }, /*#__PURE__*/
        React.createElement("div", { className: "font-bold text-amber-700 mb-0.5 text-[11px] sm:text-xs" }, "Blocked Penalty: -", blockedTasksList.length > 0 ? Math.round(blockedTasksList.length * 2 / totalTasks * 30) : 0, "%"), /*#__PURE__*/
        React.createElement("div", { className: "text-amber-600 text-[11px]" }, blockedTasksList.length, " blocked tasks")
        )
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "grid grid-cols-2 lg:grid-cols-4 gap-3" }, /*#__PURE__*/
        React.createElement("div", { className: "card p-2.5 text-center" }, /*#__PURE__*/
        React.createElement("div", { className: "text-xl font-bold text-red-500 font-display" }, overdueTasksList.length), /*#__PURE__*/
        React.createElement("div", { className: "text-[11px] text-slate-500 mt-0.5" }, "Overdue Tasks")
        ), /*#__PURE__*/
        React.createElement("div", { className: "card p-2.5 text-center" }, /*#__PURE__*/
        React.createElement("div", { className: "text-xl font-bold text-amber-500 font-display" }, blockedTasksList.length), /*#__PURE__*/
        React.createElement("div", { className: "text-[11px] text-slate-500 mt-0.5" }, "Blocked Tasks")
        ), /*#__PURE__*/
        React.createElement("button", {
          type: "button",
          onClick: () => setIsManageMembersOpen(true),
          className: "card p-2.5 text-center hover:border-teal-400 hover:shadow-xs transition-all cursor-pointer group text-left",
          title: "Click to assign or manage project members"
        }, /*#__PURE__*/
        React.createElement("div", { className: "text-xl font-bold text-teal-600 font-display text-center group-hover:scale-105 transition-transform" }, allProjectMemberIds.length), /*#__PURE__*/
        React.createElement("div", { className: "text-[11px] text-slate-500 mt-0.5 flex items-center justify-center gap-1" },
          React.createElement("span", null, "Team Members"),
          React.createElement(UserPlus, { className: "w-3 h-3 text-teal-600 opacity-60 group-hover:opacity-100 transition-opacity" })
        )
        ), /*#__PURE__*/
        React.createElement("div", { className: "card p-2.5 text-center" }, /*#__PURE__*/
        React.createElement("div", { className: "text-xl font-bold text-orange-500 font-display" }, highCriticalTasks.length), /*#__PURE__*/
        React.createElement("div", { className: "text-[11px] text-slate-500 mt-0.5" }, "High/Critical Tasks")
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-3 gap-3" }, /*#__PURE__*/

        React.createElement("div", { className: "card p-3 sm:p-3.5" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2 mb-2 pb-1.5 border-b border-slate-100" }, /*#__PURE__*/
        React.createElement(AlertTriangle, { className: "w-3.5 h-3.5 text-red-500" }), /*#__PURE__*/
        React.createElement("h3", { className: "text-xs sm:text-sm font-bold text-slate-800" }, "Overdue Tasks"), /*#__PURE__*/
        React.createElement("span", { className: "badge-red text-[10px]" }, overdueTasksList.length)
        ),
        overdueTasksList.length > 0 ? /*#__PURE__*/
        React.createElement("div", { className: "space-y-1.5 max-h-40 overflow-y-auto" },
        overdueTasksList.slice(0, 6).map((t) => {
          const assignee = users.find((u) => u.id === t.assigneeId);
          return (/*#__PURE__*/
            React.createElement("div", { key: t.id, className: "flex items-center gap-2 p-1.5 rounded-lg bg-red-50 border border-red-100" },
            assignee && /*#__PURE__*/React.createElement(Avatar, { name: assignee.name, color: assignee.avatarColor, size: "xs" }), /*#__PURE__*/
            React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
            React.createElement("div", { className: "text-xs font-semibold text-slate-800 truncate" }, t.title), /*#__PURE__*/
            React.createElement("div", { className: "text-[10px] text-red-500" }, "Due ", formatDate(t.dueDate))
            )
            ));

        })
        ) : /*#__PURE__*/

        React.createElement("div", { className: "text-center py-3 text-xs text-slate-400" }, "No overdue tasks")

        ), /*#__PURE__*/


        React.createElement("div", { className: "card p-3 sm:p-3.5" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2 mb-2 pb-1.5 border-b border-slate-100" }, /*#__PURE__*/
        React.createElement(ShieldAlert, { className: "w-3.5 h-3.5 text-amber-500" }), /*#__PURE__*/
        React.createElement("h3", { className: "text-xs sm:text-sm font-bold text-slate-800" }, "Blocked Tasks"), /*#__PURE__*/
        React.createElement("span", { className: "badge-amber text-[10px]" }, blockedTasksList.length)
        ),
        blockedTasksList.length > 0 ? /*#__PURE__*/
        React.createElement("div", { className: "space-y-1.5 max-h-40 overflow-y-auto" },
        blockedTasksList.slice(0, 6).map((t) => {
          const assignee = users.find((u) => u.id === t.assigneeId);
          return (/*#__PURE__*/
            React.createElement("div", { key: t.id, className: "flex items-center gap-2 p-1.5 rounded-lg bg-amber-50 border border-amber-100" },
            assignee && /*#__PURE__*/React.createElement(Avatar, { name: assignee.name, color: assignee.avatarColor, size: "xs" }), /*#__PURE__*/
            React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
            React.createElement("div", { className: "text-xs font-semibold text-slate-800 truncate" }, t.title), /*#__PURE__*/
            React.createElement("div", { className: "text-[10px] text-amber-600" }, t.priority, " priority")
            )
            ));

        })
        ) : /*#__PURE__*/

        React.createElement("div", { className: "text-center py-3 text-xs text-slate-400" }, "No blocked tasks")

        ), /*#__PURE__*/


        React.createElement("div", { className: "card p-3 sm:p-3.5" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2 mb-2 pb-1.5 border-b border-slate-100" }, /*#__PURE__*/
        React.createElement(Clock, { className: "w-3.5 h-3.5 text-blue-500" }), /*#__PURE__*/
        React.createElement("h3", { className: "text-xs sm:text-sm font-bold text-slate-800" }, "Upcoming Deadlines")
        ),
        upcomingDeadlines.length > 0 ? /*#__PURE__*/
        React.createElement("div", { className: "space-y-1.5 max-h-40 overflow-y-auto" },
        upcomingDeadlines.map((t) => {
          const assignee = users.find((u) => u.id === t.assigneeId);
          return (/*#__PURE__*/
            React.createElement("div", { key: t.id, className: "flex items-center gap-2 p-1.5 rounded-lg bg-blue-50 border border-blue-100" },
            assignee && /*#__PURE__*/React.createElement(Avatar, { name: assignee.name, color: assignee.avatarColor, size: "xs" }), /*#__PURE__*/
            React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
            React.createElement("div", { className: "text-xs font-semibold text-slate-800 truncate" }, t.title), /*#__PURE__*/
            React.createElement("div", { className: "text-[10px] text-blue-600" }, "Due ", formatDate(t.dueDate))
            )
            ));

        })
        ) : /*#__PURE__*/

        React.createElement("div", { className: "text-center py-4 text-xs text-slate-400" }, "No upcoming deadlines")

        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between mb-3" }, /*#__PURE__*/
          React.createElement("h3", { className: "text-sm font-bold text-slate-800" }, "Team Members & Workload"), /*#__PURE__*/
          React.createElement("button", {
            type: "button",
            onClick: () => setIsManageMembersOpen(true),
            className: "text-xs font-semibold text-teal-600 hover:text-teal-800 flex items-center gap-1 cursor-pointer" }, /*#__PURE__*/
            React.createElement(UserPlus, { className: "w-3.5 h-3.5 text-teal-600" }), /*#__PURE__*/
            React.createElement("span", null, "Assign Member")
          )
        ), /*#__PURE__*/
        React.createElement("div", { className: "space-y-2" },
        (uniqueAssignees.length > 0 ? uniqueAssignees : allProjectMemberIds).slice(0, 8).map((aId) => {
          const user = users.find((u) => u.id === aId);
          if (!user) return null;
          const memberTasks = projectTasks.filter((t) => t.assigneeId === aId);
          const activeCount = memberTasks.filter((t) => t.status !== 'DONE').length;
          const doneCount = memberTasks.filter((t) => t.status === 'DONE').length;
          const overdueCount = memberTasks.filter((t) => t.status !== 'DONE' && t.dueDate && new Date(t.dueDate) < new Date()).length;
          const pct = memberTasks.length > 0 ? Math.round(doneCount / memberTasks.length * 100) : 0;
          return (/*#__PURE__*/
            React.createElement("div", { key: aId, className: "flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50" }, /*#__PURE__*/
            React.createElement(Avatar, { name: user.name, color: user.avatarColor, size: "sm" }), /*#__PURE__*/
            React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
            React.createElement("div", { className: "flex items-center justify-between mb-1" }, /*#__PURE__*/
            React.createElement("span", { className: "text-xs font-semibold text-slate-800 flex items-center gap-1.5" },
              user.name,
              aId === project.projectManagerId && /*#__PURE__*/React.createElement("span", { className: "text-[9px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200" }, "PM")
            ), /*#__PURE__*/
            React.createElement("span", { className: "text-[10px] text-slate-500" }, memberTasks.length > 0 ? `${activeCount} active, ${doneCount} done` : 'No tasks assigned yet')
            ), /*#__PURE__*/
            React.createElement("div", { className: "w-full bg-slate-100 rounded-full h-1.5" }, /*#__PURE__*/
            React.createElement("div", { className: "h-full rounded-full bg-emerald-500", style: { width: `${pct}%` } })
            )
            ),
            overdueCount > 0 && /*#__PURE__*/React.createElement("span", { className: "text-[10px] font-bold text-red-500" }, overdueCount, " overdue")
            ));

        }),
        allProjectMemberIds.length === 0 && /*#__PURE__*/
        React.createElement("div", { className: "text-center py-4 text-xs text-slate-400" },
          "No members assigned to this project yet. ",
          React.createElement("button", {
            type: "button",
            onClick: () => setIsManageMembersOpen(true),
            className: "text-teal-600 hover:underline font-semibold cursor-pointer ml-1"
          }, "Assign a member")
        )
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between mb-3 pb-2 border-b border-slate-100" }, /*#__PURE__*/
        React.createElement("h3", { className: "text-sm font-bold text-slate-800" }, "Recent Project Activity")
        ), /*#__PURE__*/
        React.createElement(ActivityFeed, { activities: projectActivities.slice(0, 8) })
        )
        ));

    })()
    ),

    activeTab === 'chat' && /*#__PURE__*/
    React.createElement(ProjectChatTab, { projectId: project.id }),

    activeTab === 'workflow' && (
    canConfigureWorkflow ? /*#__PURE__*/
    React.createElement(WorkflowBuilder, { projectId: project.id, workflowId: project.workflowId }) : /*#__PURE__*/

    React.createElement("div", { className: "card p-6" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-2.5" }, /*#__PURE__*/
    React.createElement(ShieldAlert, { className: "w-4 h-4 text-amber-600 mt-0.5" }), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("p", { className: "text-sm font-bold text-slate-800" }, "Workflow configuration is restricted"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mt-1" }, "Only Admins and Project Managers can view and edit project workflows."

    )
    )
    )
    )),


    activeTab === 'work-queue' && /*#__PURE__*/
    React.createElement(TasksListPage, { projectId: project.id, showBacklogOnly: true }),

    activeTab === 'iterations' && /*#__PURE__*/
    React.createElement(EmbeddedIterationsModule, { project: project }),

    activeTab === 'workload' && /*#__PURE__*/
    React.createElement(WorkloadCapacityTab, { projectId: project.id }),

    activeTab === 'backlog-overview' && /*#__PURE__*/
    React.createElement(BacklogOverviewTab, { projectId: project.id }),

    activeTab === 'execution-board' && /*#__PURE__*/
    React.createElement(KanbanBoard, { projectId: project.id }),

    activeTab === 'work-items' && /*#__PURE__*/
    React.createElement(TasksListPage, { projectId: project.id }),

    activeTab === 'calendar' && /*#__PURE__*/
    React.createElement(ProjectCalendar, { projectId: project.id }),

    activeTab === 'team-hub' && /*#__PURE__*/
    React.createElement("div", { className: "space-y-6" }, /*#__PURE__*/
      React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between mb-4 pb-3 border-b border-slate-100 flex-wrap gap-2" }, /*#__PURE__*/
          React.createElement("div", null, /*#__PURE__*/
            React.createElement("h3", { className: "text-sm font-bold text-slate-900" }, "Assigned Project Members"), /*#__PURE__*/
            React.createElement("p", { className: "text-xs text-slate-500" }, "Direct contributors and managers allocated to this project")
          ),
          React.createElement("button", {
            type: "button",
            onClick: () => setIsManageMembersOpen(true),
            className: "btn-primary btn-sm flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white cursor-pointer shadow-xs" }, /*#__PURE__*/
            React.createElement(UserPlus, { className: "w-3.5 h-3.5" }),
            React.createElement("span", null, "Assign New Member")
          )
        ),
        React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" },
          pm && /*#__PURE__*/React.createElement("div", { className: "flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200" },
            React.createElement("div", { className: "flex items-center gap-3 min-w-0" },
              React.createElement(Avatar, { name: pm.name, color: pm.avatarColor, size: "sm" }),
              React.createElement("div", { className: "min-w-0" },
                React.createElement("div", { className: "flex items-center gap-1.5" },
                  React.createElement("span", { className: "text-xs font-bold text-slate-900 truncate" }, pm.name),
                  React.createElement("span", { className: "px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200" }, "Project Manager")
                ),
                React.createElement("p", { className: "text-[11px] text-slate-500 truncate" }, pm.email)
              )
            )
          ),
          (project.memberships || []).map((m) => {
            const memUser = users.find((u) => u.id === m.userId);
            return (/*#__PURE__*/
              React.createElement("div", { key: m.id || m.userId, className: "flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200 shadow-2xs" },
                React.createElement("div", { className: "flex items-center gap-3 min-w-0" },
                  React.createElement(Avatar, { name: memUser?.name || 'Member', color: memUser?.avatarColor || '#0284c7', size: "sm" }),
                  React.createElement("div", { className: "min-w-0" },
                    React.createElement("div", { className: "flex items-center gap-1.5" },
                      React.createElement("span", { className: "text-xs font-bold text-slate-900 truncate" }, memUser?.name || 'Unknown User'),
                      React.createElement("span", { className: "px-1.5 py-0.2 rounded text-[9px] font-medium bg-teal-50 text-teal-700 border border-teal-200" }, m.role || 'Member')
                    ),
                    React.createElement("p", { className: "text-[11px] text-slate-500 truncate" }, memUser?.email || memUser?.jobTitle || 'Assigned Member')
                  )
                )
              )
            );
          }),
          (!project.memberships || project.memberships.length === 0) && !pm && /*#__PURE__*/
          React.createElement("div", { className: "col-span-full text-center py-6 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl" },
            "No members assigned to this project yet. Click 'Assign New Member' above."
          )
        )
      ),

      React.createElement("div", null, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between mb-3" }, /*#__PURE__*/
          React.createElement("h3", { className: "text-sm font-bold text-slate-800" }, "Linked Functional Teams"), /*#__PURE__*/
          React.createElement("button", {
            type: "button",
            onClick: () => setIsManageMembersOpen(true),
            className: "text-xs font-semibold text-teal-600 hover:text-teal-800 cursor-pointer"
          }, "Link / Manage Teams")
        ),
        projectTeams.length > 0 ? /*#__PURE__*/
        React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" },
        projectTeams.map((team) => {
      const leader = users.find((u) => u.id === team.teamLeaderId);
      const members = team.memberIds.map((id) => users.find((u) => u.id === id)).filter(Boolean);
      const teamTasks = tasks.filter((t) => t.teamId === team.id && t.projectId === project.id);
      const activeTasks = teamTasks.filter((t) => t.status === 'IN_PROGRESS' || t.status === 'IN_REVIEW' || t.status === 'TESTING');
      const totalEstHours = teamTasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0);
      const assignedHours = activeTasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0);
      const totalPoints = teamTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
      const activePoints = activeTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
      const completedPoints = teamTasks.filter((t) => t.status === 'DONE').reduce((sum, t) => sum + (t.storyPoints || 0), 0);
      const capacityPerMember = 40; // Assuming 40h/week per member
      const totalCapacity = members.length * capacityPerMember;
      const remainingCapacity = totalCapacity - assignedHours;
      const isOverCapacity = remainingCapacity < 0;
      const capacityPct = totalCapacity > 0 ? Math.min(100, Math.round(assignedHours / totalCapacity * 100)) : 0;

      return (/*#__PURE__*/
        React.createElement("div", { key: team.id, className: "card p-5" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-3 mb-4" }, /*#__PURE__*/
        React.createElement("div", { className: "w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white",
          style: { backgroundColor: team.color } }, team.name[0]), /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("h3", { className: "text-sm font-bold text-slate-900" }, team.name), /*#__PURE__*/
        React.createElement("p", { className: "text-xs text-slate-400" }, team.memberIds.length, " members")
        )
        ),
        leader && /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100 mb-3" }, /*#__PURE__*/
        React.createElement(Avatar, { name: leader.name, color: leader.avatarColor, size: "xs" }), /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("div", { className: "text-xs font-medium text-slate-700" }, leader.name), /*#__PURE__*/
        React.createElement("div", { className: "text-xs text-slate-400" }, "Team Leader")
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: `p-3 rounded-xl border mb-3 ${isOverCapacity ? 'bg-red-50 border-red-200' : 'bg-slate-50 border-slate-100'}` }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center justify-between mb-2" }, /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] font-bold text-slate-600 uppercase tracking-wider" }, "Capacity"),
        isOverCapacity && /*#__PURE__*/
        React.createElement("span", { className: "text-[10px] font-bold text-red-600 bg-red-100 px-1.5 py-0.5 rounded-full" }, "Over Capacity")

        ), /*#__PURE__*/
        React.createElement("div", { className: "w-full bg-slate-200 rounded-full h-2 mb-2 overflow-hidden" }, /*#__PURE__*/
        React.createElement("div", {
          className: `h-full rounded-full ${capacityPct > 100 ? 'bg-red-500' : capacityPct > 80 ? 'bg-amber-500' : 'bg-blue-500'}`,
          style: { width: `${Math.min(100, capacityPct)}%` } }
        )
        ), /*#__PURE__*/
        React.createElement("div", { className: "grid grid-cols-3 gap-2 text-center" }, /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("div", { className: "text-xs font-bold text-slate-900" }, totalCapacity, "h"), /*#__PURE__*/
        React.createElement("div", { className: "text-[9px] text-slate-500" }, "Total")
        ), /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("div", { className: "text-xs font-bold text-blue-700" }, assignedHours, "h"), /*#__PURE__*/
        React.createElement("div", { className: "text-[9px] text-slate-500" }, "Assigned")
        ), /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("div", { className: `text-xs font-bold ${isOverCapacity ? 'text-red-700' : 'text-emerald-700'}` },
        remainingCapacity, "h"
        ), /*#__PURE__*/
        React.createElement("div", { className: "text-[9px] text-slate-500" }, "Available")
        )
        )
        ), /*#__PURE__*/

        React.createElement("div", { className: "p-3 rounded-xl bg-blue-50 border border-blue-100 mb-3" }, /*#__PURE__*/
        React.createElement("div", { className: "text-[10px] font-bold text-blue-600 uppercase tracking-wider mb-2" }, "Story Points"), /*#__PURE__*/
        React.createElement("div", { className: "grid grid-cols-3 gap-2 text-center" }, /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("div", { className: "text-xs font-bold text-slate-900" }, totalPoints), /*#__PURE__*/
        React.createElement("div", { className: "text-[9px] text-slate-500" }, "Total")
        ), /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("div", { className: "text-xs font-bold text-blue-700" }, activePoints), /*#__PURE__*/
        React.createElement("div", { className: "text-[9px] text-slate-500" }, "Active")
        ), /*#__PURE__*/
        React.createElement("div", null, /*#__PURE__*/
        React.createElement("div", { className: "text-xs font-bold text-emerald-700" }, completedPoints), /*#__PURE__*/
        React.createElement("div", { className: "text-[9px] text-slate-500" }, "Done")
        )
        )
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-1.5 mb-3 text-[10px] text-slate-500" }, /*#__PURE__*/
        React.createElement("span", null, teamTasks.length, " tasks assigned to project")
        ), /*#__PURE__*/
        React.createElement("div", { className: "flex flex-wrap gap-1.5" },
        members.slice(0, 6).map((m) => m && /*#__PURE__*/
        React.createElement(Avatar, { key: m.id, name: m.name, color: m.avatarColor, size: "xs" })
        ),
        members.length > 6 && /*#__PURE__*/
        React.createElement("span", { className: "w-6 h-6 rounded-full bg-slate-200 text-slate-600 text-xs flex items-center justify-center font-medium" }, "+",
        members.length - 6
        )

        )
        ));

    })
    ) : /*#__PURE__*/
    React.createElement("div", { className: "card p-6 text-center text-xs text-slate-400" },
      "No functional teams currently linked to this project. ",
      React.createElement("button", {
        type: "button",
        onClick: () => setIsManageMembersOpen(true),
        className: "text-teal-600 hover:underline font-semibold ml-1 cursor-pointer"
      }, "Link a team")
    )
    )
    ),

    activeTab === 'activity-pulse' && /*#__PURE__*/
    React.createElement("div", { className: "card p-5" }, /*#__PURE__*/
    React.createElement(ActivityFeed, { activities: projectActivities })
    ),

    activeTab === 'insights' && /*#__PURE__*/
    React.createElement(ReportsPage, {
      projectId: project.id,
      initialSprintId: initialSprintId,
      initialView: initialView }
    ),

    activeTab === 'delivery-timeline' && /*#__PURE__*/
    React.createElement(ProjectRoadmap, { projectId: project.id }),

    activeTab === 'delivery-releases' && /*#__PURE__*/
    React.createElement(ReleaseManagement, { projectId: project.id }),

    activeTab === 'delivery-risk' && /*#__PURE__*/
    React.createElement(DependenciesView, { projectId: project.id }),

    activeTab === 'automation-studio' && /*#__PURE__*/
    React.createElement(AutomationRulesPage, { projectId: project.id }),

    activeTab === 'query-builder' && /*#__PURE__*/
    React.createElement(AdvancedSearchPage, { projectId: project.id }),

    activeTab === 'export' && /*#__PURE__*/
    React.createElement(ExportPanel, { projectId: project.id }),

    activeTab === 'asset-vault' && /*#__PURE__*/
    React.createElement(ProjectAssetVaultTab, { projectId: project.id })

    ), /*#__PURE__*/


    React.createElement(ProjectChatDrawer, {
      projectId: project.id,
      projectName: project.name,
      onOpenFullTab: () => setActiveTab('chat') }
    ),

    React.createElement(ManageProjectMembersModal, {
      isOpen: isManageMembersOpen,
      onClose: () => setIsManageMembersOpen(false),
      project: project }
    )
    ));

};