import {
  afterEach, describe, expect, it, vi,
} from 'vitest';

import { ApiMessageEntityTypes } from '../../../api/types';

import {
  cleanSmartVideoLinksInText,
  COBALT_API_URL,
  downloadVideoAsFile,
  findSmartVideoLink,
  transformSmartVideoLinksInFormattedText,
} from './smartVideoLinks';

afterEach(() => vi.unstubAllGlobals());

describe('smart video links', () => {
  it('recognizes the supported video hosts and ignores ordinary links', () => {
    expect(findSmartVideoLink('https://vm.tiktok.com/abc/?utm_source=test')?.cleanedUrl)
      .toBe('https://vm.tiktok.com/abc/');
    expect(findSmartVideoLink('https://youtu.be/abc?si=tracking')?.cleanedUrl)
      .toBe('https://youtu.be/abc');
    expect(findSmartVideoLink('https://www.youtube.com/shorts/abc?igsh=tracking')?.cleanedUrl)
      .toBe('https://www.youtube.com/shorts/abc');
    expect(findSmartVideoLink('https://instagram.com/reel/abc?igsh=tracking')?.cleanedUrl)
      .toBe('https://instagram.com/reel/abc');
    expect(findSmartVideoLink('https://x.com/user/status/1?s=20')?.cleanedUrl)
      .toBe('https://x.com/user/status/1');
    expect(findSmartVideoLink('https://vk.com/clip-1_2?utm_medium=social')).toBeDefined();
    expect(findSmartVideoLink('https://youtube.com/watch?v=abc')).toBeUndefined();
  });

  it('removes tracking parameters without removing meaningful ones or punctuation', () => {
    expect(cleanSmartVideoLinksInText(
      'Look https://x.com/user/status/1?utm_source=mail&tab=1, then https://youtu.be/abc?si=x!',
    )).toBe('Look https://x.com/user/status/1?tab=1, then https://youtu.be/abc!');
  });

  it('keeps text entity offsets valid after cleaning', () => {
    const result = transformSmartVideoLinksInFormattedText({
      text: 'Bold https://youtu.be/abc?si=x tail',
      entities: [{ type: ApiMessageEntityTypes.Bold, offset: 0, length: 4 }],
    });
    expect(result.text).toBe('Bold https://youtu.be/abc tail');
    expect(result.entities?.[0]).toMatchObject({ offset: 0, length: 4 });
  });

  it('posts to Cobalt and returns a video.mp4 File', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ url: 'https://cdn.example/video.mp4' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        blob: () => Promise.resolve(new Blob(['video'], { type: 'video/mp4' })),
      });
    vi.stubGlobal('fetch', fetchMock);

    const file = await downloadVideoAsFile('https://youtu.be/abc');
    expect(fetchMock).toHaveBeenNthCalledWith(1, COBALT_API_URL, expect.objectContaining({ method: 'POST' }));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ url: 'https://youtu.be/abc' });
    expect(file.name).toBe('video.mp4');
    expect(file.type).toBe('video/mp4');
  });
});
