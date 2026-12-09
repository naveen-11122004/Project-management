import React, { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Mail, Hash, Clock, Calendar, Shield, FolderKanban,
  CheckCircle2, AlertCircle, Edit2, UserX, UserCheck, RefreshCw, ExternalLink,
  Building, ChevronRight
} from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { Avatar } from '../../components/common/Avatar';
import { UserStatusBadge } from '../../components/common/Badges';
import { EditUserModal } from './EditUserModal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { formatDate, formatDateTime } from '../../utils/dateUtils';
import { canManageUser } from '../../utils/roleUtils';
import { toast } from 'sonner';

export const UserDetailPage = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const {
    users, projects, tasks, teams,
    fetchUsers, fetchProjects, fetchTasks,
    deactivateUser, activateUser
  } = useAppStore();
  const { currentUser, token } = useAuthStore();

  const [editingUser, setEditingUser] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  useEffect(() => {
    if (fetchUsers) fetchUsers(token);
    if (fetchProjects) fetchProjects(token);
    if (fetchTasks) fetchTasks(token);
  }, [fetchUsers, fetchProjects, fetchTasks, token]);

  const user = useMemo(() => {
    return users.find((u) => u.id === userId);
  }, [users, userId]);

  const actorRole = currentUser?.role;
  const canEdit = user ? canManageUser(actorRole, user.role) : false;

  // Derive project involvements
  const involvements = useMemo(() => {
    if (!user || !projects || projects.length === 0) return [];
    const results = [];
    const seen = new Set();

    // 1. Direct Project Manager assignment
    projects
      .filter((p) => p.projectManagerId === user.id || p.assistantPmId === user.id)
      .forEach((p) => {
        results.push({
          project: p,
          role: 'Project Manager',
          isPm: true
        });
        seen.add(p.id);
      });

    // 2. Direct project memberships
    projects.forEach((p) => {
      if (!seen.has(p.id) && Array.isArray(p.memberships)) {
        const m = p.memberships.find((mem) => mem.userId === user.id || mem.user?.id === user.id);
        if (m) {
          const roleLabel = m.role === 'PROJECT_MANAGER' ? 'Project Manager' : (m.role || 'Member');
          results.push({
            project: p,
            role: roleLabel,
            isPm: m.role === 'PROJECT_MANAGER'
          });
          seen.add(p.id);
        }
      }
    });

    // 3. Team-linked projects
    if (user.teamId) {
      projects
        .filter((p) => !seen.has(p.id) && Array.isArray(p.teamIds) && p.teamIds.includes(user.teamId))
        .forEach((p) => {
          results.push({
            project: p,
            role: 'Member',
            isPm: false
          });
          seen.add(p.id);
        });
    }

    return results;
  }, [projects, user]);

  // Tasks assigned to this user
  const assignedTasks = useMemo(() => {
    if (!user || !tasks) return [];
    return tasks.filter((t) => t.assigneeId === user.id && !t.isDeleted);
  }, [tasks, user]);

  if (!user) {
    return (
      <div className="w-full py-16 px-4 text-center animate-fade-in">
        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-800">User Not Found</h2>
        <p className="text-sm text-slate-500 mt-1">The user with ID &quot;{userId}&quot; does not exist or has been removed.</p>
        <button
          onClick={() => navigate('/admin/users')}
          className="mt-6 inline-flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Users
        </button>
      </div>
    );
  }

  const team = teams?.find((t) => t.id === user.teamId);

  return (
    <div className="space-y-4 w-full pb-12 animate-fade-in font-sans">
      {/* Top Navigation & Breadcrumbs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <button
            onClick={() => navigate('/admin/users')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-teal-700 transition cursor-pointer mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to User Management
          </button>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Administration</span>
            <ChevronRight className="w-3 h-3" />
            <Link to="/admin/users" className="hover:text-slate-600 transition">Users</Link>
            <ChevronRight className="w-3 h-3" />
            <span className="text-slate-800 font-semibold">{user.name}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (fetchUsers) fetchUsers(token);
              if (fetchProjects) fetchProjects(token);
              if (fetchTasks) fetchTasks(token);
              toast.success('User details refreshed');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs text-xs font-semibold transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
            <span>Refresh</span>
          </button>

          {canEdit && (
            <>
              <button
                onClick={() => setEditingUser(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white shadow-2xs text-xs font-bold transition cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>

              {user.status === 'ACTIVE' ? (
                <button
                  onClick={() => setConfirmAction({ type: 'deactivate', user })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold transition cursor-pointer"
                >
                  <UserX className="w-3.5 h-3.5" />
                  <span>Deactivate</span>
                </button>
              ) : user.status === 'INACTIVE' ? (
                <button
                  onClick={() => setConfirmAction({ type: 'activate', user })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Activate</span>
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* Ultra-Compact Profile Bar */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs px-4 py-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar
              name={user.name}
              color={user.avatarColor}
              size="sm"
              className="w-9 h-9 text-sm font-bold shadow-2xs shrink-0 rounded-lg"
            />
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-slate-900 truncate">{user.name}</span>
                <UserStatusBadge status={user.status} />
                {user.role === 'ADMIN' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.2 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                    <Shield className="w-2.5 h-2.5 text-purple-600" /> Super Admin
                  </span>
                )}
                <code className="font-mono text-slate-700 font-bold bg-slate-100 px-1.5 py-0.2 rounded text-[10px] border border-slate-200/60">
                  {user.employeeId}
                </code>
                <span className="text-slate-300 hidden md:inline">•</span>
                <span className="text-xs text-slate-500 truncate hidden md:inline">{user.email}</span>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-400 flex-wrap">
                <span className="text-slate-500 truncate md:hidden">{user.email}</span>
                <span className="text-slate-300 md:hidden">•</span>
                <span>Joined {formatDate(user.createdAt)}</span>
                <span>•</span>
                <span>Last Active: {user.lastActiveAt ? formatDateTime(user.lastActiveAt) : 'Recent'}</span>
                <span>•</span>
                <span className="capitalize">{user.authProvider === 'MICROSOFT' ? 'Microsoft SSO' : user.authProvider === 'GOOGLE' ? 'Google SSO' : 'Password'}</span>
                {team && (
                  <>
                    <span>•</span>
                    <span>{team.name}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Compact Inline KPI Pills */}
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/70 text-xs">
              <span className="font-bold text-teal-700">{involvements.length}</span>
              <span className="text-[11px] text-slate-500 font-medium">Projects</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/70 text-xs">
              <span className="font-bold text-indigo-700">{assignedTasks.length}</span>
              <span className="text-[11px] text-slate-500 font-medium">Tasks</span>
            </div>
          </div>
        </div>
      </div>

      {/* Project Involvement & Positions Table (Full-Width) */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/40">
          <div className="flex items-center gap-2">
            <FolderKanban className="w-4 h-4 text-teal-600" />
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight">Project Involvement & Positions</h3>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200/70 font-bold">
              {involvements.length}
            </span>
          </div>
          <span className="text-[11px] text-slate-400 hidden sm:inline">Individual member positions configured across projects</span>
        </div>

        {involvements.length === 0 ? (
          <div className="p-12 text-center border-dashed text-slate-400 text-xs">
            Not currently involved in any projects.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-6">Project</th>
                  <th className="py-3 px-4">Key</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Role / Position</th>
                  <th className="py-3 px-4">Assigned Tasks</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {involvements.map(({ project, role, isPm }) => {
                  const projectTaskCount = assignedTasks.filter((t) => t.projectId === project.id).length;
                  return (
                    <tr key={project.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-6 font-bold text-slate-900">
                        {project.name}
                      </td>
                      <td className="py-3.5 px-4">
                        <code className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          {project.key}
                        </code>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 font-medium">
                        {project.category || 'Software Development'}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                          {project.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border shadow-2xs ${
                            isPm
                              ? 'bg-teal-50 text-teal-700 border-teal-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {isPm && <Shield className="w-3 h-3 text-teal-600" />}
                          {role}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 font-semibold">
                        {projectTaskCount} task(s)
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <button
                          onClick={() => navigate(`/admin/projects/${project.id}`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition cursor-pointer"
                        >
                          <span>Open Workspace</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <EditUserModal
          user={user}
          onClose={() => setEditingUser(false)}
        />
      )}

      {/* Confirm Action Dialog */}
      {confirmAction && (
        <ConfirmDialog
          isOpen={true}
          title={confirmAction.type === 'deactivate' ? 'Deactivate User' : 'Activate User'}
          message={`Are you sure you want to ${confirmAction.type} ${confirmAction.user.name}?`}
          confirmLabel={confirmAction.type === 'deactivate' ? 'Deactivate' : 'Activate'}
          isDestructive={confirmAction.type === 'deactivate'}
          onConfirm={async () => {
            if (confirmAction.type === 'deactivate') {
              await deactivateUser(confirmAction.user.id);
              toast.success(`User ${confirmAction.user.name} deactivated`);
            } else {
              await activateUser(confirmAction.user.id);
              toast.success(`User ${confirmAction.user.name} activated`);
            }
            setConfirmAction(null);
          }}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </div>
  );
};
