import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Plus,
  Layers,
  CornerDownRight,
  AlertCircle,
  Compass,
  Blocks,
  Sparkles,
  Lock,
  Image as ImageIcon,
  Upload,
  Eye,
  Trash2 } from
'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../../store/appStore';
import { useAuthStore } from '../../../store/authStore';
import { StoryTaskIcon } from '../../../components/common/StoryTaskIcon';
import { StoryIcon } from '../../../components/common/StoryIcon';
import { BugIssueIcon } from '../../../components/common/BugIssueIcon';

import {
  getIssueCustomFields,
  customFieldValueForDraft,
  validateCustomFieldValues,
  fieldLabel } from
'../../../utils/customFields';
import { CustomFieldValueInput } from '../../../components/issues/CustomFieldValueInput';
import {
  ROOT_CREATABLE_TYPES,
  getAllowedChildTypes,
  getAllowedParentTypes,
  getWorkItemLabel,
  getParentFieldLabel,
  isValidParentChild } from
'../../../utils/workItemHierarchy';
import { isStandardFieldShown } from '../../../utils/fieldConfiguration';









const TYPE_STYLES = {
  INITIATIVE: {
    active: 'border-[#b45309] bg-[#fffbeb] text-[#b45309] shadow-xs',
    icon: /*#__PURE__*/React.createElement(Compass, { className: "w-3.5 h-3.5" })
  },
  FEATURE: {
    active: 'border-[#0d9488] bg-[#f0fdfa] text-[#0f766e] shadow-xs',
    icon: /*#__PURE__*/React.createElement(Blocks, { className: "w-3.5 h-3.5" })
  },
  EPIC: {
    active: 'border-[#7c3aed] bg-[#f3e8ff] text-[#7c3aed] shadow-xs',
    icon: /*#__PURE__*/React.createElement(Layers, { className: "w-3.5 h-3.5" })
  },
  STORY: {
    active: 'border-[#047857] bg-[#d1fae5] text-[#047857] shadow-xs',
    icon: /*#__PURE__*/React.createElement(StoryIcon, { className: "w-3.5 h-3.5" })
  },
  TASK: {
    active: 'border-[#1a73e8] bg-[#e8f0fe] text-[#0b57d0] shadow-xs',
    icon: /*#__PURE__*/React.createElement(StoryTaskIcon, { className: "w-3.5 h-3.5" })
  },
  BUG_FIX: {
    active: 'border-[#b91c1c] bg-[#fee2e2] text-[#b91c1c] shadow-xs',
    icon: /*#__PURE__*/React.createElement(BugIssueIcon, { className: "w-3.5 h-3.5" })
  },
  IMPROVEMENT: {
    active: 'border-[#d97706] bg-[#fffbeb] text-[#b45309] shadow-xs',
    icon: /*#__PURE__*/React.createElement(Sparkles, { className: "w-3.5 h-3.5" })
  },
  'SUB-TASK': {
    active: 'border-[#0891b2] bg-[#ecfeff] text-[#0891b2] shadow-xs',
    icon: /*#__PURE__*/React.createElement(CornerDownRight, { className: "w-3.5 h-3.5" })
  }
};

const TITLE_PLACEHOLDER = {
  INITIATIVE: 'e.g. Support Services Portfolio',
  FEATURE: 'e.g. ET - IT Analytics Information Product',
  EPIC: 'e.g. Enable additional Incident data from SNOW',
  STORY: 'e.g. Parse assignment group from SNOW feed',
  TASK: 'e.g. Implement User Authentication',
  'SUB-TASK': 'e.g. Design Login Page',
  BUG_FIX: 'e.g. Fix cart total rounding error',
  IMPROVEMENT: 'e.g. Speed up catalogue search indexing'
};

