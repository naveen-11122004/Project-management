import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Compass,
  Layers,
  Link2,
  Unlink,
  PauseCircle,
  Archive,
  ArchiveRestore,
  Pencil } from
'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { StatusBadge, PriorityBadge } from '../../components/common/Badges';
import { Avatar } from '../../components/common/Avatar';
import { ProgressBar } from '../../components/common/ProgressBar';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { IssueSection, IssueField } from '../../components/issues';
import { InitiativeFormModal } from './InitiativeFormModal';
import { LinkEpicModal } from './LinkEpicModal';
import { issuePath } from '../../utils/issueUrl';
import { formatShortDate, getDueDateClass, getDueDateLabel } from '../../utils/dateUtils';
import { canAssignTasks, canArchiveSprint } from '../../utils/roleUtils';
import { resolveLinkedEpics, unlinkEpicFromInitiative } from '../../utils/initiativeEpics';
import {
  calculateInitiativeProgress,
  isInitiativeOverdue } from
'../../utils/initiativeProgress';
import {
  INITIATIVE_BOARD_STATUS_LABEL,
  initiativeBoardStatusOf,
  getAllowedInitiativeBoardMoves,
  planInitiativeBoardMove,
  explainInitiativeBoardMove } from
'../../utils/initiativeWorkflow';

import { matchId } from '../../utils/idUtils';

/**
 * Initiative detail: overview fields, schedule health, documented progress
 * from linked work, and the Linked Epics panel (link / unlink, same project
 * only, duplicate links prevented). Status changes go through the
 * centralised workflow — only currently legal board moves are offered.
 */
