import { Schema } from '@tiptap/pm/model';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';

import {
  convertKeyboardLayout, convertKeyboardLayoutInEditor, getKeyboardLayoutDirection,
} from './keyboardLayout';

describe('keyboard layout conversion', () => {
  it('converts all standard Russian rows in both directions', () => {
    expect(convertKeyboardLayout('qwertyuiop[]', 'en-ru')).toBe('йцукенгшщзхъ');
    expect(convertKeyboardLayout('asdfghjkl;\'', 'en-ru')).toBe('фывапролджэ');
    expect(convertKeyboardLayout('zxcvbnm,./', 'en-ru')).toBe('ячсмитьбю.');
    expect(convertKeyboardLayout('йцукенгшщзхъ', 'ru-en')).toBe('qwertyuiop[]');
    expect(convertKeyboardLayout('фывапролджэ', 'ru-en')).toBe('asdfghjkl;\'');
    expect(convertKeyboardLayout('ячсмитьбю.', 'ru-en')).toBe('zxcvbnm,./');
  });

  it('preserves case and punctuation outside the layout', () => {
    expect(convertKeyboardLayout('QrTY, 123!', 'en-ru')).toBe('ЙкЕНб 123!');
    expect(convertKeyboardLayout('Ёжик!', 'ru-en')).toBe('`;br!');
  });

  it('selects the reverse direction when Cyrillic is present', () => {
    expect(getKeyboardLayoutDirection('hello')).toBe('en-ru');
    expect(getKeyboardLayoutDirection('привет')).toBe('ru-en');
    expect(convertKeyboardLayout('привет')).toBe('ghbdtn');
  });

  it('leaves characters from the other script unchanged in an explicit direction', () => {
    expect(convertKeyboardLayout('abc привет', 'en-ru')).toBe('фис привет');
    expect(convertKeyboardLayout('abc привет', 'ru-en')).toBe('abc ghbdtn');
  });

  it('converts editor selections and whole-document fallback without losing the selection', () => {
    const schema = new Schema({
      nodes: {
        doc: { content: 'block+' },
        paragraph: { content: 'inline*', group: 'block' },
        text: { group: 'inline' },
      },
    });
    const doc = schema.node('doc', undefined, [
      schema.node('paragraph', undefined, [schema.text('qr')]),
    ]);

    const selectedState = EditorState.create({
      schema, doc, selection: TextSelection.create(doc, 1, 3),
    });
    let selectedTransaction: typeof selectedState.tr | undefined;
    const selectedEditor = {
      state: selectedState,
      view: {
        dispatch: (transaction: typeof selectedState.tr) => {
          selectedTransaction = transaction;
        },
      },
    } as unknown as Parameters<typeof convertKeyboardLayoutInEditor>[0];

    convertKeyboardLayoutInEditor(selectedEditor);
    expect(selectedTransaction?.doc.textContent).toBe('йк');
    expect(selectedTransaction?.selection.from).toBe(1);
    expect(selectedTransaction?.selection.to).toBe(3);

    const emptyState = EditorState.create({ schema, doc });
    let emptyTransaction: typeof emptyState.tr | undefined;
    const emptyEditor = {
      state: emptyState,
      view: {
        dispatch: (transaction: typeof emptyState.tr) => {
          emptyTransaction = transaction;
        },
      },
    } as unknown as Parameters<typeof convertKeyboardLayoutInEditor>[0];

    convertKeyboardLayoutInEditor(emptyEditor);
    expect(emptyTransaction?.doc.textContent).toBe('йк');
  });
});
