import type { ApiFormattedText } from '../../../api/types';

export const COBALT_API_URL = 'https://api.cobalt.tools/';

export type SmartVideoLink = {
  rawUrl: string;
  cleanedUrl: string;
  start: number;
  end: number;
};

const URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;
const TRACKING_PARAMETERS = new Set([
  'si', 'igsh', 'igshid', 'fbclid', 'gclid', 'mc_cid', 'mc_eid',
  'ref', 'feature', 'dsource', 'ved', 'is_from_webapp', 'sender_device', 'web_id',
]);
const SOCIAL_TRACKING_PARAMETERS = new Set(['s', 't', 'ref_src', 'ref_url', 'mx']);

function hasHost(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

function isSupportedVideoUrl(url: URL): boolean {
  const hostname = url.hostname.toLowerCase();
  const pathname = url.pathname.toLowerCase();
  if (hasHost(hostname, 'tiktok.com') || hasHost(hostname, 'youtu.be')) {
    return true;
  }
  if (hasHost(hostname, 'youtube.com')) {
    return pathname === '/shorts' || pathname.startsWith('/shorts/');
  }
  if (hasHost(hostname, 'instagram.com')) {
    return pathname === '/reel' || pathname.startsWith('/reel/');
  }
  if (hasHost(hostname, 'x.com') || hasHost(hostname, 'twitter.com')) {
    return true;
  }
  return hasHost(hostname, 'vk.com') && pathname.startsWith('/clip');
}

export function cleanSmartVideoUrl(value: string): string {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    const isSocial = hasHost(hostname, 'x.com') || hasHost(hostname, 'twitter.com');
    for (const key of [...url.searchParams.keys()]) {
      const normalized = key.toLowerCase();
      if (
        normalized.startsWith('utm_') || TRACKING_PARAMETERS.has(normalized)
        || (isSocial && SOCIAL_TRACKING_PARAMETERS.has(normalized))
      ) {
        url.searchParams.delete(key);
      }
    }
    return url.toString();
  } catch {
    return value;
  }
}

function getLinkFromMatch(rawMatch: string, start: number): SmartVideoLink | undefined {
  const rawUrl = rawMatch.replace(/[),.;!?]+$/g, '');
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return undefined;
    }
    if (!isSupportedVideoUrl(url)) {
      return undefined;
    }
    return {
      rawUrl,
      cleanedUrl: cleanSmartVideoUrl(rawUrl),
      start,
      end: start + rawUrl.length,
    };
  } catch {
    return undefined;
  }
}

export function getSmartVideoLinkReplacements(text: string): SmartVideoLink[] {
  const links: SmartVideoLink[] = [];
  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index || 0;
    const link = getLinkFromMatch(match[0], start);
    if (link) {
      links.push(link);
    }
  }
  return links;
}

export function findSmartVideoLink(text: string): SmartVideoLink | undefined {
  return getSmartVideoLinkReplacements(text)[0];
}

function applySmartVideoLinkReplacements(text: string, links: SmartVideoLink[], remove: boolean): string {
  let result = text;
  for (let index = links.length - 1; index >= 0; index -= 1) {
    const link = links[index];
    result = result.slice(0, link.start) + (remove ? '' : link.cleanedUrl) + result.slice(link.end);
  }
  return result;
}

export function cleanSmartVideoLinksInText(text: string): string {
  return applySmartVideoLinkReplacements(text, getSmartVideoLinkReplacements(text), false);
}

export function removeSmartVideoLinksInText(text: string): string {
  return applySmartVideoLinkReplacements(text, getSmartVideoLinkReplacements(text), true)
    .replace(/[\t ]{2,}/g, ' ')
    .trim();
}

function mapEntityBoundary(position: number, links: SmartVideoLink[], remove: boolean, isEnd: boolean) {
  let delta = 0;
  for (const link of links) {
    const cleanedLength = remove ? 0 : link.cleanedUrl.length;
    if (position <= link.start) {
      return position + delta;
    }
    if (position < link.end) {
      return link.start + delta + (isEnd ? cleanedLength : 0);
    }
    delta += cleanedLength - (link.end - link.start);
    if (position === link.end) {
      return position + delta;
    }
  }
  return position + delta;
}

/** Cleans links without leaving Telegram text entities pointing at the old offsets. */
export function transformSmartVideoLinksInFormattedText(
  formatted: ApiFormattedText,
  remove = false,
): ApiFormattedText {
  const links = getSmartVideoLinkReplacements(formatted.text);
  if (!links.length) {
    return formatted;
  }

  const text = applySmartVideoLinkReplacements(formatted.text, links, remove);
  const entities = formatted.entities?.map((entity) => {
    const offset = mapEntityBoundary(entity.offset, links, remove, false);
    const end = mapEntityBoundary(entity.offset + entity.length, links, remove, true);
    const nextEntity = {
      ...entity,
      offset,
      length: Math.max(0, end - offset),
    };
    if ('url' in nextEntity && typeof nextEntity.url === 'string') {
      nextEntity.url = cleanSmartVideoUrl(nextEntity.url);
    }
    return nextEntity;
  }).filter((entity) => entity.length > 0);

  return { text, entities: entities?.length ? entities : undefined };
}

export function replaceSmartVideoLink(text: string, rawUrl: string, replacement: string): string {
  return text.split(rawUrl).join(replacement);
}

type CobaltResponse = {
  status?: string;
  url?: string;
  pipelineUrl?: string;
  tunnelUrl?: string;
  downloadUrl?: string;
  error?: string;
};

function getDownloadUrl(data: CobaltResponse): string | undefined {
  const value = data.url || data.pipelineUrl || data.tunnelUrl || data.downloadUrl;
  if (!value) {
    return undefined;
  }
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

/** Requests a Cobalt pipeline and turns its response into the composer's File. */
export async function downloadVideoAsFile(value: string): Promise<File> {
  const response = await globalThis.fetch(COBALT_API_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ url: value, videoQuality: 'max' }),
  });
  if (!response.ok) {
    throw new Error(`Cobalt returned ${response.status}`);
  }
  const data = await response.json() as CobaltResponse;
  const downloadUrl = getDownloadUrl(data);
  if (!downloadUrl) {
    throw new Error(data.error || 'Cobalt returned no video download URL');
  }
  const videoResponse = await globalThis.fetch(downloadUrl, {
    headers: { Accept: 'video/mp4,*/*' },
  });
  if (!videoResponse.ok) {
    throw new Error(`Video download returned ${videoResponse.status}`);
  }
  const blob = await videoResponse.blob();
  return new File([blob], 'video.mp4', { type: 'video/mp4' });
}
