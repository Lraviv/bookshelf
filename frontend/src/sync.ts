import { getDB, type StoredBook, type StoredCharacter, type StoredList } from './api/db';
import { markBackedUp } from './backup';

// ─── Sync between devices ────────────────────────────────────────────────────
//
// The library is copied to your own Cloudflare worker (KV storage), protected by a password.
// Each device remembers what the library looked like at its last sync ("base"), so a sync can
// tell what changed here, what changed elsewhere, and merge the two record by record.
// Settings like theme and filters stay per device.

const CFG_KEY = 'bookshelf_sync';
const BASE_KEY = 'bookshelf_sync_base';
const SYNCED_SETTINGS = ['ship_names'];
const STORES = ['books', 'lists', 'characters'] as const;

export interface SyncConfig { url: string; password: string }
export interface SyncStatus {
  state: 'off' | 'idle' | 'syncing' | 'error' | 'needs_choice';
  lastSync: string | null;
  error?: string;
  /** How many records the last sync brought in from other devices */
  received?: number;
}

interface Base { rev: number; hashes: Record<string, string> }
type Flat = Map<string, unknown>; // "books:123" → record, "settings:ship_names" → value

// ─── Config & status (localStorage, per device) ───────────────────────────────

export function getSyncConfig(): SyncConfig | null {
  try { return JSON.parse(localStorage.getItem(CFG_KEY) ?? 'null'); } catch { return null; }
}

let status: SyncStatus = { state: getSyncConfig() ? 'idle' : 'off', lastSync: localStorage.getItem('bookshelf_last_sync') };
const listeners = new Set<() => void>();
const setStatus = (patch: Partial<SyncStatus>) => {
  status = { ...status, ...patch };
  listeners.forEach(l => l());
};
export const getSyncStatus = () => status;
export const subscribeSync = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Called after a sync changed data on this device (so the screens can refresh). */
let onRemoteChange: () => void = () => {};
export const setOnRemoteChange = (fn: () => void) => { onRemoteChange = fn; };

function loadBase(): Base | null {
  try { return JSON.parse(localStorage.getItem(BASE_KEY) ?? 'null'); } catch { return null; }
}
function saveBase(b: Base) { localStorage.setItem(BASE_KEY, JSON.stringify(b)); }

const endpoint = (cfg: SyncConfig) => cfg.url.trim().replace(/\/+(\?.*)?$/, '').replace(/\/sync$/, '') + '/sync';

// ─── Hashing & snapshots ─────────────────────────────────────────────────────

/** JSON with sorted keys, so the same record always hashes the same. */
function stable(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${stable(o[k])}`).join(',')}}`;
}

/** Small fast string hash (cyrb53). */
function hash(v: unknown): string {
  const str = stable(v);
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

async function readLocal(): Promise<Flat> {
  const db = await getDB();
  const flat: Flat = new Map();
  for (const store of STORES) {
    for (const rec of await db.getAll(store)) flat.set(`${store}:${rec.id}`, rec);
  }
  for (const key of SYNCED_SETTINGS) {
    const v = await db.get('settings', key);
    if (v !== undefined) flat.set(`settings:${key}`, v);
  }
  return flat;
}

const hashesOf = (flat: Flat) => Object.fromEntries([...flat].map(([k, v]) => [k, hash(v)]));

/** What's stored remotely: { books: [...], lists: [...], characters: [...], settings: {...} } */
interface RemoteDoc {
  books: StoredBook[];
  lists: StoredList[];
  characters: StoredCharacter[];
  settings: Record<string, unknown>;
}

function toDoc(flat: Flat): RemoteDoc {
  const doc: RemoteDoc = { books: [], lists: [], characters: [], settings: {} };
  for (const [k, v] of flat) {
    const [store, id] = splitKey(k);
    if (store === 'settings') doc.settings[id] = v;
    else (doc[store as typeof STORES[number]] as unknown[]).push(v);
  }
  return doc;
}

function fromDoc(doc: RemoteDoc): Flat {
  const flat: Flat = new Map();
  for (const store of STORES) for (const rec of doc[store] ?? []) flat.set(`${store}:${rec.id}`, rec);
  for (const [k, v] of Object.entries(doc.settings ?? {})) if (SYNCED_SETTINGS.includes(k)) flat.set(`settings:${k}`, v);
  return flat;
}

function splitKey(k: string): [string, string] {
  const i = k.indexOf(':');
  return [k.slice(0, i), k.slice(i + 1)];
}

// ─── Talking to the worker (gzip both ways) ──────────────────────────────────

async function gzip(text: string): Promise<Blob> {
  if (typeof CompressionStream === 'undefined') return new Blob([text]);
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(stream).blob();
}

async function gunzip(buf: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buf);
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return new TextDecoder().decode(bytes); // not compressed
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

async function call(cfg: SyncConfig, init: RequestInit = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(endpoint(cfg), { ...init, cache: 'no-store', headers: { ...(init.headers ?? {}), 'X-Sync-Key': cfg.password } });
  } catch {
    throw new Error('Couldn\'t reach your worker – are you online?');
  }
  if (res.status === 401) throw new Error('Wrong sync password');
  if (res.status === 501) throw new Error('Sync isn\'t set up on the worker yet (see the steps in Settings)');
  // An older worker answers any path with "proxy is running" and no revision header
  if (res.ok && !res.headers.has('X-Rev')) {
    throw new Error('Your worker doesn\'t know about sync yet – update its code (see the steps in Settings)');
  }
  return res;
}

