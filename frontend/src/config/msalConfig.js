import { PublicClientApplication, LogLevel } from '@azure/msal-browser';

const tenantId = import.meta.env.VITE_ENTRA_TENANT_ID || '19096956-9d26-4f1d-bd2f-1ebef9b9fd7b';
const clientId = import.meta.env.VITE_ENTRA_CLIENT_ID || '7ed9cac1-42a3-4f2c-a8da-b0d40ce355f9';
const apiScope = import.meta.env.VITE_ENTRA_API_SCOPE || 'api://7ed9cac1-42a3-4f2c-a8da-b0d40ce355f9/access_as_user';

// Determine redirect URI: use configured URI or default to the Azure registered URI
const getRedirectUri = () => {
  const configured = import.meta.env.VITE_ENTRA_REDIRECT_URI;
  if (configured) {
    return configured;
  }
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    const isAgile = window.location.pathname.startsWith('/agile');
    return `${window.location.origin}${isAgile ? '/agile/' : '/'}`;
  }
  return 'http://localhost:5185/';
};

const getPostLogoutRedirectUri = () => {
  if (typeof window === 'undefined' || !window.location || !window.location.href) {
    return 'http://localhost:5185/login';
  }
  try {
    const isAgile = window.location.pathname.startsWith('/agile');
    return new URL(isAgile ? '/agile/login' : '/login', window.location.origin).href;
  } catch {
    return 'http://localhost:5185/login';
  }
};

const isSessionStorageAvailable = () => {
  try {
    return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';
  } catch {
    return false;
  }
};

export const msalConfig = {
  auth: {
    clientId,
    authority: `https://login.microsoftonline.com/${tenantId}`,
    redirectUri: getRedirectUri(),
    postLogoutRedirectUri: getPostLogoutRedirectUri(),
    navigateToLoginRequestUrl: false,
  },
  cache: {
    cacheLocation: 'localStorage',
    storeAuthStateInCookie: true,
  },
  system: {
    loggerOptions: {
      logLevel: LogLevel.Warning,
      loggerCallback: (level, message, containsPii) => {
        if (containsPii) return;
        if (level === LogLevel.Error) {
          console.error('[MSAL]', message);
        }
      },
      piiLoggingEnabled: false,
    },
  },
};

export const loginRequest = {
  scopes: ['openid', 'profile', 'email'],
  prompt: 'select_account',
  redirectUri: getRedirectUri(),
};

export const apiTokenRequest = {
  scopes: [apiScope],
};

let _instance = null;
let _initPromise = null;
let _redirectPromise = null;

// Snapshot initial URL hash and search upon bundle load before any routing library can strip them
const initialHash = typeof window !== 'undefined' && window.location ? window.location.hash : null;
const initialSearch = typeof window !== 'undefined' && window.location ? window.location.search : null;

export function hasAuthParamsInUrl() {
  if (typeof window === 'undefined' || !window.location) return false;
  const hash = window.location.hash || initialHash || '';
  const search = window.location.search || initialSearch || '';
  const href = window.location.href || '';

  // Also check if MSAL has a cached hash or pending interaction in sessionStorage
  let hasCachedRedirect = false;
  try {
    if (window.sessionStorage) {
      hasCachedRedirect = !!(
        window.sessionStorage.getItem('msal.urlHash') ||
        window.sessionStorage.getItem('msal.interaction.status')
      );
    }
  } catch {}

  return (
    hasCachedRedirect ||
    hash.includes('code=') ||
    hash.includes('error=') ||
    hash.includes('id_token=') ||
    hash.includes('access_token=') ||
    hash.includes('state=') ||
    search.includes('code=') ||
    search.includes('error=') ||
    search.includes('state=') ||
    href.includes('code=') ||
    href.includes('error=')
  );
}

