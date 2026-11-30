# 📚 Bookshelf

A mobile-first PWA to track, rate and organise your reading. **All data is stored locally on your device**
(IndexedDB) — no server, no account, nothing to pay for. Hosted for free on GitHub Pages.

## ✨ Features

- **Personal library**: add, edit, rate, tag and favourite books; filter, search and sort.
- **Reading lists** with colour coding.
- **Characters**: a page of round character photos grouped by where they're from (book, TV, movie…); tag books with characters and see them on the cards. Importing a fic suggests the characters tagged in it.
- **Stats**: totals, average rating, books over time, top sources and tags.
- **Archive import**: paste a work link (or on Android, *Share → Bookshelf* from the browser) and the details fill in.
- **Covers**: paste a URL, pick a photo from your gallery, or generate one with Pollinations AI. Covers are saved on the device.
- **Works offline** and installs to the home screen.
- **Backup / restore** to a JSON file from Settings (uses the phone's share sheet → Drive, Files, WhatsApp…).

## 📱 Install on your phone

Open the GitHub Pages URL, then:
- **Android (Chrome)**: menu ⋮ → *Install app* / *Add to Home screen*.
- **iPhone (Safari)**: Share → *Add to Home Screen*.

> **Keep your data safe:** it lives only in that browser on that device. Install the app to the home screen
> (on iOS, Safari may clear storage of sites you haven't used for a while unless they're installed), and export
> a backup from *Settings* every now and then.

## 🛠️ Tech stack

React 19 + Vite · TanStack Router (hash history) · TanStack Query · IndexedDB via `idb` · `vite-plugin-pwa` (Workbox) · CSS Modules · Lucide icons

## 🚀 Development

```bash
cd frontend
npm install
BASE_PATH=/ npm run dev      # http://localhost:5173
npm run build                # outputs frontend/dist (base /bookshelf/ by default)
```

## 🌐 Deploy (GitHub Pages)

`.github/workflows/deploy-pages.yml` builds and deploys on every push to `main`.
One-time setup:
- repo **Settings → Pages → Source: GitHub Actions**
- repo **Settings → Secrets and variables → Actions → New repository secret**: `ARCHIVE_HOST` (or `VITE_ARCHIVE_HOST`) = the archive site's host name only, e.g. `example.org`
  (without it, the link-import feature is simply hidden). For local dev put `VITE_ARCHIVE_HOST=...` in `frontend/.env.local`.

The site will be at `https://<user>.github.io/bookshelf/`.

## Archive import proxy

Archive doesn't allow browser apps to fetch it directly, so imports go through a CORS proxy (free public ones by
default). For something reliable, deploy the tiny Cloudflare Worker in [`archive-proxy/`](archive-proxy/README.md) and
set its URL in *Settings*.

## Legacy backend

`backend/` is the previous FastAPI + SQLite server (accounts, server-side scraping). The PWA no longer uses it;
to move existing books over run `python3 backend/export_to_pwa.py path/to/bookshelf.db` and restore the JSON in *Settings*;
it's kept for reference only.
