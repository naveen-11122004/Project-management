import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ShieldCheck,
  Clock,
  RefreshCw,
  LogOut,
  Layers,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FolderKanban,
  Building2,
  Mail,
  User,
  Send,
  X,
  ArrowRight,
  Code2,
  Cpu,
  Hash,
  KeyRound,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { getDashboardPath, getRoleLabel } from '../../utils/roleUtils';
import { toast } from 'sonner';

const MODULES_CATALOG = [
  {
    key: 'PROJECT_MANAGEMENT',
    name: 'Project Management Workspace',
    description: 'Sprint iterations, backlog velocity, Kanban boards, work queue hierarchy, and team sprint tracking.',
    icon: FolderKanban,
    accentColor: '#0d9488',
    badgeBg: 'bg-teal-50',
    badgeText: 'text-teal-700',
    borderActive: 'border-teal-500',
  },
  {
    key: 'SOFTWARE',
    name: 'Software Development Workspace',
    description: 'Agile sprints, code repository integration, bug triage, pull request workflows, and release cycles.',
    icon: Code2,
    accentColor: '#3b82f6',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-700',
    borderActive: 'border-blue-500',
  },
  {
    key: 'HARDWARE',
    name: 'Hardware & Asset Workspace',
    description: 'Physical equipment inventory, hardware provisioning, asset lifecycles, and datacenter infrastructure.',
    icon: Cpu,
    accentColor: '#8b5cf6',
    badgeBg: 'bg-purple-50',
    badgeText: 'text-purple-700',
    borderActive: 'border-purple-500',
  },
];

