import React, { useEffect, useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './routes';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { useAuthStore } from './store/authStore';
import { useAppStore } from './store/appStore';
import { useAdminSettingsStore } from './store/adminSettingsStore';
import {
  getInitializedMsalInstance,
  apiTokenRequest,
  handleRedirectPromiseSingleton,
  hasAuthParamsInUrl,
  clearStaleInteractionStatus,
} from './config/msalConfig';

let authProcessingPromise = null;

async function processRedirectAuthOnce() {
  if (!authProcessingPromise) {
    authProcessingPromise = (async () => {
      if (!hasAuthParamsInUrl()) return null;
      try {
        const redirectRes = await handleRedirectPromiseSingleton();
        const instance = await getInitializedMsalInstance();
        let account = redirectRes?.account || null;
        if (!account) {
          const accounts = instance.getAllAccounts();
          if (accounts.length > 0) account = accounts[0];
        }
        if (!account) return null;

        let entraToken = null;
        try {
          const apiRes = await instance.acquireTokenSilent({
            ...apiTokenRequest,
            account,
          });
          entraToken = apiRes.accessToken;
        } catch {}

        if (!entraToken) {
          entraToken = redirectRes?.accessToken || redirectRes?.idToken;
        }

        if (entraToken) {
          return await useAuthStore.getState().handleTokenResponse(entraToken);
        }
        return null;
      } catch (err) {
        clearStaleInteractionStatus();
        throw err;
      }
    })();
  }
  return authProcessingPromise;
}

export const App = () => {
  const [isProcessingAuth, setIsProcessingAuth] = useState(() => hasAuthParamsInUrl());
  const {
    fetchNotifications, fetchActivities, fetchUsers, fetchProjects, fetchTeams,
    fetchProgramIncrements, fetchSprints, fetchTasks, fetchWorkflows,
    fetchTaskDependencies, fetchCustomFields,
    fetchOrganization, fetchTodos, fetchUserPreferences, fetchFileRecords,
    fetchReleases, fetchAutomationRules, fetchSavedFilters, fetchRetrospectiveItems
  } = useAppStore();
  const fetchSettings = useAdminSettingsStore((s) => s.fetchSettings);
  const { token, refreshCurrentUser } = useAuthStore();

  useEffect(() => {
    const syncAllFromBackend = () => {
      if (fetchOrganization) fetchOrganization(token);
      if (fetchSettings) fetchSettings(token);
      if (fetchNotifications) fetchNotifications(token);
      if (fetchActivities) fetchActivities(token);
      if (fetchUsers) fetchUsers(token);
      if (fetchProjects) fetchProjects(token);
      if (fetchTeams) fetchTeams(token);
      if (fetchProgramIncrements) fetchProgramIncrements(token);
      if (fetchSprints) fetchSprints(token);
      if (fetchTasks) fetchTasks(token);
      if (fetchWorkflows) fetchWorkflows(token);
      if (fetchTaskDependencies) fetchTaskDependencies(token);
      if (fetchCustomFields) fetchCustomFields(token);
      if (fetchTodos) fetchTodos(token);
      if (fetchUserPreferences) fetchUserPreferences(token);
      if (fetchFileRecords) fetchFileRecords(token);
      if (fetchReleases) fetchReleases(token);
      if (fetchAutomationRules) fetchAutomationRules(token);
      if (fetchSavedFilters) fetchSavedFilters(token);
      if (fetchRetrospectiveItems) fetchRetrospectiveItems(token);
      if (refreshCurrentUser) refreshCurrentUser();
    };

    syncAllFromBackend();
    const interval = setInterval(syncAllFromBackend, 4000);

    return () => clearInterval(interval);
  }, [
    fetchOrganization, fetchSettings, fetchNotifications, fetchActivities,
    fetchUsers, fetchProjects, fetchTeams, fetchProgramIncrements, fetchSprints,
    fetchTasks, fetchWorkflows, fetchTaskDependencies, fetchCustomFields,
    fetchTodos, fetchUserPreferences, fetchFileRecords, fetchReleases,
    fetchAutomationRules, fetchSavedFilters, fetchRetrospectiveItems,
    refreshCurrentUser, token
  ]);

  useEffect(() => {
    let isMounted = true;
    if (hasAuthParamsInUrl()) {
      processRedirectAuthOnce()
        .then((authResult) => {
          if (authResult?.success && authResult?.role) {
            const role = authResult.role;
            const targetPath = role === 'ADMIN' ? '/admin' : role === 'PROJECT_MANAGER' ? '/pm' : '/member';
            if (typeof window !== 'undefined' && window.location) {
              window.location.replace(targetPath);
              return;
            }
          }
          if (isMounted) setIsProcessingAuth(false);
        })
        .catch((err) => {
          console.error('[App] Microsoft redirect error:', err);
          if (isMounted) setIsProcessingAuth(false);
        });
    }
    return () => {
      isMounted = false;
    };
  }, []);

  if (isProcessingAuth) {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex flex-col items-center justify-center font-sans p-6">
        <div className="bg-white p-8 rounded-2xl border border-[#e2e5ea] shadow-lg max-w-md w-full text-center">
          <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200 text-[#0d9488] flex items-center justify-center mx-auto mb-4">
            <div className="w-6 h-6 border-2 border-[#0d9488] border-t-transparent rounded-full animate-spin" />
          </div>
          <h2 className="text-xl font-bold text-[#1a1d23] mb-1">Authenticating with Microsoft</h2>
          <p className="text-xs text-[#6b7280]">Verifying your Microsoft Entra ID credentials...</p>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ErrorBoundary>
  );
};

export default App;