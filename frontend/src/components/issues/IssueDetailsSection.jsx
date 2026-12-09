import React from 'react';







import { useAppStore } from '../../store/appStore';
import { StatusBadge, PriorityBadge } from '../common/Badges';
import { IssueSection } from './IssueSection';
import { IssueField, IssueChips } from './IssueField';
import { useCustomFieldRows } from './IssueCustomFields';
import { ParentLink } from './ParentLink';
import {
  resolveParentLink,
  getParentFieldLabel,
  getWorkItemLabel } from
'../../utils/workItemHierarchy';
import { formatDueDate } from '../../utils/dateUtils';
import { isStandardFieldShown } from '../../utils/fieldConfiguration';
import { AlertTriangle, Compass, Layers } from 'lucide-react';

const RESOLUTION_LABEL = {
  FIXED: 'Fixed',
  DONE: 'Done',
  WONT_DO: "Won't Do",
  DUPLICATE: 'Duplicate',
  CANNOT_REPRODUCE: 'Cannot Reproduce',
  CANCELLED: 'Cancelled'
};

const EPIC_STATUS_LABEL = {
  TO_DO: 'To Do',
  IN_PROGRESS: 'In Progress',
  BLOCKED: 'Blocked',
  DONE: 'Done'
};

const PLANNING_TYPES = ['INITIATIVE', 'FEATURE', 'EPIC'];








/**
 * Details grid (read-only). Fields are rendered per issue type:
 *   Initiative -> planning level fields (incl. multiple Application CIs)
 *   Feature    -> parent initiative, team, product risk
 *   Epic       -> epic name, epic status, parent feature
 *   others     -> delivery fields (type, status, due date, ...)
 *
 * Every field renders as a plain label/value row — values, badges and chips
 * only, with no inline editors, hover pencils or save/cancel affordances.
 * Parent and issue-key links still navigate (read-only navigation), and
 * custom fields render as regular rows through `useCustomFieldRows`.
 */
