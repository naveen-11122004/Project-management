import React from 'react';

import { CalendarDays } from 'lucide-react';
import { IssueSection } from './IssueSection';
import { IssueField } from './IssueField';
import { formatDate, formatFullDateTime, formatDueDate } from '../../utils/dateUtils';






/** Created / Updated / Resolved / Due date for an issue. */
export const DatesPanel = ({ task, defaultOpen = true }) => {
  const resolvedAt = task.resolvedAt || (task.status === 'DONE' ? task.completedAt : undefined);

  return (/*#__PURE__*/
    React.createElement(IssueSection, {
      title: "Dates",
      icon: /*#__PURE__*/React.createElement(CalendarDays, { className: "w-3.5 h-3.5 text-[#0d9488]" }),
      defaultOpen: defaultOpen,
      bodyClassName: "space-y-1.5" }, /*#__PURE__*/

    React.createElement(IssueField, { label: "Created" }, formatFullDateTime(task.createdAt)), /*#__PURE__*/
    React.createElement(IssueField, { label: "Updated" }, formatFullDateTime(task.updatedAt || task.createdAt))
    ));

};