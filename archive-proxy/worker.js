// Bookshelf worker (free on Cloudflare Workers). Two jobs:
//  1. Proxy: lets the app load Archive pages. Only forwards GET requests to the host in the
//     ALLOWED_HOST variable, so it can't be used as an open proxy.
//  2. Sync (optional): keeps a copy of your library so your devices stay in sync. Needs a KV
//     namespace bound as SYNC and a SYNC_PASSWORD secret.
// Setup: see README.md in this folder.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'X-Sync-Key, X-Base-Rev, Content-Type',
  'Access-Control-Expose-Headers': 'X-Rev, X-Saved-At',
  'Access-Control-Max-Age': '86400',
};

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const reqUrl = new URL(request.url);
    if (reqUrl.pathname === '/sync') return sync(request, env);
    return proxy(request, env, reqUrl);
  },
};

// ─── Sync ─────────────────────────────────────────────────────────────────────

const MAX_BYTES = 24 * 1024 * 1024; // KV values can be up to 25 MiB

async function sync(request, env) {
  const reply = (body, status = 200, headers = {}) =>
    new Response(body, { status, headers: { ...CORS, 'Cache-Control': 'no-store', ...headers } });

  if (!env.SYNC || !env.SYNC_PASSWORD) return reply('Sync is not set up on this worker', 501);
  if (!(await sameSecret(request.headers.get('X-Sync-Key') ?? '', env.SYNC_PASSWORD))) return reply('Wrong password', 401);

  const meta = JSON.parse((await env.SYNC.get('library_meta')) ?? '{"rev":0,"saved_at":null}');

  if (request.method === 'GET') {
    const data = await env.SYNC.get('library', 'arrayBuffer');
    if (!data) return reply('empty', 404, { 'X-Rev': String(meta.rev) });
    return reply(data, 200, { 'Content-Type': 'application/octet-stream', 'X-Rev': String(meta.rev), 'X-Saved-At': meta.saved_at ?? '' });
  }

  if (request.method === 'PUT') {
    // Only accept an upload based on the latest version, so one device can't overwrite another's changes
    const baseRev = Number(request.headers.get('X-Base-Rev') ?? -1);
    if (baseRev !== meta.rev) return reply('Someone else synced first', 409, { 'X-Rev': String(meta.rev) });
    const body = await request.arrayBuffer();
    if (body.byteLength > MAX_BYTES) return reply('Too big', 413);
    const next = { rev: meta.rev + 1, saved_at: new Date().toISOString() };
    await env.SYNC.put('library', body);
    await env.SYNC.put('library_meta', JSON.stringify(next));
    return reply('saved', 200, { 'X-Rev': String(next.rev), 'X-Saved-At': next.saved_at });
  }

  return reply('Method not allowed', 405);
}

/** Compare two strings without leaking how much of them matched. */
async function sameSecret(a, b) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(a)), crypto.subtle.digest('SHA-256', enc.encode(b))]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

// ─── Proxy ────────────────────────────────────────────────────────────────────

async function proxy(request, env, reqUrl) {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors });

  const allowed = (env.ALLOWED_HOST || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!allowed) return new Response('Set the ALLOWED_HOST variable on this worker', { status: 500, headers: cors });

  const target = reqUrl.searchParams.get('url');
  if (!target) return new Response('Bookshelf proxy is running ✓', { headers: cors });

  let url;
  try { url = new URL(target); } catch { return new Response('Bad ?url=', { status: 400, headers: cors }); }
  if (url.hostname !== allowed && url.hostname !== `www.${allowed}`) {
    return new Response('Host not allowed', { status: 403, headers: cors });
  }

  // Pages that loaded fine are kept for an hour, so re-checking the same fic doesn't hit the site again.
  const cache = caches.default;
  const key = new Request(url.toString());
  const hit = await cache.match(key);
  if (hit) return withCors(hit, cors);

  const load = () => fetch(url.toString(), {
    redirect: 'follow',
    headers: {
      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      'Accept': 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });

  // The site answers "429 Retry later" when it's getting too many requests – wait a bit and try again.
  let res = await load();
  for (const wait of [2000, 5000]) {
    if (res.status !== 429) break;
    await new Promise(r => setTimeout(r, wait));
    res = await load();
  }

  const out = new Response(res.body, {
    status: res.status,
    headers: {
      'Content-Type': res.headers.get('Content-Type') ?? 'text/html; charset=utf-8',
      'Cache-Control': res.ok ? 'public, max-age=3600' : 'no-store',
    },
  });
  if (res.ok) await cache.put(key, out.clone());
  return withCors(out, cors);
}

function withCors(res, cors) {
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries(cors)) r.headers.set(k, v);
  return r;
}
