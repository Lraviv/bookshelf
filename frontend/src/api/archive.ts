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

// Free public proxies – a last resort; the Archive often blocks them. (corsproxy.io now needs a paid key.)
const PUBLIC_PROXIES = [
  'https://api.allorigins.win/raw?url=',
  'https://api.codetabs.com/v1/proxy?quest=',
];

function buildProxyUrl(proxy: string, target: string) {
  const enc = encodeURIComponent(target);
  if (proxy.includes('{url}')) return proxy.replace('{url}', enc);
  // A bare worker address ("https://x.workers.dev") gets "/?url=" added for you
  if (!proxy.includes('?')) return proxy.replace(/\/+$/, '') + '/?url=' + enc;
  return proxy + enc;
}

/** Does this text contain a link to a work on the Archive? */
export const isArchiveWorkUrl = (s: string | null | undefined) =>
  !!s && archiveEnabled && new RegExp(`https?://(?:www\\.)?${escapeRe(ARCHIVE_HOST)}/works/\\d+`).test(s);

export function normalizeArchiveUrl(input: string): string {
  if (!archiveEnabled) throw new Error('Archive import is not configured');
  const m = input.match(new RegExp(`https?://(?:www\\.)?${escapeRe(ARCHIVE_HOST)}/works/\\d+`));
  if (!m) throw new Error('That doesn\'t look like an Archive work link');
  return `${m[0].replace('www.', '')}?view_full_work=true&view_adult=true`;
}

const proxyName = (p: string) => { try { return new URL(p.replace('{url}', '')).hostname; } catch { return p; } };

/** Try one proxy; returns the page HTML or throws a short, human reason. */
async function viaProxy(p: string, target: string): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12_000);
  try {
    const res = await fetch(buildProxyUrl(p, target), { signal: ctrl.signal });
    if (res.status === 429) throw new Error('the Archive is busy and asked to slow down (HTTP 429) – try again in a few minutes');
    if (res.status === 403) throw new Error('blocked (HTTP 403)');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    if (/just a moment|cf-chl|challenge-platform/i.test(html)) throw new Error('blocked by the site\'s bot check');
    if (!html.includes(ARCHIVE_HOST) && !html.includes('work meta')) throw new Error('unexpected page');
    return html;
  } catch (e) {
    const err = e as Error;
    throw new Error(err.name === 'AbortError' ? 'timed out' : err.message === 'Failed to fetch' ? 'unreachable' : err.message);
  } finally {
    clearTimeout(timer);
  }
}

async function fetchHtml(target: string, customProxy: string): Promise<string> {
  // Your own proxy only (fast, reliable); otherwise race the public ones in parallel.
  const proxies = customProxy.trim() ? [customProxy.trim()] : PUBLIC_PROXIES;
  const failures: string[] = [];
  try {
    return await Promise.any(proxies.map(p => viaProxy(p, target).catch(e => {
      failures.push(`${proxyName(p)}: ${(e as Error).message}`);
      throw e;
    })));
  } catch { /* all failed */ }
  throw new Error(customProxy.trim()
    ? `Your proxy couldn't load the page (${failures.join('; ')}). Check it in Settings → Archive import → Test connection.`
    : `The free proxies can't reach the Archive (${failures.join('; ')}). Set up your own free proxy – see Settings → Archive import.`);
}

/** Settings → "Test connection": try each proxy on a real work page and report. */
export async function testArchiveConnection(customProxy: string, workUrl?: string) {
  const target = workUrl ? normalizeArchiveUrl(workUrl) : `https://${ARCHIVE_HOST}/works/56443399?view_full_work=true&view_adult=true`;
  const proxies = [customProxy.trim(), ...PUBLIC_PROXIES].filter(Boolean);
  return Promise.all(proxies.map(async p => {
    const t0 = performance.now();
    try {
      const html = await viaProxy(p, target);
      parseArchiveHtml(html, target);
      return { proxy: proxyName(p), custom: p === customProxy.trim(), ok: true, detail: `${Math.round(performance.now() - t0)} ms` };
    } catch (e) {
      return { proxy: proxyName(p), custom: p === customProxy.trim(), ok: false, detail: (e as Error).message };
    }
  }));
}

export type ArchiveWork = Partial<BookCreate> & { character_names?: string[] };

