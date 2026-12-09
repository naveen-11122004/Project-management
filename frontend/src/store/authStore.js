import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { users, organization, demoCredentials } from '../data/mockData';
import { useAppStore } from './appStore';
import { useSSOStore } from './ssoStore';
import { usePlanStore } from './planStore';
import {
  getInitializedMsalInstance,
  loginRequest,
  apiTokenRequest,
  clearStaleInteractionStatus,
  msalConfig,
} from '../config/msalConfig';
import { authApi } from '../services/authApi';
import { logAuthStage } from '../utils/authDiagnostics';





















// Purge any stale mock administrator session from browser storage if it lacks an authoritative backend token
if (typeof window !== 'undefined' && window.localStorage) {
  try {
    const raw = window.localStorage.getItem('auth-storage');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!parsed?.state?.token || (parsed?.state?.currentUser?.email === 'admin@demo.com' && !parsed?.state?.token)) {
        window.localStorage.removeItem('auth-storage');
      }
    }
  } catch {}
}

const DEFAULT_USER = {
  id: '008d00f4-47a3-4da1-81bf-85aed23ff993',
  organizationId: 'org-001',
  employeeId: 'EMP0001',
  name: 'Administrator',
  email: 'admin@demo.com',
  role: 'ADMIN',
  status: 'ACTIVE',
  avatarColor: '#172554',
  jobTitle: 'System Administrator',
  createdAt: '2024-01-01T00:00:00Z',
  lastActiveAt: '2024-09-05T14:20:00Z',
  authProvider: 'PASSWORD',
  organization
};

