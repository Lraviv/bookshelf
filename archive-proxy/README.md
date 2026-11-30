# Archive proxy (optional)

Archive doesn't allow web apps to fetch its pages directly (no CORS headers), so the
app's "Import from Archive" goes through a proxy. By default it tries a few free
public proxies. If those are slow or blocked, deploy this worker – it's free.

1. Go to <https://dash.cloudflare.com> → **Workers & Pages** → **Create** → **Create Worker**.
2. Replace the code with `worker.js` from this folder → **Deploy**.
3. Copy the worker URL and, in the app, open **Settings → Archive import proxy** and paste:
   `https://<your-worker>.<you>.workers.dev/?url=`

Before deploying, add a secret named `ALLOWED_HOST` (Worker → Settings → Variables and Secrets) with the
site's host name. The worker only forwards requests to that host.
