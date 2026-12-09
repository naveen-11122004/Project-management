import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, Search, Edit2, UserX, RefreshCw, ArrowUpDown, ArrowUp, ArrowDown,
  ChevronLeft, ChevronRight, X, ShieldCheck, UserCheck, Users as UsersIcon,
  Filter, KeyRound, Eye } from
'lucide-react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { Avatar } from '../../components/common/Avatar';
import { UserStatusBadge, RoleBadge } from '../../components/common/Badges';
import { EmptyState } from '../../components/common/EmptyState';
import { CreateUserModal } from './CreateUserModal';
import { EditUserModal } from './EditUserModal';

import { getRoleLabel, getUserStatusLabel, canManageUser, canCreateUsers } from '../../utils/roleUtils';
import { formatDate } from '../../utils/dateUtils';
import { toast } from 'sonner';
import { authApi } from '../../services/authApi';




const PAGE_SIZE = 10;

export const UsersPage = () => {
  const navigate = useNavigate();
  const { users, projects, fetchProjects, fetchUsers, deactivateUser, activateUser, resendInvitation } = useAppStore();
  const { currentUser, token } = useAuthStore();

  useEffect(() => {
    if (fetchProjects) fetchProjects(token);
  }, [fetchProjects, token]);

  useEffect(() => {
    if (fetchUsers) {
      fetchUsers(token);
      const timer = setInterval(() => {
        fetchUsers(token);
      }, 5000);
      return () => clearInterval(timer);
    }
  }, [fetchUsers, token]);

  // User-management hierarchy (roleUtils): Admin manages every role,
  // PM manages Team Leaders & Members, TL manages Members, Member manages none.
  const actorRole = currentUser?.role;
  const canCreate = canCreateUsers(actorRole);
  const canEditUser = (target) => canManageUser(actorRole, target.role);

  const getUserProjectRoles = (userId) => {
    if (!projects || projects.length === 0) return [];
    const results = [];
    const seen = new Set();
    projects.forEach((p) => {
      if (p.projectManagerId === userId || p.assistantPmId === userId) {
        results.push({
          id: p.id,
          key: p.key || 'PROJ',
          name: p.name,
          role: 'Project Manager',
          isPm: true,
        });
        seen.add(p.id);
      } else if (Array.isArray(p.memberships)) {
        const m = p.memberships.find((mem) => mem.userId === userId || mem.user?.id === userId);
        if (m && !seen.has(p.id)) {
          results.push({
            id: p.id,
            key: p.key || 'PROJ',
            name: p.name,
            role: m.role === 'PROJECT_MANAGER' ? 'Project Manager' : (m.role || 'Member'),
            isPm: m.role === 'PROJECT_MANAGER',
          });
          seen.add(p.id);
        }
      }
    });
    return results;
  };

  const [showCreate, setShowCreate] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [authFilter, setAuthFilter] = useState('ALL');
  const [sortField, setSortField] = useState('name');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);
  const [confirmAction, setConfirmAction] = useState(null);

  const hasFilters = search || roleFilter !== 'ALL' || statusFilter !== 'ALL' || authFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setRoleFilter('ALL');
    setStatusFilter('ALL');
    setAuthFilter('ALL');
    setPage(1);
  };

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('asc');
    }
    setPage(1);
  };

  const SortIcon = ({ field }) => {
    if (sortField !== field) return /*#__PURE__*/React.createElement(ArrowUpDown, { className: "w-3 h-3 text-slate-300 opacity-70" });
    return sortDir === 'asc' ? /*#__PURE__*/
    React.createElement(ArrowUp, { className: "w-3 h-3 text-[#0d9488]" }) : /*#__PURE__*/
    React.createElement(ArrowDown, { className: "w-3 h-3 text-[#0d9488]" });
  };

  const filtered = useMemo(() => {
    let result = users.filter((u) => {
      const q = search.toLowerCase();
      const matchSearch =
      !search ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.employeeId.toLowerCase().includes(q);
      const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
      const matchStatus = statusFilter === 'ALL' || u.status === statusFilter;
      const isSSO = u.authProvider && u.authProvider !== 'PASSWORD';
      const matchAuth =
      authFilter === 'ALL' ||
      authFilter === 'SSO' && isSSO ||
      authFilter === 'PASSWORD' && !isSSO;
      return matchSearch && matchRole && matchStatus && matchAuth;
    });

    result.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'name':cmp = a.name.localeCompare(b.name);break;
        case 'employeeId':cmp = a.employeeId.localeCompare(b.employeeId);break;
        case 'role':cmp = a.role.localeCompare(b.role);break;
        case 'status':cmp = a.status.localeCompare(b.status);break;
        case 'createdAt':cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return result;
  }, [users, search, roleFilter, statusFilter, authFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const roles = ['ALL', 'ADMIN', 'PROJECT_MANAGER', 'MEMBER'];
  const statuses = ['ALL', 'ACTIVE', 'INVITATION_PENDING', 'INACTIVE'];

  const activeCount = users.filter((u) => u.status === 'ACTIVE').length;
  const pendingCount = users.filter((u) => u.status === 'INVITATION_PENDING').length;

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-3 animate-fade-in font-sans" }, /*#__PURE__*/


    React.createElement("div", { className: "flex items-center justify-between gap-3 flex-wrap pb-0.5" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("h1", { className: "text-xl sm:text-2xl font-black text-slate-900 tracking-tight" }, "User Management"

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => { setStatusFilter(statusFilter === 'ACTIVE' ? 'ALL' : 'ACTIVE'); setPage(1); },
      className: `inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
        statusFilter === 'ACTIVE'
          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
          : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
      }`
    }, /*#__PURE__*/
    React.createElement("span", { className: `w-1.5 h-1.5 rounded-full ${statusFilter === 'ACTIVE' ? 'bg-white' : 'bg-emerald-500'}` }),
    activeCount, " active"
    ),
    pendingCount > 0 && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => { setStatusFilter(statusFilter === 'INVITATION_PENDING' ? 'ALL' : 'INVITATION_PENDING'); setPage(1); },
      className: `inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
        statusFilter === 'INVITATION_PENDING'
          ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
          : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
      }`
    },
    pendingCount, " pending"
    )

    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mt-0.5 font-medium" },
    users.length, " total users across all organizational roles"
    )
    ),

    React.createElement("div", { className: "flex items-center gap-2" },
      React.createElement("button", {
        type: "button",
        onClick: () => { if (fetchUsers) { fetchUsers(token); toast.success('User list refreshed'); } },
        className: "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs text-xs font-semibold transition cursor-pointer"
      },
      React.createElement(RefreshCw, { className: "w-3.5 h-3.5 text-slate-500" }),
      React.createElement("span", null, "Refresh")
      ),
      canCreate && /*#__PURE__*/
      React.createElement("button", {
        type: "button",
        onClick: () => setShowCreate(true),
        className: "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white shadow-2xs text-xs font-bold transition cursor-pointer" }, /*#__PURE__*/
      React.createElement(Plus, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
      React.createElement("span", null, "Add User")
      )
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "bg-white p-2.5 sm:p-3 rounded-xl border border-slate-200/90 shadow-2xs flex flex-wrap items-center gap-2" }, /*#__PURE__*/

    React.createElement("div", { className: "relative flex-1 min-w-[220px]" }, /*#__PURE__*/
    React.createElement(Search, { className: "absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" }), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      placeholder: "Search by name, email, or employee ID...",
      value: search,
      onChange: (e) => {setSearch(e.target.value);setPage(1);},
      className: "w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500 transition" }
    )
    ), /*#__PURE__*/


    React.createElement("select", {
      value: roleFilter,
      onChange: (e) => {setRoleFilter(e.target.value);setPage(1);},
      className: "h-8 px-2.5 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50/60 hover:bg-slate-100/70 text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-500 transition cursor-pointer" },

    roles.map((r) => /*#__PURE__*/
    React.createElement("option", { key: r, value: r }, r === 'ALL' ? 'All Roles' : getRoleLabel(r))
    )
    ), /*#__PURE__*/


    React.createElement("select", {
      value: statusFilter,
      onChange: (e) => {setStatusFilter(e.target.value);setPage(1);},
      className: "h-8 px-2.5 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50/60 hover:bg-slate-100/70 text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-500 transition cursor-pointer" },

    statuses.map((s) => /*#__PURE__*/
    React.createElement("option", { key: s, value: s }, s === 'ALL' ? 'All Statuses' : getUserStatusLabel(s))
    )
    ), /*#__PURE__*/


    React.createElement("select", {
      value: authFilter,
      onChange: (e) => {setAuthFilter(e.target.value);setPage(1);},
      className: "h-8 px-2.5 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50/60 hover:bg-slate-100/70 text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-500 transition cursor-pointer" }, /*#__PURE__*/

    React.createElement("option", { value: "ALL" }, "All Auth Methods"), /*#__PURE__*/
    React.createElement("option", { value: "SSO" }, "SSO Only (Federated)"), /*#__PURE__*/
    React.createElement("option", { value: "PASSWORD" }, "Password Only")
    ),


    hasFilters && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: clearFilters,
      className: "h-8 px-2.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200/70 flex items-center gap-1 transition cursor-pointer whitespace-nowrap" }, /*#__PURE__*/

    React.createElement(X, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Clear Filters")
    )

    ), /*#__PURE__*/


    React.createElement("div", { className: "bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden" },
    paginated.length === 0 ? /*#__PURE__*/
    React.createElement(EmptyState, {
      title: "No users found",
      description: "Try adjusting your search query or active filter settings." }
    ) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement("div", { className: "overflow-x-auto" }, /*#__PURE__*/
    React.createElement("table", { className: "w-full text-left" }, /*#__PURE__*/
    React.createElement("thead", null, /*#__PURE__*/
    React.createElement("tr", { className: "border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider select-none" }, /*#__PURE__*/
    React.createElement("th", {
      className: "px-3.5 py-2.5 cursor-pointer hover:text-slate-800 transition",
      onClick: () => handleSort('name') }, /*#__PURE__*/

    React.createElement("span", { className: "flex items-center gap-1" }, "User ", /*#__PURE__*/React.createElement(SortIcon, { field: "name" }))
    ), /*#__PURE__*/
    React.createElement("th", {
      className: "px-3.5 py-2.5 cursor-pointer hover:text-slate-800 transition",
      onClick: () => handleSort('employeeId') }, /*#__PURE__*/

    React.createElement("span", { className: "flex items-center gap-1" }, "Employee ID ", /*#__PURE__*/React.createElement(SortIcon, { field: "employeeId" }))
    ), /*#__PURE__*/
    React.createElement("th", { className: "px-3.5 py-2.5" }, "Auth Method"), /*#__PURE__*/
    React.createElement("th", {
      className: "px-3.5 py-2.5 cursor-pointer hover:text-slate-800 transition",
      onClick: () => handleSort('status') }, /*#__PURE__*/

    React.createElement("span", { className: "flex items-center gap-1" }, "Status ", /*#__PURE__*/React.createElement(SortIcon, { field: "status" }))
    ), /*#__PURE__*/
    React.createElement("th", {
      className: "px-3.5 py-2.5 cursor-pointer hover:text-slate-800 transition",
      onClick: () => handleSort('createdAt') }, /*#__PURE__*/

    React.createElement("span", { className: "flex items-center gap-1" }, "Joined ", /*#__PURE__*/React.createElement(SortIcon, { field: "createdAt" }))
    ), /*#__PURE__*/
    React.createElement("th", { className: "px-3.5 py-2.5 text-right" }, "Actions")
    )
    ), /*#__PURE__*/
    React.createElement("tbody", { className: "divide-y divide-slate-100" },
    paginated.map((user) => /*#__PURE__*/
    React.createElement("tr", {
      key: user.id,
      className: "hover:bg-slate-50/80 transition-colors cursor-pointer group",
      onClick: () => navigate('/admin/users/' + user.id) }, /*#__PURE__*/


    React.createElement("td", { className: "px-3.5 py-2" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5" }, /*#__PURE__*/
    React.createElement(Avatar, { name: user.name, color: user.avatarColor, size: "sm" }), /*#__PURE__*/
    React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-slate-800 group-hover:text-teal-700 transition leading-tight" },
    user.name
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-[11px] text-slate-400 font-normal truncate leading-tight mt-0.5" },
    user.email
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("td", { className: "px-3.5 py-2" }, /*#__PURE__*/
    React.createElement("code", { className: "font-mono text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200/60" },
    user.employeeId
    )
    ), /*#__PURE__*/


    React.createElement("td", { className: "px-3.5 py-2" },
    user.authProvider === 'GOOGLE' && /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200" }, /*#__PURE__*/
    React.createElement("span", { className: "w-1.5 h-1.5 rounded-full bg-blue-500" }), "Google SSO"

    ),

    user.authProvider === 'MICROSOFT' && /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200" }, /*#__PURE__*/
    React.createElement("span", { className: "w-1.5 h-1.5 rounded-full bg-sky-500" }), "Microsoft SSO"

    ),

    (user.authProvider === 'OKTA' || user.authProvider === 'SAML') && /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200" }, /*#__PURE__*/
    React.createElement(ShieldCheck, { className: "w-3 h-3 text-indigo-600" }), "Okta SAML"

    ),

    (!user.authProvider || user.authProvider === 'PASSWORD') && /*#__PURE__*/
    React.createElement("span", { className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200/60" }, "Password"

    )

    ), /*#__PURE__*/


    React.createElement("td", { className: "px-3.5 py-2" }, /*#__PURE__*/
    React.createElement(UserStatusBadge, { status: user.status })
    ), /*#__PURE__*/


    React.createElement("td", { className: "px-3.5 py-2 text-[11px] text-slate-500 font-medium whitespace-nowrap" },
    formatDate(user.createdAt)
    ), /*#__PURE__*/


    React.createElement("td", { className: "px-3.5 py-2 text-right" },
    canEditUser(user) && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-end gap-1", onClick: (e) => e.stopPropagation() }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "w-7 h-7 rounded-lg hover:bg-teal-50 text-slate-400 hover:text-teal-700 transition flex items-center justify-center cursor-pointer",
      onClick: () => navigate('/admin/users/' + user.id),
      title: "View User Details" }, /*#__PURE__*/

    React.createElement(Eye, { className: "w-3.5 h-3.5" })
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      className: "w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition flex items-center justify-center cursor-pointer",
      onClick: () => setEditingUser(user),
      title: "Edit User" }, /*#__PURE__*/

    React.createElement(Edit2, { className: "w-3.5 h-3.5" })
    ),

    user.status === 'INVITATION_PENDING' && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "w-7 h-7 rounded-lg hover:bg-emerald-50 text-emerald-600 transition flex items-center justify-center cursor-pointer",
      onClick: async () => {
        try {
          await authApi.updateUserStatus(token, user.id, 'ACTIVE');
          try {
            const reqRes = await authApi.listAllAccessRequests(token);
            const userReq = reqRes.requests?.find((r) => r.userId === user.id && r.status === 'PENDING');
            if (userReq) {
              await authApi.approveAccessRequest(token, userReq.id);
            }
          } catch {}
          if (fetchUsers) fetchUsers(token);
          toast.success(`${user.name} approved & activated!`);
        } catch (err) {
          toast.error(err.message || 'Failed to activate user');
        }
      },
      title: "Approve & Activate User" }, /*#__PURE__*/

    React.createElement(UserCheck, { className: "w-3.5 h-3.5" })
    ),

    user.status === 'INVITATION_PENDING' && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "w-7 h-7 rounded-lg hover:bg-amber-50 text-amber-600 transition flex items-center justify-center cursor-pointer",
      onClick: () => {resendInvitation(user.id);toast.success('Invitation resent');},
      title: "Resend Invitation" }, /*#__PURE__*/

    React.createElement(RefreshCw, { className: "w-3.5 h-3.5" })
    ),


    user.status === 'ACTIVE' ? /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "w-7 h-7 rounded-lg hover:bg-rose-50 text-rose-500 transition flex items-center justify-center cursor-pointer",
      onClick: () => setConfirmAction({ type: 'deactivate', userId: user.id, userName: user.name }),
      title: "Deactivate" }, /*#__PURE__*/

    React.createElement(UserX, { className: "w-3.5 h-3.5" })
    ) :
    user.status === 'INACTIVE' ? /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "w-7 h-7 rounded-lg hover:bg-emerald-50 text-emerald-600 transition flex items-center justify-center cursor-pointer",
      onClick: () => setConfirmAction({ type: 'activate', userId: user.id, userName: user.name }),
      title: "Activate" }, /*#__PURE__*/

    React.createElement(RefreshCw, { className: "w-3.5 h-3.5" })
    ) :
    null
    )

    )
    )
    )
    )
    )
    ),


    totalPages > 1 && /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between px-3.5 py-2 border-t border-slate-100 bg-slate-50/70" }, /*#__PURE__*/
    React.createElement("span", { className: "text-[11px] text-slate-500 font-medium" }, "Showing ",
    (safePage - 1) * PAGE_SIZE + 1, "–", Math.min(safePage * PAGE_SIZE, filtered.length), " of ", filtered.length, " users"
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "w-7 h-7 rounded-lg hover:bg-slate-200/70 text-slate-500 flex items-center justify-center disabled:opacity-40 transition cursor-pointer",
      disabled: safePage <= 1,
      onClick: () => setPage(safePage - 1) }, /*#__PURE__*/

    React.createElement(ChevronLeft, { className: "w-3.5 h-3.5" })
    ),
    Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => /*#__PURE__*/
    React.createElement("button", {
      key: p,
      type: "button",
      className: `min-w-[28px] h-7 px-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
      p === safePage ?
      'bg-teal-600 text-white shadow-2xs' :
      'text-slate-600 hover:bg-slate-200/70'}`,

      onClick: () => setPage(p) },

    p
    )
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "w-7 h-7 rounded-lg hover:bg-slate-200/70 text-slate-500 flex items-center justify-center disabled:opacity-40 transition cursor-pointer",
      disabled: safePage >= totalPages,
      onClick: () => setPage(safePage + 1) }, /*#__PURE__*/

    React.createElement(ChevronRight, { className: "w-3.5 h-3.5" })
    )
    )
    )

    )

    ),

    showCreate && /*#__PURE__*/React.createElement(CreateUserModal, { onClose: () => setShowCreate(false) }),
    editingUser && /*#__PURE__*/React.createElement(EditUserModal, { user: editingUser, onClose: () => setEditingUser(null) }), /*#__PURE__*/

    React.createElement(ConfirmDialog, {
      isOpen: confirmAction?.type === 'deactivate',
      onClose: () => setConfirmAction(null),
      onConfirm: () => {
        if (confirmAction) {
          deactivateUser(confirmAction.userId);
          toast.success(`${confirmAction.userName} deactivated`);
        }
        setConfirmAction(null);
      },
      title: "Deactivate User",
      message: `Are you sure you want to deactivate ${confirmAction?.userName}? They will no longer be able to log in.`,
      confirmLabel: "Deactivate",
      danger: true }
    ), /*#__PURE__*/
    React.createElement(ConfirmDialog, {
      isOpen: confirmAction?.type === 'activate',
      onClose: () => setConfirmAction(null),
      onConfirm: () => {
        if (confirmAction) {
          activateUser(confirmAction.userId);
          toast.success(`${confirmAction.userName} activated`);
        }
        setConfirmAction(null);
      },
      title: "Activate User",
      message: `Are you sure you want to activate ${confirmAction?.userName}?`,
      confirmLabel: "Activate" }
    )
    ));

};