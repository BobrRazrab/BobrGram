export const BOBR_TRANSLATE_URL = 'https://translate.googleapis.com/translate_a/single';

export async function translateTextToRussian(text: string): Promise<string> {
  const query = new URLSearchParams({
    client: 'gtx',
    sl: 'auto',
    tl: 'ru',
    dt: 't',
    q: text,
  });
  const response = await globalThis.fetch(`${BOBR_TRANSLATE_URL}?${query.toString()}`);
  if (!response.ok) {
    throw new Error(`Translation request failed with status ${response.status}`);
  }

  const data: unknown = await response.json();
  if (!Array.isArray(data)) {
    throw new Error('Unexpected translation response');
  }

  const segments: unknown = data[0];
  if (!Array.isArray(segments)) {
    throw new Error('Unexpected translation response');
  }

  const translatedText = segments.map((segment) => {
    const translatedPart = Array.isArray(segment) ? segment[0] : undefined;
    return typeof translatedPart === 'string' ? translatedPart : '';
  }).join('');

  if (!translatedText) {
    throw new Error('Translation response is empty');
  }
  return translatedText;
}