export const PendingApprovalPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isStandalone = location.pathname === '/pending-approval';
  const currentUser = useAuthStore((s) => s.currentUser);
  const verifySession = useAuthStore((s) => s.verifySession);
  const logout = useAuthStore((s) => s.logout);
  const myAccessRequests = useAuthStore((s) => s.myAccessRequests) || [];
  const fetchMyAccessRequests = useAuthStore((s) => s.fetchMyAccessRequests);
  const requestModuleAccess = useAuthStore((s) => s.requestModuleAccess);
  const cancelModuleAccessRequest = useAuthStore((s) => s.cancelModuleAccessRequest);

  const [isChecking, setIsChecking] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [targetModule, setTargetModule] = useState(MODULES_CATALOG[0]);
  const [requestReason, setRequestReason] = useState('');

  // Fetch access requests on mount
  useEffect(() => {
    if (typeof fetchMyAccessRequests === 'function') {
      fetchMyAccessRequests().catch(() => {});
    }
  }, [fetchMyAccessRequests]);

  const approvedModules = Array.isArray(currentUser?.approvedModules) ? currentUser.approvedModules : [];
  const isUserActive = currentUser?.status === 'ACTIVE';
  const hasPmAccess = currentUser?.role === 'ADMIN' || approvedModules.includes('PROJECT_MANAGEMENT');

  // Helper: Find latest request for a given moduleKey
  const getLatestRequest = (moduleKey) => {
    return [...myAccessRequests]
      .filter((r) => r.moduleKey === moduleKey)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  };

  const handleCheckStatus = async () => {
    setIsChecking(true);
    try {
      const isValid = await verifySession();
      await fetchMyAccessRequests();
      const updatedUser = useAuthStore.getState().currentUser;
      const updatedApproved = Array.isArray(updatedUser?.approvedModules) ? updatedUser.approvedModules : [];
      const updatedHasPm = updatedUser?.role === 'ADMIN' || updatedApproved.includes('PROJECT_MANAGEMENT');

      if (isValid && updatedUser?.status === 'ACTIVE' && updatedHasPm) {
        toast.success(`Access granted! Welcome to FlowExec.`);
        navigate(getDashboardPath(updatedUser.role));
      } else if (isValid && updatedUser?.status === 'ACTIVE' && updatedApproved.length > 0) {
        toast.success(`Module access approved! You have access to: ${updatedApproved.join(', ')}.`);
        navigate(getDashboardPath(updatedUser.role));
      } else if (updatedUser?.status === 'ACTIVE') {
        toast.info('Account is active. Please request or await approval for your desired workspace modules.');
      } else {
        toast.info('Your profile and access requests are awaiting administrator review.');
      }
    } catch {
      toast.error('Could not verify status. Please check your network connection.');
    } finally {
      setIsChecking(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logout();
    } catch {}
    window.location.href = '/login';
  };

  const openRequestModal = (moduleItem) => {
    setTargetModule(moduleItem);
    setRequestReason('');
    setShowRequestModal(true);
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    if (!targetModule) return;
    setIsSubmitting(true);
    try {
      await requestModuleAccess({
        moduleKey: targetModule.key,
        reason: requestReason.trim() || undefined,
      });
      toast.success(`Access request for ${targetModule.name} submitted successfully!`);
      setShowRequestModal(false);
      setRequestReason('');
      await fetchMyAccessRequests();
    } catch (err) {
      toast.error(err?.response?.data?.error || err.message || 'Failed to submit access request');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelRequest = async (requestId, moduleName) => {
    if (!window.confirm(`Are you sure you want to cancel the access request for ${moduleName}?`)) return;
    setIsCancelling(true);
    try {
      await cancelModuleAccessRequest(requestId);
      toast.info('Access request cancelled.');
      await fetchMyAccessRequests();
    } catch (err) {
      toast.error(err?.response?.data?.error || err.message || 'Failed to cancel access request');
    } finally {
      setIsCancelling(false);
    }
  };

  const TargetModuleIcon = targetModule?.icon || FolderKanban;

  return (
    <div className={isStandalone ? "min-h-screen bg-[#f8fafc] flex flex-col justify-between items-center p-4 sm:p-6 lg:p-8 font-sans" : "w-full py-6 px-4 space-y-6 font-sans"}>
      {/* Top Header */}
      {isStandalone && (
      <header className="w-full max-w-5xl flex items-center justify-between py-3 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl shadow-sm flex items-center justify-center text-white"
            style={{ background: 'linear-gradient(135deg, #0d9488, #06b6d4)' }}
          >
            <Layers className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-lg font-bold text-[#1a1d23] tracking-tight font-display">
              FlowExec <span className="text-[#0d9488] font-normal">Project Management</span>
            </span>
            <p className="text-[11px] text-slate-500">Limber Lithe Technologies Enterprise Platform</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Microsoft Entra ID Protected</span>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>
      )}

      {/* Main Container */}
      <main className={`w-full ${isStandalone ? 'max-w-5xl my-8' : ''} space-y-6`}>
        {/* Welcome Banner */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
            <span>Real-Time Microsoft Entra ID Authentication Verified</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 font-display tracking-tight">
            Welcome to FlowExec, {currentUser?.name || 'Employee'}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Your corporate Microsoft Entra identity has been authenticated. Review your verified account profile below and request access to the workspace modules required for your role.
          </p>
        </div>

        {/* User Identity Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="flex items-center gap-4">
              <div
                className="w-14 h-14 rounded-2xl text-white font-bold flex items-center justify-center text-xl shadow-md"
                style={{ backgroundColor: currentUser?.avatarColor || '#0d9488' }}
              >
                {currentUser?.name
                  ? currentUser.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .toUpperCase()
                      .slice(0, 2)
                  : 'ME'}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900">{currentUser?.name || 'Verified Employee'}</h2>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-semibold">
                    <Sparkles className="w-3 h-3 text-blue-600" />
                    Microsoft SSO
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-mono">{currentUser?.email}</span>
                </div>
              </div>
            </div>

            <div>
              {isUserActive && approvedModules.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold shadow-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Active Employee · Access Granted
                </span>
              ) : isUserActive ? (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold shadow-sm">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" />
                  Active Employee · Module Required
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold shadow-sm">
                  <Clock className="w-4 h-4 text-amber-600 animate-pulse" />
                  Pending Admin Approval
                </span>
              )}
            </div>
          </div>

          {/* Identity Claims Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-slate-600">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-teal-600" />
                Organization
              </span>
              <span className="font-semibold text-slate-800 block text-sm">
                Limber Lithe Technologies
              </span>
              <span className="text-[10px] text-slate-400 font-mono truncate block">
                ID: org-001
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
                <Hash className="w-3.5 h-3.5 text-blue-600" />
                Employee Account ID
              </span>
              <span className="font-mono font-bold text-slate-800 block text-sm">
                {currentUser?.employeeId || 'EMP-Pending'}
              </span>
              <span className="text-[10px] text-slate-400 block">
                Internal FlowExec ID
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-purple-600" />
                Assigned Role & Status
              </span>
              <span className="font-semibold text-slate-800 block text-sm">
                {isUserActive ? getRoleLabel(currentUser?.role || 'MEMBER') : 'Awaiting Assignment'}
              </span>
              <span className="text-[10px] text-amber-600 font-medium block">
                {isUserActive ? 'Account Approved' : 'Admin Role Assignment Pending'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                Microsoft Tenant
              </span>
              <span className="font-mono text-slate-800 block text-[11px] truncate font-medium" title={currentUser?.microsoftTenantId || '19096956-9d26-4f1d-bd2f-1ebef9b9fd7b'}>
                {currentUser?.microsoftTenantId || '19096956-9d26-4f1d-bd2f-1ebef9b9fd7b'}
              </span>
              <span className="text-[10px] text-emerald-700 font-medium block">
                Single-Tenant Verified
              </span>
            </div>
          </div>
        </div>

        {/* Available Workspaces / Modules Section */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900 font-display">
                Workspace Modules & Access Permissions
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Request access to individual workspace modules. Once an administrator approves your request, the workspace unlocks immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCheckStatus}
              disabled={isChecking}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer disabled:opacity-60 self-start sm:self-auto shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#0d9488] ${isChecking ? 'animate-spin' : ''}`} />
              <span>{isChecking ? 'Checking Approvals...' : 'Refresh Status'}</span>
            </button>
          </div>

          {/* Module Cards Grid */}
          <div className="grid grid-cols-1 gap-4">
            {MODULES_CATALOG.map((mod) => {
              const ModIcon = mod.icon;
              const isApproved = currentUser?.role === 'ADMIN' || approvedModules.includes(mod.key);
              const latestReq = getLatestRequest(mod.key);
              const isPending = latestReq?.status === 'PENDING';
              const isRejected = latestReq?.status === 'REJECTED';

              return (
                <div
                  key={mod.key}
                  className={`rounded-2xl border transition-all p-5 sm:p-6 ${
                    isApproved
                      ? 'border-emerald-300 bg-emerald-50/20'
                      : isPending
                      ? 'border-amber-300 bg-amber-50/20'
                      : isRejected
                      ? 'border-rose-200 bg-rose-50/10'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${mod.badgeBg} ${mod.badgeText}`}
                      >
                        <ModIcon className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-slate-900">{mod.name}</h4>
                          <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                            {mod.key}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed max-w-2xl">
                          {mod.description}
                        </p>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div className="shrink-0">
                      {isApproved ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Access Approved
                        </span>
                      ) : isPending ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold border border-amber-200">
                          <Clock className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
                          Pending Review
                        </span>
                      ) : isRejected ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold border border-rose-200">
                          <XCircle className="w-3.5 h-3.5 text-rose-600" />
                          Request Declined
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-medium border border-slate-200">
                          Not Requested
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Context-Specific Actions / Footers */}
                  {isApproved ? (
                    <div className="mt-4 pt-3.5 border-t border-emerald-200/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <span className="text-xs text-emerald-700 font-medium flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Approved by organization administrator.
                      </span>
                      {mod.key === 'PROJECT_MANAGEMENT' && isUserActive && (
                        <button
                          type="button"
                          onClick={() => navigate(getDashboardPath(currentUser?.role || 'MEMBER'))}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shadow-sm cursor-pointer"
                        >
                          <span>Open Project Management</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ) : isPending ? (
                    <div className="mt-4 pt-3.5 border-t border-amber-200/60 space-y-3">
                      <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold flex items-center gap-1.5">
                            <Clock className="w-4 h-4 text-amber-600" />
                            Request Submitted — Awaiting Administrator Approval
                          </span>
                          <span className="text-[11px] text-amber-700 font-mono">
                            {latestReq?.createdAt ? new Date(latestReq.createdAt).toLocaleDateString() : ''}
                          </span>
                        </div>
                        {latestReq?.reason && (
                          <div className="bg-white/80 p-2.5 rounded-lg border border-amber-200 text-[11px] text-amber-900">
                            <strong>Your Justification:</strong> &ldquo;{latestReq.reason}&rdquo;
                          </div>
                        )}
                        <p className="text-[11px] text-amber-700">
                          An automated alert has been dispatched to <strong>admin@flowexec.com</strong>.
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs text-slate-500">Need to cancel this submission?</span>
                        <button
                          type="button"
                          onClick={() => handleCancelRequest(latestReq.id, mod.name)}
                          disabled={isCancelling}
                          className="px-3.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                        >
                          {isCancelling ? 'Cancelling...' : 'Cancel Request'}
                        </button>
                      </div>
                    </div>
                  ) : isRejected ? (
                    <div className="mt-4 pt-3.5 border-t border-rose-200/60 space-y-3">
                      <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-2">
                        <span className="font-semibold flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-rose-600" />
                          Access Request Declined by Administrator
                        </span>
                        {latestReq?.rejectionReason && (
                          <div className="bg-white/80 p-2.5 rounded-lg border border-rose-200 text-[11px] text-rose-900">
                            <strong>Administrator Note:</strong> {latestReq.rejectionReason}
                          </div>
                        )}
                        <p className="text-[11px] text-rose-700">
                          You may submit a revised access request clarifying your project assignment or team justification.
                        </p>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => openRequestModal(mod)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shadow-sm cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Submit Revised Request</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <span className="text-xs text-slate-500">
                        Request access to collaborate with your team on this workspace module.
                      </span>
                      <button
                        type="button"
                        onClick={() => openRequestModal(mod)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-bold transition shadow-sm cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Request Access</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </main>

      {/* Footer */}
      {isStandalone && (
      <footer className="w-full max-w-5xl flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-400 py-4 border-t border-slate-200 gap-2">
        <div>FlowExec Enterprise Edition · Microsoft Entra ID Protected (Single Tenant)</div>
        <div>Organization Administrator: admin@flowexec.com</div>
      </footer>
      )}

      {/* Request Access Modal */}
      {showRequestModal && targetModule && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 animate-scale-in">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${targetModule.badgeBg} ${targetModule.badgeText}`}
                >
                  <TargetModuleIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-display">
                    Request Workspace Access
                  </h3>
                  <p className="text-xs text-slate-500">{targetModule.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRequestModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRequest} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Target Module
                </label>
                <select
                  value={targetModule.key}
                  onChange={(e) => {
                    const found = MODULES_CATALOG.find((m) => m.key === e.target.value);
                    if (found) setTargetModule(found);
                  }}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium text-slate-800"
                >
                  {MODULES_CATALOG.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.name} ({m.key})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Business Justification / Reason (Optional)
                </label>
                <textarea
                  rows={4}
                  value={requestReason}
                  onChange={(e) => setRequestReason(e.target.value)}
                  placeholder="e.g. Joined the e-commerce sprint team as frontend developer; need access to sprint iterations and Kanban board."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent placeholder:text-slate-400"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  This justification will be reviewed by the FlowExec organization administrator in the Access Requests dashboard.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-bold transition shadow-sm cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Submitting...' : 'Submit Access Request'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
