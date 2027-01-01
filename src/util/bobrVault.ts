import type { ApiMessage } from '../api/types';

export const BOBR_VAULT_DB_NAME = 'bobr_vault_db';
export const BOBR_VAULT_STORE_NAME = 'messages';

const BOBR_VAULT_DB_VERSION = 1;

export interface BobrVaultMessage {
  /** Unique vault key. Telegram message ids are only unique inside a chat. */
  id: string;
  text: string;
  senderName: string;
  chatTitle: string;
  /** JavaScript timestamp in milliseconds. */
  savedAt: number;
  /** Telegram message timestamp in seconds. */
  originalDate: number;
  imageDataUrl?: string;
}

export type BobrVaultMessageMetadata = {
  senderName?: string;
  chatTitle?: string;
};

let databasePromise: Promise<IDBDatabase> | undefined;

function openVaultDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available'));
  }

  if (databasePromise) return databasePromise;

  databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(BOBR_VAULT_DB_NAME, BOBR_VAULT_DB_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(BOBR_VAULT_STORE_NAME)) {
        database.createObjectStore(BOBR_VAULT_STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => {
        database.close();
        databasePromise = undefined;
      };
      resolve(database);
    };
    request.onerror = () => reject(request.error || new Error('Failed to open BobrVault'));
  });

  return databasePromise;
}

function getTransactionError(transaction: IDBTransaction, fallback: string) {
  return transaction.error || new Error(fallback);
}

export async function saveBobrVaultMessage(message: BobrVaultMessage): Promise<void> {
  const database = await openVaultDatabase();

  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(BOBR_VAULT_STORE_NAME, 'readwrite');
    transaction.objectStore(BOBR_VAULT_STORE_NAME).put(message);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(getTransactionError(transaction, 'Failed to save BobrVault message'));
    transaction.onabort = () => reject(getTransactionError(transaction, 'BobrVault save was aborted'));
  });
}

export async function getBobrVaultMessages(): Promise<BobrVaultMessage[]> {
  const database = await openVaultDatabase();

  return new Promise<BobrVaultMessage[]>((resolve, reject) => {
    const request = database.transaction(BOBR_VAULT_STORE_NAME, 'readonly')
      .objectStore(BOBR_VAULT_STORE_NAME)
      .getAll();
    request.onsuccess = () => {
      const messages = request.result as BobrVaultMessage[];
      messages.sort((a, b) => b.savedAt - a.savedAt);
      resolve(messages);
    };
    request.onerror = () => reject(request.error || new Error('Failed to read BobrVault messages'));
  });
}

export async function getBobrVaultMessage(id: string | number): Promise<BobrVaultMessage | undefined> {
  const database = await openVaultDatabase();

  return new Promise<BobrVaultMessage | undefined>((resolve, reject) => {
    const request = database.transaction(BOBR_VAULT_STORE_NAME, 'readonly')
      .objectStore(BOBR_VAULT_STORE_NAME)
      .get(String(id));
    request.onsuccess = () => resolve(request.result as BobrVaultMessage | undefined);
    request.onerror = () => reject(request.error || new Error('Failed to read BobrVault message'));
  });
}

export async function deleteBobrVaultMessage(id: string | number): Promise<void> {
  const database = await openVaultDatabase();

  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(BOBR_VAULT_STORE_NAME, 'readwrite');
    transaction.objectStore(BOBR_VAULT_STORE_NAME).delete(String(id));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(getTransactionError(transaction, 'Failed to delete BobrVault message'));
    transaction.onabort = () => reject(getTransactionError(transaction, 'BobrVault delete was aborted'));
  });
}

type VaultImageSource = {
  blobUrl?: string;
  previewBlobUrl?: string;
  thumbnail?: { dataUri: string };
};

async function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to convert image to data URL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('Unable to read image'));
    reader.readAsDataURL(blob);
  });
}

async function sourceToDataUrl(source: string): Promise<string> {
  if (source.startsWith('data:')) return source;

  const response = await fetch(source);
  if (!response.ok) throw new Error('Image is not available');
  return blobToDataUri(await response.blob());
}

export async function getMessageImageDataUrl(message: ApiMessage): Promise<string | undefined> {
  const { content } = message;
  const videoPreview: VaultImageSource | undefined = content.video ? {
    previewBlobUrl: content.video.previewBlobUrl,
    thumbnail: content.video.thumbnail,
  } : undefined;
  const stickerPreview: VaultImageSource | undefined = content.sticker ? {
    blobUrl: content.sticker.isVideo || content.sticker.isLottie
      ? undefined : content.sticker.blobUrl,
    thumbnail: content.sticker.thumbnail,
  } : undefined;
  const sources: VaultImageSource[] = [
    ...(content.photo ? [content.photo] : []),
    ...(content.video?.cover ? [content.video.cover] : []),
    ...(videoPreview ? [videoPreview] : []),
    ...(content.document ? [content.document] : []),
    ...(stickerPreview ? [stickerPreview] : []),
  ];
  const candidates = sources.flatMap((source) => [
    source.blobUrl,
    source.previewBlobUrl,
    source.thumbnail?.dataUri,
  ]).filter((source): source is string => Boolean(source));

  for (const candidate of candidates) {
    try {
      const dataUrl = await sourceToDataUrl(candidate);
      if (dataUrl.startsWith('data:')) return dataUrl;
    } catch {
      // A missing or unreadable preview should not prevent saving the message text.
    }
  }

  return undefined;
}

export async function saveMessageToVault(
  message: ApiMessage,
  metadata: BobrVaultMessageMetadata = {},
): Promise<BobrVaultMessage> {
  const imageDataUrl = await getMessageImageDataUrl(message);
  let text = message.content.text?.text || '';
  if (!text && message.content.richMessage) {
    const { getRichMessagePreviewText } = await import('../global/helpers/richMessage');
    text = getRichMessagePreviewText(message.content.richMessage);
  }
  const vaultMessage: BobrVaultMessage = {
    id: `${message.chatId}:${message.id}`,
    text,
    senderName: metadata.senderName || '',
    chatTitle: metadata.chatTitle || '',
    savedAt: Date.now(),
    originalDate: message.date,
    ...(imageDataUrl ? { imageDataUrl } : {}),
  };

  await saveBobrVaultMessage(vaultMessage);
  return vaultMessage;
}

export const getVaultMessages = getBobrVaultMessages;
export const deleteVaultMessage = deleteBobrVaultMessage;
