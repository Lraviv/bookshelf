import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

// ─── Stored record shapes ─────────────────────────────────────────────────────
// Everything lives in IndexedDB on the device. No server, no account.

export interface StoredBook {
  id: number;
  title: string;
  author: string;
  source_site: string;
  source_url: string | null;
  rating: number | null;
  description: string | null;
  cover_url: string | null;
  tags: string[];
  is_favourite: boolean;
  status: 'read' | 'reading' | 'want_to_read' | 'incomplete';
  date_read: string | null;
  date_added: string;
  notes: string | null;
  page_count: number | null;
  /** Fic length in words (optional) */
  word_count?: number | null;
  language: string | null;
  list_ids: number[];
  character_ids: number[];
  /** Progress & rereads (DB v4) */
  chapters_read: number | null;
  chapters_total: number | null;      // null = unknown / "?" (WIP)
  chapters_published: number | null;  // as last seen on the site (for update checks)
  times_read: number;                 // completed reads
  read_dates: string[];               // ISO dates of each completed read
  /** Update check (optional, added lazily) */
  last_checked?: string | null;
  new_chapters?: number;              // chapters published since you last looked (0 = none)
}

export type MediaType = 'book' | 'tv' | 'movie' | 'anime' | 'game' | 'other';

export interface StoredCharacter {
  id: number;
  name: string;
  photo: string | null;      // compact square data URL
  fandom: string | null;     // where they're from, e.g. "Harry Potter"
  media_type: MediaType | null;
  notes: string | null;
  created_at: string;
  /** Details (optional) */
  played_by?: string | null;
  aliases?: string[];
}

export interface StoredList {
  id: number;
  name: string;
  description: string | null;
  color: string;
  icon: string | null;
  created_at: string;
}

interface BookshelfDB extends DBSchema {
  books: { key: number; value: StoredBook; indexes: { by_list: number; by_character: number } };
  lists: { key: number; value: StoredList };
  characters: { key: number; value: StoredCharacter };
  settings: { key: string; value: unknown };
}

/**
 * IDs for new records. Time-based + random instead of 1, 2, 3… so two synced devices
 * adding books at the same time never pick the same number.
 */
let lastId = 0;
export function newId(): number {
  // Always increasing on this device, even when many records are added in the same millisecond
  lastId = Math.max(lastId + 1, Date.now() * 1000 + Math.floor(Math.random() * 1000));
  return lastId;
}

let dbPromise: Promise<IDBPDatabase<BookshelfDB>> | null = null;

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<BookshelfDB>('bookshelf', 4, {
      async upgrade(db, oldVersion, _newVersion, tx) {
        if (oldVersion < 1) {
          const books = db.createObjectStore('books', { keyPath: 'id', autoIncrement: true });
          books.createIndex('by_list', 'list_ids', { multiEntry: true });
          db.createObjectStore('lists', { keyPath: 'id', autoIncrement: true });
          db.createObjectStore('settings');
        }
        if (oldVersion < 2) {
          db.createObjectStore('characters', { keyPath: 'id', autoIncrement: true });
          const books = tx.objectStore('books');
          books.createIndex('by_character', 'character_ids', { multiEntry: true });
          let cur = await books.openCursor();
          while (cur) {
            if (!Array.isArray(cur.value.character_ids)) await cur.update({ ...cur.value, character_ids: [] });
            cur = await cur.continue();
          }
        }
        if (oldVersion < 3) {
          // New "Incomplete" status (books you didn't finish). Books tagged DNF move to it,
          // and the old "Incomplete" tag (author never finished the fic) becomes "WIP".
          const books = tx.objectStore('books');
          let cur = await books.openCursor();
          while (cur) {
            const b = cur.value;
            const isDnf = b.tags.some(t => t.toLowerCase() === 'dnf');
            const tags = b.tags
              .filter(t => t.toLowerCase() !== 'dnf')
              .map(t => (t.toLowerCase() === 'incomplete' ? 'WIP' : t));
            if (isDnf || tags.join() !== b.tags.join()) {
              await cur.update({ ...b, tags: [...new Set(tags)], status: isDnf ? 'incomplete' : b.status });
            }
            cur = await cur.continue();
          }
        }
        if (oldVersion < 4) {
          const books = tx.objectStore('books');
          let cur = await books.openCursor();
          while (cur) {
            const b = cur.value;
            await cur.update({
              ...b,
              chapters_read: b.chapters_read ?? null,
              chapters_total: b.chapters_total ?? null,
              chapters_published: b.chapters_published ?? null,
              times_read: b.times_read ?? (b.status === 'read' ? 1 : 0),
              read_dates: b.read_dates ?? (b.status === 'read' && b.date_read ? [b.date_read] : []),
            });
            cur = await cur.continue();
          }
        }
      },
    });
  }
  return dbPromise;
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const db = await getDB();
  const v = await db.get('settings', key);
  return (v as T) ?? fallback;
}

