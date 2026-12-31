import { useEffect, useRef, useState } from '../../../../lib/teact/teact';

import type { SmartVideoLink } from '../smartVideoLinks';

import { findSmartVideoLink } from '../smartVideoLinks';

/** Keeps a paste candidate even in editors that do not emit a text value immediately. */
export default function useSmartVideoPaste(
  isActive: boolean,
  editableInputId: string,
  currentText: string,
): SmartVideoLink | undefined {
  const [pastedLink, setPastedLink] = useState<SmartVideoLink>();
  const previousTextRef = useRef(currentText);

  useEffect(() => {
    if (!isActive) {
      setPastedLink(undefined);
      return undefined;
    }

    const handlePaste = (event: ClipboardEvent) => {
      const target = event.target;
      const input = target instanceof Element
        ? target.closest<HTMLElement>('div[contenteditable]') : undefined;
      if (!input || input.id !== editableInputId || !event.clipboardData) return;

      const link = findSmartVideoLink(event.clipboardData.getData('text'));
      if (!link) return;

      previousTextRef.current = currentText;
      setPastedLink(link);
    };

    document.addEventListener('paste', handlePaste, true);
    return () => document.removeEventListener('paste', handlePaste, true);
  }, [currentText, editableInputId, isActive]);

  useEffect(() => {
    if (!pastedLink || currentText === previousTextRef.current) return;

    // The editor accepted the paste (or the user kept typing): the derived
    // composer text is now authoritative and the temporary candidate is done.
    previousTextRef.current = currentText;
    setPastedLink(undefined);
  }, [currentText, pastedLink]);

  return pastedLink;
}
