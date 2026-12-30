import { memo, useEffect, useState } from '../../../lib/teact/teact';

import useHistoryBack from '../../../hooks/useHistoryBack';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import Island from '../../gili/layout/Island';
import Checkbox from '../../ui/Checkbox';

const STORAGE_KEY = 'bobrgram-mode';
const ROOT_ATTRIBUTE = 'bobrgram';

function readStoredValue() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function storeValue(value: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    // Storage can be unavailable in private mode; the toggle still works for the session.
  }
}

type OwnProps = {
  isActive?: boolean;
  onReset: () => void;
};

const SettingsBobrGram = ({
  isActive,
  onReset,
}: OwnProps) => {
  const lang = useLang();

  const [isEnabled, setIsEnabled] = useState(readStoredValue);

  useHistoryBack({
    isActive,
    onBack: onReset,
  });

  useEffect(() => {
    storeValue(isEnabled);
    document.documentElement.dataset[ROOT_ATTRIBUTE] = String(isEnabled);
  }, [isEnabled]);

  const handleToggle = useLastCallback((checked: boolean) => {
    setIsEnabled(checked);
  });

  return (
    <div className="settings-content custom-scroll">
      <Island>
        <Checkbox
          label={lang('BobrGramMode')}
          subLabel={lang('BobrGramModeDesc')}
          checked={isEnabled}
          onCheck={handleToggle}
        />
      </Island>
      <p className="settings-item-description pt-3" dir="auto">{lang('BobrGramSettingsDesc')}</p>
    </div>
  );
};

export default memo(SettingsBobrGram);
