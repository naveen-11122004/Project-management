import { useAppStore } from '../../store/appStore';

// Shared width rules for the resizable navigation sidebar (AppShell + Sidebar).
export const SIDEBAR_MIN_WIDTH = 56;
export const SIDEBAR_MAX_WIDTH = 336;
export const SIDEBAR_EXPANDED_WIDTH = 256;
// Default is CLOSED (collapsed 56px icon rail)
export const SIDEBAR_DEFAULT_WIDTH = 56;
// At or below this width the sidebar switches to the icon-only layout.
export const SIDEBAR_ICON_ONLY_BELOW = 90;
export const SIDEBAR_WIDTH_STORAGE_KEY = 'sidebar_width_v5';

export const clampSidebarWidth = (width) =>
  Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, Math.round(width)));

export const readSidebarWidth = () => {
  try {
    const val = useAppStore.getState()?.userPreferences?.[SIDEBAR_WIDTH_STORAGE_KEY];
    const parsed = Number(val);
    if (val !== undefined && val !== null && Number.isFinite(parsed)) {
      return clampSidebarWidth(parsed);
    }
  } catch {
    /* fallback to default */
  }
  return SIDEBAR_DEFAULT_WIDTH;
};

export const storeSidebarWidth = (width) => {
  try {
    useAppStore.getState()?.setUserPreference?.(SIDEBAR_WIDTH_STORAGE_KEY, clampSidebarWidth(width));
  } catch {
    /* ignore */
  }
};
