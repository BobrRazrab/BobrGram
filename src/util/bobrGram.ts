const ANTI_DELETE_MESSAGES_STORAGE_KEY = 'bobrgram-anti-delete-messages';
const GHOST_MODE_STORAGE_KEY = 'bobr_ghost_mode';
const GHOST_MODE_CHANGE_EVENT = 'bobr-ghost-mode-change';

export const BOBR_ANTI_EDIT_STORAGE_KEY = 'bobr_anti_edit';
export const BOBR_SHOW_SECONDS_STORAGE_KEY = 'bobr_show_seconds';
export const BOBR_ANTI_RESTRICT_STORAGE_KEY = 'bobr_anti_restrict';
export const BOBR_ONLINE_TRACKER_STORAGE_KEY = 'bobr_online_tracker_enabled';
export const BOBR_ONLINE_WATCHLIST_STORAGE_KEY = 'bobr_online_watchlist';

const BOBR_SETTING_CHANGE_EVENT = 'bobr-setting-change';
const BOBR_ONLINE_WATCHLIST_CHANGE_EVENT = 'bobr-online-watchlist-change';

export type BobrGramSetting = 'antiEdit' | 'showSeconds' | 'antiRestrict' | 'onlineTracker';

type BobrGramSettingChange = {
  setting: BobrGramSetting;
  isEnabled: boolean;
};

const settingStorageKeys: Record<BobrGramSetting, string> = {
  antiEdit: BOBR_ANTI_EDIT_STORAGE_KEY,
  showSeconds: BOBR_SHOW_SECONDS_STORAGE_KEY,
  antiRestrict: BOBR_ANTI_RESTRICT_STORAGE_KEY,
  onlineTracker: BOBR_ONLINE_TRACKER_STORAGE_KEY,
};

const settingValues: Record<BobrGramSetting, boolean> = {
  antiEdit: true,
  showSeconds: true,
  antiRestrict: true,
  onlineTracker: true,
};

let ghostMode = false;

export function isAntiDeleteMessagesEnabled() {
  try {
    return localStorage.getItem(ANTI_DELETE_MESSAGES_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setAntiDeleteMessagesEnabled(isEnabled: boolean) {
  try {
    localStorage.setItem(ANTI_DELETE_MESSAGES_STORAGE_KEY, String(isEnabled));
  } catch {
    // The toggle still works for the current screen when storage is unavailable.
  }
}

export function isGhostModeEnabled() {
  if (typeof window === 'undefined') return ghostMode;

  try {
    ghostMode = localStorage.getItem(GHOST_MODE_STORAGE_KEY) === 'true';
  } catch {
    // Workers and sandboxed previews can use the in-memory value instead.
  }
  return ghostMode;
}

export function setGhostModeEnabled(isEnabled: boolean) {
  ghostMode = isEnabled;
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(GHOST_MODE_STORAGE_KEY, String(isEnabled));
  } catch {
    // Keep the current screen and worker state when storage is unavailable.
  }
  window.dispatchEvent(new CustomEvent(GHOST_MODE_CHANGE_EVENT, { detail: isEnabled }));
}

export function subscribeToGhostMode(callback: (isEnabled: boolean) => void) {
  if (typeof window === 'undefined') return () => undefined;

  const handleChange = (event: Event) => {
    callback((event as CustomEvent<boolean>).detail);
  };
  window.addEventListener(GHOST_MODE_CHANGE_EVENT, handleChange);
  return () => window.removeEventListener(GHOST_MODE_CHANGE_EVENT, handleChange);
}

export function isBobrGramSettingEnabled(setting: BobrGramSetting) {
  if (typeof window === 'undefined') return settingValues[setting];

  try {
    const stored = localStorage.getItem(settingStorageKeys[setting]);
    if (stored?.length !== undefined) settingValues[setting] = stored !== 'false';
  } catch {
    // Keep the in-memory default when storage is unavailable.
  }
  return settingValues[setting];
}

export function setBobrGramSettingEnabled(setting: BobrGramSetting, isEnabled: boolean) {
  settingValues[setting] = isEnabled;
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(settingStorageKeys[setting], String(isEnabled));
  } catch {
    // The toggle still works for the current screen when storage is unavailable.
  }
  window.dispatchEvent(new CustomEvent<BobrGramSettingChange>(BOBR_SETTING_CHANGE_EVENT, {
    detail: { setting, isEnabled },
  }));
}

export function subscribeToBobrGramSetting(
  setting: BobrGramSetting, callback: (isEnabled: boolean) => void,
) {
  if (typeof window === 'undefined') return () => undefined;

  const handleChange = (event: Event) => {
    const detail = (event as CustomEvent<BobrGramSettingChange>).detail;
    if (detail.setting === setting) {
      callback(detail.isEnabled);
    }
  };
  window.addEventListener(BOBR_SETTING_CHANGE_EVENT, handleChange);
  return () => window.removeEventListener(BOBR_SETTING_CHANGE_EVENT, handleChange);
}

export function isAntiEditEnabled() {
  return isBobrGramSettingEnabled('antiEdit');
}

export function isShowSecondsEnabled() {
  return isBobrGramSettingEnabled('showSeconds');
}

export function isAntiRestrictEnabled() {
  return isBobrGramSettingEnabled('antiRestrict');
}

export function isOnlineTrackerEnabled() {
  return isBobrGramSettingEnabled('onlineTracker');
}

let onlineWatchlistCache: string[] | undefined;

export function getBobrOnlineWatchlist() {
  if (typeof window === 'undefined') return onlineWatchlistCache || [];

  try {
    const stored = localStorage.getItem(BOBR_ONLINE_WATCHLIST_STORAGE_KEY);
    if (!stored) return onlineWatchlistCache || [];

    const parsed: unknown = JSON.parse(stored);
    const ids = Array.isArray(parsed)
      ? parsed
      : (parsed && typeof parsed === 'object' && Array.isArray((parsed as { userIds?: unknown }).userIds)
        ? (parsed as { userIds: unknown[] }).userIds
        : []);
    onlineWatchlistCache = ids.filter((id): id is string => typeof id === 'string' && Boolean(id));
  } catch {
    // Keep the last usable list when storage is unavailable or malformed.
  }
  return onlineWatchlistCache || [];
}

export function isBobrOnlineWatchlistUser(userId: string, userIds?: string[]) {
  return (userIds || getBobrOnlineWatchlist()).includes(userId);
}

export function toggleBobrOnlineWatchlistUser(userId: string) {
  const current = getBobrOnlineWatchlist();
  const isWatched = current.includes(userId);
  const next = isWatched ? current.filter((id) => id !== userId) : [...current, userId];
  onlineWatchlistCache = next;

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(BOBR_ONLINE_WATCHLIST_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Keep the in-memory list when storage is unavailable.
    }
    window.dispatchEvent(new CustomEvent(BOBR_ONLINE_WATCHLIST_CHANGE_EVENT, {
      detail: { userId, isWatched: !isWatched },
    }));
  }

  return !isWatched;
}

export function subscribeToBobrOnlineWatchlist(callback: () => void) {
  if (typeof window === 'undefined') return () => undefined;

  window.addEventListener(BOBR_ONLINE_WATCHLIST_CHANGE_EVENT, callback);
  return () => window.removeEventListener(BOBR_ONLINE_WATCHLIST_CHANGE_EVENT, callback);
}
