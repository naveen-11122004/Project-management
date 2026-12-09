import React, { useMemo } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { useAppStore } from '../../store/appStore';
import { matchProject } from '../../utils/idUtils';
import { IterationModuleLayout } from './IterationModuleLayout';
import { IterationsPage } from './IterationsPage';
import { ActiveSprintPage } from './ActiveSprintPage';
import { IterationReportsPage } from './IterationReportsPage';
import { SprintManager } from './SprintManager';

// Route element for every `.../iterations/*` pattern: resolves the project, picks
// the sub-view from the URL tail (default | completed | live-iteration |
// iteration-board | reports) and wraps it in the module layout (breadcrumb header
// + primary nav). The legacy `active-sprint` tail still resolves to the Live
// Iteration page and the legacy `?view=board` query still lands on the Iteration
// Board, so old links keep working.
export const IterationsModuleRoute = () => {
  const { projectId, projectKey, projectName } = useParams(



  );
  const location = useLocation();
  const { projects } = useAppStore();

  const project = useMemo(
    () => projects.find((p) => matchProject(p, { projectId, projectKey, projectName })) || projects[0],
    [projects, projectId, projectKey, projectName]
  );

  const sub = useMemo(() => {
    const seg = location.pathname.replace(/\/+$/, '').split('/').pop() || '';
    if (seg === 'reports') return 'reports';
    if (seg === 'completed') return 'completed';
    if (seg === 'live-iteration' || seg === 'active-sprint') return 'live-iteration';
    if (seg === 'iteration-board') return 'iteration-board';
    return 'default';
  }, [location.pathname]);

  if (!project) {
    return (/*#__PURE__*/
      React.createElement("div", { className: "flex items-center justify-center h-64" }, /*#__PURE__*/
      React.createElement("p", { className: "text-sm text-[#747775]" }, "Project not found.")
      ));

  }

  return (/*#__PURE__*/
    React.createElement(IterationModuleLayout, { project: project },
    sub === 'live-iteration' ? /*#__PURE__*/
    React.createElement(ActiveSprintPage, { project: project }) :
    sub === 'reports' ? /*#__PURE__*/
    React.createElement(IterationReportsPage, { project: project }) :
    sub === 'iteration-board' ? /*#__PURE__*/
    React.createElement(IterationBoardView, { projectId: project.id }) :
    sub === 'completed' ? /*#__PURE__*/
    React.createElement(IterationsPage, { view: "completed" }) : /*#__PURE__*/

    React.createElement(IterationsPage, null)

    ));

};

// The Iteration Board content itself (same board the old `?view=board` switcher
// opened) — rendered without its own header so the primary nav stays the only
// navigation row.
const IterationBoardView = ({ projectId }) => /*#__PURE__*/
React.createElement("div", { className: "min-h-0 flex flex-col" }, /*#__PURE__*/
React.createElement("div", { className: "flex-1 overflow-y-auto pt-1" }, /*#__PURE__*/
React.createElement(SprintManager, { projectId: projectId, initialSubView: "board", embedded: true })
)
);