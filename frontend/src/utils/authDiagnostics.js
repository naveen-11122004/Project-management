/**
 * FlowExec Microsoft Entra ID Authentication Diagnostic Logger
 * Traces Stages A through K across interactive login, redirects, and session restoration.
 * Persists diagnostic history in sessionStorage so details survive page reloads and redirects.
 */

const STORAGE_KEY = 'flowexec_auth_diagnostics_log';

function getPersistedLogs() {
  if (typeof window === 'undefined' || !window.sessionStorage) return [];
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function persistLogs(logs) {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(logs.slice(-50)));
  } catch {}
}

export const STAGES = {
  STAGE_A: 'A. Microsoft interactive login started',
  STAGE_B: 'B. Microsoft redirect response received',
  STAGE_C: 'C. MSAL redirect response processed',
  STAGE_D: 'D. MSAL account identified',
  STAGE_E: 'E. API access token acquisition started',
  STAGE_F: 'F. API access token acquired successfully',
  STAGE_G: 'G. Backend /api/auth/microsoft request sent',
  STAGE_H: 'H. Backend token validation succeeded or failed',
  STAGE_I: 'I. Backend user and permissions returned',
  STAGE_J: 'J. Zustand authentication state updated',
  STAGE_K: 'K. Post-login navigation executed',
};

export function logAuthStage(stageKey, status, details = {}) {
  const stageName = STAGES[stageKey] || stageKey;
  const timestamp = new Date().toISOString();

  // Sanitize details: strictly remove any tokens, secrets, or passwords
  const sanitized = { ...details };
  delete sanitized.accessToken;
  delete sanitized.idToken;
  delete sanitized.token;
  delete sanitized.password;
  delete sanitized.secret;
  delete sanitized.client_secret;

  const entry = {
    timestamp,
    stage: stageKey,
    stageName,
    status, // 'PASS' | 'FAIL' | 'START'
    details: sanitized,
  };

  const logs = getPersistedLogs();
  logs.push(entry);
  persistLogs(logs);

  if (typeof window !== 'undefined') {
    window.__FLOWEXEC_AUTH_DIAGNOSTICS__ = logs;
  }

  const color = status === 'PASS' ? '#10b981' : status === 'FAIL' ? '#ef4444' : '#3b82f6';
  console.log(
    `%c[AUTH_DIAGNOSTIC] [${stageKey}] ${status}: ${stageName}`,
    `color: ${color}; font-weight: bold;`,
    sanitized
  );

  return entry;
}

export function getDiagnosticHistory() {
  return getPersistedLogs();
}

export function clearDiagnosticHistory() {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    window.sessionStorage.removeItem(STORAGE_KEY);
    window.__FLOWEXEC_AUTH_DIAGNOSTICS__ = [];
  }
}

if (typeof window !== 'undefined') {
  window.getFlowExecDiagnostics = getDiagnosticHistory;
  window.clearFlowExecDiagnostics = clearDiagnosticHistory;
  window.__FLOWEXEC_AUTH_DIAGNOSTICS__ = getPersistedLogs();
}

