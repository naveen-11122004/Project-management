import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Layers, Kanban, BarChart3, History } from 'lucide-react';
import { IterationHeaderActionsContext } from './IterationModuleLayout';
import { IterationsOverviewTab } from './IterationsOverviewTab';
import { ActiveSprintPage } from './ActiveSprintPage';
import { IterationReportsPage } from './IterationReportsPage';

const NAV_ITEMS = [
  { id: 'iterations', label: 'Iterations', icon: Layers },
  { id: 'live-iteration', label: 'Kanban View', icon: Kanban },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'completed', label: 'Completed Iterations', icon: History }
];

const EmbeddedIterationLayout = ({ subView, onSubViewChange, children }) => {
  const [headerActions, setHeaderActions] = useState(null);
  const lastActionsRef = useRef(null);

  const setHeaderActionsSafe = useCallback((actions) => {
    if (lastActionsRef.current === actions) return;
    lastActionsRef.current = actions;
    setHeaderActions(actions);
  }, []);

  return (
    <IterationHeaderActionsContext.Provider value={setHeaderActionsSafe}>
      <div className="min-w-0 flex flex-col gap-y-1 pt-0 font-sans -mt-1">
        {/* Module Sub-Navigation Bar matching reference image */}
        <div className="flex items-center gap-2 flex-wrap min-w-0 mb-0">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 flex-wrap gap-0.5">
            {NAV_ITEMS.map((item) => {
              const isActive = subView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSubViewChange(item.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-white shadow-xs text-[#1a73e8]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  <item.icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {headerActions && (subView === 'iterations' || subView === 'completed') && (
            <div
              data-testid="iteration-header-actions"
              className="ml-auto flex items-center gap-2 flex-wrap min-w-0"
            >
              {headerActions}
            </div>
          )}
        </div>

        {/* Selected sub-tab content */}
        {children}
      </div>
    </IterationHeaderActionsContext.Provider>
  );
};

export const EmbeddedIterationsModule = ({ project, initialSubView = 'iterations' }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const validSubViews = useMemo(() => ['iterations', 'live-iteration', 'kanban', 'reports', 'completed'], []);

  const rawSubView = searchParams.get('subview') || searchParams.get('subtab');
  const normalizedFromUrl = rawSubView === 'kanban' ? 'live-iteration' : rawSubView;

  // Derive subView from URL if present and valid; otherwise maintain local state
  const [localSubView, setLocalSubView] = useState(() => {
    return (normalizedFromUrl && validSubViews.includes(normalizedFromUrl)) ? normalizedFromUrl : initialSubView;
  });

  const subView = (normalizedFromUrl && validSubViews.includes(normalizedFromUrl)) ? normalizedFromUrl : localSubView;

  const handleSubViewChange = useCallback((newSubView) => {
    const targetSubView = newSubView === 'kanban' ? 'live-iteration' : newSubView;
    setLocalSubView(targetSubView);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('subview', targetSubView);
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const content = useMemo(() => {
    if (!project) return null;
    switch (subView) {
      case 'live-iteration':
        return <ActiveSprintPage project={project} />;
      case 'reports':
        return <IterationReportsPage project={project} />;
      case 'completed':
        return <IterationsOverviewTab projectId={project.id} view="completed" />;
      case 'iterations':
      default:
        return <IterationsOverviewTab projectId={project.id} />;
    }
  }, [project, subView]);

  if (!project) return null;

  return (
    <EmbeddedIterationLayout subView={subView} onSubViewChange={handleSubViewChange}>
      {content}
    </EmbeddedIterationLayout>
  );
};
