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
  status: 'read' | 'reading' | 'want_to_read';
  date_read: string | null;
  date_added: string;
  notes: string | null;
  page_count: number | null;
  language: string | null;
  list_ids: number[];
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
  books: { key: number; value: StoredBook; indexes: { by_list: number } };
  lists: { key: number; value: StoredList };
  settings: { key: string; value: unknown };
}

let dbPromise: Promise<IDBPDatabase<BookshelfDB>> | null = null;

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<BookshelfDB>('bookshelf', 1, {
      upgrade(db) {
        const books = db.createObjectStore('books', { keyPath: 'id', autoIncrement: true });
        books.createIndex('by_list', 'list_ids', { multiEntry: true });
        db.createObjectStore('lists', { keyPath: 'id', autoIncrement: true });
        db.createObjectStore('settings');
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
  version: 1;
  exported_at: string;
  books: StoredBook[];
  lists: StoredList[];
}

export async function exportBackup(): Promise<Backup> {
  const db = await getDB();
  return {
    app: 'bookshelf',
    version: 1,
    exported_at: new Date().toISOString(),
    books: await db.getAll('books'),
    lists: await db.getAll('lists'),
  };
}

/** Replace all data with the backup's contents. */
export async function importBackup(raw: unknown): Promise<{ books: number; lists: number }> {
  const b = raw as Partial<Backup>;
  if (!b || b.app !== 'bookshelf' || !Array.isArray(b.books) || !Array.isArray(b.lists)) {
    throw new Error('This file is not a Bookshelf backup');
  }
  const db = await getDB();
  const tx = db.transaction(['books', 'lists'], 'readwrite');
  await tx.objectStore('books').clear();
  await tx.objectStore('lists').clear();
  for (const l of b.lists) await tx.objectStore('lists').put(l);
  for (const book of b.books) {
    await tx.objectStore('books').put({ ...book, tags: book.tags ?? [], list_ids: book.list_ids ?? [] });
  }
  await tx.done;
  return { books: b.books.length, lists: b.lists.length };
}

export async function clearAll() {
  const db = await getDB();
  const tx = db.transaction(['books', 'lists'], 'readwrite');
  await tx.objectStore('books').clear();
  await tx.objectStore('lists').clear();
  await tx.done;
}
