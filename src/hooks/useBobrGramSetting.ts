import { useEffect, useState } from '../lib/teact/teact';

import type { BobrGramSetting } from '../util/bobrGram';

import { isBobrGramSettingEnabled, subscribeToBobrGramSetting } from '../util/bobrGram';

export default function useBobrGramSetting(setting: BobrGramSetting) {
  const [isEnabled, setIsEnabled] = useState(() => isBobrGramSettingEnabled(setting));

  useEffect(() => subscribeToBobrGramSetting(setting, setIsEnabled), [setting]);

  return isEnabled;
}
