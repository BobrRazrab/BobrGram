import { memo, useState } from '../../../lib/teact/teact';

import { isAntiDeleteMessagesEnabled, setAntiDeleteMessagesEnabled } from '../../../util/bobrGram';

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

  const [isAntiDeleteEnabled, setIsAntiDeleteEnabled] = useState(isAntiDeleteMessagesEnabled);

  useHistoryBack({
    isActive,
    onBack: onReset,
  });

  const handleToggle = useLastCallback((checked: boolean) => {
    setAntiDeleteMessagesEnabled(checked);
    setIsAntiDeleteEnabled(checked);
  });

  return (
    <div className="settings-content custom-scroll">
      <Island>
        <Checkbox
          label={lang('BobrGramAntiDelete')}
          subLabel={lang('BobrGramAntiDeleteDesc')}
          checked={isAntiDeleteEnabled}
          onCheck={handleToggle}
        />
      </Island>
      <p className="settings-item-description pt-3" dir="auto">{lang('BobrGramSettingsDesc')}</p>
    </div>
  );
};

export default memo(SettingsBobrGram);
