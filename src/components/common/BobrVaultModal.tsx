import {
  memo, useEffect, useMemo, useState,
} from '../../lib/teact/teact';

import type { BobrVaultMessage } from '../../util/bobrVault';

import { deleteBobrVaultMessage, getBobrVaultMessages } from '../../util/bobrVault';
import { formatDateTime, secondsToDate } from '../../util/localization/dateFormat';

import useLang from '../../hooks/useLang';
import useLastCallback from '../../hooks/useLastCallback';

import Button from '../ui/Button';
import Modal from '../ui/Modal';

import styles from './BobrVaultModal.module.scss';

type OwnProps = {
  isOpen: boolean;
  onClose: () => void;
};

const BobrVaultModal = ({ isOpen, onClose }: OwnProps) => {
  const lang = useLang();
  const [messages, setMessages] = useState<BobrVaultMessage[]>([]);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [deletingId, setDeletingId] = useState<string>();
  const [previewImage, setPreviewImage] = useState<string>();

  useEffect(() => {
    if (!isOpen) {
      setPreviewImage(undefined);
      return undefined;
    }

    let isCancelled = false;
    setIsLoading(true);
    setHasError(false);
    getBobrVaultMessages()
      .then((items) => {
        if (!isCancelled) setMessages(items);
      })
      .catch(() => {
        if (!isCancelled) setHasError(true);
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [isOpen]);

  const handleClose = useLastCallback(() => {
    setPreviewImage(undefined);
    onClose();
  });

  const handlePreviewClose = useLastCallback(() => {
    setPreviewImage(undefined);
  });

  const handleDelete = useLastCallback(async (id: string) => {
    setDeletingId(id);
    setHasError(false);
    try {
      await deleteBobrVaultMessage(id);
      setMessages((current) => current.filter((item) => item.id !== id));
      setPreviewImage((current) => (
        messages.find((item) => item.id === id)?.imageDataUrl === current ? undefined : current
      ));
    } catch {
      setHasError(true);
    } finally {
      setDeletingId(undefined);
    }
  });

  const filteredMessages = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery) return messages;

    return messages.filter((item) => `${item.text}\n${item.senderName}\n${item.chatTitle}`
      .toLocaleLowerCase()
      .includes(normalizedQuery));
  }, [messages, query]);

  function formatSavedAt(timestamp: number) {
    return formatDateTime(lang, new Date(timestamp), { date: 'short', time: 'short' });
  }

  function formatOriginalDate(timestamp: number) {
    return formatDateTime(lang, secondsToDate(timestamp), { date: 'short' });
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={lang('BobrGramVaultOpen')}
      className={styles.modal}
      contentClassName={styles.content}
    >
      <div className={styles.vault}>
        <input
          className={styles.search}
          type="search"
          value={query}
          placeholder={lang('BobrGramVaultSearch')}
          aria-label={lang('BobrGramVaultSearch')}
          onChange={(event) => setQuery(event.target.value)}
        />
        {hasError && <div className={styles.error}>{lang('BobrGramVaultError')}</div>}
        {isLoading ? (
          <div className={styles.empty}>{lang('BobrGramVaultLoading')}</div>
        ) : filteredMessages.length ? (
          <div className={styles.list}>
            {filteredMessages.map((item) => (
              <article className={styles.item} key={item.id}>
                {item.imageDataUrl && (
                  <button
                    type="button"
                    className={styles.imageButton}
                    aria-label={lang('BobrGramVaultImage')}
                    onClick={() => setPreviewImage(item.imageDataUrl)}
                  >
                    <img
                      className={styles.vaultImage}
                      src={item.imageDataUrl}
                      alt={item.text || item.chatTitle}
                      draggable={false}
                    />
                  </button>
                )}
                <div className={styles.itemBody}>
                  <p className={styles.text} dir="auto">{item.text || '—'}</p>
                  <div className={styles.meta}>
                    {item.senderName && <span>{item.senderName}</span>}
                    {item.chatTitle && <span>{item.chatTitle}</span>}
                    <span>{formatOriginalDate(item.originalDate)}</span>
                  </div>
                  <div className={styles.savedAt}>{formatSavedAt(item.savedAt)}</div>
                </div>
                <div className={styles.itemFooter}>
                  <Button
                    size="smaller"
                    color="danger"
                    isText
                    disabled={deletingId === item.id}
                    ariaLabel={lang('BobrGramVaultDelete')}
                    onClick={() => void handleDelete(item.id)}
                  >
                    {lang('BobrGramVaultDelete')}
                  </Button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.empty}>
            {query ? lang('BobrGramVaultNotFound') : lang('BobrGramVaultEmpty')}
          </div>
        )}
      </div>
      {previewImage && (
        <div className={styles.imagePreview} role="dialog" aria-label={lang('BobrGramVaultImage')}>
          <button
            type="button"
            className={styles.previewClose}
            aria-label={lang('BobrGramVaultClose')}
            onClick={handlePreviewClose}
          >
            ×
          </button>
          <img
            className={styles.previewImage}
            src={previewImage}
            alt={lang('BobrGramVaultImage')}
            draggable={false}
          />
        </div>
      )}
    </Modal>
  );
};

export default memo(BobrVaultModal);
