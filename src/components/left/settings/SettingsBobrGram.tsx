import { memo, useEffect, useState } from '../../../lib/teact/teact';
import { getActions } from '../../../global';

import {
  isAntiDeleteMessagesEnabled, isGhostModeEnabled as getIsGhostModeEnabled,
  isSmartVideoLinksEnabled, setAntiDeleteMessagesEnabled, setSmartVideoLinksEnabled,
  subscribeToGhostMode, subscribeToSmartVideoLinks,
} from '../../../util/bobrGram';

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
  const [areSmartVideoLinksEnabled, setAreSmartVideoLinksEnabled] = useState(isSmartVideoLinksEnabled);

  useEffect(() => subscribeToGhostMode(setIsGhostModeEnabled), []);
  useEffect(() => subscribeToSmartVideoLinks(setAreSmartVideoLinksEnabled), []);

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

  const handleSmartVideoLinksToggle = useLastCallback((checked: boolean) => {
    setSmartVideoLinksEnabled(checked);
    setAreSmartVideoLinksEnabled(checked);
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
          label="Умные ссылки на видео"
          subLabel="Предлагать отправить видео-ссылку ссылкой или загруженным видео"
          checked={areSmartVideoLinksEnabled}
          onCheck={handleSmartVideoLinksToggle}
        />
      </Island>
      <p className="settings-item-description pt-3" dir="auto">{lang('BobrGramSettingsDesc')}</p>
    </div>
  );
};

export default memo(SettingsBobrGram);