export const useAuthStore = create()(
  persist(
    (set, get) => ({
      currentUser: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      token: null,
      registeredAccounts: [],
      availableModules: [],
      myAccessRequests: [],

      login: async (credentials) => {
        set({ isLoading: true, error: null });

        const emailLower = credentials.email.toLowerCase().trim();

        // 0. Try backend PostgreSQL admin authentication first if available
        try {
          const data = await authApi.loginAdminCredentials(credentials.email, credentials.password);
          if (data?.token && data?.user) {
            const { token, user } = data;
            if (typeof window !== 'undefined' && window.sessionStorage) {
              window.sessionStorage.removeItem('flowexec_logged_out');
            }
            const approvedModules = user.approvedModules || ['PROJECT_MANAGEMENT', 'SOFTWARE', 'HARDWARE'];
            const authUser = {
              ...user,
              organization,
              approvedModules,
              hasModuleAccess: true,
              authProvider: 'PASSWORD',
            };
            useAppStore.setState((s) => {
              const exists = s.users.some((u) => u.id === user.id || u.email.toLowerCase() === user.email.toLowerCase());
              if (!exists) {
                return { users: [authUser, ...s.users] };
              }
              return s;
            });
            usePlanStore.getState().setPlan('PRO');
            set({
              token,
              currentUser: authUser,
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });
            return {
              success: true,
              role: user.role,
              status: user.status,
              approvedModules,
              hasModuleAccess: true,
            };
          }
        } catch {
          // If backend admin login rejects or fails, proceed to local/mock checks below
        }

        // Simulate network delay
        await new Promise((r) => setTimeout(r, 600));

        // 0. Check SSO enforcement policy
        if (useSSOStore.getState().isDomainEnforced(emailLower)) {
          const domain = emailLower.split('@')[1];
          const errMsg = `Single Sign-On (SSO) is enforced for @${domain}. Please use your corporate SSO provider to sign in.`;
          set({ isLoading: false, error: errMsg });
          return { success: false, error: errMsg };
        }

        // 1. Check registered accounts
        const regAccount = (get().registeredAccounts || []).find(
          (r) => r.email.toLowerCase().trim() === emailLower && r.password === credentials.password
        );

        if (regAccount) {
          const appUser =
          useAppStore.getState().users.find((u) => u.id === regAccount.user.id) || regAccount.user;

          if (appUser.status !== 'ACTIVE') {
            set({ isLoading: false, error: 'Account is not active. Please contact administrator.' });
            return { success: false };
          }

          if (appUser.role !== 'ADMIN' && !emailLower.includes('trial')) {
            const errMsg = 'Password login is restricted to Administrators only. Please sign in via Microsoft Entra ID.';
            set({ isLoading: false, error: errMsg });
            return { success: false, error: errMsg };
          }

          // Automatic Plan Mapping based on email
          if (emailLower.includes('trial')) {
            usePlanStore.getState().setPlan('TRIAL');
          } else {
            usePlanStore.getState().setPlan('PRO');
          }

          const authUser = { ...appUser, authProvider: appUser.authProvider || 'PASSWORD', organization };
          set({ currentUser: authUser, isAuthenticated: true, isLoading: false, error: null });
          return { success: true, role: authUser.role };
        }

        // 2. Check demo accounts
        const demo = demoCredentials.find(
          (d) => d.email.toLowerCase().trim() === emailLower && d.password === credentials.password
        );

        if (demo) {
          const appUsers = useAppStore.getState().users;
          const user =
            appUsers.find((u) => u.id === demo.userId) ||
            users.find((u) => u.id === demo.userId) ||
            (demo.role === 'ADMIN'
              ? {
                  id: demo.userId || 'u-admin-01',
                  organizationId: organization.id,
                  employeeId: 'EMP0001',
                  name: 'Administrator',
                  email: demo.email,
                  role: 'ADMIN',
                  status: 'ACTIVE',
                  avatarColor: '#172554',
                  jobTitle: 'System Administrator',
                  createdAt: '2024-01-01T00:00:00Z',
                  lastActiveAt: new Date().toISOString(),
                  authProvider: 'PASSWORD',
                  organization
                }
              : null);

          if (!user || user.status !== 'ACTIVE') {
            set({ isLoading: false, error: 'Account is not active. Please check your invitation email.' });
            return { success: false };
          }

          if (user.role !== 'ADMIN' && demo.email !== 'trial@demo.com') {
            const errMsg = 'Password login is restricted to Administrators only. Please sign in via Microsoft Entra ID.';
            set({ isLoading: false, error: errMsg });
            return { success: false, error: errMsg };
          }

          // Automatic Plan Mapping based on demo credential
          if (demo.email === 'trial@demo.com') {
            usePlanStore.getState().setPlan('TRIAL');
          } else {
            usePlanStore.getState().setPlan('PRO');
          }

          const authUser = { ...user, authProvider: user.authProvider || 'PASSWORD', organization };
          set({ currentUser: authUser, isAuthenticated: true, isLoading: false, error: null });
          return { success: true, role: user.role };
        }

        set({ isLoading: false, error: 'Invalid email or password.' });
        return { success: false };
      },

      loginWithSSO: async (claim) => {
        set({ isLoading: true, error: null });
        await new Promise((r) => setTimeout(r, 700));

        const emailLower = claim.email.toLowerCase().trim();
        const providerMap = {
          google: 'GOOGLE',
          microsoft: 'MICROSOFT',
          okta: 'OKTA',
          saml: 'SAML'
        };
        const authProvider = providerMap[claim.provider] || 'GOOGLE';

        // 1. Check existing app users
        const appUsers = useAppStore.getState().users;
        const existingUser = appUsers.find((u) => u.email.toLowerCase().trim() === emailLower);

        if (existingUser) {
          if (existingUser.status !== 'ACTIVE') {
            const errMsg = 'Account is not active. Please contact your organization administrator.';
            set({ isLoading: false, error: errMsg });
            return { success: false, error: errMsg };
          }

          // Update user's auth provider and lastActive
          useAppStore.getState().updateUser(existingUser.id, {
            authProvider,
            ssoExternalId: claim.id,
            lastActiveAt: new Date().toISOString()
          });

          useAppStore.getState().addActivity({
            organizationId: organization.id,
            userId: existingUser.id,
            action: `signed in via SSO (${claim.provider.toUpperCase()})`,
            entityType: 'USER',
            entityId: existingUser.id,
            entityTitle: existingUser.name,
            createdAt: new Date().toISOString()
          });

          authApi.recordMemberLogin({
            userId: existingUser.id,
            email: existingUser.email,
            name: existingUser.name,
            authProvider: authProvider || 'SSO',
            employeeId: existingUser.employeeId,
          });

          const authUser = {
            ...existingUser,
            authProvider,
            ssoExternalId: claim.id,
            organization
          };

          set({ currentUser: authUser, isAuthenticated: true, isLoading: false, error: null });
          return { success: true, role: authUser.role, isNewUser: false };
        }

        // 2. Check demo accounts
        const demo = demoCredentials.find((d) => d.email.toLowerCase().trim() === emailLower);
        if (demo) {
          const user = users.find((u) => u.id === demo.userId);
          if (user && user.status === 'ACTIVE') {
            const updatedUser = {
              ...user,
              authProvider,
              ssoExternalId: claim.id,
              lastActiveAt: new Date().toISOString()
            };

            // Add or update in appStore
            const inApp = appUsers.some((u) => u.id === user.id);
            if (!inApp) {
              useAppStore.setState((s) => ({ users: [...s.users, updatedUser] }));
            } else {
              useAppStore.getState().updateUser(user.id, { authProvider, ssoExternalId: claim.id });
            }

            useAppStore.getState().addActivity({
              organizationId: organization.id,
              userId: user.id,
              action: `signed in via SSO (${claim.provider.toUpperCase()})`,
              entityType: 'USER',
              entityId: user.id,
              entityTitle: user.name,
              createdAt: new Date().toISOString()
            });

            const authUser = { ...updatedUser, organization };
            set({ currentUser: authUser, isAuthenticated: true, isLoading: false, error: null });
            return { success: true, role: user.role, isNewUser: false };
          }
        }

        // 3. User does not exist -> JIT Provisioning
        const ssoSettings = useSSOStore.getState().settings;
        if (!ssoSettings.jitProvisioningEnabled) {
          const errMsg = 'Account does not exist and Just-In-Time (JIT) provisioning is disabled for this organization.';
          set({ isLoading: false, error: errMsg });
          return { success: false, error: errMsg };
        }

        const avatarColors = ['#2563eb', '#7c3aed', '#0f766e', '#be185d', '#d97706', '#059669', '#0891b2', '#172554'];
        const randomColor = avatarColors[Math.floor(Math.random() * avatarColors.length)];
        const assignedRole = claim.roleHint || ssoSettings.defaultRole || 'MEMBER';

        const roleDefaultJobTitles = {
          ADMIN: 'Administrator',
          PROJECT_MANAGER: 'Project Manager',
          MEMBER: 'Software Engineer'
        };

        const newUser = {
          id: `u-sso-${Date.now()}`,
          organizationId: organization.id,
          employeeId: `EMP${Math.floor(2000 + Math.random() * 7999)}`,
          name: claim.name.trim() || emailLower.split('@')[0],
          email: emailLower,
          role: assignedRole,
          status: 'ACTIVE',
          avatarColor: randomColor,
          avatarUrl: claim.avatarUrl,
          jobTitle: claim.jobTitle || roleDefaultJobTitles[assignedRole],
          authProvider,
          ssoExternalId: claim.id,
          createdAt: new Date().toISOString(),
          lastActiveAt: new Date().toISOString()
        };

        // Add to appStore users
        useAppStore.setState((s) => ({
          users: [...s.users, newUser]
        }));

        // Log audit activity
        useAppStore.getState().addActivity({
          organizationId: organization.id,
          userId: newUser.id,
          action: `provisioned via JIT SSO and signed in (${claim.provider.toUpperCase()})`,
          entityType: 'USER',
          entityId: newUser.id,
          entityTitle: newUser.name,
          createdAt: new Date().toISOString()
        });

        authApi.recordMemberLogin({
          userId: newUser.id,
          email: newUser.email,
          name: newUser.name,
          authProvider: authProvider || 'SSO',
          employeeId: newUser.employeeId,
        });

        const authUser = { ...newUser, organization };
        set({ currentUser: authUser, isAuthenticated: true, isLoading: false, error: null });
        return { success: true, role: newUser.role, isNewUser: true };
      },

      register: async (data) => {
        set({ isLoading: true, error: null });
        await new Promise((r) => setTimeout(r, 600));

        const emailLower = data.email.toLowerCase().trim();
        const existingDemo = demoCredentials.some((d) => d.email.toLowerCase().trim() === emailLower);
        const existingReg = (get().registeredAccounts || []).some(
          (r) => r.email.toLowerCase().trim() === emailLower
        );
        const existingAppUser = useAppStore.getState().users.some(
          (u) => u.email.toLowerCase().trim() === emailLower
        );

        if (existingDemo || existingReg || existingAppUser) {
          const errMsg = 'An account with this email already exists.';
          set({ isLoading: false, error: errMsg });
          return { success: false, error: errMsg };
        }

        const avatarColors = ['#2563eb', '#7c3aed', '#0f766e', '#be185d', '#d97706', '#059669', '#0891b2', '#172554'];
        const randomColor = avatarColors[Math.floor(Math.random() * avatarColors.length)];

        const roleDefaultJobTitles = {
          ADMIN: 'Administrator',
          PROJECT_MANAGER: 'Project Manager',
          MEMBER: 'Software Engineer'
        };

        const newUser = {
          id: `u-reg-${Date.now()}`,
          organizationId: organization.id,
          employeeId: `EMP${Math.floor(1000 + Math.random() * 9000)}`,
          name: data.name.trim(),
          email: emailLower,
          role: data.role,
          status: 'ACTIVE',
          teamId: data.teamId,
          avatarColor: randomColor,
          jobTitle: data.jobTitle?.trim() || roleDefaultJobTitles[data.role],
          createdAt: new Date().toISOString(),
          lastActiveAt: new Date().toISOString()
        };

        // Add to appStore users list
        useAppStore.setState((s) => ({
          users: [...s.users, newUser]
        }));

        // Log activity
        useAppStore.getState().addActivity({
          organizationId: organization.id,
          userId: newUser.id,
          action: 'registered a new user account',
          entityType: 'USER',
          entityId: newUser.id,
          entityTitle: newUser.name,
          createdAt: new Date().toISOString()
        });

        const newAccount = {
          email: emailLower,
          password: data.password,
          user: newUser
        };

        const authUser = { ...newUser, organization };
        set((s) => ({
          registeredAccounts: [...(s.registeredAccounts || []), newAccount],
          currentUser: authUser,
          isAuthenticated: true,
          isLoading: false,
          error: null
        }));

        return { success: true, role: newUser.role };
      },

      handleTokenResponse: async (entraAccessToken) => {
        const { token, user } = await authApi.verifyMicrosoftToken(entraAccessToken);

        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.removeItem('flowexec_logged_out');
        }

        const appUsers = useAppStore.getState().users;
        const exists = appUsers.some((u) => u.id === user.id || u.email.toLowerCase() === user.email.toLowerCase());
        if (!exists) {
          useAppStore.setState((s) => ({
            users: [...s.users, { ...user, organization }],
          }));
        } else {
          useAppStore.getState().updateUser(user.id, {
            lastActiveAt: new Date().toISOString(),
            authProvider: 'MICROSOFT',
          });
        }

        const approvedModules = user.approvedModules || (user.role === 'ADMIN' ? ['PROJECT_MANAGEMENT'] : []);
        const authUser = {
          ...user,
          organization,
          approvedModules,
          hasModuleAccess: approvedModules.length > 0 || user.role === 'ADMIN',
        };
        usePlanStore.getState().setPlan('PRO');

        set({
          currentUser: authUser,
          isAuthenticated: true,
          token,
          isLoading: false,
          error: null,
        });

        return {
          success: true,
          role: user.role,
          status: user.status,
          user: authUser,
          approvedModules,
          hasModuleAccess: authUser.hasModuleAccess,
        };
      },

      loginWithMicrosoft: async () => {
        set({ isLoading: true, error: null });
        try {
          clearStaleInteractionStatus();
          const instance = await getInitializedMsalInstance();
          if (instance?.controller?.browserStorage) {
            try {
              instance.controller.browserStorage.setInteractionInProgress(false);
            } catch {}
          }
          let tokenResponse;

          const req = {
            ...loginRequest,
            redirectUri: msalConfig.auth.redirectUri || (typeof window !== 'undefined' ? `${window.location.origin}/` : 'http://localhost:5185/'),
            overrideInteractionInProgress: true,
          };

          const accounts = instance.getAllAccounts();
          if (accounts.length > 0) {
            try {
              tokenResponse = await instance.acquireTokenSilent({
                ...req,
                account: accounts[0],
              });
            } catch {
              tokenResponse = await instance.loginPopup(req);
            }
          } else {
            tokenResponse = await instance.loginPopup(req);
          }

          let entraToken = null;
          if (tokenResponse?.account) {
            try {
              const apiRes = await instance.acquireTokenSilent({
                ...apiTokenRequest,
                account: tokenResponse.account,
              });
              entraToken = apiRes.accessToken;
            } catch {}
          }
          if (!entraToken) {
            entraToken = tokenResponse?.idToken || tokenResponse?.accessToken;
          }

          return await get().handleTokenResponse(entraToken);
        } catch (err) {
          console.error('[authStore] Microsoft login error:', err);
          let errMsg = err.message || 'Microsoft authentication failed. Please try again.';

          if (errMsg.includes('interaction_in_progress')) {
            clearStaleInteractionStatus();
            errMsg = 'A previous login interaction was interrupted. The login state has been reset. Please click Continue with Microsoft again.';
          } else if (errMsg.includes('timed_out') || errMsg.includes('popup_window_error') || errMsg.includes('empty_window_error')) {
            errMsg = 'The Microsoft login pop-up window timed out or was blocked by your browser. Please allow pop-ups or use the redirect button.';
          } else if (errMsg.includes('user_cancelled')) {
            errMsg = 'Login was cancelled. Please click Continue with Microsoft to try again.';
          }

          set({
            isLoading: false,
            error: errMsg,
            isAuthenticated: false,
            currentUser: null,
            token: null,
          });
          return { success: false, error: errMsg };
        }
      },

      loginWithMicrosoftRedirect: async () => {
        set({ isLoading: true, error: null });
        try {
          clearStaleInteractionStatus();
          const instance = await getInitializedMsalInstance();
          if (instance?.controller?.browserStorage) {
            try {
              instance.controller.browserStorage.setInteractionInProgress(false);
            } catch {}
          }
          const redirectUri = msalConfig.auth.redirectUri || (typeof window !== 'undefined' ? `${window.location.origin}/` : 'http://localhost:5185/');
          await instance.loginRedirect({
            ...loginRequest,
            redirectUri,
            redirectStartPage: redirectUri,
            prompt: 'select_account',
          });
        } catch (err) {
          console.error('[authStore] Microsoft redirect error:', err);
          let errMsg = err.message || 'Microsoft authentication failed.';
          if (errMsg.includes('interaction_in_progress')) {
            clearStaleInteractionStatus();
            errMsg = 'A previous login interaction was interrupted. The login state has been reset. Please click Continue with Microsoft again.';
          }
          set({ isLoading: false, error: errMsg });
        }
      },

      verifySession: async () => {
        const { token, isAuthenticated } = get();
        if (!token) {
          return false;
        }
        if (!isAuthenticated) {
          set({ isLoading: true });
        }
        try {
          const user = await authApi.getCurrentUser(token);
          const approvedModules = user.approvedModules || (user.role === 'ADMIN' ? ['PROJECT_MANAGEMENT'] : []);
          const authUser = {
            ...user,
            organization,
            approvedModules,
            hasModuleAccess: approvedModules.length > 0 || user.role === 'ADMIN',
          };
          set({ currentUser: authUser, isAuthenticated: true, isLoading: false, error: null });
          return true;
        } catch {
          await get().logout();
          set({ isLoading: false });
          return false;
        }
      },

      fetchAvailableModules: async () => {
        const { token } = get();
        const modules = await authApi.getAvailableModules(token);
        set({ availableModules: modules });
        return modules;
      },

      fetchMyAccessRequests: async () => {
        const { token } = get();
        if (!token) return [];
        const requests = await authApi.getMyAccessRequests(token);
        set({ myAccessRequests: requests });
        return requests;
      },

      requestModuleAccess: async ({ moduleKey, reason }) => {
        const { token } = get();
        if (!token) throw new Error('Authentication required');
        const req = await authApi.createAccessRequest(token, { moduleKey, reason });
        await get().fetchMyAccessRequests();
        return req;
      },

      cancelModuleAccessRequest: async (requestId) => {
        const { token } = get();
        if (!token) throw new Error('Authentication required');
        const req = await authApi.cancelAccessRequest(token, requestId);
        await get().fetchMyAccessRequests();
        return req;
      },

      loginAdminWithCredentials: async (username, password) => {
        return get().login({ email: username, password });
      },

      logout: async () => {
        const token = get().token;

        // 1. Instantly clear local storage and reset authentication state
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('auth-storage');
        }
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.setItem('flowexec_logged_out', 'true');
        }
        clearStaleInteractionStatus();
        set({ currentUser: null, isAuthenticated: false, token: null, error: null });

        // 2. Terminate backend session if token exists
        if (token) {
          try {
            await authApi.logout(token);
          } catch {}
        }

        // 3. Clear MSAL active account without hanging popups
        try {
          const instance = await getInitializedMsalInstance();
          if (instance) {
            try {
              instance.setActiveAccount(null);
            } catch {}
          }
        } catch {}
      },

      clearError: () => set({ error: null }),

      refreshCurrentUser: async () => {
        const { token, currentUser } = get();
        let resolvedToken = token;
        if (!resolvedToken && typeof window !== 'undefined' && window.localStorage) {
          try {
            const raw = window.localStorage.getItem('auth-storage');
            if (raw) resolvedToken = JSON.parse(raw)?.state?.token;
          } catch {}
        }
        if (!currentUser || !resolvedToken) return null;

        // 1. If we have a token, fetch authoritative profile from backend /api/auth/me
        if (resolvedToken) {
          try {
            const me = await authApi.getCurrentUser(resolvedToken);
            if (me && me.id) {
              const approvedModules = me.approvedModules || (me.role === 'ADMIN' ? ['PROJECT_MANAGEMENT'] : []);
              const updatedAuthUser = {
                ...currentUser,
                ...me,
                organization: currentUser.organization || organization,
                approvedModules,
                hasModuleAccess: approvedModules.length > 0 || me.role === 'ADMIN',
              };
              if (me.role !== currentUser.role || me.status !== currentUser.status || me.jobTitle !== currentUser.jobTitle) {
                set({ currentUser: updatedAuthUser });
              }
              return updatedAuthUser;
            }
          } catch (err) {
            console.warn('[authStore] Failed to refresh current user via /api/auth/me:', err);
          }
        }

        // 2. Fallback: match by email or id in appStore users list
        try {
          const appUsers = useAppStore.getState().users;
          if (Array.isArray(appUsers) && appUsers.length > 0) {
            const dbUser = appUsers.find(
              (u) =>
                u.id === currentUser.id ||
                (u.email && currentUser.email && u.email.toLowerCase() === currentUser.email.toLowerCase())
            );
            if (dbUser && (dbUser.role !== currentUser.role || dbUser.status !== currentUser.status || dbUser.jobTitle !== currentUser.jobTitle)) {
              const updatedAuthUser = {
                ...currentUser,
                ...dbUser,
              };
              set({ currentUser: updatedAuthUser });
              return updatedAuthUser;
            }
          }
        } catch {}

        return currentUser;
      },

      updateCurrentUser: (updates) => {
        set((state) => ({
          currentUser: state.currentUser ? { ...state.currentUser, ...updates } : null
        }));
      }
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        currentUser: state.currentUser,
        isAuthenticated: state.isAuthenticated,
        registeredAccounts: state.registeredAccounts,
        token: state.token,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          // If stored session has no valid token, ensure state is not authenticated
          if (!state.token) {
            state.currentUser = null;
            state.isAuthenticated = false;
            state.token = null;
          }
          if (state.currentUser) {
            const isTrialName = state.currentUser.name === 'Trial Explorer';
            state.currentUser = {
              ...state.currentUser,
              name: isTrialName ? 'Alex Taylor' : state.currentUser.name,
              jobTitle: isTrialName ? 'Software Engineer' : state.currentUser.jobTitle,
              organization
            };
          }
        }
      }
    }
  )
);