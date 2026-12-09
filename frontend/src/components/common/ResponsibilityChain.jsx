import React from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { Avatar } from './Avatar';

import { getRoleLabel } from '../../utils/roleUtils';























const ChainNode = ({ item, isLast, compact }) => {
  return (/*#__PURE__*/
    React.createElement("div", { className: "flex flex-col items-center" }, /*#__PURE__*/
    React.createElement("div", { className: `flex flex-col items-center ${compact ? 'gap-1' : 'gap-1.5'}` },
    item.user ? /*#__PURE__*/
    React.createElement("div", { className: "flex flex-col items-center" }, /*#__PURE__*/
    React.createElement(Avatar, {
      name: item.user.name,
      color: item.user.avatarColor,
      size: compact ? 'sm' : 'md' }
    ), /*#__PURE__*/
    React.createElement("span", { className: `font-semibold text-slate-800 text-center mt-1.5 ${compact ? 'text-xs' : 'text-sm'}` },
    item.user.name
    )
    ) :
    item.isTeam ? /*#__PURE__*/
    React.createElement("div", {
      className: `rounded-xl flex items-center justify-center font-bold text-white ${compact ? 'w-8 h-8 text-xs' : 'w-10 h-10 text-sm'}`,
      style: { backgroundColor: item.color || '#2563eb' } },

    (item.teamName || 'T')[0]
    ) :
    item.isTask ? /*#__PURE__*/
    React.createElement("div", { className: `rounded-xl bg-slate-100 flex items-center justify-center ${compact ? 'w-8 h-8' : 'w-10 h-10'}` }, /*#__PURE__*/
    React.createElement("span", { className: "text-slate-500 text-lg" }, "📋")
    ) :
    null, /*#__PURE__*/

    React.createElement("div", { className: "text-center" },
    item.isTeam && /*#__PURE__*/
    React.createElement("span", { className: `font-semibold text-slate-800 ${compact ? 'text-xs' : 'text-sm'}` },
    item.teamName
    ),

    item.isTask && /*#__PURE__*/
    React.createElement("span", { className: `font-semibold text-slate-800 ${compact ? 'text-xs' : 'text-sm'} max-w-[120px] truncate block` },
    item.taskTitle
    ), /*#__PURE__*/

    React.createElement("span", { className: `text-slate-500 ${compact ? 'text-xs' : 'text-xs'}` }, item.label)
    )
    ),

    !isLast && /*#__PURE__*/
    React.createElement("div", { className: "flex flex-col items-center my-2" }, /*#__PURE__*/
    React.createElement("div", { className: "w-px h-5 bg-slate-200" }), /*#__PURE__*/
    React.createElement("div", { className: "w-2 h-2 rounded-full border-2 border-slate-300 bg-white" }), /*#__PURE__*/
    React.createElement("div", { className: "w-px h-1 bg-slate-200" })
    )

    ));

};

export const ResponsibilityChain = ({
  admin,
  projectManager,
  team,
  teamLeader,
  member,
  taskTitle,
  compact = false
}) => {
  const items = [
  {
    show: !!admin,
    item: { label: getRoleLabel('ADMIN'), user: admin }
  },
  {
    show: !!projectManager,
    item: { label: getRoleLabel('PROJECT_MANAGER'), user: projectManager }
  },
  {
    show: !!team,
    item: { label: 'Team', isTeam: true, teamName: team?.name, color: team?.color }
  },
  {
    show: !!teamLeader,
    item: { label: 'Lead', user: teamLeader }
  },
  {
    show: !!member,
    item: { label: getRoleLabel('MEMBER'), user: member }
  },
  {
    show: !!taskTitle,
    item: { label: 'Task', isTask: true, taskTitle }
  }];


  const visible = items.filter((i) => i.show);

  return (/*#__PURE__*/
    React.createElement("div", { className: `card ${compact ? 'p-4' : 'p-5'}` }, /*#__PURE__*/
    React.createElement("div", { className: `flex items-center gap-1.5 mb-4 ${compact ? 'mb-3' : ''}` }, /*#__PURE__*/
    React.createElement("div", { className: "w-1.5 h-4 rounded-full bg-brand-600" }), /*#__PURE__*/
    React.createElement("h3", { className: `font-semibold text-slate-800 ${compact ? 'text-sm' : 'text-base'}` }, "Responsibility Chain"

    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex flex-col items-center" },
    visible.map((v, i) => /*#__PURE__*/
    React.createElement(ChainNode, {
      key: i,
      item: v.item,
      isLast: i === visible.length - 1,
      compact: compact }
    )
    )
    )
    ));

};