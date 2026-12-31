import { describe, expect, it } from 'vitest';

import type { ApiMessage } from '../api/types';

import { getMessageWithEditHistory, preserveEditHistoryInMessages } from './editHistory';

const getText = (message: ApiMessage) => message.content.text?.text;

function makeMessage(text: string, overrides: Partial<ApiMessage> = {}) {
  return {
    id: 1,
    chatId: '1',
    date: 100,
    content: { text: { text } },
    ...overrides,
  } as ApiMessage;
}

describe('message edit history', () => {
  it('stores the previous version and retains earlier entries', () => {
    const current = makeMessage('old', {
      editHistory: [{ text: 'older', date: 50 }],
    });
    const next = makeMessage('new', { editDate: 200 });

    const result = getMessageWithEditHistory(current, next, getText);
    expect(result.editHistory).toEqual([
      { text: 'older', date: 50 },
      { text: 'old', date: 100 },
    ]);
  });

  it('does not add a version when the extracted text is unchanged', () => {
    const current = makeMessage('same');
    const next = makeMessage('same', { editDate: 200 });

    expect(getMessageWithEditHistory(current, next, getText).editHistory).toBeUndefined();
  });

  it('deduplicates the optimistic and server versions of one edit', () => {
    const current = makeMessage('old', {
      editHistory: [{ text: 'old', date: 100 }],
    });
    const next = makeMessage('new', { editDate: 200 });

    expect(getMessageWithEditHistory(current, next, getText).editHistory).toEqual([
      { text: 'old', date: 100 },
    ]);
  });

  it('does not capture drafts, ephemeral messages, or TTL messages', () => {
    const base = makeMessage('old');
    const ineligibleMessages = [
      makeMessage('old', { isTypingDraft: true }),
      makeMessage('old', { typingDraft: true }),
      makeMessage('old', { isEphemeral: true }),
      makeMessage('old', { content: { ...base.content, ttlSeconds: 30 } }),
      makeMessage('old', { ttlPeriod: 30 }),
    ];

    ineligibleMessages.forEach((current) => {
      const result = getMessageWithEditHistory(current, makeMessage('new'), getText);
      expect(result.editHistory).toBeUndefined();
    });
  });

  it('preserves existing history when an update omits it', () => {
    const current = makeMessage('old', {
      editHistory: [{ text: 'older', date: 50 }],
    });
    const next = makeMessage('new', { editHistory: undefined });

    expect(getMessageWithEditHistory(current, next, getText).editHistory).toEqual([
      { text: 'older', date: 50 },
      { text: 'old', date: 100 },
    ]);
  });

  it('preserves history during full refreshes unless it is explicitly cleared', () => {
    const current = makeMessage('old', {
      editHistory: [{ text: 'older', date: 50 }],
    });
    const refreshed = makeMessage('new');
    const merged = preserveEditHistoryInMessages({ 1: current }, { 1: refreshed });
    expect(merged[1].editHistory).toEqual([{ text: 'older', date: 50 }]);

    const cleared = preserveEditHistoryInMessages(
      { 1: current }, { 1: makeMessage('new', { editHistory: [] }) },
    );
    expect(cleared[1].editHistory).toEqual([]);
  });
});