async function pull(cfg: SyncConfig): Promise<{ rev: number; flat: Flat | null }> {
  const res = await call(cfg);
  if (res.status === 404) return { rev: 0, flat: null }; // nothing uploaded yet
  if (!res.ok) throw new Error(`Sync failed (HTTP ${res.status})`);
  const rev = Number(res.headers.get('X-Rev') ?? 0);
  const doc = JSON.parse(await gunzip(await res.arrayBuffer())) as RemoteDoc;
  return { rev, flat: fromDoc(doc) };
}

/** Upload; returns the new revision, or null if another device synced in between. */
async function push(cfg: SyncConfig, flat: Flat, baseRev: number): Promise<number | null> {
  const body = await gzip(JSON.stringify(toDoc(flat)));
  const res = await call(cfg, { method: 'PUT', body, headers: { 'X-Base-Rev': String(baseRev), 'Content-Type': 'application/octet-stream' } });
  if (res.status === 409) return null;
  if (!res.ok) throw new Error(res.status === 413 ? 'Your library is too big to sync' : `Sync failed (HTTP ${res.status})`);
  return Number(res.headers.get('X-Rev') ?? baseRev + 1);
}

// ─── Merge & apply ───────────────────────────────────────────────────────────

/** Three-way merge: whichever side changed since the last sync wins; if both did, this device wins. */
function merge(local: Flat, remote: Flat, base: Base): Flat {
  const out: Flat = new Map();
  const keys = new Set([...local.keys(), ...remote.keys(), ...Object.keys(base.hashes)]);
  for (const k of keys) {
    const l = local.get(k), r = remote.get(k);
    const lh = l === undefined ? undefined : hash(l);
    const rh = r === undefined ? undefined : hash(r);
    const bh = base.hashes[k];
    let pick: unknown;
    if (lh === rh) pick = l;
    else if (lh === bh) pick = r;            // only the other device changed it (or deleted it)
    else if (rh === bh) pick = l;            // only this device changed it
    else pick = l === undefined ? r : l;     // both changed: keep ours, but an edit beats a delete
    if (pick !== undefined) out.set(k, pick);
  }
  return out;
}

/** Make this device's database match `target`. Returns how many records changed. */
async function apply(local: Flat, target: Flat): Promise<number> {
  const db = await getDB();
  const tx = db.transaction(['books', 'lists', 'characters', 'settings'], 'readwrite');
  let changed = 0;
  for (const k of new Set([...local.keys(), ...target.keys()])) {
    const l = local.get(k), t = target.get(k);
    if (l !== undefined && t !== undefined && hash(l) === hash(t)) continue;
    const [store, id] = splitKey(k);
    changed++;
    if (store === 'settings') {
      if (t === undefined) await tx.objectStore('settings').delete(id);
      else await tx.objectStore('settings').put(t, id);
    } else {
      const s = tx.objectStore(store as typeof STORES[number]);
      if (t === undefined) await s.delete(Number(id));
      else await s.put(t as never);
    }
  }
  await tx.done;
  return changed;
}