export const IssueDetailsSection = ({
  task,
  onOpenIssue,
  defaultOpen = true,
  columns = 2
}) => {
  const { tasks, teams, projects } = useAppStore();
  const { rows: customFieldRows, modals: customFieldModals } = useCustomFieldRows(task);

  // Type-aware parent for "Parent Link": Task -> Story, Story -> Epic,
  // Epic -> Feature (see resolveParentLink). Undefined renders as "—"; a
  // parent of the wrong type is never substituted.
  const typeParent = resolveParentLink(tasks, task);
  const team = teams.find((t) => t.id === task.teamId);

  // Per-project standard-field configuration: which optional standard rows are
  // shown for this work item type. Core rows (Type/Status) always show; absent
  // config → safe defaults (all rows), so existing projects are unchanged.
  const taskProject = projects.find((p) => p.id === task.projectId);
  const showField = (key) => isStandardFieldShown(taskProject, task.type, key);

  const isPlanningItem = PLANNING_TYPES.includes(task.type);

  // ---- Field rows ----
  const fields = [];
  const leftFields = [];
  const rightFields = [];

  const typeField = /*#__PURE__*/
  React.createElement(IssueField, { key: "type", label: "Type" }, /*#__PURE__*/
  React.createElement("span", { title: `${getWorkItemLabel(task.type)} work item` }, getWorkItemLabel(task.type))
  );

  const statusField = /*#__PURE__*/
  React.createElement(IssueField, { key: "status", label: "Status" }, /*#__PURE__*/
  React.createElement(StatusBadge, { status: task.status, resolution: task.resolution, plain: true })
  );

  const priorityField = /*#__PURE__*/
  React.createElement(IssueField, { key: "priority", label: "Priority" }, /*#__PURE__*/
  React.createElement(PriorityBadge, { priority: task.priority, plain: true })
  );


  // Core rows (Type/Status) always show; optional standard rows follow the
  // per-project field configuration.
  fields.push(typeField, statusField);
  if (showField('priority')) fields.push(priorityField);

  if (isPlanningItem) {
    if (task.type !== 'INITIATIVE' && showField('parent')) {
      const isEpic = task.type === 'EPIC';
      fields.push(/*#__PURE__*/
        React.createElement(IssueField, { key: "parent", label: isEpic ? 'Parent Link' : getParentFieldLabel(task.type) },
        typeParent ? /*#__PURE__*/React.createElement(ParentLink, { parent: typeParent, onOpen: onOpenIssue }) : undefined
        )
      );
    }

    if (task.type === 'EPIC') {
      fields.push(/*#__PURE__*/
        React.createElement(IssueField, { key: "epicName", label: "Epic Name" },
        task.epicName || undefined
        )
      );
      fields.push(/*#__PURE__*/
        React.createElement(IssueField, { key: "epicStatus", label: "Epic Status" },
        EPIC_STATUS_LABEL[task.epicStatus || 'TO_DO']
        )
      );
    }

    if (task.type === 'FEATURE') {
      // Team is derived from the work item's team assignment — a read-only
      // business-rule field.
      if (showField('team')) {
        fields.push(/*#__PURE__*/
          React.createElement(IssueField, { key: "teamName", label: "Team Name" },
          task.teamName || team?.name || undefined
          )
        );
      }
      fields.push(/*#__PURE__*/
        React.createElement(IssueField, { key: "risk", label: "Product Risk" },
        task.productRisk || undefined
        )
      );
    }
  }
  // Non-planning issues (Story/Task/Bug/Sub-task) build their own left/right
  // field lists further below instead of this shared `fields` array.

  const affectsField = /*#__PURE__*/
  React.createElement(IssueField, { key: "affects", label: "Affected Releases" }, /*#__PURE__*/
  React.createElement(IssueChips, { values: task.affectsVersions })
  );

  const componentsField = /*#__PURE__*/
  React.createElement(IssueField, { key: "components", label: "Modules" }, /*#__PURE__*/
  React.createElement(IssueChips, { values: task.components })
  );

  const labelsField = /*#__PURE__*/
  React.createElement(IssueField, { key: "labels", label: "Tags" }, /*#__PURE__*/
  React.createElement(IssueChips, { values: task.tags })
  );

  const fixVersionsField = /*#__PURE__*/
  React.createElement(IssueField, { key: "fixVersions", label: "Target Release" }, /*#__PURE__*/
  React.createElement(IssueChips, { values: task.fixVersions })
  );

  const resolutionField = /*#__PURE__*/
  React.createElement(IssueField, { key: "resolution", label: "Resolution" },
  task.resolution ? RESOLUTION_LABEL[task.resolution] : 'Unresolved'
  );


  if (showField('affectsVersions')) fields.push(affectsField);
  fields.push(componentsField);
  fields.push(labelsField);

  if (isPlanningItem && showField('applicationCis')) {
    fields.push(/*#__PURE__*/
      React.createElement(IssueField, {
        key: "ci",
        label:
        task.type === 'INITIATIVE' ?
        'Multiple Application CI (as per CMDB)' :
        'Application CI (as per CMDB)' }, /*#__PURE__*/


      React.createElement(IssueChips, { values: task.applicationCis, mono: true })
      )
    );
  }

  if (showField('fixVersions')) fields.push(fixVersionsField);

  // Standard issues (Story / Task / Bug / Sub-task) render into two explicit
  // columns matching the Jira reference grouping; Initiative/Feature/Epic
  // detail layouts are left untouched (single auto-flowing grid above).
  // Core rows (Type/Status) always show; optional rows follow the config.
  if (!isPlanningItem) {
    const applicationCiField = /*#__PURE__*/
    React.createElement(IssueField, { key: "ci-l", label: "Application CI (as per CMDB)" }, /*#__PURE__*/
    React.createElement(IssueChips, { values: task.applicationCis, mono: true })
    );

    const parentField = /*#__PURE__*/
    React.createElement(IssueField, { key: "parent-r", label: "Parent Link" },
    typeParent ? /*#__PURE__*/React.createElement(ParentLink, { parent: typeParent, onOpen: onOpenIssue }) : undefined
    );

    leftFields.push(typeField);
    if (showField('priority')) leftFields.push(priorityField);
    if (showField('affectsVersions')) leftFields.push(affectsField);
    leftFields.push(componentsField);
    leftFields.push(labelsField);
    if (showField('applicationCis')) leftFields.push(applicationCiField);

    rightFields.push(statusField);
    if (showField('parent')) rightFields.push(parentField);
    if (showField('fixVersions')) rightFields.push(fixVersionsField);
  }

  // Custom fields join the native grid as regular IssueField rows (alternating
  // across the two columns), so they read as part of the same Details list.
  const customFieldLeft = [];
  const customFieldRight = [];
  customFieldRows.forEach((row, index) => {
    (index % 2 === 0 ? customFieldLeft : customFieldRight).push(row);
  });

  return (/*#__PURE__*/
    React.createElement(IssueSection, {
      title: "Information",
      icon: /*#__PURE__*/React.createElement(Layers, { className: "w-3.5 h-3.5 text-[#0d9488]" }),
      defaultOpen: defaultOpen,
      bodyClassName: "space-y-2" },

    task.type === 'INITIATIVE' && /*#__PURE__*/
    React.createElement("div", { className: "flex items-start gap-2.5 p-3 rounded-xl bg-gradient-to-r from-[#f0fdfa] to-[#fffbeb] border border-[#99f6e4]" }, /*#__PURE__*/
    React.createElement("div", { className: "w-6 h-6 rounded-lg bg-[#0d9488] text-white flex items-center justify-center flex-shrink-0 mt-0.5" }, /*#__PURE__*/
    React.createElement(Compass, { className: "w-3.5 h-3.5" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("p", { className: "fe-label font-bold uppercase tracking-wider text-[#0f766e]" }, "Top-level planning item"

    ), /*#__PURE__*/
    React.createElement("p", { className: "fe-label leading-relaxed mt-0.5" }, "Initiatives sit above Features and Epics. Use this page to track portfolio scope, affected applications and the delivery progress of everything beneath it."


    )
    ), /*#__PURE__*/
    React.createElement(AlertTriangle, { className: "w-4 h-4 text-[#d97706] flex-shrink-0 mt-1 hidden sm:block" })
    ),


    columns === 1 ? /*#__PURE__*/
    React.createElement("div", { className: "space-y-2 text-xs" },
    isPlanningItem ?
    [...fields, ...customFieldRows] :
    [...leftFields, ...rightFields, ...customFieldLeft, ...customFieldRight]
    ) :
    isPlanningItem ? /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1.5" },
    [...fields, ...customFieldRows]
    ) : /*#__PURE__*/

    // Row-paired single grid: every left field shares a grid row with its
    // right counterpart, so both columns stay aligned regardless of row
    // height (wrapping chips, badges). Height comes purely from content —
    // trailing right-side cells are padded with hidden placeholders on
    // desktop so extra left fields keep falling into the left column.
    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1.5" },
    (() => {
      const leftAll = [...leftFields, ...customFieldLeft];
      const rightAll = [...rightFields, ...customFieldRight];
      const paired = [];
      for (let i = 0; i < Math.max(leftAll.length, rightAll.length); i++) {
        if (leftAll[i]) paired.push(leftAll[i]);
        if (rightAll[i]) {
          paired.push(rightAll[i]);
        } else {
          paired.push(/*#__PURE__*/React.createElement("span", { key: `pad-${i}`, className: "hidden md:block" }));
        }
      }
      return paired;
    })()
    ),




    customFieldModals
    ));

};