# Bookshelf proxy (needed for "Import from Archive")

The Archive doesn't let web apps load its pages directly, and the free public proxies are blocked,
so the app needs its own tiny proxy. It's free on Cloudflare and takes about 5 minutes – it works from a phone too.

1. Go to <https://dash.cloudflare.com> and sign up / log in (free plan).
2. **Workers & Pages** → **Create** → **Create Worker** (the "Hello World" one). Give it a name, e.g. `bookshelf-proxy`, → **Deploy**.
3. **Edit code** → delete everything → paste the contents of `worker.js` from this folder → **Deploy**.
4. Back on the worker: **Settings** → **Variables and Secrets** → **Add** →
   Name `ALLOWED_HOST`, value `archiveofourown.org` → **Deploy**.
5. Copy the worker's address (looks like `https://bookshelf-proxy.yourname.workers.dev`).
   Opening it in the browser should say "Bookshelf proxy is running ✓".
6. In the app: **Settings → Archive import** → paste the address → **Save** → **Test connection**.

The worker only forwards requests to the host in `ALLOWED_HOST`, so nobody else can use it as a general proxy.
