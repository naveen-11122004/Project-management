import React, { useState } from 'react';
import { Search, X } from 'lucide-react';

import { Avatar } from './Avatar';
import { RoleBadge } from './Badges';














export const SearchableUserSelect = ({
  users,
  value,
  onChange,
  placeholder = 'Search by name, email, or ID...',
  label,
  filterRole,
  filterTeamId,
  filterIds,
  disabled = false,
  className = ''
}) => {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);

  const filtered = users.
  filter((u) => u.status === 'ACTIVE').
  filter((u) => !filterRole || filterRole.includes(u.role)).
  filter((u) => !filterTeamId || u.teamId === filterTeamId).
  filter((u) => !filterIds || filterIds.includes(u.id)).
  filter((u) => {
    const q = search.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.employeeId.toLowerCase().includes(q));

  });

  const selectedUser = users.find((u) => u.id === value);

  return (/*#__PURE__*/
    React.createElement("div", { className: `relative ${className}` },
    label && /*#__PURE__*/React.createElement("label", { className: "input-label" }, label),

    selectedUser && !open ? /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3 p-3 border border-slate-200 rounded-lg bg-white" }, /*#__PURE__*/
    React.createElement(Avatar, { name: selectedUser.name, color: selectedUser.avatarColor, size: "sm" }), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-sm font-medium text-slate-800" }, selectedUser.name), /*#__PURE__*/
    React.createElement("div", { className: "text-xs text-slate-500" }, selectedUser.employeeId, " · ", selectedUser.email)
    ),
    !disabled && /*#__PURE__*/
    React.createElement("button", {
      className: "text-slate-400 hover:text-slate-600",
      onClick: () => {onChange('', selectedUser);setSearch('');},
      type: "button" }, /*#__PURE__*/

    React.createElement(X, { className: "w-4 h-4" })
    )

    ) : /*#__PURE__*/

    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement(Search, { className: "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: search,
      onChange: (e) => {setSearch(e.target.value);setOpen(true);},
      onFocus: () => setOpen(true),
      onBlur: () => setTimeout(() => setOpen(false), 200),
      placeholder: placeholder,
      className: "input pl-9",
      disabled: disabled }
    )
    ),


    open && !selectedUser && /*#__PURE__*/
    React.createElement("div", { className: "absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-modal overflow-hidden animate-scale-in" }, /*#__PURE__*/
    React.createElement("div", { className: "max-h-60 overflow-y-auto scrollbar-thin" },
    filtered.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "p-4 text-sm text-slate-500 text-center" }, "No users found") :

    filtered.map((user) => /*#__PURE__*/
    React.createElement("button", {
      key: user.id,
      type: "button",
      className: "w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50 transition-colors text-left border-b border-slate-50 last:border-0",
      onMouseDown: () => {onChange(user.id, user);setSearch('');setOpen(false);} }, /*#__PURE__*/

    React.createElement(Avatar, { name: user.name, color: user.avatarColor, size: "sm" }), /*#__PURE__*/
    React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-sm font-medium text-slate-800" }, user.name), /*#__PURE__*/
    React.createElement("div", { className: "text-xs text-slate-500" }, user.employeeId, " · ", user.email)
    ), /*#__PURE__*/
    React.createElement(RoleBadge, { role: user.role })
    )
    )

    )
    )

    ));

};