export async function setSetting(key: string, value: unknown) {
  const db = await getDB();
  await db.put('settings', value, key);
}

/** Ask the browser not to evict our data under storage pressure. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

// ─── Backup ──────────────────────────────────────────────────────────────────

export interface Backup {
  app: 'bookshelf';
  version: 1 | 2;
  exported_at: string;
  books: StoredBook[];
  lists: StoredList[];
  characters?: StoredCharacter[];
  ship_names?: Record<string, string>;
}

export async function exportBackup(): Promise<Backup> {
  const db = await getDB();
  return {
    app: 'bookshelf',
    version: 2,
    exported_at: new Date().toISOString(),
    books: await db.getAll('books'),
    lists: await db.getAll('lists'),
    characters: await db.getAll('characters'),
    ship_names: ((await db.get('settings', 'ship_names')) as Record<string, string> | undefined) ?? {},
  };
}

/** Replace all data with the backup's contents. */
export async function importBackup(raw: unknown): Promise<{ books: number; lists: number }> {
  const b = raw as Partial<Backup>;
  if (!b || b.app !== 'bookshelf' || !Array.isArray(b.books) || !Array.isArray(b.lists)) {
    throw new Error('This file is not a Bookshelf backup');
  }
  const db = await getDB();
  const tx = db.transaction(['books', 'lists', 'characters', 'settings'], 'readwrite');
  await tx.objectStore('books').clear();
  await tx.objectStore('lists').clear();
  await tx.objectStore('characters').clear();
  for (const l of b.lists) await tx.objectStore('lists').put(l);
  for (const c of b.characters ?? []) await tx.objectStore('characters').put(c);
  for (const book of b.books) {
    await tx.objectStore('books').put({
      ...book, tags: book.tags ?? [], list_ids: book.list_ids ?? [], character_ids: book.character_ids ?? [],
      chapters_read: book.chapters_read ?? null, chapters_total: book.chapters_total ?? null,
      chapters_published: book.chapters_published ?? null,
      times_read: book.times_read ?? (book.status === 'read' ? 1 : 0),
      read_dates: book.read_dates ?? (book.status === 'read' && book.date_read ? [book.date_read] : []),
    });
  }
  await tx.objectStore('settings').put(b.ship_names ?? {}, 'ship_names');
  await tx.done;
  return { books: b.books.length, lists: b.lists.length };
}

// ─── Add books from a file (merge, never deletes) ────────────────────────────
//
// Accepts either a full backup or a lighter "books file":
//   { "app": "bookshelf", "books": [ { "title": "...", "author": "...", "lists": ["Cozy"], ... } ] }
// Only `title` is required. `lists` and `characters` (names) are created if missing.
// An optional top-level `characters: [{ name, fandom, media_type }]` fills in character details
// (only empty fields of existing characters are filled, nothing is overwritten).
// Books already in the library (same link, or same title + author) are skipped.

type IncomingBook = Partial<StoredBook> & { title?: string; lists?: string[]; characters?: string[] };

const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const LIST_COLORS = ['#d1bfe3', '#b4d3b2', '#b3cde3', '#f4b3b3', '#fce4b4'];

