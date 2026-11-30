// Bookshelf proxy – lets the app load Archive pages (free on Cloudflare Workers).
// Only forwards GET requests to the host in the ALLOWED_HOST variable, so it can't be used as an open proxy.
// Setup: see README.md in this folder.

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors });

    const allowed = (env.ALLOWED_HOST || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!allowed) return new Response('Set the ALLOWED_HOST variable on this worker', { status: 500, headers: cors });

    const target = new URL(request.url).searchParams.get('url');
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
  },
};

function withCors(res, cors) {
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries(cors)) r.headers.set(k, v);
  return r;
}