export const InitiativeDetailPage = () => {
  const { initiativeId } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useAuthStore();
  const { tasks, users, projects, updateTask, updateTaskStatus } = useAppStore();

  const [editOpen, setEditOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState(false);

  const role = currentUser?.role;
  const canEdit = role ? canAssignTasks(role) : false;
  const canArchive = role ? canArchiveSprint(role) : false;
  const actorId = currentUser?.id || 'u-admin-01';

  const initiative = useMemo(
    () =>
    tasks.find(
      (t) => t.type === 'INITIATIVE' && matchId(t.id, initiativeId)
    ),
    [tasks, initiativeId]
  );

  const linkedEpics = useMemo(
    () => initiative ? resolveLinkedEpics(initiative, tasks) : [],
    [initiative, tasks]
  );

  if (!initiative) {
    return (/*#__PURE__*/
      React.createElement("div", { className: "page-header" }, /*#__PURE__*/
      React.createElement("div", null, /*#__PURE__*/
      React.createElement("h1", { className: "page-title" }, "Initiative not found"), /*#__PURE__*/
      React.createElement("p", { className: "page-subtitle" }, "This Initiative does not exist, was removed, or the link is invalid."

      )
      ), /*#__PURE__*/
      React.createElement("button", { onClick: () => navigate('/pm/initiatives'), className: "btn-secondary btn-sm" }, /*#__PURE__*/
      React.createElement(ArrowLeft, { className: "w-3.5 h-3.5" }), "Back to Initiatives"

      )
      ));

  }

  const boardStatus = initiativeBoardStatusOf(initiative.status);
  const owner = users.find((u) => u.id === initiative.assigneeId);
  const project = projects.find((p) => p.id === initiative.projectId);
  const progress = calculateInitiativeProgress(initiative, tasks);
  const isOverdue = isInitiativeOverdue(initiative);
  const allowedMoves = getAllowedInitiativeBoardMoves(
    initiative.status,
    initiative.initiativePreviousStatus
  );

  const handleMove = (to) => {
    const plan = planInitiativeBoardMove(initiative.status, to, initiative.initiativePreviousStatus);
    if (!plan.ok) {
      toast.error(
        plan.reason ||
        explainInitiativeBoardMove(initiative.status, to, initiative.initiativePreviousStatus)
      );
      return;
    }
    for (const step of plan.steps) {
      const res = updateTaskStatus(initiative.id, step, actorId);
      if (!res.ok) {
        toast.error(res.reason || 'That move is not allowed.');
        return;
      }
    }
    toast.success(`Initiative moved to ${INITIATIVE_BOARD_STATUS_LABEL[to]}.`);
  };

  const handleUnlink = (epicId) => {
    const res = unlinkEpicFromInitiative(initiative, epicId);
    if (!res.ok) {
      toast.error(res.reason || 'Could not unlink that Epic.');
      return;
    }
    updateTask(initiative.id, { linkedEpicIds: res.linkedEpicIds });
    const epic = tasks.find((t) => t.id === epicId);
    toast.success(`Epic "${epic?.title ?? epicId}" unlinked. The Epic itself is unchanged.`);
  };

  const handleArchiveToggle = () => {
    if (!canArchive) {
      toast.error('You do not have permission to archive Initiatives.');
      return;
    }
    updateTask(initiative.id, { isArchived: !initiative.isArchived });
    toast.success(
      initiative.isArchived ?
      `Initiative "${initiative.title}" restored.` :
      `Initiative "${initiative.title}" archived.`
    );
    setArchiveTarget(false);
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-4 animate-fade-in" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-start justify-between gap-3 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-3 min-w-0" }, /*#__PURE__*/
    React.createElement("button", {
      onClick: () => navigate('/pm/initiatives'),
      className: "p-2 rounded-lg hover:bg-[#f1f3f4] text-[#5e6470] transition-colors mt-0.5",
      "aria-label": "Back to Initiatives" }, /*#__PURE__*/

    React.createElement(ArrowLeft, { className: "w-4 h-4" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" },
    initiative.issueKey && /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-bold text-[#0052cc]" }, initiative.issueKey), /*#__PURE__*/

    React.createElement("span", {
      className: `inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${
      boardStatus === 'COMPLETED' ?
      'badge-green' :
      boardStatus === 'ON_HOLD' ?
      'badge-amber' :
      boardStatus === 'IN_PROGRESS' ?
      'badge-teal' :
      boardStatus === 'PLANNED' ?
      'badge-indigo' :
      'badge-gray'}` },


    boardStatus === 'ON_HOLD' && /*#__PURE__*/React.createElement(PauseCircle, { className: "w-2.5 h-2.5" }),
    INITIATIVE_BOARD_STATUS_LABEL[boardStatus]
    ),
    initiative.isArchived && /*#__PURE__*/
    React.createElement("span", { className: "badge badge-gray text-[9px]" }, "ARCHIVED")

    ), /*#__PURE__*/
    React.createElement("h1", { className: "text-xl font-bold text-[#1a1d23] mt-1 flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Compass, { className: "w-5 h-5 text-[#b45309] flex-shrink-0" }), /*#__PURE__*/
    React.createElement("span", { className: "min-w-0 truncate" }, initiative.title)
    ),
    project && /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#9ca3af] mt-0.5" }, project.name)

    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" }, /*#__PURE__*/

    React.createElement("select", {
      value: "",
      onChange: (e) => {
        if (e.target.value) handleMove(e.target.value);
      },
      className: "select text-xs py-1.5 w-40",
      "aria-label": "Move Initiative to stage",
      disabled: allowedMoves.length === 0 }, /*#__PURE__*/

    React.createElement("option", { value: "" },
    allowedMoves.length === 0 ?
    boardStatus === 'COMPLETED' ?
    'Completed (final)' :
    'No moves available' :
    `Move from ${INITIATIVE_BOARD_STATUS_LABEL[boardStatus]}...`
    ),
    allowedMoves.map((m) => /*#__PURE__*/
    React.createElement("option", { key: m.to, value: m.to },
    INITIATIVE_BOARD_STATUS_LABEL[m.to]
    )
    )
    ),
    canEdit && /*#__PURE__*/
    React.createElement("button", { onClick: () => setEditOpen(true), className: "btn-secondary btn-sm inline-flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement(Pencil, { className: "w-3.5 h-3.5" }), "Edit"

    ),

    canArchive && /*#__PURE__*/
    React.createElement("button", {
      onClick: () => setArchiveTarget(true),
      className: "btn-secondary btn-sm inline-flex items-center gap-1.5" },

    initiative.isArchived ? /*#__PURE__*/
    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(ArchiveRestore, { className: "w-3.5 h-3.5" }), "Restore"

    ) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(Archive, { className: "w-3.5 h-3.5" }), "Archive"

    )

    )

    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 items-start" }, /*#__PURE__*/

    React.createElement("div", { className: "space-y-3.5 min-w-0" }, /*#__PURE__*/
    React.createElement(IssueSection, { title: "Overview" }, /*#__PURE__*/
    React.createElement("div", { className: "text-xs text-[#444746] leading-relaxed whitespace-pre-wrap" },
    initiative.description?.trim() ||
    'No description yet — use Edit to add one.'
    )
    ), /*#__PURE__*/

    React.createElement(IssueSection, {
      title: "Progress",
      meta:
      progress.hasLinkedWork ?
      `${progress.completed}/${progress.total} items` :
      undefined },


    progress.hasLinkedWork && progress.percent !== null ? /*#__PURE__*/
    React.createElement("div", { className: "space-y-2" }, /*#__PURE__*/
    React.createElement(ProgressBar, { value: progress.percent, color: "#0d9488", showLabel: true }), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-[#9ca3af]" }, "Calculated from ",
    progress.total, " work item", progress.total === 1 ? '' : 's', " under the ",
    linkedEpics.length, " linked Epic", linkedEpics.length === 1 ? '' : 's', " (",
    progress.completed, " complete). Items outside the linked Epic subtrees are never counted."

    )
    ) : /*#__PURE__*/

    React.createElement("div", { className: "rounded-xl border border-dashed border-[#d1d5db] px-4 py-5 text-center" }, /*#__PURE__*/
    React.createElement("p", { className: "text-xs font-bold text-[#5e6470]" }, "Progress not tracked yet"), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-[#9ca3af] mt-1" }, "Link at least one Epic with work items to see progress. No values are estimated in the meantime."


    )
    )

    ), /*#__PURE__*/

    React.createElement(IssueSection, {
      title: "Linked Epics",
      meta: `${linkedEpics.length} linked`,
      action:
      canEdit ? /*#__PURE__*/
      React.createElement("button", {
        onClick: () => setLinkOpen(true),
        className: "inline-flex items-center gap-1 rounded-md bg-[#ccfbf1] px-2 py-1 text-[10px] font-bold text-[#0f766e] hover:bg-[#99f6e4] transition-colors" }, /*#__PURE__*/

      React.createElement(Link2, { className: "w-3 h-3" }), "Link Epic"

      ) :
      undefined },


    linkedEpics.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "rounded-xl border border-dashed border-[#d1d5db] px-4 py-5 text-center" }, /*#__PURE__*/
    React.createElement(Layers, { className: "w-5 h-5 text-[#cbd5e1] mx-auto mb-1.5" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs font-bold text-[#5e6470]" }, "No Epics linked yet"), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-[#9ca3af] mt-1" },
    canEdit ?
    'Link existing Epics from this project — they keep their ids and relationships.' :
    'A PM or lead can link Epics from this project.'
    )
    ) : /*#__PURE__*/

    React.createElement("div", { className: "space-y-2" },
    linkedEpics.map((epic) => /*#__PURE__*/
    React.createElement("div", {
      key: epic.id,
      className: "flex items-center justify-between gap-3 rounded-xl border border-[#e2e5ea] bg-[#f8fafc] px-3 py-2.5" }, /*#__PURE__*/

    React.createElement("button", {
      onClick: () => navigate(issuePath(epic)),
      className: "min-w-0 text-left group" }, /*#__PURE__*/

    React.createElement("span", { className: "flex items-center gap-2 flex-wrap" },
    epic.issueKey && /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-[#0052cc]" },
    epic.issueKey
    ), /*#__PURE__*/

    React.createElement(StatusBadge, { status: epic.status }),
    epic.dueDate && /*#__PURE__*/
    React.createElement("span", { className: `text-[10px] ${getDueDateClass(epic.dueDate)}` },
    getDueDateLabel(epic.dueDate)
    )

    ), /*#__PURE__*/
    React.createElement("span", { className: "block text-xs font-semibold text-[#1a1d23] truncate group-hover:text-[#0d9488] transition-colors mt-0.5" },
    epic.title
    )
    ),
    canEdit && /*#__PURE__*/
    React.createElement("button", {
      onClick: () => handleUnlink(epic.id),
      className: "inline-flex items-center gap-1 rounded-md border border-[#e2e5ea] bg-white px-2 py-1 text-[10px] font-bold text-[#5e6470] hover:border-[#ef4444] hover:text-[#d93025] transition-colors flex-shrink-0",
      title: "Unlink Epic (the Epic itself is kept)" }, /*#__PURE__*/

    React.createElement(Unlink, { className: "w-3 h-3" }), "Unlink"

    )

    )
    )
    )

    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "space-y-3.5" }, /*#__PURE__*/
    React.createElement(IssueSection, { title: "Details" }, /*#__PURE__*/
    React.createElement("div", { className: "space-y-3" }, /*#__PURE__*/
    React.createElement(IssueField, { label: "Status" },
    INITIATIVE_BOARD_STATUS_LABEL[boardStatus]
    ), /*#__PURE__*/
    React.createElement(IssueField, { label: "Priority" }, /*#__PURE__*/
    React.createElement(PriorityBadge, { priority: initiative.priority })
    ), /*#__PURE__*/
    React.createElement(IssueField, { label: "Owner" },
    owner ? /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement(Avatar, { name: owner.name, color: owner.avatarColor, size: "xs" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-medium text-[#1a1d23]" }, owner.name)
    ) : /*#__PURE__*/

    React.createElement("span", { className: "text-xs text-[#9ca3af]" }, "Unassigned")

    ), /*#__PURE__*/
    React.createElement(IssueField, { label: "Start Date" },
    initiative.startDate ?
    formatShortDate(initiative.startDate) : /*#__PURE__*/

    React.createElement("span", { className: "text-[#9ca3af]" }, "Not set")

    ), /*#__PURE__*/
    React.createElement(IssueField, { label: "Target Date" }, /*#__PURE__*/
    React.createElement("span", { className: getDueDateClass(initiative.dueDate) },
    initiative.dueDate ? getDueDateLabel(initiative.dueDate) : 'Not set'
    ),
    isOverdue && /*#__PURE__*/
    React.createElement("span", { className: "ml-2 text-[10px] font-bold text-[#ef4444]" }, "OVERDUE")

    )
    )
    )
    )
    ), /*#__PURE__*/

    React.createElement(InitiativeFormModal, {
      isOpen: editOpen,
      initiative: initiative,
      onClose: () => setEditOpen(false) }
    ), /*#__PURE__*/
    React.createElement(LinkEpicModal, {
      isOpen: linkOpen,
      initiative: initiative,
      onClose: () => setLinkOpen(false) }
    ), /*#__PURE__*/
    React.createElement(ConfirmDialog, {
      isOpen: archiveTarget,
      onClose: () => setArchiveTarget(false),
      onConfirm: handleArchiveToggle,
      title: initiative.isArchived ? 'Restore Initiative' : 'Archive Initiative',
      message:
      initiative.isArchived ?
      `Restore "${initiative.title}"? It will reappear in Initiative lists and the board.` :
      `Archive "${initiative.title}"? It will be hidden from lists and the board until restored. Linked Epics are kept.`,

      confirmLabel: initiative.isArchived ? 'Restore Initiative' : 'Archive Initiative',
      danger: !initiative.isArchived }
    )
    ));

};