export function parseArchiveHtml(html: string, sourceUrl: string): ArchiveWork {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const text = (sel: string) => doc.querySelector(sel)?.textContent?.trim() ?? '';

  const title = text('h2.title.heading');
  if (!title && /Adult Content Warning/i.test(html)) throw new Error('The site showed its adult-content warning instead of the work');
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
    source_url: sourceUrl.split('?')[0],
    description,
    tags: tags.slice(0, 10),
    page_count: Number.isFinite(words) ? Math.max(1, Math.floor(words / 250)) : undefined,
    language: language || undefined,
    character_names,
    chapters_published: Number.isFinite(pub) ? pub : null,
    chapters_total: Number.isFinite(tot) ? tot : null,
  };
}

/** Does this look like the Archive's "Share" text (HTML or plain)? */
export const looksLikeShareText = (s: string) =>
  /<a\s[^>]*href=|\(\d[\d,]*\s+words\)|\nChapters:\s*\d/i.test(s);

/**
 * Read the Archive's "Share" text – no network needed.
 * Accepts the HTML version (<a href…><strong>Title</strong></a> (N words) by …<br />Chapters: …)
 * and the plain-text version of the same thing.
 */
export function parseArchiveShare(input: string): ArchiveWork {
  const raw = input.trim();
  if (!raw) throw new Error('Paste the share text first');
  const isHtml = /<[a-z][^>]*>/i.test(raw);
  const doc = isHtml ? new DOMParser().parseFromString(`<div>${raw}</div>`, 'text/html') : null;

  // Split into "Label: value" lines
  const lines: string[] = isHtml
    ? raw.split(/<br\s*\/?>/i).map(part => new DOMParser().parseFromString(`<div>${part}</div>`, 'text/html').body.textContent?.trim() ?? '')
    : raw.split(/\r?\n/).map(l => l.trim());
  const field = (label: string) => {
    const l = lines.find(x => x.toLowerCase().startsWith(label.toLowerCase() + ':'));
    return l ? l.slice(label.length + 1).trim() : '';
  };
  const list = (label: string) => field(label).split(',').map(x => x.trim()).filter(Boolean);

  // Title, link, words, author – from the first line
  const first = lines.find(Boolean) ?? '';
  const workLink = doc ? [...doc.querySelectorAll('a')].find(a => /\/works\/\d+/.test(a.getAttribute('href') ?? '')) : null;
  const authorLinks = doc ? [...doc.querySelectorAll('a')].filter(a => /\/users\//.test(a.getAttribute('href') ?? '')) : [];
  const head = first.match(/^(.*?)\s*\(([\d,]+)\s+words\)\s*by\s+(.*)$/i);
  const title = workLink?.textContent?.trim() || head?.[1]?.trim() || first;
  const author = authorLinks.map(a => a.textContent?.trim()).filter(Boolean).join(', ') || head?.[3]?.trim() || '';
  if (!title) throw new Error('Couldn\'t find a title in that text');
  const words = parseInt((head?.[2] ?? first.match(/\(([\d,]+)\s+words\)/i)?.[1] ?? '').replace(/,/g, ''), 10);

  const url = workLink?.getAttribute('href') ?? raw.match(/https?:\/\/\S+\/works\/\d+/)?.[0] ?? '';
  const [pub, tot] = field('Chapters').split('/').map(x => parseInt(x.replace(/[,\s]/g, ''), 10));

  // Summary: everything after "Summary:" (keeps paragraphs)
  let description = '';
  const sIdx = raw.search(/Summary:/i);
  if (sIdx >= 0) {
    const rest = raw.slice(sIdx + 'Summary:'.length);
    if (isHtml) {
      const d = new DOMParser().parseFromString(`<div>${rest}</div>`, 'text/html');
      const ps = [...d.querySelectorAll('p')].map(p => p.textContent?.trim()).filter(Boolean);
      description = ps.length ? ps.join('\n') : (d.body.textContent?.trim() ?? '');
    } else {
      description = rest.trim();
    }
  }

  const character_names = list('Characters');
  const tags = [...list('Fandom'), ...list('Fandoms'), ...list('Relationships'), ...list('Additional Tags'), ...character_names]
    .filter((v, i, a) => a.indexOf(v) === i);

  return {
    title,
    author,
    source_site: 'Archive',
    source_url: url ? url.split('?')[0] : undefined,
    description,
    tags: tags.slice(0, 10),
    page_count: Number.isFinite(words) ? Math.max(1, Math.floor(words / 250)) : undefined,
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
