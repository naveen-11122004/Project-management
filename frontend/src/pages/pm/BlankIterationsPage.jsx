import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { getProjectUrl } from '../../utils/idUtils';
import { piStatusOf } from '../../utils/programIncrement';

/**
 * Route handler for `/pi-iterations/:piId`.
 * Instead of showing a blank white screen, this safely resolves the parent project
 * and redirects directly to the real Iterations module for that project.
 */
export const BlankIterationsPage = () => {
  const { piId } = useParams();
  const navigate = useNavigate();
  const { pis, sprints, projects } = useAppStore();
  const { currentUser } = useAuthStore();

  useEffect(() => {
    const targetPi = pis.find((p) => p.id === piId);
    const targetProject = projects.find((p) => p.id === targetPi?.projectId) || projects[0];

    if (!targetProject) {
      navigate('/projects', { replace: true });
      return;
    }

    const status = targetPi ? piStatusOf(targetPi, sprints) : 'PLANNED';
    const targetView = status === 'COMPLETED' ? '/completed' : '';
    const baseProjectUrl = getProjectUrl(targetProject, currentUser?.role);
    const destination = `${baseProjectUrl}/iterations${targetView}`;

    navigate(destination, { replace: true });
  }, [piId, pis, sprints, projects, currentUser, navigate]);

  return (/*#__PURE__*/
    React.createElement("div", { className: "flex flex-col items-center justify-center min-h-[60vh] text-slate-500 space-y-3" }, /*#__PURE__*/
    React.createElement("div", { className: "w-8 h-8 border-3 border-teal-600/30 border-t-teal-600 rounded-full animate-spin" }), /*#__PURE__*/
    React.createElement("p", { className: "text-xs font-semibold text-slate-600" }, "Opening Iterations...")
    ));

};