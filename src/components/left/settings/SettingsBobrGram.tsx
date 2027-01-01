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

import BobrVaultModal from '../../common/BobrVaultModal';
import Island from '../../gili/layout/Island';
import Button from '../../ui/Button';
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
  const [isVaultOpen, setIsVaultOpen] = useState(false);
  const isAntiEditEnabled = useBobrGramSetting('antiEdit');
  const isShowSecondsEnabled = useBobrGramSetting('showSeconds');
  const isAntiRestrictEnabled = useBobrGramSetting('antiRestrict');
  const isOnlineTrackerEnabled = useBobrGramSetting('onlineTracker');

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

  const handleAntiRestrictToggle = useLastCallback((checked: boolean) => {
    setBobrGramSettingEnabled('antiRestrict', checked);
  });

  const handleOnlineTrackerToggle = useLastCallback((checked: boolean) => {
    setBobrGramSettingEnabled('onlineTracker', checked);
  });

  const handleVaultOpen = useLastCallback(() => {
    setIsVaultOpen(true);
  });

  const handleVaultClose = useLastCallback(() => {
    setIsVaultOpen(false);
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
          label={lang('BobrGramAntiRestrict')}
          subLabel={lang('BobrGramAntiRestrictDesc')}
          checked={isAntiRestrictEnabled}
          onCheck={handleAntiRestrictToggle}
        />
        <Checkbox
          label={lang('BobrGramOnlineTracker')}
          subLabel={lang('BobrGramOnlineTrackerDesc')}
          checked={isOnlineTrackerEnabled}
          onCheck={handleOnlineTrackerToggle}
        />
      </Island>
      <Button fluid color="secondary" onClick={handleVaultOpen}>
        {lang('BobrGramVaultOpen')}
      </Button>
      <p className="settings-item-description pt-3" dir="auto">{lang('BobrGramSettingsDesc')}</p>
      <BobrVaultModal isOpen={isVaultOpen} onClose={handleVaultClose} />
    </div>
  );
};

export default memo(SettingsBobrGram);
