import type { ApiMessage } from '../api/types';

import { getBobrGramMessageProtection } from '../util/bobrProtection';
import useBobrGramSetting from './useBobrGramSetting';

export default function useBobrGramMessageProtection(
  message: ApiMessage | undefined,
  isProtected: boolean | undefined,
  isPageMediaProtected?: boolean,
) {
  const isAntiRestrictEnabled = useBobrGramSetting('antiRestrict');
  return getBobrGramMessageProtection(message, isProtected, isAntiRestrictEnabled, isPageMediaProtected);
}
