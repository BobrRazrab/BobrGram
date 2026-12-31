import type { ApiMessage } from '../api/types';

export type MessageTextExtractor = (message: ApiMessage) => string | undefined;

export function getMessageWithEditHistory(
  currentMessage: ApiMessage,
  message: ApiMessage,
  getText: MessageTextExtractor,
) {
  const previousText = getText(currentMessage);
  const nextText = getText(message);
  const editHistory = mergeEditHistory(currentMessage.editHistory, message.editHistory);
  const shouldPreserveHistory = Boolean(editHistory.length);

  if (
    previousText === undefined || previousText === nextText
    || !canStoreEditHistory(currentMessage) || !canStoreEditHistory(message)
  ) {
    return shouldPreserveHistory ? { ...message, editHistory } : message;
  }

  const previousDate = currentMessage.editDate ?? currentMessage.date;
  const hasPreviousVersion = editHistory.some(
    (entry) => entry.text === previousText && entry.date === previousDate,
  );
  if (hasPreviousVersion) return { ...message, editHistory };

  return {
    ...message,
    editHistory: [...editHistory, { text: previousText, date: previousDate }],
  };
}

export function canStoreEditHistory(message: ApiMessage) {
  return !message.isTypingDraft && !message.typingDraft && !message.isEphemeral
    && message.content.ttlSeconds === undefined && message.ttlPeriod === undefined
    && message.content.action?.type !== 'expired';
}

export function preserveMessageEditHistory(
  currentMessage: ApiMessage | undefined, message: ApiMessage,
) {
  if (!currentMessage?.editHistory?.length || message.editHistory !== undefined) return message;

  return { ...message, editHistory: currentMessage.editHistory };
}

export function preserveEditHistoryInMessages(
  currentById: Record<number, ApiMessage>, updatedById: Record<number, ApiMessage>,
) {
  return Object.keys(updatedById).reduce((result, id) => {
    const messageId = Number(id);
    result[messageId] = preserveMessageEditHistory(currentById[messageId], updatedById[messageId]);
    return result;
  }, {} as Record<number, ApiMessage>);
}

function mergeEditHistory(
  currentHistory: ApiMessage['editHistory'], incomingHistory: ApiMessage['editHistory'],
) {
  const result: NonNullable<ApiMessage['editHistory']> = [];
  const keys = new Set<string>();

  [...currentHistory || [], ...incomingHistory || []].forEach((entry) => {
    const key = `${entry.date}:${entry.text}`;
    if (keys.has(key)) return;

    keys.add(key);
    result.push(entry);
  });

  return result;
}
