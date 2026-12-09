import React, { useState } from 'react';
import { Package, Plus, Calendar, CheckCircle2, Clock, X, Edit2, Trash2 } from 'lucide-react';
import { useAppStore } from '../../../store/appStore';
import { useAuthStore } from '../../../store/authStore';
import { ProgressBar } from '../../../components/common/ProgressBar';
import { formatDate } from '../../../utils/dateUtils';
import { isCancelledWorkItem } from '../../../utils/roleUtils';
import { toast } from 'sonner';






const STATUS_COLORS = {
  PLANNING: { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' },
  IN_PROGRESS: { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200' },
  RELEASED: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200' },
  CANCELLED: { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200' }
};

export const ReleaseManagement = ({ projectId }) => {
  const { releases, tasks, createRelease, updateRelease, deleteRelease } = useAppStore();
  const { currentUser } = useAuthStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingRelease, setEditingRelease] = useState(null);
  const [form, setForm] = useState({ name: '', version: '', description: '', startDate: '', targetDate: '' });

  const projectReleases = releases.
  filter((r) => r.projectId === projectId).
  sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

  const handleCreate = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.version.trim()) return;

    createRelease({
      projectId,
      name: form.name,
      version: form.version,
      description: form.description,
      startDate: form.startDate,
      targetDate: form.targetDate,
      status: 'PLANNING',
      taskIds: [],
      epicIds: [],
      createdById: currentUser?.id || ''
    });
    toast.success(`Release "${form.name}" created`);
    setForm({ name: '', version: '', description: '', startDate: '', targetDate: '' });
    setShowCreateModal(false);
  };

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-5 animate-fade-in" }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-sm font-bold text-[#1a1d23] flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(Package, { className: "w-4 h-4 text-[#0d9488]" }), "Delivery Releases"

    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#9ca3af] mt-0.5" }, "Manage delivery versions and readiness tracking")
    ), /*#__PURE__*/
    React.createElement("button", { className: "btn-primary btn-sm", onClick: () => setShowCreateModal(true) }, /*#__PURE__*/
    React.createElement(Plus, { className: "w-4 h-4" }), " New Release"
    )
    ),


    projectReleases.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "card p-8 text-center" }, /*#__PURE__*/
    React.createElement("div", { className: "w-16 h-16 rounded-2xl bg-[#0d9488]/10 flex items-center justify-center mx-auto mb-4" }, /*#__PURE__*/
    React.createElement(Package, { className: "w-8 h-8 text-[#0d9488]" })
    ), /*#__PURE__*/
    React.createElement("h3", { className: "text-sm font-bold text-[#1a1d23]" }, "No Releases Yet"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-[#9ca3af] mt-1" }, "Create your first release to track delivery versions.")
    ) : /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-4" },
    projectReleases.map((release) => {
      // Cancelled work leaves the release ratio: never done, never remaining.
      const releaseTasks = tasks.filter((t) => release.taskIds.includes(t.id) && !isCancelledWorkItem(t));
      const doneTasks = releaseTasks.filter((t) => t.status === 'DONE').length;
      const progressPct = releaseTasks.length > 0 ? Math.round(doneTasks / releaseTasks.length * 100) : 0;
      const statusStyle = STATUS_COLORS[release.status];
      const isReady = progressPct >= 100 && release.status !== 'CANCELLED';
      const isNearReady = progressPct >= 80 && progressPct < 100;

      return (/*#__PURE__*/
        React.createElement("div", { key: release.id, className: "card p-5 hover:shadow-md transition-all relative overflow-hidden" },

        isReady && /*#__PURE__*/
        React.createElement("div", { className: "absolute top-0 right-0 w-0 h-0 border-t-[40px] border-t-[#10b981] border-l-[40px] border-l-transparent" }),

        isNearReady && /*#__PURE__*/
        React.createElement("div", { className: "absolute top-0 right-0 w-0 h-0 border-t-[40px] border-t-[#f59e0b] border-l-[40px] border-l-transparent" }), /*#__PURE__*/


        React.createElement("div", { className: "flex items-start justify-between gap-3 mb-3" }, /*#__PURE__*/
        React.createElement("div", { className: "flex-1 min-w-0" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2 mb-1" }, /*#__PURE__*/
        React.createElement("h3", { className: "text-sm font-bold text-[#1a1d23]" }, release.name), /*#__PURE__*/
        React.createElement("span", { className: `px-2 py-0.5 rounded-full text-[10px] font-bold ${statusStyle.bg} ${statusStyle.text} border ${statusStyle.border}` },
        release.status.replace(/_/g, ' ')
        )
        ), /*#__PURE__*/
        React.createElement("div", { className: "text-xs text-[#9ca3af]" }, "v", release.version),
        release.description && /*#__PURE__*/
        React.createElement("p", { className: "text-xs text-[#6b7280] mt-1 line-clamp-2" }, release.description)

        ), /*#__PURE__*/
        React.createElement("div", { className: "text-right" }, /*#__PURE__*/
        React.createElement("div", { className: "text-lg font-bold text-[#1a1d23]" }, progressPct, "%"), /*#__PURE__*/
        React.createElement("div", { className: "text-[10px] text-[#9ca3af]" }, doneTasks, "/", releaseTasks.length, " done")
        ), /*#__PURE__*/


        React.createElement("div", { className: "flex items-center gap-2 mt-3 pt-3 border-t border-[#f1f3f4]" }, /*#__PURE__*/
        React.createElement("button", {
          className: "btn-secondary btn-sm text-[10px] flex-1",
          onClick: () => {
            const nextStatus = {
              PLANNING: 'IN_PROGRESS',
              IN_PROGRESS: 'RELEASED',
              RELEASED: 'RELEASED',
              CANCELLED: 'CANCELLED'
            };
            updateRelease(release.id, { status: nextStatus[release.status] });
            toast.success(`Release status updated to ${nextStatus[release.status].replace(/_/g, ' ')}`);
          },
          disabled: release.status === 'RELEASED' || release.status === 'CANCELLED' }, /*#__PURE__*/

        React.createElement(Clock, { className: "w-3 h-3" }),
        release.status === 'PLANNING' ? 'Start Release' :
        release.status === 'IN_PROGRESS' ? 'Mark Released' : 'Released'
        ), /*#__PURE__*/
        React.createElement("button", {
          className: "btn-secondary btn-sm text-[10px] text-[#ef4444] hover:bg-[#fef2f2]",
          onClick: () => {
            deleteRelease(release.id);
            toast.success('Release deleted');
          } }, /*#__PURE__*/

        React.createElement(Trash2, { className: "w-3 h-3" })
        )
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "w-full h-2 bg-[#f1f3f4] rounded-full overflow-hidden mb-3" }, /*#__PURE__*/
        React.createElement("div", {
          className: "h-full rounded-full transition-all duration-500",
          style: {
            width: `${progressPct}%`,
            background: isReady ? '#10b981' : isNearReady ? '#f59e0b' : '#0d9488'
          } }
        )
        ), /*#__PURE__*/


        React.createElement("div", { className: "flex items-center justify-between text-[10px]" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
        React.createElement("span", { className: `px-2 py-0.5 rounded-lg font-bold ${
          isReady ? 'bg-[#10b981]/10 text-[#10b981]' :
          isNearReady ? 'bg-[#f59e0b]/10 text-[#f59e0b]' :
          'bg-[#9ca3af]/10 text-[#9ca3af]'}` },

        isReady ? 'READY FOR DELIVERY' : isNearReady ? 'NEAR READY' : 'IN PROGRESS'
        )
        ), /*#__PURE__*/
        React.createElement("span", { className: "text-[#9ca3af]" },
        release.startDate && `Start: ${formatDate(release.startDate)}`,
        release.targetDate && ` · Target: ${formatDate(release.targetDate)}`
        )
        )
        ));

    })
    ),



    showCreateModal && /*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", { className: "w-full max-w-md bg-white rounded-2xl shadow-modal animate-scale-in" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between px-5 py-4 border-b border-slate-100" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-base font-bold text-slate-900" }, "Create Release"), /*#__PURE__*/
    React.createElement("button", { className: "btn-ghost p-2", onClick: () => setShowCreateModal(false) }, /*#__PURE__*/
    React.createElement(X, { className: "w-4 h-4" })
    )
    ), /*#__PURE__*/
    React.createElement("form", { onSubmit: handleCreate, className: "p-5 space-y-4" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Release Name"), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: form.name,
      onChange: (e) => setForm({ ...form, name: e.target.value }),
      placeholder: "v1.0 MVP",
      className: "input",
      required: true }
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Version"), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      value: form.version,
      onChange: (e) => setForm({ ...form, version: e.target.value }),
      placeholder: "1.0.0",
      className: "input",
      required: true }
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Description"), /*#__PURE__*/
    React.createElement("textarea", {
      value: form.description,
      onChange: (e) => setForm({ ...form, description: e.target.value }),
      placeholder: "Release description...",
      className: "input resize-none h-16" }
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-2 gap-3" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Start Date"), /*#__PURE__*/
    React.createElement("input", {
      type: "date",
      value: form.startDate,
      onChange: (e) => setForm({ ...form, startDate: e.target.value }),
      className: "input" }
    )
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "input-label" }, "Target Date"), /*#__PURE__*/
    React.createElement("input", {
      type: "date",
      value: form.targetDate,
      onChange: (e) => setForm({ ...form, targetDate: e.target.value }),
      className: "input" }
    )
    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "flex gap-3 pt-2" }, /*#__PURE__*/
    React.createElement("button", { type: "button", className: "btn-secondary flex-1", onClick: () => setShowCreateModal(false) }, "Cancel"

    ), /*#__PURE__*/
    React.createElement("button", { type: "submit", className: "btn-primary flex-1 justify-center" }, "Create Release"

    )
    )
    )
    )
    )

    ));

};