export const CreateWorkItemModal = ({
  isOpen,
  projectId,
  initialType = 'TASK',
  initialParentId = '',
  onClose
}) => {
  const { tasks, projects, users, teams, createTask, customFieldDefinitions } = useAppStore();
  const { currentUser } = useAuthStore();

  const [type, setType] = useState(initialType);
  const [parentId, setParentId] = useState(initialParentId);
  const [selectedProjectId, setSelectedProjectId] = useState(
    projectId || (projects[0]?.id ?? '')
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [teamId, setTeamId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [status, setStatus] = useState('TODO');
  const [dueDate, setDueDate] = useState(new Date().toISOString().split('T')[0]);
  const [startDate, setStartDate] = useState('');
  const [sprintId, setSprintId] = useState('');
  const [customValues, setCustomValues] = useState({});
  const [screenshots, setScreenshots] = useState([]);
  const [previewScreenshot, setPreviewScreenshot] = useState(null);
  const [isDraggingOverDropzone, setIsDraggingOverDropzone] = useState(false);
  const screenshotInputRef = useRef(null);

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
          fileName: file.name || `image_${Date.now()}.png`,
          fileSize: file.size,
          fileType: file.type || 'image/png',
          url: dataUrl,
          dataUrl: dataUrl,
          createdAt: new Date().toISOString()
        };
        setScreenshots((prev) => [...prev, newScreenshot]);
      };
      reader.readAsDataURL(file);
    });
    toast.success(`Attached ${imageFiles.length} image${imageFiles.length > 1 ? 's' : ''}`);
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
          const newScreenshot = {
            id: `ss-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            fileName: `clipboard_screenshot_${Date.now()}${idx > 0 ? `_${idx + 1}` : ''}.png`,
            fileSize: file.size,
            fileType: file.type || 'image/png',
            url: dataUrl,
            dataUrl: dataUrl,
            createdAt: new Date().toISOString()
          };
          setScreenshots((prev) => [...prev, newScreenshot]);
        };
        reader.readAsDataURL(file);
      });
      toast.success('Screenshot pasted from clipboard!');
    }
  };

  const lockedParent = initialParentId ?
  tasks.find((t) => t.id === initialParentId) :
  undefined;

  // Reset or initialize state when opened
  useEffect(() => {
    if (isOpen) {
      const parent = initialParentId ? tasks.find((t) => t.id === initialParentId) : undefined;
      const allowed = parent ? getAllowedChildTypes(parent.type) : ROOT_CREATABLE_TYPES;
      const resolvedType = allowed.includes(initialType) ? initialType : allowed[0] ?? 'TASK';
      setType(resolvedType);
      setParentId(initialParentId);
      setSelectedProjectId(projectId || (projects[0]?.id ?? ''));
      setTitle('');
      setDescription('');
      setTeamId('');
      setAssigneeId('');
      setPriority('MEDIUM');
      setStatus('TODO');
      setDueDate(new Date().toISOString().split('T')[0]);
      setStartDate('');
      setSprintId('');
      setCustomValues({});
      setScreenshots([]);
      setPreviewScreenshot(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialType, initialParentId, projectId]);

  // Reset collected custom-field values whenever the target type or project
  // changes — the applicable field set (and its defaults) may differ.
  useEffect(() => {
    setCustomValues({});
  }, [type, selectedProjectId]);

  if (!isOpen) return null;

  const targetProjectId = projectId || selectedProjectId;
  const targetProject = projects.find((p) => p.id === targetProjectId);
  const allowedTypes = lockedParent ?
  getAllowedChildTypes(lockedParent.type) :
  ROOT_CREATABLE_TYPES;

  // Per-project standard-field configuration: which optional standard fields
  // are shown for the selected work item type. Core fields (Title/Type/Status)
  // always show; absent config → safe defaults (all fields).
  const showField = (key) => isStandardFieldShown(targetProject, type, key);

  // Enabled custom fields configured for this project + the selected type,
  // in their configured display order (reuses the Details-card scoping).
  const applicableCustomFields = getIssueCustomFields(customFieldDefinitions, {
    projectId: targetProjectId,
    type
  }).filter((f) => f.enabled);

  const allowedParentTypes = getAllowedParentTypes(type);
  const availableParents = tasks.filter(
    (t) => t.projectId === targetProjectId && allowedParentTypes.includes(t.type)
  );

  const pickType = (nextType) => {
    setType(nextType);
    if (lockedParent) return;
    // Keep the parent only when it is still valid for the new type
    const currentParent = tasks.find((t) => t.id === parentId);
    if (!currentParent || !isValidParentChild(currentParent.type, nextType)) {
      const firstParent = tasks.find(
        (t) => t.projectId === targetProjectId && getAllowedParentTypes(nextType).includes(t.type)
      );
      setParentId(nextType === 'SUB-TASK' && firstParent ? firstParent.id : '');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Please enter a title');
      return;
    }

    if (!targetProjectId) {
      toast.error('Please select a project');
      return;
    }

    if (type === 'SUB-TASK' && !parentId) {
      toast.error('Please select a parent for this sub-task');
      return;
    }

    const parentTask = tasks.find((t) => t.id === parentId);
    if (parentTask && !isValidParentChild(parentTask.type, type)) {
      toast.error(`A ${getWorkItemLabel(type)} cannot be created under a ${getWorkItemLabel(parentTask.type)}`);
      return;
    }

    // An Initiative ALWAYS starts at BACKLOG in the Initiative workflow —
    // the form's generic status state is never trusted for INITIATIVE.
    const finalStatus = type === 'INITIATIVE' ? 'BACKLOG' : status;

    // Collect custom-field values (untouched fields fall back to their
    // configured default) and enforce required custom fields before create.
    const cfValues = {};
    applicableCustomFields.forEach((f) => {
      cfValues[f.id] = customValues[f.id] ?? customFieldValueForDraft(f);
    });
    const cfErrors = validateCustomFieldValues(applicableCustomFields, cfValues);
    if (cfErrors.length > 0) {
      toast.error(cfErrors[0]);
      return;
    }

    createTask({
      projectId: targetProjectId,
      parentId: parentId || undefined,
      title: title.trim(),
      description: description.trim(),
      dueDate: dueDate ? new Date(dueDate).toISOString() : new Date().toISOString(),
      priority,
      status: finalStatus,
      type,
      teamId: teamId || undefined,
      assigneeId: assigneeId || undefined,
      sprintId: sprintId || undefined,
      customFieldValues: cfValues,
      attachments: screenshots,
      // Start Date belongs to the Initiative form only — other work-item types
      // keep their exact existing payload.
      ...(type === 'INITIATIVE' && startDate ?
      { startDate: new Date(startDate).toISOString() } :
      {}),
      createdById: currentUser?.id || 'admin'
    });

    toast.success(`${getWorkItemLabel(type)} "${title.trim()}" created successfully!`);
    onClose();
  };

  const parentFieldLabel = getParentFieldLabel(type);

  return (/*#__PURE__*/
    React.createElement("div", {
      className: "fixed inset-0 bg-[#001d35]/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in",
      onPaste: handlePasteScreenshots
    }, /*#__PURE__*/
    React.createElement("div", {
      className: "bg-white rounded-3xl border border-[#e0e2ec] shadow-modal w-full max-w-lg overflow-hidden animate-scale-in",
      onClick: (e) => e.stopPropagation() }, /*#__PURE__*/


    React.createElement("div", { className: "flex items-center justify-between px-6 py-4 border-b border-[#f1f3f4] bg-[#f8fafd]" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 rounded-xl bg-[#e8f0fe] text-[#1a73e8] flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(Plus, { className: "w-4 h-4" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-[#1f1f1f] font-display" }, "Create Work Item"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#747775]" },
    lockedParent ?
    `New ${getWorkItemLabel(type)} under ${lockedParent.title}` :
    'Add an Initiative, Feature, Epic or Task to your project'
    )
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClose,
      className: "p-1.5 rounded-full hover:bg-[#e0e2ec] text-[#747775] transition-colors" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )
    ), /*#__PURE__*/


    React.createElement("form", { onSubmit: handleSubmit, className: "p-6 space-y-4 text-xs" }, /*#__PURE__*/

    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Work Item Type ", /*#__PURE__*/
    React.createElement("span", { className: "text-[#d93025]" }, "*")
    ), /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-2" },
    allowedTypes.map((t) => {
      const style = TYPE_STYLES[t];
      const isActive = type === t;
      return (/*#__PURE__*/
        React.createElement("button", {
          key: t,
          type: "button",
          className: `py-2 px-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
          isActive ? style.active : 'border-[#e0e2ec] bg-[#f8fafd] text-[#444746] hover:bg-white'}`,

          onClick: () => pickType(t) },

        style.icon, /*#__PURE__*/
        React.createElement("span", null, getWorkItemLabel(t))
        ));

    })
    )
    ),


    lockedParent && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5 animate-slide-in" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" },
    getParentFieldLabel(lockedParent.type)
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 px-3 py-2 rounded-xl bg-[#f0fdfa] border border-[#99f6e4] text-xs font-semibold text-[#0f766e]" }, /*#__PURE__*/
    React.createElement("span", { className: "font-mono text-[10px] text-[#0d9488]" }, getWorkItemLabel(lockedParent.type)), /*#__PURE__*/
    React.createElement("span", { className: "truncate" }, lockedParent.title)
    )
    ),



    !projectId && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Project ", /*#__PURE__*/
    React.createElement("span", { className: "text-[#d93025]" }, "*")
    ), /*#__PURE__*/
    React.createElement("select", {
      value: selectedProjectId,
      onChange: (e) => setSelectedProjectId(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]",
      required: true },

    projects.map((p) => /*#__PURE__*/
    React.createElement("option", { key: p.id, value: p.id },
    p.name
    )
    )
    )
    ),





    !lockedParent && allowedParentTypes.length > 0 && (type === 'SUB-TASK' || showField('parent')) && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5 animate-slide-in" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("span", null,
    parentFieldLabel, ' ',
    type === 'SUB-TASK' && /*#__PURE__*/React.createElement("span", { className: "text-[#d93025]" }, "*")
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] text-[#747775] font-normal" },
    type === 'SUB-TASK' ? 'Required' : 'Optional'
    )
    ),
    availableParents.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "p-3 rounded-xl bg-[#fce8e6] text-[#d93025] text-xs flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(AlertCircle, { className: "w-4 h-4 flex-shrink-0" }), /*#__PURE__*/
    React.createElement("span", null, "No ",
    allowedParentTypes.map(getWorkItemLabel).join(' / '), " available in this project yet."
    )
    ) : /*#__PURE__*/

    React.createElement("select", {
      value: parentId,
      onChange: (e) => setParentId(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }, /*#__PURE__*/

    React.createElement("option", { value: "" },
    type === 'SUB-TASK' ? `-- Select Parent --` : `No ${parentFieldLabel} (Standalone)`
    ),
    availableParents.map((p) => /*#__PURE__*/
    React.createElement("option", { key: p.id, value: p.id },
    getWorkItemLabel(p.type), ": ", p.title
    )
    )
    )

    ), /*#__PURE__*/



    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" },
    type === 'INITIATIVE' ? 'Initiative Name' : `${getWorkItemLabel(type)} Title`, ' ', /*#__PURE__*/
    React.createElement("span", { className: "text-[#d93025]" }, "*")
    ), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      required: true,
      autoFocus: true,
      value: title,
      onChange: (e) => setTitle(e.target.value),
      placeholder: TITLE_PLACEHOLDER[type],
      className: "w-full px-3 py-2.5 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-sm font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }
    )
    ),


    showField('description') && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Description"), /*#__PURE__*/
    React.createElement("textarea", {
      rows: 2,
      value: description,
      onChange: (e) => setDescription(e.target.value),
      placeholder: "Detailed acceptance criteria or summary...",
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8] resize-none" }
    )
    ),



    showField('team') && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Responsible Team"), /*#__PURE__*/
    React.createElement("select", {
      value: teamId,
      onChange: (e) => setTeamId(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }, /*#__PURE__*/

    React.createElement("option", { value: "" }, "No team assigned"),
    teams.map((tm) => /*#__PURE__*/
    React.createElement("option", { key: tm.id, value: tm.id },
    tm.name
    )
    )
    )
    ),


    type === 'INITIATIVE' ? /*#__PURE__*/
    /* ------------------------------------------------------------
     * Initiative form (Jira Advanced Roadmaps style): independent
     * from the generic Task form — no parent selector, no sprint,
     * Start Date + Target/Due Date, and a permanently locked
     * Backlog status. Everything else stays on the shared fields.
     * ------------------------------------------------------------ */
    React.createElement(React.Fragment, null,

    showField('assignee') && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Assignee"), /*#__PURE__*/
    React.createElement("select", {
      value: assigneeId,
      onChange: (e) => setAssigneeId(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }, /*#__PURE__*/

    React.createElement("option", { value: "" }, "Unassigned"),
    users.map((u) => /*#__PURE__*/
    React.createElement("option", { key: u.id, value: u.id },
    u.name, " (", u.role, ")"
    )
    )
    )
    ), /*#__PURE__*/



    React.createElement("div", { className: "grid grid-cols-2 gap-3" },
    showField('startDate') && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Start Date"), /*#__PURE__*/
    React.createElement("input", {
      type: "date",
      value: startDate,
      onChange: (e) => setStartDate(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }
    )
    ),


    showField('dueDate') && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Target / Due Date"), /*#__PURE__*/
    React.createElement("input", {
      type: "date",
      value: dueDate,
      onChange: (e) => setDueDate(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }
    )
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-2 gap-3" },
    showField('priority') && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Priority"), /*#__PURE__*/
    React.createElement("select", {
      value: priority,
      onChange: (e) => setPriority(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }, /*#__PURE__*/

    React.createElement("option", { value: "LOW" }, "Low"), /*#__PURE__*/
    React.createElement("option", { value: "MEDIUM" }, "Medium"), /*#__PURE__*/
    React.createElement("option", { value: "HIGH" }, "High"), /*#__PURE__*/
    React.createElement("option", { value: "CRITICAL" }, "Critical")
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Status"), /*#__PURE__*/


    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement("select", {
      value: "BACKLOG",
      disabled: true,
      "aria-label": "Status",
      className: "w-full px-3 py-2 pr-8 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] opacity-60 cursor-not-allowed appearance-none" }, /*#__PURE__*/

    React.createElement("option", { value: "BACKLOG" }, "Backlog")
    ), /*#__PURE__*/
    React.createElement(Lock, { className: "w-3.5 h-3.5 text-[#9aa0a6] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" })
    )
    )
    )
    ) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-2 gap-3" },
    showField('dueDate') && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Due Date"), /*#__PURE__*/
    React.createElement("input", {
      type: "date",
      value: dueDate,
      onChange: (e) => setDueDate(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }
    )
    ),


    showField('priority') && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Priority"), /*#__PURE__*/
    React.createElement("select", {
      value: priority,
      onChange: (e) => setPriority(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }, /*#__PURE__*/

    React.createElement("option", { value: "LOW" }, "Low"), /*#__PURE__*/
    React.createElement("option", { value: "MEDIUM" }, "Medium"), /*#__PURE__*/
    React.createElement("option", { value: "HIGH" }, "High"), /*#__PURE__*/
    React.createElement("option", { value: "CRITICAL" }, "Critical")
    )
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-2 gap-3" },
    showField('assignee') && /*#__PURE__*/
    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Assignee"), /*#__PURE__*/
    React.createElement("select", {
      value: assigneeId,
      onChange: (e) => setAssigneeId(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }, /*#__PURE__*/

    React.createElement("option", { value: "" }, "Unassigned"),
    users.map((u) => /*#__PURE__*/
    React.createElement("option", { key: u.id, value: u.id },
    u.name, " (", u.role, ")"
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Status"), /*#__PURE__*/
    React.createElement("select", {
      value: status,
      onChange: (e) => setStatus(e.target.value),
      className: "w-full px-3 py-2 rounded-xl bg-[#f8fafd] border border-[#e0e2ec] text-xs font-medium text-[#1f1f1f] focus:outline-none focus:border-[#1a73e8]" }, /*#__PURE__*/

    React.createElement("option", { value: "TODO" }, "To Do"), /*#__PURE__*/
    React.createElement("option", { value: "IN_PROGRESS" }, "In Progress"), /*#__PURE__*/
    React.createElement("option", { value: "IN_REVIEW" }, "In Review"), /*#__PURE__*/
    React.createElement("option", { value: "TESTING" }, "Testing"), /*#__PURE__*/
    React.createElement("option", { value: "DONE" }, "Done")
    )
    )
    )
    ),



    applicableCustomFields.length > 0 && /*#__PURE__*/
    React.createElement("div", { className: "space-y-3 pt-1 border-t border-[#f1f3f4]" }, /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider" }, "Custom Fields"

    ),
    applicableCustomFields.map((field) => /*#__PURE__*/
    React.createElement("div", { key: field.id, className: "space-y-1.5" }, /*#__PURE__*/
    React.createElement("label", { className: "text-[11px] font-semibold text-[#444746]" },
    fieldLabel(field),
    field.required && /*#__PURE__*/React.createElement("span", { className: "text-[#d93025]" }, " *")
    ), /*#__PURE__*/
    React.createElement(CustomFieldValueInput, {
      field: field,
      value: customValues[field.id] ?? customFieldValueForDraft(field),
      onChange: (v) => setCustomValues((prev) => ({ ...prev, [field.id]: v })),
      users: users }
    )
    )
    )
    ), /*#__PURE__*/

    /* Upload Image Section */
    React.createElement("div", { className: "space-y-2 pt-2 border-t border-[#f1f3f4]" },
      React.createElement("div", { className: "flex items-center justify-between" },
        React.createElement("label", { className: "text-[11px] font-bold text-[#444746] uppercase tracking-wider flex items-center gap-1.5" },
          React.createElement(ImageIcon, { className: "w-3.5 h-3.5 text-[#1a73e8]" }),
          "Upload Image"
        ),
        screenshots.length > 0 && React.createElement("span", { className: "text-[10px] text-slate-500 font-medium" },
          `${screenshots.length} attached`
        )
      ),
      React.createElement("div", {
        onDragOver: (e) => { e.preventDefault(); setIsDraggingOverDropzone(true); },
        onDragLeave: (e) => { e.preventDefault(); setIsDraggingOverDropzone(false); },
        onDrop: (e) => {
          e.preventDefault();
          setIsDraggingOverDropzone(false);
          if (e.dataTransfer && e.dataTransfer.files) processImageFiles(e.dataTransfer.files);
        },
        onClick: () => screenshotInputRef.current && screenshotInputRef.current.click(),
        className: `border border-dashed rounded-lg py-2 px-3 text-center cursor-pointer transition-all ${
          isDraggingOverDropzone
            ? 'border-[#1a73e8] bg-[#e8f0fe]/50 shadow-inner'
            : 'border-[#e0e2ec] bg-[#f8fafd] hover:bg-[#f0f4f9] hover:border-[#1a73e8]'
        }`
      },
        React.createElement("input", {
          type: "file",
          ref: screenshotInputRef,
          accept: "image/*",
          multiple: true,
          className: "hidden",
          onChange: (e) => {
            if (e.target.files) processImageFiles(e.target.files);
          }
        }),
        React.createElement("div", { className: "flex items-center justify-center gap-2 pointer-events-none text-xs text-[#444746]" },
          React.createElement(Upload, { className: "w-3.5 h-3.5 text-[#1a73e8] shrink-0" }),
          React.createElement("span", { className: "font-medium" }, "Click to upload image or drag & drop")
        )
      ),
      screenshots.length > 0 && React.createElement("div", { className: "grid grid-cols-2 gap-2 pt-1" },
        screenshots.map((item, idx) =>
          React.createElement("div", {
            key: item.id || idx,
            className: "group relative border border-[#e0e2ec] rounded-xl p-2 bg-white shadow-2xs flex items-center gap-2 overflow-hidden hover:border-[#1a73e8] transition-colors"
          },
            React.createElement("img", {
              src: item.url || item.dataUrl,
              alt: item.fileName,
              className: "w-10 h-10 object-cover rounded-lg border border-slate-200 shrink-0 cursor-pointer bg-slate-50",
              onClick: () => setPreviewScreenshot(item)
            }),
            React.createElement("div", { className: "min-w-0 flex-1 pr-6" },
              React.createElement("p", { className: "text-[11px] font-semibold text-slate-700 truncate", title: item.fileName },
                item.fileName
              ),
              React.createElement("p", { className: "text-[10px] text-slate-400" },
                item.fileSize ? `${(item.fileSize / 1024).toFixed(0)} KB` : 'Image'
              )
            ),
            React.createElement("div", { className: "absolute top-2 right-2 flex items-center gap-1" },
              React.createElement("button", {
                type: "button",
                title: "Preview",
                onClick: () => setPreviewScreenshot(item),
                className: "p-1 rounded text-slate-400 hover:text-[#1a73e8] hover:bg-slate-100 cursor-pointer"
              },
                React.createElement(Eye, { className: "w-3.5 h-3.5" })
              ),
              React.createElement("button", {
                type: "button",
                title: "Delete image",
                onClick: () => {
                  setScreenshots((prev) => prev.filter((s) => s.id !== item.id));
                  toast.info('Image removed');
                },
                className: "p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
              },
                React.createElement(Trash2, { className: "w-3.5 h-3.5" })
              )
            )
          )
        )
      )
    ), /*#__PURE__*/

    React.createElement("div", { className: "pt-4 border-t border-[#f1f3f4] flex items-center justify-end gap-2.5" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClose,
      className: "px-4 py-2 rounded-full border border-[#e0e2ec] hover:bg-[#f0f4f9] text-xs font-semibold text-[#444746] transition-colors" },
    "Cancel"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "submit",
      disabled: !title.trim() || type === 'SUB-TASK' && !parentId,
      className: "px-5 py-2 rounded-full bg-[#1a73e8] hover:bg-[#0b57d0] disabled:opacity-50 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors" }, /*#__PURE__*/

    React.createElement(Plus, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Create ", getWorkItemLabel(type))
    )
    )
    )
    ),

    previewScreenshot && React.createElement("div", {
      className: "fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-[70] animate-fade-in",
      onClick: () => setPreviewScreenshot(null)
    },
      React.createElement("div", {
        className: "bg-white rounded-2xl max-w-2xl w-full p-4 shadow-2xl space-y-3 animate-scale-in max-h-[90vh] flex flex-col",
        onClick: (e) => e.stopPropagation()
      },
        React.createElement("div", { className: "flex items-center justify-between pb-2 border-b border-slate-200" },
          React.createElement("div", { className: "flex items-center gap-2 truncate pr-2" },
            React.createElement(ImageIcon, { className: "w-4 h-4 text-[#1a73e8] shrink-0" }),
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