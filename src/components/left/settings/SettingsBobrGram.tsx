import { memo, useEffect, useState } from '../../../lib/teact/teact';
import { getActions } from '../../../global';

import {
  isAntiDeleteMessagesEnabled, isGhostModeEnabled as getIsGhostModeEnabled,
  setAntiDeleteMessagesEnabled, setBobrGramSettingEnabled, subscribeToGhostMode,
} from '../../../util/bobrGram';

import useBobrGramSetting from '../../../hooks/useBobrGramSetting';
import useHistoryBack from '../../../hooks/useHistoryBack';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import Island from '../../gili/layout/Island';
import Checkbox from '../../ui/Checkbox';

type OwnProps = {
  isActive?: boolean;
  onReset: () => void;
};

const SettingsBobrGram = ({
  isActive,
  onReset,
}: OwnProps) => {
  const lang = useLang();
  const { setGhostMode } = getActions();

  const [isAntiDeleteEnabled, setIsAntiDeleteEnabled] = useState(isAntiDeleteMessagesEnabled);
  const [isGhostModeEnabled, setIsGhostModeEnabled] = useState(getIsGhostModeEnabled);
  const isAntiEditEnabled = useBobrGramSetting('antiEdit');
  const isShowSecondsEnabled = useBobrGramSetting('showSeconds');
  const isFreeTranslateEnabled = useBobrGramSetting('freeTranslate');

  useEffect(() => subscribeToGhostMode(setIsGhostModeEnabled), []);

  useHistoryBack({
    isActive,
    onBack: onReset,
  });

  const handleToggle = useLastCallback((checked: boolean) => {
    setAntiDeleteMessagesEnabled(checked);
    setIsAntiDeleteEnabled(checked);
  });

  const handleGhostModeToggle = useLastCallback((checked: boolean) => {
    setGhostMode({ isEnabled: checked });
  });

  const handleAntiEditToggle = useLastCallback((checked: boolean) => {
    setBobrGramSettingEnabled('antiEdit', checked);
  });

  const handleShowSecondsToggle = useLastCallback((checked: boolean) => {
    setBobrGramSettingEnabled('showSeconds', checked);
  });

  const handleFreeTranslateToggle = useLastCallback((checked: boolean) => {
    setBobrGramSettingEnabled('freeTranslate', checked);
  });

  return (
    <div className="settings-content custom-scroll">
      <Island>
        <Checkbox
          label={lang('BobrGramGhostMode')}
          subLabel={lang('BobrGramGhostModeDesc')}
          checked={isGhostModeEnabled}
          onCheck={handleGhostModeToggle}
        />
        <Checkbox
          label={lang('BobrGramAntiDelete')}
          subLabel={lang('BobrGramAntiDeleteDesc')}
          checked={isAntiDeleteEnabled}
          onCheck={handleToggle}
        />
        <Checkbox
          label={lang('BobrGramAntiEdit')}
          subLabel={lang('BobrGramAntiEditDesc')}
          checked={isAntiEditEnabled}
          onCheck={handleAntiEditToggle}
        />
        <Checkbox
          label={lang('BobrGramShowSeconds')}
          subLabel={lang('BobrGramShowSecondsDesc')}
          checked={isShowSecondsEnabled}
          onCheck={handleShowSecondsToggle}
        />
        <Checkbox
          label={lang('BobrGramFreeTranslate')}
          subLabel={lang('BobrGramFreeTranslateDesc')}
          checked={isFreeTranslateEnabled}
          onCheck={handleFreeTranslateToggle}
        />
      </Island>
      <p className="settings-item-description pt-3" dir="auto">{lang('BobrGramSettingsDesc')}</p>
    </div>
  );
};

export default memo(SettingsBobrGram);
