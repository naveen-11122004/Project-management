import React, { useState, useEffect, useMemo } from 'react';
import {
  UserCheck,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  FolderKanban,
  X,
  Layers,
  Shield,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { Avatar } from '../../components/common/Avatar';
import { formatDate } from '../../utils/dateUtils';
import { authApi } from '../../services/authApi';
import { toast } from 'sonner';

export const AccessRequestsPage = () => {
  const token = useAuthStore((s) => s.token);

  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [processingId, setProcessingId] = useState(null);

  // Reject dialog state
  const [rejectingRequest, setRejectingRequest] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const loadRequests = async () => {
    setIsLoading(true);
    try {
      let resolvedToken = token;
      if (!resolvedToken && typeof window !== 'undefined' && window.localStorage) {
        try {
          const authRaw = window.localStorage.getItem('auth-storage');
          if (authRaw) resolvedToken = JSON.parse(authRaw)?.state?.token;
        } catch {}
      }
      const res = await authApi.listAllAccessRequests(resolvedToken);
      if (res && Array.isArray(res.requests)) {
        setRequests(res.requests);
      } else {
        setRequests([]);
      }
    } catch (err) {
      console.warn('Failed to load access requests from backend:', err);
      setRequests([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, [token]);

  // Summary counts
  const counts = useMemo(() => {
    return {
      total: requests.length,
      pending: requests.filter((r) => r.status === 'PENDING').length,
      approved: requests.filter((r) => r.status === 'APPROVED').length,
      rejected: requests.filter((r) => r.status === 'REJECTED').length,
    };
  }, [requests]);

  // Filtered requests
  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
      const matchesSearch =
        !search ||
        (r.user?.name && r.user.name.toLowerCase().includes(search.toLowerCase())) ||
        (r.user?.email && r.user.email.toLowerCase().includes(search.toLowerCase())) ||
        (r.moduleKey && r.moduleKey.toLowerCase().includes(search.toLowerCase())) ||
        (r.reason && r.reason.toLowerCase().includes(search.toLowerCase()));
      return matchesStatus && matchesSearch;
    });
  }, [requests, statusFilter, search]);

  const handleApprove = async (request) => {
    setProcessingId(request.id);
    try {
      let resolvedToken = token;
      if (!resolvedToken && typeof window !== 'undefined' && window.localStorage) {
        try {
          const authRaw = window.localStorage.getItem('auth-storage');
          if (authRaw) resolvedToken = JSON.parse(authRaw)?.state?.token;
        } catch {}
      }
      await authApi.approveAccessRequest(resolvedToken, request.id);
      useAppStore.getState().fetchUsers();
      setRequests((prev) =>
        prev.map((r) =>
          r.id === request.id
            ? { ...r, status: 'APPROVED', reviewedAt: new Date().toISOString() }
            : r
        )
      );
      toast.success(`Access approved for ${request.user?.name || 'user'}`);
    } catch (err) {
      toast.error(err.message || 'Failed to approve request');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectingRequest) return;
    setProcessingId(rejectingRequest.id);
    try {
      let resolvedToken = token;
      if (!resolvedToken && typeof window !== 'undefined' && window.localStorage) {
        try {
          const authRaw = window.localStorage.getItem('auth-storage');
          if (authRaw) resolvedToken = JSON.parse(authRaw)?.state?.token;
        } catch {}
      }
      await authApi.rejectAccessRequest(resolvedToken, rejectingRequest.id, rejectionReason);
      setRequests((prev) =>
        prev.map((r) =>
          r.id === rejectingRequest.id
            ? {
                ...r,
                status: 'REJECTED',
                rejectionReason: rejectionReason || 'Declined by Administrator',
                reviewedAt: new Date().toISOString(),
              }
            : r
        )
      );
      toast.success(`Access request rejected for ${rejectingRequest.user?.name || 'user'}`);
      setRejectingRequest(null);
      setRejectionReason('');
    } catch (err) {
      toast.error(err.message || 'Failed to reject request');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 w-full space-y-6 animate-fade-in font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#e2e5ea]">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 text-[#0d9488] flex items-center justify-center shadow-xs">
              <UserCheck className="w-5 h-5 text-[#0d9488]" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#1a1d23] font-display">
                Access Requests
              </h1>
              <p className="text-xs text-[#6b7280] mt-0.5">
                Review and approve employee workspace module access requests.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={loadRequests}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#d2d6dc] bg-white hover:bg-[#f9fafb] text-xs font-semibold text-[#374151] transition-all shadow-sm cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#0d9488]' : ''}`} />
            <span>{isLoading ? 'Syncing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setStatusFilter('ALL')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            statusFilter === 'ALL'
              ? 'bg-teal-50/50 border-[#0d9488] shadow-sm ring-1 ring-[#0d9488]'
              : 'bg-white border-[#e2e5ea] hover:border-slate-300'
          }`}
        >
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Total Requests
          </div>
          <div className="text-2xl font-bold text-[#1a1d23] mt-1">{counts.total}</div>
        </div>

        <div
          onClick={() => setStatusFilter('PENDING')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            statusFilter === 'PENDING'
              ? 'bg-amber-50/60 border-amber-500 shadow-sm ring-1 ring-amber-500'
              : 'bg-white border-[#e2e5ea] hover:border-slate-300'
          }`}
        >
          <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider flex items-center justify-between">
            <span>Pending Review</span>
            {counts.pending > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            )}
          </div>
          <div className="text-2xl font-bold text-amber-900 mt-1">{counts.pending}</div>
        </div>

        <div
          onClick={() => setStatusFilter('APPROVED')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            statusFilter === 'APPROVED'
              ? 'bg-emerald-50/60 border-emerald-500 shadow-sm ring-1 ring-emerald-500'
              : 'bg-white border-[#e2e5ea] hover:border-slate-300'
          }`}
        >
          <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
            Approved Access
          </div>
          <div className="text-2xl font-bold text-emerald-900 mt-1">{counts.approved}</div>
        </div>

        <div
          onClick={() => setStatusFilter('REJECTED')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            statusFilter === 'REJECTED'
              ? 'bg-rose-50/60 border-rose-500 shadow-sm ring-1 ring-rose-500'
              : 'bg-white border-[#e2e5ea] hover:border-slate-300'
          }`}
        >
          <div className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider">
            Rejected
          </div>
          <div className="text-2xl font-bold text-rose-900 mt-1">{counts.rejected}</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 sm:p-4 rounded-xl border border-[#e2e5ea] shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#9ca3af] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by employee, email or reason..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#d2d6dc] focus:outline-none focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488]"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-[#0d9488] text-white shadow-sm'
                  : 'bg-[#f4f6f9] text-[#4b5563] hover:bg-[#e5e7eb]'
              }`}
            >
              {st === 'ALL' ? 'All Requests' : st.charAt(0) + st.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Requests Table */}
      <div className="bg-white rounded-xl border border-[#e2e5ea] shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-3">
            <div className="w-6 h-6 border-2 border-[#0d9488] border-t-transparent rounded-full animate-spin" />
            <span>Loading access requests from backend...</span>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-2">
            <CheckCircle2 className="w-8 h-8 text-slate-300 mb-1" />
            <span className="font-semibold text-slate-700">No requests found</span>
            <span className="text-[11px] text-slate-400">
              {search || statusFilter !== 'ALL'
                ? 'Try adjusting your search query or status filter.'
                : 'There are currently no employee workspace access requests.'}
            </span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#f9fafb] border-b border-[#e2e5ea] text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Requested Module</th>
                  <th className="py-3 px-4">Reason / Notes</th>
                  <th className="py-3 px-4">Date Submitted</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e5ea]">
                {filteredRequests.map((req) => {
                  const isPending = req.status === 'PENDING';
                  const isApproved = req.status === 'APPROVED';
                  const isRejected = req.status === 'REJECTED';

                  return (
                    <tr
                      key={req.id}
                      className="hover:bg-[#fcfdfe] transition-colors group"
                    >
                      {/* Employee */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <Avatar
                            name={req.user?.name || 'User'}
                            color={req.user?.avatarColor || '#0d9488'}
                            size="sm"
                          />
                          <div>
                            <div className="font-semibold text-[#1a1d23]">
                              {req.user?.name || 'Unknown User'}
                            </div>
                            <div className="text-[11px] text-[#6b7280]">
                              {req.user?.email || 'No email'}
                            </div>
                            {req.user?.employeeId && (
                              <div className="text-[10px] text-slate-400 font-mono">
                                ID: {req.user.employeeId}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Module */}
                      <td className="py-3.5 px-4">
                        {req.moduleKey === 'SOFTWARE' ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-blue-700 font-semibold text-[11px]">
                            <Layers className="w-3.5 h-3.5 text-blue-600" />
                            <span>Software Module</span>
                          </div>
                        ) : req.moduleKey === 'HARDWARE' ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-purple-50 border border-purple-200 text-purple-700 font-semibold text-[11px]">
                            <Shield className="w-3.5 h-3.5 text-purple-600" />
                            <span>Hardware Module</span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-teal-50 border border-teal-200 text-[#0f766e] font-semibold text-[11px]">
                            <FolderKanban className="w-3.5 h-3.5 text-[#0d9488]" />
                            <span>Project Management</span>
                          </div>
                        )}
                      </td>

                      {/* Reason */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="text-slate-700 text-xs truncate" title={req.reason}>
                          {req.reason || (
                            <span className="italic text-slate-400">No reason provided</span>
                          )}
                        </div>
                        {req.rejectionReason && (
                          <div className="text-[11px] text-rose-600 mt-0.5">
                            Decline note: {req.rejectionReason}
                          </div>
                        )}
                      </td>

                      {/* Date */}
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {formatDate(req.requestedAt || req.createdAt)}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isPending && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-3 h-3 text-amber-600" />
                            Pending Review
                          </span>
                        )}
                        {isApproved && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Approved
                          </span>
                        )}
                        {isRejected && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            <XCircle className="w-3 h-3 text-rose-600" />
                            Rejected
                          </span>
                        )}
                        {req.status === 'CANCELLED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                            Cancelled
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {isPending ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={processingId === req.id}
                              onClick={() => handleApprove(req)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>

                            <button
                              type="button"
                              disabled={processingId === req.id}
                              onClick={() => {
                                setRejectingRequest(req);
                                setRejectionReason('');
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {isApproved && 'Approved by Admin'}
                            {isRejected && 'Declined by Admin'}
                            {req.status === 'CANCELLED' && 'Withdrawn by user'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reject Modal Dialog */}
      {rejectingRequest && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl border border-[#e2e5ea] shadow-modal max-w-md w-full p-6 space-y-4 animate-scale-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                  <XCircle className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#1a1d23] font-display">
                  Reject Access Request
                </h3>
              </div>
              <button
                onClick={() => setRejectingRequest(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to decline workspace access for{' '}
              <span className="font-semibold text-slate-900">
                {rejectingRequest.user?.name || 'this user'}
              </span>
              ? The employee will remain restricted on the pending approval access page.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Optional Reason (visible to user):
              </label>
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g. Please check with your team lead or department manager..."
                className="w-full p-2.5 text-xs rounded-xl border border-[#d2d6dc] focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRejectingRequest(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingId === rejectingRequest.id}
                onClick={handleRejectConfirm}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-sm cursor-pointer disabled:opacity-50"
              >
                {processingId === rejectingRequest.id ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
