import type { BookCreate } from './client';

/**
 * Archive does not send CORS headers, so a browser can't fetch it directly.
 * We go through a CORS proxy: the user's own (Settings → Archive proxy) first,
 * then a few free public ones as fallbacks.
 *
 * A proxy string is a URL prefix; the encoded Archive URL is appended to it.
 * Use "{url}" anywhere in the string to place it explicitly.
 */
/** Set at build time from the ARCHIVE_HOST GitHub secret (or frontend/.env.local). Empty = import disabled. */
export const ARCHIVE_HOST = (import.meta.env.VITE_ARCHIVE_HOST ?? '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
export const archiveEnabled = ARCHIVE_HOST.length > 0;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const PUBLIC_PROXIES = [
  'https://corsproxy.io/?url=',
  'https://api.allorigins.win/raw?url=',
  'https://api.codetabs.com/v1/proxy?quest=',
];

function buildProxyUrl(proxy: string, target: string) {
  const enc = encodeURIComponent(target);
  return proxy.includes('{url}') ? proxy.replace('{url}', enc) : proxy + enc;
}

export function normalizeArchiveUrl(input: string): string {
  if (!archiveEnabled) throw new Error('Archive import is not configured');
  const m = input.match(new RegExp(`https?://(?:www\\.)?${escapeRe(ARCHIVE_HOST)}/works/\\d+`));
  if (!m) throw new Error('That doesn\'t look like an Archive work link');
  return `${m[0].replace('www.', '')}?view_adult=true`;
}

async function fetchHtml(target: string, customProxy: string): Promise<string> {
  const proxies = [customProxy.trim(), ...PUBLIC_PROXIES].filter(Boolean);
  let lastErr: unknown;
  for (const p of proxies) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15_000);
      const res = await fetch(buildProxyUrl(p, target), { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      if (!html.includes(ARCHIVE_HOST) && !html.includes('work meta')) throw new Error('Unexpected response');
      return html;
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error(`Couldn't reach Archive (${lastErr instanceof Error ? lastErr.message : 'network error'}). Try again, or set your own proxy in Settings.`);
}

export type ArchiveWork = Partial<BookCreate> & { character_names?: string[] };

export function parseArchiveHtml(html: string, sourceUrl: string): ArchiveWork {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const text = (sel: string) => doc.querySelector(sel)?.textContent?.trim() ?? '';

  const title = text('h2.title.heading');
  if (!title) throw new Error('Couldn\'t read this Archive page (it may be locked to logged-in users)');

  const author = text('a[rel="author"]') || text('h3.byline.heading');

  const summary = doc.querySelector('div.summary.module blockquote.userstuff');
  const description = summary
    ? [...summary.querySelectorAll('p')].map(p => p.textContent?.trim()).filter(Boolean).join('\n') || summary.textContent?.trim() || ''
    : '';

  const character_names = [...doc.querySelectorAll('dd.character a.tag')]
    .map(a => a.textContent?.trim() ?? '').filter(Boolean);

  const tags: string[] = [];
  for (const cls of ['fandom', 'relationship', 'character', 'freeform']) {
    doc.querySelectorAll(`dd.${cls} a.tag`).forEach(a => {
      const t = a.textContent?.trim();
      if (t) tags.push(t);
    });
  }

  const words = parseInt(text('dd.words').replace(/[,\s]/g, ''), 10);
  const [pub, tot] = text('dd.chapters').split('/').map(x => parseInt(x.replace(/[,\s]/g, ''), 10));
  const language = text('dd.language');

  return {
    title,
    author,
    source_site: 'Archive',
    source_url: sourceUrl.replace('?view_adult=true', ''),
    description,
    tags: tags.slice(0, 10),
    page_count: Number.isFinite(words) ? Math.max(1, Math.floor(words / 250)) : undefined,
    language: language || undefined,
    character_names,
    chapters_published: Number.isFinite(pub) ? pub : null,
    chapters_total: Number.isFinite(tot) ? tot : null,
  };
}

export async function fetchArchiveWork(input: string, customProxy: string) {
  const url = normalizeArchiveUrl(input);
  const html = await fetchHtml(url, customProxy);
  return parseArchiveHtml(html, url);
}
