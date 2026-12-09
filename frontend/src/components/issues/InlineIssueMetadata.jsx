import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Search, X, Check, UserX, Calendar, AlertCircle, ChevronDown, 
  Layers, Plus, ExternalLink, Unlink, Pencil, Target, Milestone, Zap
} from 'lucide-react';
import { Avatar } from '../common/Avatar';
import { formatDate, isOverdue } from '../../utils/dateUtils';
import { resolveIssuePi, formatIssuePiLabel } from '../../utils/programIncrement';

/**
 * Priority config with badges and descriptions
 */
export const PRIORITY_OPTIONS = [
  { 
    value: 'CRITICAL', 
    label: 'Critical', 
    description: 'Immediate blocker / urgent', 
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100',
    dotClass: 'bg-rose-500'
  },
  { 
    value: 'HIGH', 
    label: 'High', 
    description: 'Important feature or fix', 
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100',
    dotClass: 'bg-orange-500'
  },
  { 
    value: 'MEDIUM', 
    label: 'Medium', 
    description: 'Standard normal priority', 
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100',
    dotClass: 'bg-amber-500'
  },
  { 
    value: 'LOW', 
    label: 'Low', 
    description: 'Minor / nice to have', 
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200',
    dotClass: 'bg-slate-400'
  },
];

/**
 * Searchable company-wide Assignee picker
 */
