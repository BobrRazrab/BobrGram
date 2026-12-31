const ANTI_DELETE_MESSAGES_STORAGE_KEY = 'bobrgram-anti-delete-messages';
const GHOST_MODE_STORAGE_KEY = 'bobr_ghost_mode';
const GHOST_MODE_CHANGE_EVENT = 'bobr-ghost-mode-change';

export const BOBR_ANTI_EDIT_STORAGE_KEY = 'bobr_anti_edit';
export const BOBR_SHOW_SECONDS_STORAGE_KEY = 'bobr_show_seconds';
export const BOBR_FREE_TRANSLATE_STORAGE_KEY = 'bobr_free_translate';

const BOBR_SETTING_CHANGE_EVENT = 'bobr-setting-change';

export type BobrGramSetting = 'antiEdit' | 'showSeconds' | 'freeTranslate';

type BobrGramSettingChange = {
  setting: BobrGramSetting;
  isEnabled: boolean;
};

const settingStorageKeys: Record<BobrGramSetting, string> = {
  antiEdit: BOBR_ANTI_EDIT_STORAGE_KEY,
  showSeconds: BOBR_SHOW_SECONDS_STORAGE_KEY,
  freeTranslate: BOBR_FREE_TRANSLATE_STORAGE_KEY,
};

const settingValues: Record<BobrGramSetting, boolean> = {
  antiEdit: true,
  showSeconds: true,
  freeTranslate: true,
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
    settingValues[setting] = localStorage.getItem(settingStorageKeys[setting]) !== 'false';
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

export function isFreeTranslateEnabled() {
  return isBobrGramSettingEnabled('freeTranslate');
}
