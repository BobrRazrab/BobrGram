import { describe, expect, it } from 'vitest';

import {
  isSmartVideoLinksEnabled,
  setSmartVideoLinksEnabled,
  SMART_VIDEO_LINKS_STORAGE_KEY,
} from './bobrGram';

describe('BobrGram settings', () => {
  it('enables smart video links by default and persists the toggle', () => {
    localStorage.removeItem(SMART_VIDEO_LINKS_STORAGE_KEY);
    expect(isSmartVideoLinksEnabled()).toBe(true);

    setSmartVideoLinksEnabled(false);
    expect(localStorage.getItem(SMART_VIDEO_LINKS_STORAGE_KEY)).toBe('false');
    expect(isSmartVideoLinksEnabled()).toBe(false);

    setSmartVideoLinksEnabled(true);
    expect(localStorage.getItem(SMART_VIDEO_LINKS_STORAGE_KEY)).toBe('true');
    expect(isSmartVideoLinksEnabled()).toBe(true);
  });
});
