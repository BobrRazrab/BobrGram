import {
  afterEach, describe, expect, it, vi,
} from 'vitest';

import {
  BOBR_ANTI_EDIT_STORAGE_KEY, BOBR_FREE_TRANSLATE_STORAGE_KEY, BOBR_SHOW_SECONDS_STORAGE_KEY,
  setBobrGramSettingEnabled, subscribeToBobrGramSetting,
} from './bobrGram';

const storageKeys = [
  BOBR_ANTI_EDIT_STORAGE_KEY, BOBR_SHOW_SECONDS_STORAGE_KEY, BOBR_FREE_TRANSLATE_STORAGE_KEY,
];

describe('BobrGram settings', () => {
  afterEach(() => {
    storageKeys.forEach((key) => localStorage.removeItem(key));
  });

  it('persists each setting independently', () => {
    setBobrGramSettingEnabled('antiEdit', false);
    setBobrGramSettingEnabled('showSeconds', false);
    setBobrGramSettingEnabled('freeTranslate', false);

    expect(localStorage.getItem(BOBR_ANTI_EDIT_STORAGE_KEY)).toBe('false');
    expect(localStorage.getItem(BOBR_SHOW_SECONDS_STORAGE_KEY)).toBe('false');
    expect(localStorage.getItem(BOBR_FREE_TRANSLATE_STORAGE_KEY)).toBe('false');

    setBobrGramSettingEnabled('antiEdit', true);
    expect(localStorage.getItem(BOBR_ANTI_EDIT_STORAGE_KEY)).toBe('true');
    expect(localStorage.getItem(BOBR_SHOW_SECONDS_STORAGE_KEY)).toBe('false');
  });

  it('notifies subscribers only about their own setting', () => {
    const onAntiEdit = vi.fn();
    const onShowSeconds = vi.fn();
    const unsubscribeAntiEdit = subscribeToBobrGramSetting('antiEdit', onAntiEdit);
    const unsubscribeShowSeconds = subscribeToBobrGramSetting('showSeconds', onShowSeconds);

    setBobrGramSettingEnabled('antiEdit', false);
    expect(onAntiEdit).toHaveBeenCalledWith(false);
    expect(onShowSeconds).not.toHaveBeenCalled();

    unsubscribeAntiEdit();
    unsubscribeShowSeconds();
  });
});