export const InlineAssigneePicker = ({ 
  assigneeId, 
  users = [], 
  onSelect,
  disabled = false,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const popoverRef = useRef(null);
  const inputRef = useRef(null);

  const currentAssignee = useMemo(() => {
    return users.find((u) => u.id === assigneeId);
  }, [users, assigneeId]);

  // Click outside and escape handler
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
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

  // Auto focus input on open
  useEffect(() => {
    if (isOpen) {
      setSearch('');
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Filter across company members (excluding system administrators)
  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const candidateUsers = users.filter((u) => {
      const isSystemAdmin =
        u.role === 'ADMIN' ||
        u.role?.toUpperCase() === 'ADMIN' ||
        (u.name || '').trim().toLowerCase() === 'administrator' ||
        (u.name || '').trim().toLowerCase() === 'admin' ||
        (u.email || '').toLowerCase().startsWith('admin@');
      return !isSystemAdmin;
    });
    if (!q) return candidateUsers;
    return candidateUsers.filter((u) => {
      const name = (u.name || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      const role = (u.role || u.jobTitle || '').toLowerCase();
      const empId = (u.employeeId || '').toLowerCase();
      return name.includes(q) || email.includes(q) || role.includes(q) || empId.includes(q);
    });
  }, [users, search]);

  const handleSelectUser = (userId) => {
    onSelect(userId);
    setIsOpen(false);
  };

  return (
    <div className={`relative inline-block ${className}`} ref={popoverRef}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        onDoubleClick={() => setIsOpen(true)}
        className="group inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-slate-800 hover:bg-slate-100 hover:border-slate-300 border border-transparent transition-all cursor-pointer select-none font-semibold text-[11px] outline-none focus:ring-2 focus:ring-teal-500/20"
        title="Click or double-click to change assignee (searches company members)"
      >
        {currentAssignee ? (
          <div className="flex items-center gap-1 font-semibold text-slate-800 text-[11px]">
            <Avatar 
              name={currentAssignee.name} 
              color={currentAssignee.avatarColor || '#0052cc'} 
              size="xs" 
              imageUrl={currentAssignee.avatarUrl}
            />
            <span className="truncate max-w-[110px] sm:max-w-[150px]">{currentAssignee.name}</span>
          </div>
        ) : (
          <span className="text-slate-400 italic font-normal text-[11px]">Unassigned</span>
        )}
        <ChevronDown className={`w-2.5 h-2.5 text-slate-400 group-hover:text-slate-600 transition-transform ${isOpen ? 'rotate-180 text-teal-600' : ''}`} />
      </button>

      {/* Floating Dropdown / Popover */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-76 bg-white rounded-xl border border-slate-200 shadow-2xl z-50 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100">
          {/* Search Header */}
          <div className="p-2.5 border-b border-slate-100 bg-slate-50/80">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search company members..."
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 text-slate-800 placeholder:text-slate-400"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    inputRef.current?.focus();
                  }}
                  title="Clear / Erase text"
                  className="absolute right-2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer rounded-full hover:bg-slate-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="text-[10px] text-slate-400 mt-1 px-0.5 flex justify-between items-center">
              <span>Overall company members ({filteredUsers.length})</span>
              {search && (
                <span className="text-teal-600 font-medium">Filtering by "{search}"</span>
              )}
            </div>
          </div>

          {/* Members list */}
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-50 p-1">
            {/* Unassign button */}
            <button
              type="button"
              onClick={() => handleSelectUser(null)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                !assigneeId ? 'bg-slate-100 text-slate-900 font-bold' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center shrink-0 border border-slate-200">
                <UserX className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="font-semibold text-slate-700">Unassigned</span>
                <span className="block text-[10px] text-slate-400">Leave task unassigned</span>
              </div>
              {!assigneeId && <Check className="w-4 h-4 text-teal-600 shrink-0 font-bold" />}
            </button>

            {/* Filtered company members */}
            {filteredUsers.length === 0 ? (
              <div className="py-6 px-4 text-center text-xs text-slate-400 italic">
                No company members found matching "{search}"
              </div>
            ) : (
              filteredUsers.map((u) => {
                const isSelected = u.id === assigneeId;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleSelectUser(u.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer group ${
                      isSelected ? 'bg-teal-50/80 text-teal-900 font-bold' : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <Avatar
                      name={u.name}
                      color={u.avatarColor || '#0052cc'}
                      size="xs"
                      imageUrl={u.avatarUrl}
                      className="w-6 h-6 text-[10px] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-semibold text-slate-800">{u.name}</span>
                        {u.role && (
                          <span className="text-[9px] font-medium px-1.5 py-0.2 bg-slate-100 text-slate-600 rounded shrink-0">
                            {u.role}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        {u.email}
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

/**
 * Interactive Due Date Picker
 */
export const InlineDueDatePicker = ({
  dueDate,
  status,
  onSelect,
  disabled = false,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef(null);

  const isItemOverdue = dueDate && isOverdue(dueDate) && status !== 'DONE';

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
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

  const handleDateChange = (val) => {
    if (!val) {
      onSelect(null);
    } else {
      // Create ISO timestamp matching chosen date at noon
      const d = new Date(val + 'T12:00:00');
      onSelect(d.toISOString());
    }
    setIsOpen(false);
  };

  const setDaysFromNow = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(12, 0, 0, 0);
    onSelect(d.toISOString());
    setIsOpen(false);
  };

  const dateValue = dueDate ? dueDate.split('T')[0] : '';

  return (
    <div className={`relative inline-block ${className}`} ref={popoverRef}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`group inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-bold text-xs transition-all cursor-pointer border shadow-2xs outline-none focus:ring-2 focus:ring-teal-500/20 ${
          dueDate
            ? isItemOverdue
              ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
            : 'bg-slate-50 text-slate-400 border-dashed border-slate-300 hover:bg-slate-100'
        }`}
        title="Click to edit due date"
      >
        <Calendar className="w-3 h-3 text-slate-400 group-hover:text-slate-600" />
        <span>
          {dueDate ? (
            <>
              {isItemOverdue ? 'Overdue · ' : ''}
              {formatDate(dueDate)}
            </>
          ) : (
            'None'
          )}
        </span>
        <ChevronDown className={`w-3 h-3 text-slate-400 group-hover:text-slate-600 transition-transform ${isOpen ? 'rotate-180 text-teal-600' : ''}`} />
      </button>

      {/* Popover */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-68 bg-white rounded-xl border border-slate-200 shadow-2xl z-50 p-3 flex flex-col gap-2.5 animate-in fade-in zoom-in-95 duration-100">
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <span className="text-[11px] font-bold text-slate-700 tracking-wider flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-teal-600" />
              Set Due Date
            </span>
            {dueDate && (
              <button
                type="button"
                onClick={() => handleDateChange('')}
                className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div>
            <label className="block text-[10px] text-slate-400 font-medium mb-1">Pick date</label>
            <input
              type="date"
              value={dateValue}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-teal-500 focus:bg-white text-slate-800 cursor-pointer font-medium"
            />
          </div>

          {/* Quick presets */}
          <div>
            <span className="block text-[10px] text-slate-400 font-medium mb-1">Quick presets</span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setDaysFromNow(0)}
                className="px-2 py-1 text-[11px] font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-md transition text-center cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setDaysFromNow(1)}
                className="px-2 py-1 text-[11px] font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-md transition text-center cursor-pointer"
              >
                Tomorrow
              </button>
              <button
                type="button"
                onClick={() => setDaysFromNow(7)}
                className="px-2 py-1 text-[11px] font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-md transition text-center cursor-pointer"
              >
                In 1 Week
              </button>
              <button
                type="button"
                onClick={() => setDaysFromNow(14)}
                className="px-2 py-1 text-[11px] font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-md transition text-center cursor-pointer"
              >
                In 2 Weeks
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Interactive Priority Dropdown
 */
export const InlinePriorityPicker = ({
  priority = 'MEDIUM',
  onSelect,
  disabled = false,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef(null);

  const currentOption = PRIORITY_OPTIONS.find((p) => p.value === priority) || PRIORITY_OPTIONS[2];

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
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

  const handleSelectPriority = (val) => {
    onSelect(val);
    setIsOpen(false);
  };

  return (
    <div className={`relative inline-block ${className}`} ref={popoverRef}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        onDoubleClick={() => setIsOpen(true)}
        className={`group inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold text-[11px] transition-all cursor-pointer border shadow-2xs outline-none focus:ring-2 focus:ring-teal-500/20 ${currentOption.badgeClass}`}
        title="Click or double-click to change priority"
      >
        <AlertCircle className="w-2.5 h-2.5" />
        <span>{currentOption?.label || (priority ? priority.charAt(0).toUpperCase() + priority.slice(1).toLowerCase() : 'Medium')}</span>
        <ChevronDown className={`w-2.5 h-2.5 opacity-60 group-hover:opacity-100 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Popover */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-60 bg-white rounded-xl border border-slate-200 shadow-2xl z-50 p-1.5 flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-2.5 py-1.5 text-[10px] font-bold text-slate-400 tracking-wider border-b border-slate-100 mb-1">
            Change Priority
          </div>

          {PRIORITY_OPTIONS.map((opt) => {
            const isSelected = opt.value === priority;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleSelectPriority(opt.value)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer group ${
                  isSelected ? 'bg-slate-100 font-bold' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border ${opt.badgeClass}`}>
                    <AlertCircle className="w-3 h-3" />
                    {opt.label}
                  </span>
                  <span className="text-[10px] text-slate-400 group-hover:text-slate-600 truncate">
                    {opt.description}
                  </span>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 text-teal-600 shrink-0 font-bold" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

/**
 * Interactive Epic / Parent Picker
 */
export const InlineEpicPicker = ({
  task,
  tasks = [],
  onSelect,
  onNavigate,
  disabled = false,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef(null);

  const parentTask = useMemo(() => {
    return task && task.parentId ? tasks.find((t) => t.id === task.parentId) : undefined;
  }, [task, tasks]);

  const availableEpics = useMemo(() => {
    if (!task) return [];
    return tasks.filter(
      (t) =>
        t.projectId === task.projectId &&
        (t.type === 'EPIC' || t.type === 'INITIATIVE') &&
        t.id !== task.id
    );
  }, [task, tasks]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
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

  const handleSelectEpic = (epicId) => {
    onSelect(epicId);
    setIsOpen(false);
  };

  return (
    <div className={`relative inline-flex items-center gap-1 ${className}`} ref={popoverRef}>
      {parentTask ? (
        <div className="inline-flex items-center rounded bg-purple-50 border border-purple-200/80 overflow-hidden shadow-2xs">
          <button
            type="button"
            onClick={() => onNavigate && onNavigate(parentTask.id)}
            onDoubleClick={(e) => {
              e.preventDefault();
              setIsOpen(true);
            }}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] text-purple-700 hover:bg-purple-100 transition font-bold cursor-pointer truncate max-w-[130px] sm:max-w-[170px]"
            title={`View Epic: ${parentTask.title} (Double-click to change)`}
          >
            <span className="truncate">{parentTask.title}</span>
          </button>
          {!disabled && (
            <button
              type="button"
              onClick={() => setIsOpen((prev) => !prev)}
              onDoubleClick={() => setIsOpen(true)}
              className="p-0.5 text-purple-600 hover:bg-purple-200/70 border-l border-purple-200/80 transition cursor-pointer"
              title="Change or unlink Epic"
            >
              <ChevronDown className={`w-2.5 h-2.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => setIsOpen((prev) => !prev)}
          onDoubleClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] text-slate-400 hover:text-slate-600 hover:bg-slate-100 border border-dashed border-slate-300 transition cursor-pointer font-medium"
          title="Link to an Epic"
        >
          <Plus className="w-3 h-3" />
          <span>Link Epic</span>
        </button>
      )}

      {/* Popover */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-72 bg-white rounded-xl border border-slate-200 shadow-2xl z-50 p-1.5 flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-2.5 py-1.5 text-[10px] font-bold text-slate-400 tracking-wider border-b border-slate-100 mb-1 flex items-center justify-between">
            <span>Select Epic</span>
            {parentTask && (
              <button
                type="button"
                onClick={() => handleSelectEpic(null)}
                className="text-[10px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer flex items-center gap-1"
              >
                <Unlink className="w-3 h-3" />
                Unlink
              </button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-slate-50">
            {availableEpics.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400 italic">
                No epics available in this project
              </div>
            ) : (
              availableEpics.map((epic) => {
                const isSelected = epic.id === task.parentId;
                return (
                  <button
                    key={epic.id}
                    type="button"
                    onClick={() => handleSelectEpic(epic.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer group ${
                      isSelected ? 'bg-purple-50 text-purple-900 font-bold' : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold truncate">{epic.title}</div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <span className="text-[9px] font-bold px-1 py-0.2 bg-purple-100 text-purple-700 rounded">
                          {epic.type === 'EPIC' ? 'Epic' : epic.type === 'INITIATIVE' ? 'Initiative' : (epic.type || 'Epic')}
                        </span>
                        <span>{epic.status === 'DONE' ? 'Done' : epic.status === 'IN_PROGRESS' ? 'In Progress' : epic.status === 'TODO' ? 'To Do' : (epic.status || '')}</span>
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-purple-600 shrink-0 font-bold" />}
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

export const WORK_ITEM_TYPES = [
  { value: 'TASK', label: 'Task', dotClass: 'bg-[#0052cc]', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'BUG', label: 'Bug', dotClass: 'bg-red-500', badgeClass: 'bg-red-50 text-red-700 border-red-200' },
  { value: 'STORY', label: 'Story', dotClass: 'bg-emerald-500', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'EPIC', label: 'Epic', dotClass: 'bg-purple-600', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'SUB-TASK', label: 'Sub-Task', dotClass: 'bg-cyan-500', badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  { value: 'FEATURE', label: 'Feature', dotClass: 'bg-teal-600', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' }
];

/**
 * Interactive Type Picker dropdown (TASK, BUG, STORY, EPIC, SUB-TASK, FEATURE)
 */
export const InlineTypePicker = ({
  type = 'TASK',
  disabled = false,
  onSelect,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const currentType = WORK_ITEM_TYPES.find((t) => t.value === type) || {
    value: type,
    label: type ? type.charAt(0).toUpperCase() + type.slice(1).toLowerCase() : 'Task',
    dotClass: 'bg-[#0052cc]',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200'
  };

  return (
    <div className={`relative inline-block ${className}`} ref={popoverRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        onDoubleClick={() => setIsOpen(true)}
        className="group inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 font-bold text-[11px] tracking-wide flex-shrink-0 transition-all cursor-pointer border border-slate-200/60 hover:border-slate-300 select-none outline-none focus:ring-2 focus:ring-teal-500/20"
        title="Click or double-click to change type"
      >
        <span className={`w-1.5 h-1.5 rounded-full ${currentType.dotClass}`} />
        <span>{currentType?.label || (type ? type.charAt(0).toUpperCase() + type.slice(1).toLowerCase() : 'Task')}</span>
        <ChevronDown className={`w-2.5 h-2.5 text-slate-400 group-hover:text-slate-600 transition-transform ${isOpen ? 'rotate-180 text-teal-600' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-48 bg-white rounded-xl border border-slate-200 shadow-2xl z-50 p-1.5 flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 tracking-wider border-b border-slate-100 mb-0.5">
            Select Type
          </div>
          {WORK_ITEM_TYPES.map((t) => {
            const isSelected = t.value === type;
            return (
              <button
                key={t.value}
                type="button"
                onClick={() => {
                  onSelect(t.value);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                  isSelected ? 'bg-teal-50 text-teal-900 font-bold' : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${t.dotClass}`} />
                  <span className="font-semibold text-xs tracking-wide">{t.label}</span>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 text-teal-600 font-bold" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

/**
 * Interactive Modules Picker
 */
export const InlineModulesPicker = ({
  modules = [],
  disabled = false,
  onSelect,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const popoverRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setInputValue('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const handleAddModule = (nameToAdd) => {
    const val = (nameToAdd || inputValue).trim();
    if (!val) return;
    if (modules.includes(val)) {
      setInputValue('');
      return;
    }
    const updated = [...modules, val];
    onSelect(updated);
    setInputValue('');
  };

  const handleRemoveModule = (modToRemove, e) => {
    if (e) e.stopPropagation();
    const updated = modules.filter((m) => m !== modToRemove);
    onSelect(updated);
  };

  const suggestions = ['Checkout', 'Cart', 'Payment', 'Analytics', 'API', 'Frontend', 'Backend', 'UI/UX', 'Auth']
    .filter((s) => !modules.includes(s));

  return (
    <div className={`relative inline-block ${className}`} ref={popoverRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        onDoubleClick={() => setIsOpen(true)}
        className="group inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-slate-800 hover:bg-slate-100 hover:border-slate-300 border border-transparent transition-all cursor-pointer font-medium select-none outline-none focus:ring-2 focus:ring-teal-500/20"
        title="Click or double-click to edit modules"
      >
        {modules && modules.length > 0 ? (
          <div className="flex items-center gap-1 flex-wrap">
            {modules.map((c) => (
              <span
                key={c}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10.5px] font-medium bg-slate-100 text-slate-700 border border-slate-200 group-hover:border-slate-300"
              >
                {c}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-slate-400 italic text-[11px] hover:text-slate-600">—</span>
        )}
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-72 bg-white rounded-xl border border-slate-200 shadow-2xl z-50 p-3 flex flex-col gap-2.5 animate-in fade-in zoom-in-95 duration-100">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <span className="text-xs font-bold text-slate-700">Edit Modules</span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-slate-600 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Current module chips with remove */}
          {modules.length > 0 && (
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {modules.map((m) => (
                <span
                  key={m}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200"
                >
                  {m}
                  <button
                    type="button"
                    onClick={(e) => handleRemoveModule(m, e)}
                    className="hover:text-red-600 hover:bg-slate-200 rounded p-0.5 cursor-pointer"
                    title="Remove module"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Input to add */}
          <div className="flex items-center gap-1.5">
            <input
              ref={inputRef}
              type="text"
              placeholder="Add module..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddModule();
                }
              }}
              className="flex-1 px-2.5 py-1 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
            />
            <button
              type="button"
              onClick={() => handleAddModule()}
              className="px-2.5 py-1 text-xs font-semibold bg-teal-600 text-white rounded-lg hover:bg-teal-700 cursor-pointer shadow-2xs"
            >
              Add
            </button>
          </div>

          {/* Suggestions */}
          {suggestions.length > 0 && (
            <div>
              <div className="text-[10px] font-semibold text-slate-400 tracking-wider mb-1">Suggestions:</div>
              <div className="flex flex-wrap gap-1">
                {suggestions.slice(0, 5).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleAddModule(s)}
                    className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-50 text-slate-600 hover:bg-teal-50 hover:text-teal-700 border border-slate-200 cursor-pointer"
                  >
                    + {s}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Interactive Tags Picker
 */
export const InlineTagsPicker = ({
  tags = [],
  disabled = false,
  onSelect,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const popoverRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setInputValue('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const handleAddTag = (nameToAdd) => {
    let val = (nameToAdd || inputValue).trim();
    if (!val) return;
    if (val.startsWith('#')) val = val.substring(1).trim();
    if (!val) return;
    if (tags.includes(val)) {
      setInputValue('');
      return;
    }
    const updated = [...tags, val];
    onSelect(updated);
    setInputValue('');
  };

  const handleRemoveTag = (tagToRemove, e) => {
    if (e) e.stopPropagation();
    const updated = tags.filter((t) => t !== tagToRemove);
    onSelect(updated);
  };

  const suggestions = ['analytics', 'checkout', 'cart', 'frontend', 'backend', 'performance', 'ux', 'bug', 'urgent']
    .filter((s) => !tags.includes(s));

  return (
    <div className={`relative inline-block ${className}`} ref={popoverRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        onDoubleClick={() => setIsOpen(true)}
        className="group inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-slate-800 hover:bg-slate-100 hover:border-slate-300 border border-transparent transition-all cursor-pointer font-medium select-none outline-none focus:ring-2 focus:ring-teal-500/20"
        title="Click or double-click to edit tags"
      >
        {tags && tags.length > 0 ? (
          <div className="flex items-center gap-1 flex-wrap">
            {tags.map((t) => (
              <span
                key={t}
                className="inline-flex items-center px-1.5 py-0.2 rounded text-[10.5px] font-semibold bg-blue-50 text-[#0052cc] border border-blue-200/60 group-hover:border-blue-300"
              >
                #{t}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-slate-400 italic text-[11px] hover:text-slate-600">—</span>
        )}
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-72 bg-white rounded-xl border border-slate-200 shadow-2xl z-50 p-3 flex flex-col gap-2.5 animate-in fade-in zoom-in-95 duration-100">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <span className="text-xs font-bold text-slate-700">Edit Tags</span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-slate-600 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Current tag chips with remove */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-blue-50 text-[#0052cc] border border-blue-200/60"
                >
                  #{t}
                  <button
                    type="button"
                    onClick={(e) => handleRemoveTag(t, e)}
                    className="hover:text-red-600 hover:bg-blue-100 rounded p-0.5 cursor-pointer"
                    title="Remove tag"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Input to add */}
          <div className="flex items-center gap-1.5">
            <input
              ref={inputRef}
              type="text"
              placeholder="Add tag (e.g. analytics)..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              className="flex-1 px-2.5 py-1 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
            />
            <button
              type="button"
              onClick={() => handleAddTag()}
              className="px-2.5 py-1 text-xs font-semibold bg-teal-600 text-white rounded-lg hover:bg-teal-700 cursor-pointer shadow-2xs"
            >
              Add
            </button>
          </div>

          {/* Suggestions */}
          {suggestions.length > 0 && (
            <div>
              <div className="text-[10px] font-semibold text-slate-400 tracking-wider mb-1">Suggestions:</div>
              <div className="flex flex-wrap gap-1">
                {suggestions.slice(0, 5).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleAddTag(s)}
                    className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-[#0052cc] border border-slate-200 cursor-pointer"
                  >
                    + #{s}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Interactive PI (Program Increment) Picker
 */
export const InlinePiPicker = ({
  piId,
  sprintId,
  sprints = [],
  pis = [],
  projectId,
  disabled = false,
  onSelect,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const activeSprint = useMemo(() => {
    if (!sprintId || !sprints || sprints.length === 0) return null;
    return sprints.find((s) => s.id === sprintId) || null;
  }, [sprintId, sprints]);

  const effectivePiId = piId || activeSprint?.piId || null;

  const projectPis = useMemo(() => {
    if (!pis || pis.length === 0) return [];
    const filtered = projectId ? pis.filter((p) => p.projectId === projectId) : pis;
    return [...filtered].sort((a, b) => (a.number || 0) - (b.number || 0));
  }, [pis, projectId]);

  const currentPi = useMemo(
    () => resolveIssuePi({ piId, sprintId, projectId }, sprints, pis),
    [piId, sprintId, projectId, sprints, pis]
  );

  const piLabel = formatIssuePiLabel({ piId, sprintId, projectId }, sprints, pis, 'None');

  if (disabled) {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold shadow-2xs border ${currentPi ? 'bg-indigo-50/90 text-indigo-700 border-indigo-200/80' : 'bg-slate-50 text-slate-500 border-slate-200'} ${className}`}>
        <Target className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
        <span className={currentPi ? 'font-bold text-indigo-900' : 'text-slate-600 font-medium'}>{piLabel}</span>
      </span>
    );
  }

  return (
    <div className={`relative inline-block ${className}`} ref={popoverRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer shadow-2xs border ${
          currentPi
            ? 'bg-indigo-50/90 text-indigo-700 hover:bg-indigo-100 border-indigo-200/80 font-semibold'
            : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-800 border-slate-200/80'
        }`}
        title="Click to assign Program Increment (PI)"
      >
        <Target className="w-3 h-3 text-indigo-600 shrink-0" />
        <span className={currentPi ? 'font-bold text-indigo-900' : 'text-slate-600 font-medium'}>
          {piLabel}
        </span>
        <ChevronDown className="w-2.5 h-2.5 text-slate-400 opacity-70 shrink-0 ml-0.5" />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-52 bg-white rounded-xl border border-slate-200 shadow-xl z-50 p-2 flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-100">
          <div className="flex items-center justify-between px-1.5 py-1 border-b border-slate-100">
            <span className="text-xs font-bold text-slate-700">Select PI</span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onSelect(null);
              setIsOpen(false);
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
              !piId ? 'bg-indigo-50 text-indigo-900 font-bold' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <span>None (Unassigned)</span>
            {!piId && <Check className="w-3.5 h-3.5 text-indigo-600 font-bold" />}
          </button>

          <div className="max-h-48 overflow-y-auto space-y-0.5 pt-0.5">
            {projectPis.length > 0 ? (
              projectPis.map((p) => {
                const isSelected = p.id === piId || String(p.number) === String(piId) || p.name === piId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelect(p.id);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-indigo-50 text-indigo-900 font-bold' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-semibold">{p.name}</div>
                      {p.number && <span className="text-[10px] text-slate-400">Cycle {p.number}</span>}
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 font-bold" />}
                  </button>
                );
              })
            ) : (
              [1, 2, 3, 4].map((num) => {
                const name = `PI ${num}`;
                const isSelected = String(piId) === String(num) || piId === name;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      onSelect(`pi-00${num}`);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-indigo-50 text-indigo-900 font-bold' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-semibold">{name}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 font-bold" />}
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

/**
 * Interactive Sprint Picker
 */
export const InlineSprintPicker = ({
  sprintId,
  sprints = [],
  projectId,
  disabled = false,
  onSelect,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState(null);
  const popoverRef = useRef(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const updatePosition = () => {
      if (!popoverRef.current) return;
      const rect = popoverRef.current.getBoundingClientRect();
      const dropdownWidth = 256;
      const spaceBelow = window.innerHeight - rect.bottom - 16;
      const spaceAbove = rect.top - 16;
      const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;
      setCoords({
        left: Math.max(12, Math.min(rect.left, window.innerWidth - dropdownWidth - 12)),
        top: openUpward ? undefined : rect.bottom + 6,
        bottom: openUpward ? window.innerHeight - rect.top + 6 : undefined,
        maxListHeight: Math.max(180, Math.min(340, (openUpward ? spaceAbove : spaceBelow) - 96))
      });
    };
    updatePosition();

    const handleClickOutside = (e) => {
      if (
        popoverRef.current && !popoverRef.current.contains(e.target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(e.target))
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen]);

  const formatSprintName = (s) => {
    if (!s) return '';
    const name = (s.name || '').trim();
    if (/^\d+(\.\d+)?$/.test(name)) {
      return `Sprint ${name}`;
    }
    return name;
  };

  const currentSprint = useMemo(() => {
    if (!sprintId) return null;
    return sprints.find((s) => s.id === sprintId);
  }, [sprints, sprintId]);

  const sprintLabel = currentSprint ? formatSprintName(currentSprint) : (sprintId ? `Sprint ${sprintId}` : 'Backlog');

  const { activeSprints, futureSprints, completedSprints } = useMemo(() => {
    if (!sprints || sprints.length === 0) {
      return { activeSprints: [], futureSprints: [], completedSprints: [] };
    }
    const filtered = projectId ? sprints.filter((s) => s.projectId === projectId && !s.isArchived) : sprints.filter((s) => !s.isArchived);

    const active = filtered.filter((s) => s.status === 'ACTIVE');
    const future = filtered
      .filter((s) => s.status === 'PLANNED')
      .sort((a, b) => {
        const startA = a.startDate ? new Date(a.startDate).getTime() : 0;
        const startB = b.startDate ? new Date(b.startDate).getTime() : 0;
        if (startA !== startB) return startA - startB;
        return (a.iterationNumber || a.name || '').localeCompare(b.iterationNumber || b.name || '', undefined, { numeric: true });
      });
    const completed = filtered
      .filter((s) => s.status === 'COMPLETED')
      .sort((a, b) => {
        const endA = a.endDate ? new Date(a.endDate).getTime() : 0;
        const endB = b.endDate ? new Date(b.endDate).getTime() : 0;
        if (endA !== endB) return endB - endA;
        return (b.iterationNumber || b.name || '').localeCompare(a.iterationNumber || a.name || '', undefined, { numeric: true });
      });

    const knownIds = new Set([...active, ...future, ...completed].map((s) => s.id));
    const others = filtered.filter((s) => !knownIds.has(s.id));
    const allFuture = [...future, ...others];

    return { activeSprints: active, futureSprints: allFuture, completedSprints: completed };
  }, [sprints, projectId]);

  if (disabled) {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold shadow-2xs border ${currentSprint ? 'bg-emerald-50/90 text-emerald-800 border-emerald-200/80' : 'bg-slate-50 text-slate-500 border-slate-200'} ${className}`}>
        <Milestone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span className={currentSprint ? 'font-bold text-emerald-900' : 'text-slate-600 font-medium'}>{sprintLabel}</span>
      </span>
    );
  }

  return (
    <div className={`relative inline-block ${className}`} ref={popoverRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer shadow-2xs border ${
          currentSprint
            ? 'bg-emerald-50/90 text-emerald-800 hover:bg-emerald-100 border-emerald-200/80 font-semibold'
            : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-800 border-slate-200/80'
        }`}
        title="Click to assign Sprint"
      >
        <Milestone className="w-3 h-3 text-emerald-600 shrink-0" />
        <span className={currentSprint ? 'font-bold text-emerald-900' : 'text-slate-600 font-medium'}>
          {sprintLabel}
        </span>
        {currentSprint && (
          <span className={`px-1 py-0 rounded text-[9px] font-bold tracking-wider ml-0.5 border ${
            currentSprint.status === 'ACTIVE'
              ? 'bg-emerald-100 text-emerald-800 border-emerald-300/60'
              : currentSprint.status === 'COMPLETED'
              ? 'bg-slate-100 text-slate-600 border-slate-300/60'
              : 'bg-blue-100 text-blue-800 border-blue-300/60'
          }`}>
            {currentSprint.status === 'ACTIVE' ? 'Active' : currentSprint.status === 'COMPLETED' ? 'Completed' : currentSprint.status === 'PLANNED' ? 'Planned' : (currentSprint.status ? currentSprint.status.charAt(0).toUpperCase() + currentSprint.status.slice(1).toLowerCase() : 'Planned')}
          </span>
        )}
        <ChevronDown className="w-2.5 h-2.5 text-slate-400 opacity-70 shrink-0 ml-0.5" />
      </button>

      {isOpen && coords && createPortal(
        <div
          ref={dropdownRef}
          style={{
            position: 'fixed',
            left: `${coords.left}px`,
            ...(coords.top !== undefined ? { top: `${coords.top}px` } : { bottom: `${coords.bottom}px` }),
          }}
          className="w-64 bg-white rounded-xl border border-slate-200 shadow-2xl z-[9999] p-2 flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="flex items-center justify-between px-1.5 py-1 border-b border-slate-100">
            <span className="text-xs font-bold text-slate-700">Select Sprint</span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onSelect(null);
              setIsOpen(false);
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
              !sprintId ? 'bg-emerald-50 text-emerald-900 font-bold' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <div>
              <span className="font-semibold">Backlog (No Sprint)</span>
              <span className="block text-[10px] text-slate-400">Keep in product backlog</span>
            </div>
            {!sprintId && <Check className="w-3.5 h-3.5 text-emerald-600 font-bold" />}
          </button>

          <div style={{ maxHeight: `${coords.maxListHeight}px` }} className="overflow-y-auto space-y-2 pt-1 divide-y divide-slate-100">
            {/* Active Sprints */}
            {activeSprints.length > 0 && (
              <div className="space-y-0.5">
                <div className="px-2 py-0.5 text-[9.5px] font-bold text-emerald-700 tracking-wider bg-emerald-50/70 rounded">
                  Active Sprint
                </div>
                {activeSprints.map((s) => {
                  const isSelected = s.id === sprintId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onSelect(s.id);
                        setIsOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                        isSelected ? 'bg-emerald-50 text-emerald-900 font-bold' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-semibold truncate">{formatSprintName(s)}</div>
                        <span className="text-[10px] text-emerald-600 font-bold tracking-wider">Active</span>
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600 font-bold shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Future Sprints */}
            {futureSprints.length > 0 && (
              <div className="space-y-0.5 pt-1.5">
                <div className="px-2 py-0.5 text-[9.5px] font-bold text-blue-700 tracking-wider bg-blue-50/70 rounded">
                  Future Sprints
                </div>
                {futureSprints.map((s) => {
                  const isSelected = s.id === sprintId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onSelect(s.id);
                        setIsOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                        isSelected ? 'bg-blue-50 text-blue-900 font-bold' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-semibold truncate">{formatSprintName(s)}</div>
                        <span className="text-[10px] text-slate-400 tracking-wider">Planned</span>
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 font-bold shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Completed Sprints */}
            {completedSprints.length > 0 && (
              <div className="space-y-0.5 pt-1.5">
                <div className="px-2 py-0.5 text-[9.5px] font-bold text-slate-500 tracking-wider bg-slate-100 rounded">
                  Completed Sprints
                </div>
                {completedSprints.map((s) => {
                  const isSelected = s.id === sprintId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onSelect(s.id);
                        setIsOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                        isSelected ? 'bg-slate-100 text-slate-900 font-bold' : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-semibold truncate">{formatSprintName(s)}</div>
                        <span className="text-[10px] text-slate-400 tracking-wider">Completed</span>
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-slate-600 font-bold shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

/**
 * Complete Key Metadata Row matching the screenshot with full edit capabilities
 */
export const InlineMetadataRow = ({
  task,
  users = [],
  tasks = [],
  sprints = [],
  pis = [],
  onUpdate,
  onNavigate,
  disabled = false,
  className = ''
}) => {
  if (!task) return null;

  return (
    <div className={`flex items-center gap-2 sm:gap-2.5 text-[11px] text-slate-700 pt-0.5 flex-wrap ${className}`}>
      {/* Priority */}
      <div className="flex items-center gap-1">
        <span className="text-slate-400 font-medium text-[10.5px]">Priority:</span>
        <InlinePriorityPicker
          priority={task.priority}
          disabled={disabled}
          onSelect={(priority) => onUpdate({ priority })}
        />
      </div>

      <span className="text-slate-200 hidden sm:inline text-[11px]">|</span>

      {/* PI */}
      <div className="flex items-center gap-1">
        <span className="text-slate-400 font-medium text-[10.5px]">PI:</span>
        <InlinePiPicker
          piId={task.piId || task.pi}
          sprintId={task.sprintId}
          sprints={sprints}
          pis={pis}
          projectId={task.projectId}
          disabled={disabled}
          onSelect={(piId) => onUpdate({ piId: piId || null, pi: piId || null })}
        />
      </div>

      <span className="text-slate-200 hidden sm:inline text-[11px]">|</span>

      {/* Sprint */}
      <div className="flex items-center gap-1">
        <span className="text-slate-400 font-medium text-[10.5px]">Sprint:</span>
        <InlineSprintPicker
          sprintId={task.sprintId}
          sprints={sprints}
          projectId={task.projectId}
          disabled={disabled}
          onSelect={(sprintId) => {
            const selectedSprint = sprints.find((s) => s.id === sprintId);
            const updates = { sprintId: sprintId || null };
            if (selectedSprint?.piId) {
              updates.piId = selectedSprint.piId;
              updates.pi = selectedSprint.piId;
            }
            onUpdate(updates);
          }}
        />
      </div>

      <span className="text-slate-200 hidden sm:inline text-[11px]">|</span>

      {/* Epic */}
      <div className="flex items-center gap-1">
        <span className="text-slate-400 font-medium text-[10.5px]">Epic:</span>
        <InlineEpicPicker
          task={task}
          tasks={tasks}
          disabled={disabled}
          onSelect={(parentId) => onUpdate({ parentId: parentId || undefined })}
          onNavigate={onNavigate}
        />
      </div>

      {/* Modules */}
      {(task.components && task.components.length > 0) || !disabled ? (
        <>
          <span className="text-slate-200 hidden sm:inline text-[11px]">|</span>
          <div className="flex items-center gap-1">
            <span className="text-slate-400 font-medium text-[10.5px]">Modules:</span>
            <InlineModulesPicker
              modules={task.components || []}
              disabled={disabled}
              onSelect={(components) => onUpdate({ components })}
            />
          </div>
        </>
      ) : null}

      {/* Tags */}
      {(task.tags && task.tags.length > 0) || !disabled ? (
        <>
          <span className="text-slate-200 hidden sm:inline text-[11px]">|</span>
          <div className="flex items-center gap-1">
            <span className="text-slate-400 font-medium text-[10.5px]">Tags:</span>
            <InlineTagsPicker
              tags={task.tags || []}
              disabled={disabled}
              onSelect={(tags) => onUpdate({ tags })}
            />
          </div>
        </>
      ) : null}
    </div>
  );
};
