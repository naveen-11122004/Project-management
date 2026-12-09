import React, { useState, useMemo } from 'react';
import {
  X, Link2, GitBranch, AlertTriangle, CheckCircle2,
  Trash2, Plus, ArrowRight, Layers, ExternalLink, ShieldAlert } from
'lucide-react';
import { useAppStore } from '../../store/appStore';
import { SprintStatusBadge } from '../../components/common/Badges';
import { formatDate } from '../../utils/dateUtils';

import { toast } from 'sonner';







const RELATIONSHIPS =





[
{
  value: 'DEPENDS_ON',
  label: 'Depends On (Prerequisite)',
  description: 'This iteration requires the target iteration to complete first before it can succeed.',
  color: 'text-amber-700',
  badgeBg: 'bg-amber-50 border-amber-200 text-amber-800'
},
{
  value: 'BLOCKS',
  label: 'Blocks (Downstream)',
  description: 'The target iteration cannot start or complete until this iteration is finished.',
  color: 'text-rose-700',
  badgeBg: 'bg-rose-50 border-rose-200 text-rose-800'
},
{
  value: 'ALIGNED_WITH',
  label: 'Aligned With (Parallel Sync)',
  description: 'Running concurrently as part of a synchronized cross-team release milestone.',
  color: 'text-indigo-700',
  badgeBg: 'bg-indigo-50 border-indigo-200 text-indigo-800'
}];