// ─── Public API ──────────────────────────────────────────────────────────────

export class NeedsChoiceError extends Error {
  localCount: number;
  remoteCount: number;
  constructor(localCount: number, remoteCount: number) {
    super('Both this device and the synced copy have books – choose which one to keep');
    this.localCount = localCount;
    this.remoteCount = remoteCount;
  }
}

const countBooks = (f: Flat | null) => f ? [...f.keys()].filter(k => k.startsWith('books:')).length : 0;

let running: Promise<void> | null = null;

/**
 * Sync now. `prefer` is only for the very first sync on a device when both sides already
 * have data: 'remote' replaces this device's library, 'local' replaces the synced copy.
 */
export function syncNow(prefer?: 'local' | 'remote'): Promise<void> {
  if (running) return running;
  running = (async () => {
    const cfg = getSyncConfig();
    if (!cfg) return;
    setStatus({ state: 'syncing', error: undefined });
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const local = await readLocal();
        const remote = await pull(cfg);
        let base = loadBase();
        let target: Flat;

        if (prefer === 'remote' && remote.flat) target = remote.flat;
        else if (prefer === 'local') target = local;
        else if (!base) {
          // First sync on this device
          if (!remote.flat || countBooks(remote.flat) === 0) target = local;
          else if (countBooks(local) === 0) target = remote.flat;
          else throw new NeedsChoiceError(countBooks(local), countBooks(remote.flat));
        } else {
          target = merge(local, remote.flat ?? new Map(), remote.flat ? base : { rev: 0, hashes: {} });
        }

        const received = await apply(local, target);
        const targetHashes = hashesOf(target);
        const remoteSame = remote.flat && stable(hashesOf(remote.flat)) === stable(targetHashes);
        let rev = remote.rev;
        if (!remoteSame) {
          const newRev = await push(cfg, target, remote.rev);
          if (newRev == null) { prefer = undefined; continue; } // someone else synced first – go again
          rev = newRev;
        }
        base = { rev, hashes: targetHashes };
        saveBase(base);
        const now = new Date().toISOString();
        localStorage.setItem('bookshelf_last_sync', now);
        markBackedUp(); // the synced copy is a backup too
        setStatus({ state: 'idle', lastSync: now, received });
        if (received > 0) onRemoteChange();
        return;
      }
      throw new Error('Another device kept syncing at the same time – try again');
    } catch (e) {
      if (e instanceof NeedsChoiceError) setStatus({ state: 'needs_choice', error: e.message });
      else setStatus({ state: 'error', error: (e as Error).message });
      throw e;
    }
  })().finally(() => { running = null; });
  return running;
}

/** Check the address & password without changing anything. */
export async function testSync(cfg: SyncConfig): Promise<{ books: number } | null> {
  const r = await pull(cfg);
  return r.flat ? { books: countBooks(r.flat) } : null;
}

export async function enableSync(cfg: SyncConfig) {
  localStorage.setItem(CFG_KEY, JSON.stringify({ url: cfg.url.trim(), password: cfg.password }));
  localStorage.removeItem(BASE_KEY);
  setStatus({ state: 'idle', error: undefined });
}

export function disableSync() {
  localStorage.removeItem(CFG_KEY);
  localStorage.removeItem(BASE_KEY);
  setStatus({ state: 'off', error: undefined });
}

// ─── Automatic syncing ───────────────────────────────────────────────────────

let timer: ReturnType<typeof setTimeout> | undefined;
let lastAuto = 0;

/** After a change on this device: sync a few seconds later (several quick edits → one sync). */
export function scheduleSync(delay = 4000) {
  if (!getSyncConfig()) return;
  clearTimeout(timer);
  timer = setTimeout(() => { void syncNow().catch(() => {}); }, delay);
}

/** Sync when the app opens and whenever you come back to it. */
export function startAutoSync() {
  const maybe = () => {
    if (!getSyncConfig() || document.visibilityState !== 'visible' || status.state === 'needs_choice') return;
    if (Date.now() - lastAuto < 20_000) return;
    lastAuto = Date.now();
    void syncNow().catch(() => {});
  };
  maybe();
  document.addEventListener('visibilitychange', maybe);
  window.addEventListener('online', maybe);
}
