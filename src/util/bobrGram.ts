const ANTI_DELETE_MESSAGES_STORAGE_KEY = 'bobrgram-anti-delete-messages';
const GHOST_MODE_STORAGE_KEY = 'bobr_ghost_mode';
const GHOST_MODE_CHANGE_EVENT = 'bobr-ghost-mode-change';
export const SMART_VIDEO_LINKS_STORAGE_KEY = 'bobr_smart_video_links';
const SMART_VIDEO_LINKS_CHANGE_EVENT = 'bobr-smart-video-links-change';

let ghostMode = false;
let smartVideoLinks = true;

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

export function isSmartVideoLinksEnabled() {
  if (typeof window === 'undefined') return smartVideoLinks;

  try {
    const stored = localStorage.getItem(SMART_VIDEO_LINKS_STORAGE_KEY);
    smartVideoLinks = stored !== 'false';
  } catch {
    // Keep the in-memory default when storage is unavailable.
  }
  return smartVideoLinks;
}

export function setSmartVideoLinksEnabled(isEnabled: boolean) {
  smartVideoLinks = isEnabled;
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(SMART_VIDEO_LINKS_STORAGE_KEY, String(isEnabled));
  } catch {
    // The toggle still works for the current screen when storage is unavailable.
  }
  window.dispatchEvent(new CustomEvent(SMART_VIDEO_LINKS_CHANGE_EVENT, { detail: isEnabled }));
}

export function subscribeToSmartVideoLinks(callback: (isEnabled: boolean) => void) {
  if (typeof window === 'undefined') return () => undefined;

  const handleChange = (event: Event) => {
    callback((event as CustomEvent<boolean>).detail);
  };
  window.addEventListener(SMART_VIDEO_LINKS_CHANGE_EVENT, handleChange);
  return () => window.removeEventListener(SMART_VIDEO_LINKS_CHANGE_EVENT, handleChange);
}
