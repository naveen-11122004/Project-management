import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, ChevronDown, Check, X, UserX, Building } from 'lucide-react';
import { Avatar } from './Avatar';

/**
 * Searchable company-wide member dropdown.
 * Allows searching and selecting ANY member from the entire organization,
 * not just members in the current project or sprint.
 */
export const SearchableMemberSelect = ({
  currentAssigneeId,
  currentMemberId,
  companyUsers = [],
  teams = [],
  projectMemberIds = new Set(),
  onSelect,
  placeholder = 'Select member...',
  ariaLabel = 'Select member',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  // Close dropdown when clicking outside or pressing Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Auto-focus search input when opening
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    } else {
      setSearch('');
    }
  }, [isOpen]);

  // Team ID to Name mapping
  const teamMap = useMemo(() => {
    const map = new Map();
    teams.forEach((t) => map.set(t.id, t.name));
    return map;
  }, [teams]);

  // Currently assigned user
  const assignedUser = useMemo(() => {
    return companyUsers.find((u) => u.id === currentAssigneeId);
  }, [companyUsers, currentAssigneeId]);

  // Filtered company members based on search query
  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return companyUsers;

    return companyUsers.filter((u) => {
      const name = (u.name || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      const role = (u.role || u.jobTitle || '').toLowerCase();
      const team = (teamMap.get(u.teamId) || '').toLowerCase();
      return name.includes(q) || email.includes(q) || role.includes(q) || team.includes(q);
    });
  }, [companyUsers, search, teamMap]);

  const handlePick = (userId) => {
    onSelect(userId);
    setIsOpen(false);
  };

  const displayText = assignedUser
    ? `${assignedUser.name}${assignedUser.id === currentMemberId ? ' (Current)' : ''}`
    : placeholder;

  return (
    <div className={`relative inline-block ${className}`} ref={dropdownRef}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center justify-between gap-2 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-lg shadow-2xs transition-all cursor-pointer outline-none focus:ring-2 focus:ring-teal-500/20 max-w-[220px]"
      >
        <div className="flex items-center gap-1.5 min-w-0 truncate">
          {assignedUser ? (
            <Avatar
              name={assignedUser.name}
              color={assignedUser.avatarColor || '#0d9488'}
              size="xs"
              imageUrl={assignedUser.avatarUrl}
              className="w-4 h-4 text-[9px] shrink-0"
            />
          ) : (
            <span className="w-4 h-4 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-[9px] text-slate-400 font-bold">
              ?
            </span>
          )}
          <span className="truncate">{displayText}</span>
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
            isOpen ? 'rotate-180 text-teal-600' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1.5 w-72 bg-white rounded-xl border border-slate-200 shadow-xl z-50 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100">
          {/* Search Header */}
          <div className="p-2 border-b border-slate-100 bg-slate-50/70">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search company members..."
                aria-label="Search company members"
                className="w-full pl-8 pr-7 py-1 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 text-slate-800 placeholder:text-slate-400"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-50 p-1">
            {/* Unassign button */}
            <button
              type="button"
              onClick={() => handlePick('')}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                !currentAssigneeId ? 'bg-slate-100 text-slate-900 font-bold' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                <UserX className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="font-semibold text-slate-700">Unassign</span>
                <span className="block text-[10px] text-slate-400">Leave task unassigned</span>
              </div>
              {!currentAssigneeId && <Check className="w-4 h-4 text-slate-600 shrink-0 font-bold" />}
            </button>

            {/* Company Users List */}
            {filteredUsers.length === 0 ? (
              <div className="py-6 px-3 text-center text-xs text-slate-400 italic">
                No company members found matching "{search}"
              </div>
            ) : (
              filteredUsers.map((u) => {
                const isSelected = u.id === currentAssigneeId;
                const isCurrentMember = u.id === currentMemberId;
                const isProjectMember = projectMemberIds.has(u.id);
                const teamName = teamMap.get(u.teamId);

                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handlePick(u.id)}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer group ${
                      isSelected ? 'bg-teal-50/80 text-teal-900 font-bold' : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <Avatar
                      name={u.name}
                      color={u.avatarColor || '#0d9488'}
                      size="xs"
                      imageUrl={u.avatarUrl}
                      className="w-6 h-6 text-[10px] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-semibold">{u.name}</span>
                        {isCurrentMember && (
                          <span className="text-[9px] font-bold px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded-md shrink-0">
                            Current
                          </span>
                        )}
                        {isProjectMember && !isCurrentMember && (
                          <span className="text-[9px] font-medium px-1 py-0.2 bg-slate-100 text-slate-600 rounded shrink-0">
                            Project
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate flex items-center gap-1 mt-0.5">
                        <span>{u.jobTitle || u.role || 'Member'}</span>
                        {teamName && (
                          <>
                            <span>·</span>
                            <span>{teamName}</span>
                          </>
                        )}
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-teal-600 shrink-0 font-bold" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
