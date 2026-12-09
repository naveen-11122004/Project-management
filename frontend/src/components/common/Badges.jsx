import React from 'react';

import {
  getStatusColor, getStatusLabel, getPriorityColor,
  getUserStatusColor, getUserStatusLabel, getSprintStatusColor,
  getBugStatusColor, getBugSeverityColor, getRoleColor, getRoleLabel } from
'../../utils/roleUtils';













export const StatusBadge = ({ status, resolution, plain = false }) => {
  const isCancelled = status === 'CANCELLED' || status === 'DONE' && resolution === 'CANCELLED';
  return (/*#__PURE__*/
    React.createElement("span", { className: plain ? 'font-medium text-[color:var(--work-item-text)]' : isCancelled ? 'badge-gray' : getStatusColor(status) },
    isCancelled ? 'Cancelled' : getStatusLabel(status)
    ));

};






export const PriorityBadge = ({ priority, plain = false }) => /*#__PURE__*/
React.createElement("span", { className: plain ? 'font-medium text-[color:var(--work-item-text)]' : getPriorityColor(priority) },
priority.charAt(0) + priority.slice(1).toLowerCase()
);





export const UserStatusBadge = ({ status }) => /*#__PURE__*/
React.createElement("span", { className: getUserStatusColor(status) }, getUserStatusLabel(status));





export const SprintStatusBadge = ({ status }) => /*#__PURE__*/
React.createElement("span", { className: getSprintStatusColor(status) },
status.toUpperCase()
);





export const BugStatusBadge = ({ status }) => /*#__PURE__*/
React.createElement("span", { className: getBugStatusColor(status) },
status.replace(/_/g, ' ').charAt(0) + status.replace(/_/g, ' ').slice(1).toLowerCase()
);





export const BugSeverityBadge = ({ severity }) => /*#__PURE__*/
React.createElement("span", { className: getBugSeverityColor(severity) },
severity.charAt(0) + severity.slice(1).toLowerCase()
);







export const RoleBadge = ({ role, short = false, className = '' }) => {
  const shortLabels = {
    ADMIN: 'Admin',
    PROJECT_MANAGER: 'PM',
    MEMBER: 'Member'
  };
  return (/*#__PURE__*/
    React.createElement("span", { className: `${getRoleColor(role)} ${className}` },
    short ? shortLabels[role] : getRoleLabel(role)
    ));

};