export const SprintLinkModal = ({
  sprint,
  isOpen,
  onClose
}) => {
  const {
    projects,
    sprints,
    linkSprints,
    removeSprintLink,
    getSprintLinks
  } = useAppStore();

  const currentProject = projects.find((p) => p.id === sprint.projectId);

  // Form states
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedTargetSprintId, setSelectedTargetSprintId] = useState('');
  const [selectedRelationship, setSelectedRelationship] =
  useState('DEPENDS_ON');

  // Currently linked sprints for this sprint
  const linkedItems = useMemo(() => {
    return getSprintLinks(sprint.id);
  }, [getSprintLinks, sprint.id]);

  // Available target projects (any project)
  const availableProjects = useMemo(() => {
    return projects;
  }, [projects]);

  // Available sprints for selected project (exclude current sprint)
  const targetProjectSprints = useMemo(() => {
    if (!selectedProjectId) return [];
    return sprints.filter(
      (s) => s.projectId === selectedProjectId && s.id !== sprint.id
    );
  }, [sprints, selectedProjectId, sprint.id]);

  // Add new link handler
  const handleAddLink = () => {
    if (!selectedTargetSprintId) {
      toast.error('Please select a target iteration to link.');
      return;
    }

    linkSprints(sprint.id, selectedTargetSprintId, selectedRelationship);
    setSelectedTargetSprintId('');
    toast.success('Cross-project iteration link created!');
  };

  // Remove link handler
  const handleRemoveLink = (linkId) => {
    removeSprintLink(linkId);
    toast.success('Iteration link removed.');
  };

  if (!isOpen) return null;

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs animate-fade-in p-4 overflow-y-auto" }, /*#__PURE__*/
    React.createElement("div", { className: "bg-white border border-slate-200 rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden animate-scale-in flex flex-col max-h-[90vh]" }, /*#__PURE__*/


    React.createElement("div", {
      className: "p-6 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white flex-shrink-0 relative border-b border-slate-700/60",
      style: {
        background: 'linear-gradient(135deg, #090d16 0%, #0f172a 50%, #1e1b4b 100%)',
        backgroundColor: '#0f172a'
      } }, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "p-2.5 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center justify-center shadow-xs" }, /*#__PURE__*/
    React.createElement(Link2, { className: "w-5 h-5" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5" }, /*#__PURE__*/
    React.createElement("h2", { className: "text-lg font-bold text-white font-display tracking-tight" }, "Cross-Project Iteration Links: ",
    sprint.name
    ), /*#__PURE__*/
    React.createElement(SprintStatusBadge, { status: sprint.status })
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-300 mt-1 flex items-center gap-2 flex-wrap" }, /*#__PURE__*/
    React.createElement("span", null, "Project: ", /*#__PURE__*/
    React.createElement("strong", { className: "text-indigo-200 font-semibold" }, currentProject?.name)
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-500" }, "•"), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-300" },
    formatDate(sprint.startDate), " → ", formatDate(sprint.endDate)
    )
    )
    )
    ), /*#__PURE__*/

    React.createElement("button", {
      onClick: onClose,
      className: "p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors border border-slate-700" }, /*#__PURE__*/

    React.createElement(X, { className: "w-5 h-5" })
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "p-6 space-y-6 overflow-y-auto flex-1" }, /*#__PURE__*/


    React.createElement("div", { className: "bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 mb-3" }, /*#__PURE__*/
    React.createElement(Plus, { className: "w-4 h-4 text-indigo-600" }), /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold uppercase tracking-wider text-slate-800" }, "Link with Iteration from Another Project"

    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3.5" }, /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block text-xs font-semibold text-slate-700 mb-1" }, "1. Target Project"

    ), /*#__PURE__*/
    React.createElement("select", {
      value: selectedProjectId,
      onChange: (e) => {
        setSelectedProjectId(e.target.value);
        setSelectedTargetSprintId('');
      },
      className: "w-full text-xs bg-white border border-slate-300 rounded-xl p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden" }, /*#__PURE__*/

    React.createElement("option", { value: "" }, "Select project..."),
    availableProjects.map((p) => /*#__PURE__*/
    React.createElement("option", { key: p.id, value: p.id },
    p.name, " ", p.id === sprint.projectId ? '(Current Project)' : ''
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "block text-xs font-semibold text-slate-700 mb-1" }, "2. Target Iteration"

    ), /*#__PURE__*/
    React.createElement("select", {
      value: selectedTargetSprintId,
      onChange: (e) => setSelectedTargetSprintId(e.target.value),
      disabled: !selectedProjectId,
      className: "w-full text-xs bg-white border border-slate-300 rounded-xl p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden disabled:bg-slate-100 disabled:text-slate-400" }, /*#__PURE__*/

    React.createElement("option", { value: "" },
    selectedProjectId ? 'Select iteration...' : 'Choose a project first'
    ),
    targetProjectSprints.map((s) => /*#__PURE__*/
    React.createElement("option", { key: s.id, value: s.id },
    s.name, " (", s.status, ")"
    )
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "mt-3.5" }, /*#__PURE__*/
    React.createElement("label", { className: "block text-xs font-semibold text-slate-700 mb-1.5" }, "3. Relationship Type"

    ), /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-3 gap-2" },
    RELATIONSHIPS.map((rel) => /*#__PURE__*/
    React.createElement("button", {
      key: rel.value,
      type: "button",
      onClick: () => setSelectedRelationship(rel.value),
      className: `p-2.5 rounded-xl border text-left transition-all ${
      selectedRelationship === rel.value ?
      'border-indigo-600 bg-indigo-50/70 shadow-2xs' :
      'border-slate-200 bg-white hover:bg-slate-100/70'}` }, /*#__PURE__*/


    React.createElement("div", { className: "text-xs font-bold text-slate-900 mb-0.5" },
    rel.label
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-[10px] text-slate-500 leading-tight" },
    rel.description
    )
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "mt-4 flex justify-end" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: handleAddLink,
      disabled: !selectedTargetSprintId,
      className: "btn-primary text-xs flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed" }, /*#__PURE__*/

    React.createElement(Link2, { className: "w-3.5 h-3.5" }), /*#__PURE__*/
    React.createElement("span", null, "Establish Cross-Project Link")
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-3" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement(GitBranch, { className: "w-4 h-4 text-slate-600" }), /*#__PURE__*/
    React.createElement("h3", { className: "text-xs font-bold uppercase tracking-wider text-slate-800" }, "Active Linked Iterations (",
    linkedItems.length, ")"
    )
    )
    ),

    linkedItems.length === 0 ? /*#__PURE__*/
    React.createElement("div", { className: "text-center py-8 px-4 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50" }, /*#__PURE__*/
    React.createElement(Link2, { className: "w-6 h-6 text-slate-300 mx-auto mb-2" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-600 font-semibold" }, "No iteration dependencies linked yet"), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-slate-400 mt-0.5" }, "Connect this iteration to backend, mobile, or core services iterations in other projects above."

    )
    ) : /*#__PURE__*/

    React.createElement("div", { className: "space-y-2.5" },
    linkedItems.map((item) => {
      const relDef = RELATIONSHIPS.find((r) => r.value === item.link.relationship);
      const isBlocked = item.isBlocked;

      return (/*#__PURE__*/
        React.createElement("div", {
          key: item.link.id,
          className: `p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
          isBlocked ?
          'border-amber-300 bg-amber-50/40' :
          'border-slate-200 bg-white shadow-2xs hover:shadow-xs'}` }, /*#__PURE__*/


        React.createElement("div", { className: "flex items-start gap-3 min-w-0" }, /*#__PURE__*/
        React.createElement("div", {
          className: `p-2 rounded-xl shrink-0 ${
          isBlocked ?
          'bg-amber-100 text-amber-700' :
          'bg-indigo-50 text-indigo-700'}` },


        isBlocked ? /*#__PURE__*/
        React.createElement(AlertTriangle, { className: "w-4 h-4" }) : /*#__PURE__*/

        React.createElement(GitBranch, { className: "w-4 h-4" })

        ), /*#__PURE__*/

        React.createElement("div", { className: "min-w-0" }, /*#__PURE__*/
        React.createElement("div", { className: "flex items-center gap-2 flex-wrap mb-1" }, /*#__PURE__*/
        React.createElement("span", { className: "text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-800" },
        item.otherProject.name
        ), /*#__PURE__*/
        React.createElement(ArrowRight, { className: "w-3 h-3 text-slate-400" }), /*#__PURE__*/
        React.createElement("span", { className: "text-xs font-bold text-slate-900" },
        item.otherSprint.name
        ), /*#__PURE__*/
        React.createElement(SprintStatusBadge, { status: item.otherSprint.status })
        ), /*#__PURE__*/

        React.createElement("div", { className: "flex items-center gap-2 text-[11px] flex-wrap" }, /*#__PURE__*/
        React.createElement("span", {
          className: `px-2 py-0.5 rounded-md border font-semibold ${
          relDef?.badgeBg || 'bg-slate-100 text-slate-700'}` },


        item.direction === 'outgoing' ?
        relDef?.label :
        `Target has: ${relDef?.label}`
        ),

        isBlocked && /*#__PURE__*/
        React.createElement("span", { className: "inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md border border-amber-300" }, /*#__PURE__*/
        React.createElement(ShieldAlert, { className: "w-3 h-3" }), "Uncompleted Upstream Prerequisite"

        ), /*#__PURE__*/


        React.createElement("span", { className: "text-slate-400 text-[10px]" },
        formatDate(item.otherSprint.startDate), " → ", formatDate(item.otherSprint.endDate)
        )
        )
        )
        ), /*#__PURE__*/


        React.createElement("button", {
          type: "button",
          onClick: () => handleRemoveLink(item.link.id),
          className: "p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0",
          title: "Unlink iteration" }, /*#__PURE__*/

        React.createElement(Trash2, { className: "w-4 h-4" })
        )
        ));

    })
    )

    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs" }, /*#__PURE__*/
    React.createElement("span", { className: "text-slate-500" }, "Linked iteration dependencies are tracked on the Cross-Project Roadmap and warn if prerequisite iterations are not yet completed."

    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: onClose,
      className: "btn-primary text-xs px-5 py-2 bg-slate-900 hover:bg-slate-800" },
    "Done"

    )
    )
    )
    ));

};