export function clearStaleInteractionStatus() {
  if (typeof window === 'undefined') return;
  try {
    // 1. Reset MSAL internal in-memory interaction status if controller exists
    if (_instance?.controller?.browserStorage) {
      try {
        _instance.controller.browserStorage.setInteractionInProgress(false);
      } catch {}
    }

    // 2. Clear sessionStorage keys
    if (window.sessionStorage) {
      const keysToRemove = [];
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const key = window.sessionStorage.key(i);
        if (
          key &&
          (key.startsWith('msal.') ||
            key.includes('interaction.status') ||
            key.includes('interaction_status') ||
            key.includes('request.state') ||
            key.includes('state.match'))
        ) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => {
        try {
          window.sessionStorage.removeItem(k);
        } catch {}
      });
    }

    // 3. Clear localStorage temporary keys
    if (window.localStorage) {
      const keysToRemove = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (
          key &&
          (key.includes('interaction.status') ||
            key.includes('interaction_status') ||
            key.includes('request.state') ||
            key.includes('state.match'))
        ) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => {
        try {
          window.localStorage.removeItem(k);
        } catch {}
      });
    }

    // 4. Clear cookies
    if (typeof document !== 'undefined' && document.cookie) {
      document.cookie.split(';').forEach((c) => {
        const name = c.trim().split('=')[0];
        if (name && (name.startsWith('msal.') || name.includes('interaction.status'))) {
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
        }
      });
    }

    _redirectPromise = null;
  } catch (err) {
    console.warn('[MSAL] clearStaleInteractionStatus error:', err);
  }
}

export function getMsalInstance() {
  if (!_instance) {
    _instance = new PublicClientApplication(msalConfig);
    if (typeof window !== 'undefined') {
      window.msalInstance = _instance;
      window.msal = _instance;
    }
  }
  return _instance;
}

export async function getInitializedMsalInstance() {
  const instance = getMsalInstance();
  if (!_initPromise) {
    _initPromise = instance.initialize().then(() => {
      if (typeof window !== 'undefined') {
        window.msalInstance = instance;
        window.msal = instance;
      }
      return instance;
    });
  }
  return _initPromise;
}

export async function handleRedirectPromiseSingleton() {
  if (!_redirectPromise) {
    _redirectPromise = (async () => {
      try {
        const instance = await getInitializedMsalInstance();
        const currentHash = (typeof window !== 'undefined' && window.location && window.location.hash) ? window.location.hash : '';
        const currentSearch = (typeof window !== 'undefined' && window.location && window.location.search) ? window.location.search : '';

        // In MSAL v5, pass navigateToLoginRequestUrl: false so MSAL processes
        // the response immediately without navigating to the previous start page
        // and losing the hash fragment.
        let options = {
          navigateToLoginRequestUrl: false,
        };
        if (!currentHash && !currentSearch && initialHash) {
          options.hash = initialHash;
        }

        const res = await instance.handleRedirectPromise(options);
        return res;
      } catch (err) {
        console.warn('[MSAL] handleRedirectPromise error caught:', err);
        return null;
      }
    })();
  }
  return _redirectPromise;
}

export function clearMsalStorage() {
  if (typeof window === 'undefined') return;
  try {
    clearStaleInteractionStatus();
    if (_instance) {
      try {
        _instance.setActiveAccount(null);
      } catch {}
    }
    if (window.localStorage) {
      const keysToRemove = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (
          key &&
          (key.startsWith('msal.') ||
            key.includes(clientId) ||
            key.startsWith('login.windows.net') ||
            key.startsWith('login.microsoftonline.com'))
        ) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    }
    if (window.sessionStorage) {
      window.sessionStorage.clear();
      window.sessionStorage.setItem('flowexec_logged_out', 'true');
    }
    _redirectPromise = null;
  } catch (err) {
    console.warn('[MSAL] clearMsalStorage error:', err);
  }
}

// Eager initialization in browser runtime so MSAL is initialized immediately
if (typeof window !== 'undefined' && typeof document !== 'undefined' && typeof window.localStorage !== 'undefined') {
  getInitializedMsalInstance().catch(() => {});
}

export const msalInstance = {
  get current() {
    return getMsalInstance();
  },
  initialize: () => getInitializedMsalInstance(),
  getAllAccounts: () => getMsalInstance().getAllAccounts(),
  acquireTokenPopup: (req) => getMsalInstance().acquireTokenPopup(req),
  acquireTokenSilent: (req) => getMsalInstance().acquireTokenSilent(req),
  loginPopup: (req) => getMsalInstance().loginPopup(req),
  loginRedirect: (req) => getMsalInstance().loginRedirect(req),
  handleRedirectPromise: () => handleRedirectPromiseSingleton(),
  setActiveAccount: (acc) => getMsalInstance().setActiveAccount(acc),
};
