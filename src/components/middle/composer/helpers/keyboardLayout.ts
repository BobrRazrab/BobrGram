import type { Editor } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

const QWERTY_TO_RU: Record<string, string> = { '`': 'ё' };
const RU_TO_QWERTY: Record<string, string> = { ё: '`' };
const KEY_ROWS: [string, string][] = [
  ['qwertyuiop[]', 'йцукенгшщзхъ'],
  ['asdfghjkl;\'', 'фывапролджэ'],
  ['zxcvbnm,./', 'ячсмитьбю.'],
];

KEY_ROWS.forEach(([qwerty, russian]) => {
  for (let index = 0; index < qwerty.length; index += 1) {
    QWERTY_TO_RU[qwerty[index]] = russian[index];
    RU_TO_QWERTY[russian[index]] = qwerty[index];
  }
});

export type KeyboardLayoutDirection = 'en-ru' | 'ru-en';

export function getKeyboardLayoutDirection(text: string): KeyboardLayoutDirection {
  return /\p{Script=Cyrillic}/u.test(text) ? 'ru-en' : 'en-ru';
}

export function convertKeyboardLayout(
  text: string, direction: KeyboardLayoutDirection = getKeyboardLayoutDirection(text),
) {
  const sourceMap = direction === 'en-ru' ? QWERTY_TO_RU : RU_TO_QWERTY;

  return Array.from(text).map((character) => {
    const lowerCharacter = character.toLowerCase();
    const converted = sourceMap[lowerCharacter];
    if (!converted) return character;

    return character === lowerCharacter ? converted : converted.toUpperCase();
  }).join('');
}

type TextReplacement = {
  from: number;
  to: number;
  text: string;
  marks: ProseMirrorNode['marks'];
};

export function convertKeyboardLayoutInEditor(editor: Editor) {
  const { state } = editor;
  const { doc, schema, selection } = state;
  const range = selection.empty
    ? { from: 0, to: doc.content.size }
    : { from: selection.from, to: selection.to };
  const direction = getKeyboardLayoutDirection(doc.textBetween(range.from, range.to));
  const replacements: TextReplacement[] = [];

  doc.nodesBetween(range.from, range.to, (node, position) => {
    if (!node.isText || !node.text) return;

    const from = Math.max(position, range.from);
    const to = Math.min(position + node.nodeSize, range.to);
    if (from >= to) return;

    const originalText = node.text.slice(from - position, to - position);
    const convertedText = convertKeyboardLayout(originalText, direction);
    if (convertedText !== originalText) {
      replacements.push({
        from, to, text: convertedText, marks: node.marks,
      });
    }
  });

  if (!replacements.length) return;

  const transaction = state.tr;
  for (let index = replacements.length - 1; index >= 0; index -= 1) {
    const replacement = replacements[index];
    transaction.replaceWith(
      replacement.from, replacement.to, schema.text(replacement.text, replacement.marks),
    );
  }

  transaction.setSelection(selection.map(transaction.doc, transaction.mapping));
  editor.view.dispatch(transaction);
}
