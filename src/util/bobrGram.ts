const ANTI_DELETE_MESSAGES_STORAGE_KEY = 'bobrgram-anti-delete-messages';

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
