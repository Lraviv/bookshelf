// Minimal CORS proxy for Archive – deploy free on Cloudflare Workers.
// Only forwards GET requests to the host in the ALLOWED_HOST variable, so it can't be abused as an open proxy.
// Set it in Cloudflare: Worker → Settings → Variables and Secrets → ALLOWED_HOST (type: Secret).
//
// Usage from the app:  https://<your-worker>.workers.dev/?url=<encoded Archive work URL>

export default {
  async fetch(request, env) {
    const ALLOWED_HOST = (env.ALLOWED_HOST || '').trim();
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors });

    const target = new URL(request.url).searchParams.get('url');
    let url;
    try { url = new URL(target); } catch { return new Response('Missing or bad ?url=', { status: 400, headers: cors }); }
    if (url.hostname !== ALLOWED_HOST && url.hostname !== `www.${ALLOWED_HOST}`) {
      return new Response('Host not allowed', { status: 403, headers: cors });
    }

    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BookshelfPWA/1.0)', Accept: 'text/html' },
      cf: { cacheTtl: 600 },
    });
    return new Response(res.body, {
      status: res.status,
      headers: { ...cors, 'Content-Type': res.headers.get('Content-Type') ?? 'text/html; charset=utf-8' },
    });
  },
};