export async function mergeBooks(raw: unknown): Promise<{ added: number; skipped: number; listsCreated: number; charactersCreated: number }> {
  const data = raw as { app?: string; books?: IncomingBook[]; characters?: Partial<StoredCharacter>[] } | IncomingBook[];
  const incoming = Array.isArray(data) ? data : data?.books;
  if (!Array.isArray(incoming) || (!Array.isArray(data) && data.app !== 'bookshelf')) {
    throw new Error('This file is not a Bookshelf books file');
  }

  const db = await getDB();
  const tx = db.transaction(['books', 'lists', 'characters'], 'readwrite');
  const booksStore = tx.objectStore('books');
  const listsStore = tx.objectStore('lists');
  const charStore = tx.objectStore('characters');

  const existing = await booksStore.getAll();
  const seen = new Set<string>();
  for (const b of existing) {
    if (b.source_url) seen.add('u:' + norm(b.source_url));
    seen.add('t:' + norm(b.title) + '|' + norm(b.author));
  }

  const listByName = new Map((await listsStore.getAll()).map(l => [norm(l.name), l.id]));
  let listsCreated = 0;
  const listId = async (name: string) => {
    const key = norm(name);
    let id = listByName.get(key);
    if (id == null) {
      id = await listsStore.add({ id: newId(),
        name: name.trim(), description: null, icon: null,
        color: LIST_COLORS[listByName.size % LIST_COLORS.length],
        created_at: new Date().toISOString(),
      } as StoredList);
      listByName.set(key, id);
      listsCreated++;
    }
    return id;
  };

  const charByName = new Map<string, number>();
  for (const c of await charStore.getAll()) {
    charByName.set(norm(c.name), c.id);
    for (const al of c.aliases ?? []) if (!charByName.has(norm(al))) charByName.set(norm(al), c.id);
  }
  let charactersCreated = 0;

  const MEDIA = ['book', 'tv', 'movie', 'anime', 'game', 'other'];
  const details = Array.isArray(data) ? [] : (data.characters ?? []);
  for (const d of details) {
    if (!d?.name?.trim()) continue;
    const media_type = (MEDIA.includes(d.media_type as string) ? d.media_type : null) as StoredCharacter['media_type'];
    const id = charByName.get(norm(d.name));
    if (id == null) {
      const createdId = await charStore.add({ id: newId(),
        name: d.name.trim(), photo: d.photo ?? null, fandom: d.fandom?.trim() || null, media_type,
        notes: d.notes ?? null, created_at: new Date().toISOString(),
      } as StoredCharacter);
      charByName.set(norm(d.name), createdId);
      charactersCreated++;
    } else {
      const c = await charStore.get(id);
      if (c) {
        let changed = false;
        if (!c.fandom && d.fandom?.trim()) { c.fandom = d.fandom.trim(); changed = true; }
        if (!c.media_type && media_type) { c.media_type = media_type; changed = true; }
        if (!c.photo && d.photo) { c.photo = d.photo; changed = true; }
        if (changed) await charStore.put(c);
      }
    }
  }
  const characterId = async (name: string) => {
    const key = norm(name);
    let id = charByName.get(key);
    if (id == null) {
      id = await charStore.add({ id: newId(),
        name: name.trim(), photo: null, fandom: null, media_type: null, notes: null,
        created_at: new Date().toISOString(),
      } as StoredCharacter);
      charByName.set(key, id);
      charactersCreated++;
    }
    return id;
  };

  let added = 0, skipped = 0;
  for (const b of incoming) {
    if (!b?.title?.trim()) { skipped++; continue; }
    const keys = ['t:' + norm(b.title) + '|' + norm(b.author)];
    if (b.source_url) keys.push('u:' + norm(b.source_url));
    if (keys.some(k => seen.has(k))) { skipped++; continue; }
    keys.forEach(k => seen.add(k));

    const list_ids: number[] = [];
    for (const name of b.lists ?? []) if (name?.trim()) list_ids.push(await listId(name));
    const character_ids: number[] = [];
    for (const name of b.characters ?? []) if (name?.trim()) character_ids.push(await characterId(name));

    const status = b.status === 'reading' || b.status === 'want_to_read' || b.status === 'incomplete' ? b.status : 'read';
    await booksStore.add({ id: newId(),
      title: b.title.trim(),
      author: b.author?.trim() ?? '',
      source_site: b.source_site?.trim() || 'Archive',
      source_url: b.source_url ?? null,
      rating: typeof b.rating === 'number' ? b.rating : null,
      description: b.description ?? null,
      cover_url: b.cover_url ?? null,
      tags: Array.isArray(b.tags) ? b.tags : [],
      is_favourite: !!b.is_favourite,
      status,
      date_read: b.date_read ?? null,
      date_added: b.date_added ?? new Date().toISOString(),
      notes: b.notes ?? null,
      page_count: typeof b.page_count === 'number' ? b.page_count : null,
      word_count: typeof b.word_count === 'number' ? b.word_count : null,
      language: b.language ?? null,
      list_ids,
      character_ids,
      chapters_read: typeof b.chapters_read === 'number' ? b.chapters_read : null,
      chapters_total: typeof b.chapters_total === 'number' ? b.chapters_total : null,
      chapters_published: typeof b.chapters_published === 'number' ? b.chapters_published : null,
      times_read: typeof b.times_read === 'number' ? b.times_read : (status === 'read' ? 1 : 0),
      read_dates: Array.isArray(b.read_dates) ? b.read_dates : (status === 'read' && b.date_read ? [b.date_read] : []),
    } as StoredBook);
    added++;
  }
  await tx.done;
  return { added, skipped, listsCreated, charactersCreated };
}

export async function clearAll() {
  const db = await getDB();
  const tx = db.transaction(['books', 'lists', 'characters'], 'readwrite');
  await tx.objectStore('books').clear();
  await tx.objectStore('lists').clear();
  await tx.objectStore('characters').clear();
  await tx.done;
}
