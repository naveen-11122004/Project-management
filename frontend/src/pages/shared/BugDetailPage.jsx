import React, { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Calendar, User, Clock, MessageSquare, Paperclip,
  AlertCircle, Send, Plus, CheckCircle, RefreshCw, XCircle,
  FileText, Bug as BugIcon, ChevronDown } from
'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { BugStatusBadge, BugSeverityBadge } from '../../components/common/Badges';
import { Avatar } from '../../components/common/Avatar';
import { formatDate, formatTimeAgo } from '../../utils/dateUtils';
import { FileUploadZone } from '../../components/files/FileUploadZone';
import { FileAttachmentList } from '../../components/files/FileAttachmentList';
import { FileVersionHistoryModal } from '../../components/files/FileVersionHistoryModal';
import { StorageUsageBar } from '../../components/files/StorageUsageBar';
import { formatFileSize } from '../../utils/fileConfig';
import { canUploadFiles } from '../../utils/roleUtils';
import { matchId } from '../../utils/idUtils';
import { issuePath } from '../../utils/issueUrl';
import { toast } from 'sonner';

export const BugDetailPage = () => {
  const { bugId } = useParams();
  const navigate = useNavigate();
  const {
    bugs, projects, users, tasks, fileRecords, addFileRecord, removeFileRecord,
    getStorageUsage, updateBugStatus, assignBug, fetchTasks, fetchUsers
  } = useAppStore();
  const { currentUser, token } = useAuthStore();

  const [showUploadZone, setShowUploadZone] = useState(false);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [versionHistoryGroupId, setVersionHistoryGroupId] = useState(null);
  const [commentText, setCommentText] = useState('');

  // Fetch backend data to ensure fresh tasks/bugs/users
  useEffect(() => {
    fetchTasks(token);
    fetchUsers(token);
  }, [fetchTasks, fetchUsers, token]);

  const bug = useMemo(() => {
    let b = bugs.find((item) => matchId(item.id, bugId) || matchId(item.key, bugId));
    if (!b) {
      const taskBug = tasks.find(
        (t) => matchId(t.id, bugId) || matchId(t.key, bugId) || matchId(t.issueKey, bugId)
      );
      if (taskBug) {
        b = {
          id: taskBug.key || taskBug.id,
          realId: taskBug.id,
          key: taskBug.key,
          title: taskBug.title,
          description: taskBug.description || '',
          severity: taskBug.priority || 'MEDIUM',
          status:
            taskBug.status === 'TODO'
              ? 'OPEN'
              : taskBug.status === 'DONE'
              ? 'CLOSED'
              : taskBug.status === 'TESTING' || taskBug.status === 'BUG_FIX'
              ? 'FIXED'
              : taskBug.status === 'RETEST'
              ? 'RETESTING'
              : taskBug.status,
          projectId: taskBug.projectId,
          reportedById: taskBug.reporterId,
          assignedToId: taskBug.assigneeId,
          taskId: taskBug.parentId || null,
          attachments: Array.isArray(taskBug.attachments)
            ? taskBug.attachments.map((a) => (typeof a === 'string' ? { id: a, fileName: a } : a))
            : [],
          createdAt: taskBug.createdAt,
          updatedAt: taskBug.updatedAt
        };
      }
    }
    return b;
  }, [bugs, tasks, bugId]);

  if (!bug) {
    return (/*#__PURE__*/
      React.createElement("div", { className: "card p-8 text-center" }, /*#__PURE__*/
      React.createElement(AlertCircle, { className: "w-12 h-12 text-red-400 mx-auto mb-3" }), /*#__PURE__*/
      React.createElement("h2", { className: "text-lg font-semibold text-slate-800" }, "Bug not found"), /*#__PURE__*/
      React.createElement("button", { className: "btn-secondary mt-4", onClick: () => navigate(-1) }, /*#__PURE__*/
      React.createElement(ArrowLeft, { className: "w-4 h-4" }), " Go Back"
      )
      ));

  }

  const project = projects.find((p) => p.id === bug.projectId);
  const reporter = users.find((u) => u.id === bug.reportedById);
  const assignee = users.find((u) => u.id === bug.assignedToId);
  const relatedTask = bug.taskId ? tasks.find((t) => t.id === bug.taskId) : null;

  const bugFileRecords = fileRecords.filter((fr) => fr.bugId === bug.id && !fr.isDeleted);
  const storageUsage = getStorageUsage(bug.projectId);

  const handleFilesSelected = (files) => {
    if (!currentUser) return;
    const newPending = files.map((file) => ({ file, status: 'pending' }));
    setPendingFiles((prev) => [...prev, ...newPending]);
    setShowUploadZone(false);

    newPending.forEach((pf) => {
      setPendingFiles((prev) =>
      prev.map((p) => p.file === pf.file ? { ...p, status: 'uploading' } : p)
      );

      const reader = new FileReader();
      reader.onload = () => {
        const versionGroupId = `vg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        addFileRecord({
          organizationId: 'org-001',
          projectId: bug.projectId,
          bugId: bug.id,
          uploadedById: currentUser.id,
          fileName: pf.file.name,
          originalFileName: pf.file.name,
          fileUrl: dataUrl || `/storage/org-001/${bug.projectId}/${versionGroupId}/${pf.file.name}`,
          fileSize: pf.file.size,
          mimeType: pf.file.type || 'application/octet-stream',
          checksum: `sha-${pf.file.size}-${pf.file.lastModified || Date.now()}`,
          version: 1,
          versionGroupId,
          isLatestVersion: true,
          isDeleted: false
        });

        setPendingFiles((prev) =>
        prev.map((p) => p.file === pf.file ? { ...p, status: 'success' } : p)
        );
        setTimeout(() => {
          setPendingFiles((prev) => prev.filter((p) => p.file !== pf.file));
        }, 1200);
      };
      reader.onerror = () => {
        setPendingFiles((prev) => prev.filter((p) => p.file !== pf.file));
      };
      reader.readAsDataURL(pf.file);
    });
  };

  const removePendingFile = (file) => {
    setPendingFiles((prev) => prev.filter((p) => p.file !== file));
  };

  const handleStatusChange = (newStatus) => {
    updateBugStatus(bug.realId || bug.key || bug.id, newStatus);
    toast.success(`Bug status updated to ${newStatus.replace(/_/g, ' ')} (saved to DB)`);
  };

  const handleAssigneeChange = (userId) => {
    assignBug(bug.realId || bug.key || bug.id, userId);
    toast.success('Bug assignee updated (saved to DB)');
  };

  const getPriorityDot = (severity) => {
    switch (severity) {
      case 'CRITICAL':return 'bg-red-500';
      case 'HIGH':return 'bg-orange-500';
      case 'MEDIUM':return 'bg-amber-500';
      default:return 'bg-green-500';
    }
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-6 animate-fade-in w-full" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between gap-4 flex-wrap" }, /*#__PURE__*/
    React.createElement("button", {
      onClick: () => navigate(-1),
      className: "flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors" }, /*#__PURE__*/

    React.createElement(ArrowLeft, { className: "w-4 h-4" }), "Back to Bugs"

    ),
    relatedTask && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 text-xs bg-blue-50 px-3 py-1.5 rounded-full border border-blue-200" }, /*#__PURE__*/
    React.createElement("span", { className: "text-blue-500 font-medium" }, "Related Task:"), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => navigate(issuePath(relatedTask)),
      className: "font-semibold text-blue-700 hover:underline truncate max-w-[200px]" },

    relatedTask.title
    )
    )

    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-3 gap-6" }, /*#__PURE__*/

    React.createElement("div", { className: "lg:col-span-2 space-y-6" }, /*#__PURE__*/

    React.createElement("div", { className: "card p-6 space-y-5" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between gap-3 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-bold text-[#0d9488] uppercase tracking-wider" },
    project?.name
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-slate-400" }, bug.id)
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(BugSeverityBadge, { severity: bug.severity }), /*#__PURE__*/
    React.createElement(BugStatusBadge, { status: bug.status })
    )
    ), /*#__PURE__*/

    React.createElement("h1", { className: "text-2xl font-bold text-[#1a1d23] leading-tight" }, bug.title), /*#__PURE__*/
    React.createElement("p", { className: "text-sm text-[#6b7280] leading-relaxed whitespace-pre-line" }, bug.description), /*#__PURE__*/


    React.createElement("div", { className: "p-4 rounded-xl bg-[#f8f9fb] border border-[#e2e5ea] flex items-center justify-between gap-4 flex-wrap" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-[#9ca3af] uppercase tracking-wider mb-1" }, "Current Status"), /*#__PURE__*/
    React.createElement(BugStatusBadge, { status: bug.status })
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 flex-wrap" },
    bug.status === 'OPEN' && /*#__PURE__*/
    React.createElement("button", { className: "btn-primary btn-sm", onClick: () => handleStatusChange('IN_PROGRESS') }, /*#__PURE__*/
    React.createElement(RefreshCw, { className: "w-3.5 h-3.5" }), " Start Fix"
    ),

    bug.status === 'IN_PROGRESS' && /*#__PURE__*/
    React.createElement("button", { className: "btn-primary btn-sm bg-teal-600 hover:bg-teal-700", onClick: () => handleStatusChange('FIXED') }, /*#__PURE__*/
    React.createElement(CheckCircle, { className: "w-3.5 h-3.5" }), " Mark Fixed"
    ),

    bug.status === 'FIXED' && /*#__PURE__*/
    React.createElement("button", { className: "btn-secondary btn-sm text-emerald-600", onClick: () => handleStatusChange('CLOSED') }, /*#__PURE__*/
    React.createElement(CheckCircle, { className: "w-3.5 h-3.5" }), " Close"
    ),

    bug.status === 'RETESTING' && /*#__PURE__*/
    React.createElement("button", { className: "btn-secondary btn-sm text-blue-600", onClick: () => handleStatusChange('CLOSED') }, /*#__PURE__*/
    React.createElement(CheckCircle, { className: "w-3.5 h-3.5" }), " Verify & Close"
    ),

    bug.status === 'REOPENED' && /*#__PURE__*/
    React.createElement("button", { className: "btn-primary btn-sm", onClick: () => handleStatusChange('IN_PROGRESS') }, /*#__PURE__*/
    React.createElement(RefreshCw, { className: "w-3.5 h-3.5" }), " Restart Fix"
    )

    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-2 md:grid-cols-4 gap-4 border-t border-slate-100 pt-4 text-xs" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-slate-500 uppercase" }, "Severity"), /*#__PURE__*/
    React.createElement("div", { className: "mt-1 flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement("span", { className: `w-2 h-2 rounded-full ${getPriorityDot(bug.severity)}` }), /*#__PURE__*/
    React.createElement("span", { className: "font-semibold text-slate-700" }, bug.severity)
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-slate-500 uppercase" }, "Reported By"), /*#__PURE__*/
    React.createElement("div", { className: "mt-1 flex items-center gap-1.5" },
    reporter && /*#__PURE__*/React.createElement(Avatar, { name: reporter.name, color: reporter.avatarColor, size: "xs" }), /*#__PURE__*/
    React.createElement("span", { className: "font-semibold text-slate-700" }, reporter?.name || 'Unknown')
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-slate-500 uppercase" }, "Assigned To"), /*#__PURE__*/
    React.createElement("div", { className: "mt-1 flex items-center gap-1.5" },
    React.createElement("select", {
      value: bug.assignedToId || '',
      onChange: (e) => handleAssigneeChange(e.target.value),
      className: "text-xs py-1 px-2 border border-slate-200 rounded-md bg-white hover:border-slate-300 focus:outline-none focus:ring-1 focus:ring-teal-500 font-medium"
    },
      React.createElement("option", { value: "" }, "Unassigned"),
      users.map((u) => React.createElement("option", { key: u.id, value: u.id }, u.name))
    )
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-slate-500 uppercase" }, "Reported"), /*#__PURE__*/
    React.createElement("div", { className: "mt-1 flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement(Calendar, { className: "w-3 h-3 text-slate-400" }), /*#__PURE__*/
    React.createElement("span", { className: "font-semibold text-slate-700" }, formatDate(bug.createdAt))
    )
    )
    ),


    bug.steps && /*#__PURE__*/
    React.createElement("div", { className: "border-t border-slate-100 pt-4" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-slate-500 uppercase" }, "Steps to Reproduce"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-700 mt-1 leading-relaxed whitespace-pre-wrap bg-slate-50 p-3 rounded-lg border border-slate-100" },
    bug.steps
    )
    ),



    (bug.expectedBehavior || bug.actualBehavior) && /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-slate-100 pt-4" },
    bug.expectedBehavior && /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-slate-500 uppercase" }, "Expected Result"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-700 mt-1 bg-emerald-50 p-3 rounded-lg border border-emerald-100" },
    bug.expectedBehavior
    )
    ),

    bug.actualBehavior && /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-slate-500 uppercase" }, "Actual Result"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-700 mt-1 bg-red-50 p-3 rounded-lg border border-red-100" },
    bug.actualBehavior
    )
    )

    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "card p-6 space-y-4" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between gap-3 flex-wrap" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-base font-bold text-[#1a1d23] flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Paperclip, { className: "w-4 h-4 text-[#0d9488]" }), " Attachments (", bugFileRecords.length, ")"
    ),
    canUploadFiles(currentUser?.role || 'MEMBER') && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setShowUploadZone(!showUploadZone),
      className: "btn-secondary btn-xs flex items-center gap-1" }, /*#__PURE__*/

    React.createElement(Plus, { className: "w-3.5 h-3.5" }), " Attach File"
    )

    ),


    showUploadZone && /*#__PURE__*/
    React.createElement("div", { className: "animate-slide-in" }, /*#__PURE__*/
    React.createElement(FileUploadZone, { onFilesSelected: handleFilesSelected, bugId: bug.id })
    ),



    pendingFiles.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "space-y-2" },
    pendingFiles.map((pf, idx) => /*#__PURE__*/
    React.createElement("div", { key: idx, className: "flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: `w-2 h-2 rounded-full flex-shrink-0 ${
      pf.status === 'success' ? 'bg-green-500' :
      pf.status === 'uploading' ? 'bg-amber-500 animate-pulse' :
      pf.status === 'error' ? 'bg-red-500' : 'bg-slate-300'}` }
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-medium text-slate-700 truncate flex-1" }, pf.file.name), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-slate-400" }, formatFileSize(pf.file.size)),
    pf.status === 'success' && /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-green-600 font-medium" }, "Uploaded"),

    pf.status === 'uploading' && /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-amber-600 font-medium" }, "Uploading..."),

    pf.status === 'error' && /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-red-500" }, pf.error || 'Failed'),

    pf.status !== 'uploading' && /*#__PURE__*/
    React.createElement("button", {
      onClick: () => removePendingFile(pf.file),
      className: "text-slate-400 hover:text-red-500 transition-colors",
      title: "Remove" }, /*#__PURE__*/

    React.createElement("span", { className: "text-xs" }, "×")
    )

    )
    )
    ), /*#__PURE__*/



    React.createElement(FileAttachmentList, {
      files: bugFileRecords,
      canDelete: true,
      onVersionHistory: (vgId) => setVersionHistoryGroupId(vgId) }
    ), /*#__PURE__*/


    React.createElement("div", { className: "pt-3 border-t border-slate-100" }, /*#__PURE__*/
    React.createElement(StorageUsageBar, { usage: storageUsage })
    )
    ),


    bug.attachments && bug.attachments.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "card p-6 space-y-3" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-base font-bold text-[#1a1d23] flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(FileText, { className: "w-4 h-4 text-slate-400" }), " Legacy Attachments (", bug.attachments.length, ")"
    ), /*#__PURE__*/
    React.createElement("div", { className: "space-y-2" },
    bug.attachments.map((att) => /*#__PURE__*/
    React.createElement("div", { key: att.id, className: "flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement(Paperclip, { className: "w-4 h-4 text-slate-400 flex-shrink-0" }), /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-medium text-slate-700 truncate flex-1" }, att.fileName), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-slate-400" }, formatFileSize(att.fileSize)), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-slate-400" }, formatDate(att.createdAt))
    )
    )
    )
    ), /*#__PURE__*/



    React.createElement("div", { className: "card p-6 space-y-4" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-base font-bold text-slate-900 flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Clock, { className: "w-4 h-4 text-brand-600" }), "Timeline"

    ), /*#__PURE__*/
    React.createElement("div", { className: "space-y-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "w-2 h-2 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" }), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-0.5" }, /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-slate-800" }, "Bug reported"), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-slate-400" }, formatTimeAgo(bug.createdAt))
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-slate-500" }, "Reported by ",
    reporter?.name || 'Unknown'
    )
    )
    ),
    bug.fixedAt && /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-100" }, /*#__PURE__*/
    React.createElement("div", { className: "w-2 h-2 rounded-full bg-emerald-500 mt-1.5 flex-shrink-0" }), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-0.5" }, /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-slate-800" }, "Bug fixed"), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-slate-400" }, formatTimeAgo(bug.fixedAt))
    )
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100" }, /*#__PURE__*/
    React.createElement("div", { className: "w-2 h-2 rounded-full bg-slate-400 mt-1.5 flex-shrink-0" }), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-0.5" }, /*#__PURE__*/
    React.createElement("span", { className: "text-xs font-semibold text-slate-800" }, "Last updated"), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-slate-400" }, formatTimeAgo(bug.updatedAt))
    )
    )
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "space-y-4" }, /*#__PURE__*/

    React.createElement("div", { className: "bg-white rounded-2xl p-4 border border-slate-200 shadow-sm" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-slate-800 uppercase tracking-wider mb-3" }, "Bug Details"), /*#__PURE__*/
    React.createElement("div", { className: "space-y-3 text-xs" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("span", { className: "text-slate-500" }, "Status"), /*#__PURE__*/
    React.createElement(BugStatusBadge, { status: bug.status })
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("span", { className: "text-slate-500" }, "Severity"), /*#__PURE__*/
    React.createElement(BugSeverityBadge, { severity: bug.severity })
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("span", { className: "text-slate-500" }, "Project"), /*#__PURE__*/
    React.createElement("span", { className: "font-semibold text-slate-700" }, project?.name || '—')
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("span", { className: "text-slate-500" }, "Reporter"), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5" },
    reporter && /*#__PURE__*/React.createElement(Avatar, { name: reporter.name, color: reporter.avatarColor, size: "xs" }), /*#__PURE__*/
    React.createElement("span", { className: "font-semibold text-slate-700" }, reporter?.name || 'Unknown')
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("span", { className: "text-slate-500" }, "Assignee"),
    assignee ? /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement(Avatar, { name: assignee.name, color: assignee.avatarColor, size: "xs" }), /*#__PURE__*/
    React.createElement("span", { className: "font-semibold text-slate-700" }, assignee.name)
    ) : /*#__PURE__*/

    React.createElement("span", { className: "text-slate-400 italic" }, "Unassigned")

    ),
    relatedTask && /*#__PURE__*/
    React.createElement("div", { className: "pt-2 border-t border-slate-100" }, /*#__PURE__*/
    React.createElement("span", { className: "text-slate-500 block mb-1" }, "Related Task"), /*#__PURE__*/
    React.createElement("button", {
      onClick: () => navigate(issuePath(relatedTask)),
      className: "text-left w-full p-2 rounded-lg bg-blue-50 border border-blue-100 hover:bg-blue-100 transition-colors" }, /*#__PURE__*/

    React.createElement("span", { className: "text-[10px] font-bold text-blue-600" }, relatedTask.id), /*#__PURE__*/
    React.createElement("p", { className: "text-xs font-semibold text-blue-800 truncate" }, relatedTask.title)
    )
    )

    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "bg-white rounded-2xl p-4 border border-slate-200 shadow-sm" }, /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold text-slate-800 uppercase tracking-wider mb-3 flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement(Paperclip, { className: "w-3.5 h-3.5 text-[#0d9488]" }), " Attachments"
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-center py-4" }, /*#__PURE__*/
    React.createElement("div", { className: "text-2xl font-bold text-slate-800" }, bugFileRecords.length), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-400" }, "file(s) attached")
    ),
    bugFileRecords.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5 mt-2 max-h-40 overflow-y-auto" },
    bugFileRecords.slice(0, 5).map((fr) => /*#__PURE__*/
    React.createElement("div", { key: fr.id, className: "flex items-center gap-2 text-[11px] p-1.5 rounded-lg bg-slate-50" }, /*#__PURE__*/
    React.createElement(Paperclip, { className: "w-3 h-3 text-slate-400 flex-shrink-0" }), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-600 truncate flex-1" }, fr.fileName), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-400 flex-shrink-0" }, formatFileSize(fr.fileSize))
    )
    ),
    bugFileRecords.length > 5 && /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-400 text-center pt-1" }, "+",
    bugFileRecords.length - 5, " more"
    )

    )

    )
    )
    ), /*#__PURE__*/


    React.createElement(FileVersionHistoryModal, {
      isOpen: versionHistoryGroupId !== null,
      versionGroupId: versionHistoryGroupId,
      onClose: () => setVersionHistoryGroupId(null) }
    )
    ));

};