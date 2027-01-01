import type { ApiMessage } from '../api/types';

/**
 * Anti-Restrict only relaxes the ordinary message/chat protection flag used by copy and save UI.
 * TTL, paid media and explicit page-media protection remain enforced.
 */
export function getBobrGramMessageProtection(
  message: ApiMessage | undefined,
  isProtected: boolean | undefined,
  isAntiRestrictEnabled: boolean,
  isPageMediaProtected?: boolean,
) {
  if (isPageMediaProtected) return true;
  if (!message) return Boolean(isProtected);

  const hasSafeguard = message.content?.ttlSeconds !== undefined || Boolean(message.content?.paidMedia);
  if (hasSafeguard) return true;

  return isAntiRestrictEnabled ? false : Boolean(isProtected);
}
