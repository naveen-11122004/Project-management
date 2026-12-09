import React, { useState, useEffect } from 'react';
import { X, UserPlus, Users, Trash2, Shield, Check, Plus, FolderKanban } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../store/appStore';
import { Avatar } from '../../components/common/Avatar';

const PROJECT_ROLES = [
  { value: 'MEMBER', label: 'Team Member' },
  { value: 'PROJECT_MANAGER', label: 'Project Manager' },
  { value: 'DEVELOPER', label: 'Developer' },
  { value: 'DESIGNER', label: 'UI/UX Designer' },
  { value: 'QA', label: 'QA / Tester' },
  { value: 'ARCHITECT', label: 'Architect' },
];

export const ManageProjectMembersModal = ({ isOpen, onClose, project }) => {
  const { users, teams, fetchTeams, addProjectMember, removeProjectMember, updateProject } = useAppStore();

  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRole, setSelectedRole] = useState('MEMBER');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (fetchTeams && (!teams || teams.length === 0)) {
      fetchTeams();
    }
  }, [fetchTeams, teams]);

  if (!isOpen || !project) return null;

  const currentMemberships = Array.isArray(project.memberships) ? project.memberships : [];
  const assignedUserIds = new Set(currentMemberships.map((m) => m.userId));

  // Users not yet assigned as individual members and not the primary PM
  const availableUsers = users.filter(
    (u) => u.id !== project.projectManagerId && !assignedUserIds.has(u.id) && u.status !== 'INACTIVE'
  );

  const pmUser = users.find((u) => u.id === project.projectManagerId);

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!selectedUserId) {
      toast.error('Please select a member to assign');
      return;
    }
    const targetUser = users.find((u) => u.id === selectedUserId);
    setIsSubmitting(true);
    try {
      if (addProjectMember) {
        await addProjectMember(project.id, selectedUserId, selectedRole);
      }
      toast.success(`${targetUser?.name || 'Member'} successfully assigned to ${project.name}`);
      setSelectedUserId('');
      setSelectedRole('MEMBER');
    } catch (err) {
      toast.error(err?.message || 'Failed to assign member');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveMember = async (userId) => {
    const targetUser = users.find((u) => u.id === userId);
    try {
      if (removeProjectMember) {
        await removeProjectMember(project.id, userId);
      }
      toast.success(`${targetUser?.name || 'Member'} removed from project`);
    } catch (err) {
      toast.error(err?.message || 'Failed to remove member');
    }
  };

  const handleToggleTeam = async (teamId) => {
    const currentTeamIds = Array.isArray(project.teamIds) ? [...project.teamIds] : [];
    const exists = currentTeamIds.includes(teamId);
    const updatedTeamIds = exists
      ? currentTeamIds.filter((id) => id !== teamId)
      : [...currentTeamIds, teamId];

    try {
      if (updateProject) {
        await updateProject(project.id, { teamIds: updatedTeamIds });
      }
      toast.success(exists ? 'Team unlinked from project' : 'Team linked to project');
    } catch (err) {
      toast.error('Failed to update linked teams');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Assign & Manage Project Members</h2>
              <p className="text-xs text-slate-500">
                Project: <span className="font-semibold text-slate-700">{project.name}</span>
                {project.key && <span className="ml-1.5 px-1.5 py-0.2 rounded text-[10px] font-mono bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">{project.key}</span>}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Section 1: Add New Member Form */}
          <div className="p-4 rounded-xl bg-teal-50/40 border border-teal-100">
            <h3 className="text-xs font-bold text-teal-900 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-teal-600" />
              Assign New Member to Project
            </h3>
            <form onSubmit={handleAddMember} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Select Team Member
                  </label>
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-300 py-2 px-3 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                  >
                    <option value="">-- Choose member ({availableUsers.length} available) --</option>
                    {availableUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.jobTitle || u.role} - {u.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Project Role
                  </label>
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-300 py-2 px-3 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
                  >
                    {PROJECT_ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={!selectedUserId || isSubmitting}
                  className="btn-primary btn-sm flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Assign to Project</span>
                </button>
              </div>
            </form>
          </div>

          {/* Section 2: Current Assigned Members */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Assigned Team Members ({currentMemberships.length + (pmUser ? 1 : 0)})
              </h3>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {/* Project Manager Card */}
              {pmUser && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={pmUser.name} color={pmUser.avatarColor} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">{pmUser.name}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          Project Manager
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">{pmUser.email}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-medium text-slate-400">Primary PM</span>
                </div>
              )}

              {/* Individual Memberships */}
              {currentMemberships.map((membership) => {
                const memberUser = users.find((u) => u.id === membership.userId);
                const roleDef = PROJECT_ROLES.find((r) => r.value === membership.role) || {
                  label: membership.role || 'Member',
                };
                return (
                  <div
                    key={membership.id || membership.userId}
                    className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition-colors shadow-2xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={memberUser?.name || 'User'}
                        color={memberUser?.avatarColor || '#0284c7'}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {memberUser?.name || 'Unknown User'}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-teal-50 text-teal-700 border border-teal-200">
                            {roleDef.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          {memberUser?.email || memberUser?.jobTitle || 'Assigned Member'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveMember(membership.userId)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      title="Remove member from project"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}

              {currentMemberships.length === 0 && (
                <div className="p-4 text-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400 bg-slate-50/50">
                  No individual members assigned yet. Use the dropdown above to assign members (e.g. Sethu).
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Linked Teams */}
          <div>
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <FolderKanban className="w-4 h-4 text-slate-500" />
              Link Functional Teams (Optional)
            </h3>
            <p className="text-xs text-slate-500 mb-2.5">
              Linking a team gives all its members access to this project.
            </p>
            {teams && teams.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {teams.map((t) => {
                  const isLinked = Array.isArray(project.teamIds) && project.teamIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleToggleTeam(t.id)}
                      className={`flex items-center justify-between p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isLinked
                          ? 'bg-teal-50/70 border-teal-300 text-teal-900 shadow-2xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-3.5 h-3.5 rounded-full flex-shrink-0 shadow-2xs"
                          style={{ backgroundColor: t.color || '#2563eb' }}
                        />
                        <div className="min-w-0">
                          <span className="text-xs font-semibold block truncate">{t.name}</span>
                          <span className="text-[10px] text-slate-400">
                            {(t.memberIds || []).length} members
                          </span>
                        </div>
                      </div>
                      {isLinked && (
                        <div className="flex items-center gap-1 text-[10px] font-bold text-teal-700 bg-teal-100/70 px-1.5 py-0.5 rounded flex-shrink-0 ml-1">
                          <Check className="w-3 h-3 text-teal-700" />
                          <span>Linked</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 text-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400 bg-slate-50/50">
                Loading available functional teams...
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary btn-sm px-4 py-2 text-xs font-semibold rounded-lg text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer shadow-2xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
