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

## Sync between devices

The same worker can keep a copy of your library so your iPhone, iPad and Mac stay in sync.
Your data stays in your own Cloudflare account, behind a password you choose. Setup takes about 3 minutes:

1. In the Cloudflare dashboard: **Storage & Databases** → **KV** → **Create** → name it `bookshelf-sync` → **Create**.
2. Open your worker → **Bindings** (on the worker's **Settings** tab) → **Add binding** → **KV namespace** →
   Variable name `SYNC`, namespace `bookshelf-sync` → **Add binding**.
3. **Settings** → **Variables and Secrets** → **Add** → Type **Secret**, Name `SYNC_PASSWORD`,
   value: a long password you'll remember (you type it once on each device) → **Deploy**.
4. **Edit code** → replace everything with the latest `worker.js` from this folder → **Deploy**.
5. In the app on each device: **Settings → Sync between devices** → worker address + password → **Turn on sync**.
   Start on the device that has your library; the others then download it.

Changes sync a few seconds after you make them and whenever you open the app.
If two devices change *different* books, both changes are kept. If they change the *same* book before syncing,
the device that syncs last wins for that book.
