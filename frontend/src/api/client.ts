import { getDB, getSetting, setSetting, newId, type StoredBook, type StoredList, type StoredCharacter, type MediaType } from './db';
import { fetchArchiveWork, ARCHIVE_HOST, type ArchiveWork } from './archive';

// ─── Types ────────────────────────────────────────────────────────────────────

export type BookStatus = 'read' | 'reading' | 'want_to_read' | 'incomplete';

export type Book = StoredBook;

export interface BookCreate {
  title: string;
  author: string;
  source_site: string;
  source_url?: string;
  rating?: number;
  description?: string;
  cover_url?: string;
  tags: string[];
  is_favourite: boolean;
  status: BookStatus;
  date_read?: string;
  notes?: string;
  page_count?: number;
  word_count?: number | null;
  language?: string;
  character_ids?: number[];
  chapters_read?: number | null;
  chapters_total?: number | null;
  chapters_published?: number | null;
  times_read?: number;
}

export type BookUpdate = Partial<BookCreate>;

export interface ReadingList extends StoredList {
  book_count: number;
}

export interface ReadingListCreate {
  name: string;
  description?: string;
  color: string;
  icon?: string;
}

export interface Stats {
  total_books: number;
  books_read: number;
  books_reading: number;
  books_want_to_read: number;
  books_incomplete: number;
  favourites: number;
  avg_rating: number | null;
  top_sources: { source: string; count: number }[];
  top_tags: { tag: string; count: number }[];
  top_characters: { id: number; name: string; photo: string | null; count: number }[];
  top_ships: Ship[];
  most_reread: { id: number; title: string; times_read: number }[];
  books_by_month: { month: string; count: number }[];
  words: WordStats;
}

export interface WordStats {
  /** Words read, counting each reread */
  total: number;
  this_year: number;
  /** Read fics that have / don't have a word count */
  counted: number;
  missing: number;
  longest: { id: number; title: string; words: number } | null;
}

export interface BooksResponse {
  items: Book[];
  total: number;
  skip: number;
  limit: number;
}

export interface BookFilters {
  search?: string;
  status?: BookStatus;
  favourite?: boolean;
  tag?: string;
  source?: string;
  list_id?: number;
  character_id?: number;
  /** Only books that include all of these characters (used for ships). */
  with_characters?: number[];
  /** Advanced filters (Filters sheet) */
  statuses?: BookStatus[];
  min_rating?: number;
  tags_all?: string[];
  sources?: string[];
  fandoms?: string[];
  /** Exact author match (case-insensitive) */
  author?: string;
  sort_by?: 'date_added' | 'date_read' | 'title' | 'author' | 'rating';
  sort_dir?: 'asc' | 'desc';
  skip?: number;
  limit?: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const nn = <T,>(v: T | undefined | ''): T | null => (v === undefined || v === '' ? null : (v as T));

function applyFields(target: Partial<StoredBook>, data: BookUpdate) {
  const keys = Object.keys(data) as (keyof BookUpdate)[];
  for (const k of keys) {
    const v = data[k];
    if (k === 'tags') target.tags = (v as string[]) ?? [];
    else if (k === 'character_ids') target.character_ids = [...new Set((v as number[]) ?? [])];
    else if (k === 'times_read') target.times_read = Math.max(0, Number(v) || 0);
    else if (k === 'is_favourite') target.is_favourite = !!v;
    else if (k === 'status') target.status = v as BookStatus;
    else if (k === 'title' || k === 'author' || k === 'source_site') target[k] = (v as string) ?? '';
    else (target as Record<string, unknown>)[k] = nn(v as string | number | undefined);
  }
}

function compare(a: unknown, b: unknown): number {
  // nulls always last regardless of direction is handled by caller
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { sensitivity: 'base' });
}

// ─── API (local) ─────────────────────────────────────────────────────────────

/** Record a completed read: bump the counter, log today, fill progress to the end. */
function markFinished(b: StoredBook) {
  const now = new Date().toISOString();
  b.times_read = (b.times_read ?? 0) + 1;
  b.read_dates = [...(b.read_dates ?? []), now];
  b.date_read = now;
  if (b.chapters_total != null) b.chapters_read = b.chapters_total;
}

export const booksApi = {
  async list(filters: BookFilters = {}): Promise<BooksResponse> {
    const db = await getDB();
    let items = filters.list_id != null
      ? await db.getAllFromIndex('books', 'by_list', filters.list_id)
      : filters.character_id != null
        ? await db.getAllFromIndex('books', 'by_character', filters.character_id)
        : await db.getAll('books');

    if (filters.search) {
      const q = filters.search.toLowerCase();
      items = items.filter(b => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)
        || b.tags.some(t => t.toLowerCase().includes(q)));
    }
    if (filters.status) items = items.filter(b => b.status === filters.status);
    if (filters.with_characters?.length) {
      const need = filters.with_characters;
      items = items.filter(b => need.every(id => (b.character_ids ?? []).includes(id)));
    }
    if (filters.favourite != null) items = items.filter(b => b.is_favourite === filters.favourite);
    if (filters.author) {
      const a = filters.author.trim().toLowerCase();
      items = items.filter(b => b.author.trim().toLowerCase() === a);
    }
    if (filters.statuses?.length) items = items.filter(b => filters.statuses!.includes(b.status));
    if (filters.min_rating != null) items = items.filter(b => (b.rating ?? 0) >= filters.min_rating!);
    if (filters.tags_all?.length) {
      const need = filters.tags_all.map(t => t.toLowerCase());
      items = items.filter(b => { const have = b.tags.map(t => t.toLowerCase()); return need.every(t => have.includes(t)); });
    }
    if (filters.sources?.length) items = items.filter(b => filters.sources!.includes(b.source_site));
    if (filters.fandoms?.length) {
      const chars = await db.getAll('characters');
      const ids = new Set(chars.filter(c => c.fandom && filters.fandoms!.includes(c.fandom)).map(c => c.id));
      items = items.filter(b => (b.character_ids ?? []).some(id => ids.has(id)));
    }
    if (filters.tag) {
      const t = filters.tag.toLowerCase();
      items = items.filter(b => b.tags.some(x => x.toLowerCase().includes(t)));
    }
    if (filters.source) {
      const s = filters.source.toLowerCase();
      items = items.filter(b => b.source_site.toLowerCase().includes(s));
    }

    const sortBy = filters.sort_by ?? 'date_added';
    const dir = filters.sort_dir === 'asc' ? 1 : -1;
    items.sort((a, b) => {
      const av = a[sortBy], bv = b[sortBy];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return compare(av, bv) * dir;
    });

    // Fics with new chapters float to the top
    items.sort((a, b) => Number((b.new_chapters ?? 0) > 0) - Number((a.new_chapters ?? 0) > 0));

    const total = items.length;
    const skip = filters.skip ?? 0;
    const limit = filters.limit ?? 10_000;
    return { items: items.slice(skip, skip + limit), total, skip, limit };
  },

  async get(id: number): Promise<Book> {
    const db = await getDB();
    const b = await db.get('books', id);
    if (!b) throw new Error('Book not found');
    return b;
  },

  async create(data: BookCreate): Promise<Book> {
    const db = await getDB();
    const rec: Partial<StoredBook> = { date_added: new Date().toISOString(), list_ids: [], character_ids: [] };
    applyFields(rec, data);
    const full: Omit<StoredBook, 'id'> = {
      title: '', author: '', source_site: '', source_url: null, rating: null, description: null,
      cover_url: null, tags: [], is_favourite: false, status: 'read', date_read: null,
      date_added: rec.date_added!, notes: null, page_count: null, word_count: null, language: null, list_ids: [], character_ids: [],
      chapters_read: null, chapters_total: null, chapters_published: null, times_read: 0, read_dates: [],
      ...rec,
    };
    if (full.status === 'read' && !data.times_read) {
      full.times_read = 1;
      full.read_dates = [full.date_read ?? new Date().toISOString()];
    }
    const id = await db.add('books', { ...full, id: newId() } as StoredBook);
    return { ...(full as StoredBook), id };
  },

  async update(id: number, data: BookUpdate): Promise<Book> {
    const db = await getDB();
    const b = await db.get('books', id);
    if (!b) throw new Error('Book not found');
    const wasRead = b.status === 'read';
    applyFields(b, data);
    b.new_chapters = 0; // you've looked at it
    if (!wasRead && b.status === 'read' && data.times_read === undefined) markFinished(b);
    await db.put('books', b);
    return b;
  },

  /** +1 / −1 chapter. Returns the book and whether it just reached the last chapter. */
  async bumpProgress(id: number, delta: number): Promise<{ book: Book; reachedEnd: boolean }> {
    const db = await getDB();
    const b = await db.get('books', id);
    if (!b) throw new Error('Book not found');
    const max = b.chapters_total ?? Infinity;
    const next = Math.min(max, Math.max(0, (b.chapters_read ?? 0) + delta));
    const reachedEnd = b.chapters_total != null && next === b.chapters_total && (b.chapters_read ?? 0) < next;
    b.chapters_read = next;
    b.new_chapters = 0;
    if (b.status === 'want_to_read' && next > 0) b.status = 'reading';
    await db.put('books', b);
    return { book: b, reachedEnd };
  },

  /** Mark as read now (counts a completed read). */
  async finish(id: number): Promise<Book> {
    const db = await getDB();
    const b = await db.get('books', id);
    if (!b) throw new Error('Book not found');
    if (b.status !== 'read') { b.status = 'read'; markFinished(b); }
    await db.put('books', b);
    return b;
  },

  /** Start reading again from chapter 0 (the finished read stays counted). */
  async startReread(id: number): Promise<Book> {
    const db = await getDB();
    const b = await db.get('books', id);
    if (!b) throw new Error('Book not found');
    b.status = 'reading';
    b.chapters_read = 0;
    await db.put('books', b);
    return b;
  },

  async delete(id: number) {
    const db = await getDB();
    await db.delete('books', id);
  },

  async toggleFavourite(id: number): Promise<Book> {
    const db = await getDB();
    const b = await db.get('books', id);
    if (!b) throw new Error('Book not found');
    b.is_favourite = !b.is_favourite;
    await db.put('books', b);
    return b;
  },
};

// ─── Authors ─────────────────────────────────────────────────────────────────

export interface AuthorSummary {
  name: string;
  count: number;
  avg_rating: number | null;
  favourites: number;
  read: number;
  incomplete: number;
  top_tags: { tag: string; count: number }[];
  ships: { a: string; b: string; count: number }[];
}

// ─── Update check ────────────────────────────────────────────────────────────

const isArchiveLink = (url: string | null) => !!url && !!ARCHIVE_HOST && url.includes(ARCHIVE_HOST) && /\/works\/\d+/.test(url);

/** A fic is worth checking if it links to the Archive and isn't known to be complete. */
export const canCheckForUpdates = (b: Book) =>
  isArchiveLink(b.source_url) &&
  !(b.chapters_total != null && b.chapters_published != null && b.chapters_published >= b.chapters_total);

export interface UpdateResult { id: number; title: string; newChapters: number; completed: boolean; error?: string }

export const updatesApi = {
  async candidates(): Promise<Book[]> {
    const db = await getDB();
    return (await db.getAll('books')).filter(canCheckForUpdates);
  },

  async checkOne(id: number): Promise<UpdateResult> {
    const db = await getDB();
    const b = await db.get('books', id);
    if (!b) throw new Error('Book not found');
    try {
      const w = await fetchArchiveWork(b.source_url!, await getSetting<string>('archive_proxy', ''));
      const before = b.chapters_published ?? b.chapters_read ?? 0;
      const pub = w.chapters_published ?? before;
      const gained = b.chapters_published == null ? 0 : Math.max(0, pub - before); // first check just records the count
      const wasComplete = b.chapters_total != null && b.chapters_published != null && b.chapters_published >= b.chapters_total;
      const nowComplete = w.chapters_total != null && pub >= w.chapters_total;
      const completed = nowComplete && !wasComplete && b.chapters_published != null;
      b.chapters_published = pub;
      if (w.word_count) b.word_count = w.word_count;
      if (w.chapters_total != null) b.chapters_total = w.chapters_total;
      if (gained > 0) b.new_chapters = (b.new_chapters ?? 0) + gained;
      if (nowComplete) b.tags = b.tags.filter(t => t.toLowerCase() !== 'wip');
      else if (!b.tags.some(t => t.toLowerCase() === 'wip') && w.chapters_total == null) b.tags = [...b.tags, 'WIP'];
      b.last_checked = new Date().toISOString();
      await db.put('books', b);
      return { id, title: b.title, newChapters: gained, completed };
    } catch (e) {
      return { id, title: b.title, newChapters: 0, completed: false, error: (e as Error).message };
    }
  },
};

export const isPlaceholderAuthor = (name: string) => /^orphan_account$/i.test(name.trim());

export async function getAuthors(): Promise<AuthorSummary[]> {
  const db = await getDB();
  const [books, chars] = await Promise.all([db.getAll('books'), db.getAll('characters')]);
  const charName = new Map(chars.map(c => [c.id, c.name]));
  const groups = new Map<string, StoredBook[]>();
  for (const b of books) {
    const name = b.author.trim();
    // "orphan_account" is the Archive's placeholder for authors who left – not a real author
    if (!name || isPlaceholderAuthor(name)) continue;
    const key = name.toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }
  const tally = (keys: string[]) => {
    const m = new Map<string, number>();
    for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  return [...groups.values()].map(list => {
    // Most common spelling wins
    const name = tally(list.map(b => b.author.trim()))[0][0];
    const rated = list.map(b => b.rating).filter((r): r is number => r != null);
    const pairs = list.map(b => (b.character_ids ?? []).filter(id => charName.has(id)))
      .filter(ids => ids.length === 2)
      .map(ids => ids.map(id => charName.get(id)!).sort().join(' × '));
    return {
      name,
      count: list.length,
      avg_rating: rated.length ? Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10 : null,
      favourites: list.filter(b => b.is_favourite).length,
      read: list.filter(b => b.status === 'read').length,
      incomplete: list.filter(b => b.status === 'incomplete').length,
      top_tags: tally(list.flatMap(b => b.tags)).slice(0, 6).map(([tag, count]) => ({ tag, count })),
      ships: tally(pairs).slice(0, 3).map(([p, count]) => { const [a, b] = p.split(' × '); return { a, b, count }; }),
    };
  });
}

// ─── Group summaries (ship / character pages) ───────────────────────────────

export interface GroupSummary {
  count: number;
  read: number;
  reading: number;
  incomplete: number;
  favourites: number;
  avg_rating: number | null;
  top_tags: { tag: string; count: number }[];
  best: { id: number; title: string; rating: number | null; is_favourite: boolean; times_read: number } | null;
}

/** Stats for every book matching the filters – used for ship and character pages. */
export async function summarize(filters: BookFilters): Promise<GroupSummary> {
  const { items } = await booksApi.list({ ...filters, skip: 0, limit: 100_000 });
  const rated = items.map(b => b.rating).filter((r): r is number => r != null);
  const tags = new Map<string, number>();
  for (const b of items) for (const t of b.tags) tags.set(t, (tags.get(t) ?? 0) + 1);
  // Best fic: highest rating, then favourite, then most reread
  const best = [...items].sort((a, b) =>
    (b.rating ?? -1) - (a.rating ?? -1) || Number(b.is_favourite) - Number(a.is_favourite) || (b.times_read ?? 0) - (a.times_read ?? 0))[0];
  return {
    count: items.length,
    read: items.filter(b => b.status === 'read').length,
    reading: items.filter(b => b.status === 'reading').length,
    incomplete: items.filter(b => b.status === 'incomplete').length,
    favourites: items.filter(b => b.is_favourite).length,
    avg_rating: rated.length ? Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10 : null,
    top_tags: [...tags.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([tag, count]) => ({ tag, count })),
    best: best && (best.rating != null || best.is_favourite) ? { id: best.id, title: best.title, rating: best.rating, is_favourite: best.is_favourite, times_read: best.times_read ?? 0 } : null,
  };
}

export interface Facets {
  tags: { tag: string; count: number }[];
  sources: { source: string; count: number }[];
  fandoms: { fandom: string; count: number }[];
}

/** Everything the Filters sheet can offer, with counts. */
export async function getFacets(): Promise<Facets> {
  const db = await getDB();
  const [books, chars] = await Promise.all([db.getAll('books'), db.getAll('characters')]);
  const tally = (keys: string[]) => {
    const m = new Map<string, number>();
    for (const k of keys) if (k) m.set(k, (m.get(k) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  const fandomOf = new Map(chars.map(c => [c.id, c.fandom]));
  return {
    tags: tally(books.flatMap(b => b.tags)).map(([tag, count]) => ({ tag, count })),
    sources: tally(books.map(b => b.source_site)).map(([source, count]) => ({ source, count })),
    fandoms: tally(books.flatMap(b => [...new Set((b.character_ids ?? []).map(id => fandomOf.get(id) ?? ''))])).map(([fandom, count]) => ({ fandom, count })),
  };
}

export const listsApi = {
  async getAll(): Promise<ReadingList[]> {
    const db = await getDB();
    const lists = await db.getAll('lists');
    return Promise.all(lists.map(async l => ({
      ...l,
      book_count: await db.countFromIndex('books', 'by_list', l.id),
    })));
  },

  async create(data: ReadingListCreate): Promise<ReadingList> {
    const db = await getDB();
    const rec = {
      name: data.name, description: data.description ?? null, color: data.color,
      icon: data.icon ?? null, created_at: new Date().toISOString(),
    };
    const id = await db.add('lists', { ...rec, id: newId() } as StoredList);
    return { ...rec, id, book_count: 0 };
  },

  async update(id: number, data: Partial<ReadingListCreate>): Promise<ReadingList> {
    const db = await getDB();
    const l = await db.get('lists', id);
    if (!l) throw new Error('List not found');
    Object.assign(l, data);
    await db.put('lists', l);
    return { ...l, book_count: await db.countFromIndex('books', 'by_list', id) };
  },

  async delete(id: number) {
    const db = await getDB();
    const tx = db.transaction(['books', 'lists'], 'readwrite');
    const books = await tx.objectStore('books').index('by_list').getAll(id);
    for (const b of books) {
      b.list_ids = b.list_ids.filter(x => x !== id);
      await tx.objectStore('books').put(b);
    }
    await tx.objectStore('lists').delete(id);
    await tx.done;
  },

  async addBook(listId: number, bookId: number) {
    const db = await getDB();
    const b = await db.get('books', bookId);
    if (!b) throw new Error('Book not found');
    if (!b.list_ids.includes(listId)) {
      b.list_ids = [...b.list_ids, listId];
      await db.put('books', b);
    }
  },

  async removeBook(listId: number, bookId: number) {
    const db = await getDB();
    const b = await db.get('books', bookId);
    if (!b) return;
    b.list_ids = b.list_ids.filter(x => x !== listId);
    await db.put('books', b);
  },
};

function wordStats(all: Book[]): WordStats {
  const year = String(new Date().getFullYear());
  const read = all.filter(b => b.status === 'read' || (b.times_read ?? 0) > 0);
  let total = 0, thisYear = 0, counted = 0;
  let longest: WordStats['longest'] = null;
  for (const b of read) {
    const w = b.word_count;
    if (!w) continue;
    counted++;
    total += w * Math.max(1, b.times_read ?? 0);
    const datesThisYear = (b.read_dates?.length ? b.read_dates : b.date_read ? [b.date_read] : []).filter(d => d.startsWith(year)).length;
    thisYear += w * datesThisYear;
    if (!longest || w > longest.words) longest = { id: b.id, title: b.title, words: w };
  }
  return { total, this_year: thisYear, counted, missing: read.length - counted, longest };
}

/** 41810 → "41.8k", 1234567 → "1.2M" */
export function formatWords(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1).replace(/\.0$/, '')}k`;
  return String(n);
}

export const statsApi = {
  async get(): Promise<Stats> {
    const db = await getDB();
    const all = await db.getAll('books');
    const count = (f: (b: Book) => boolean) => all.filter(f).length;
    const rated = all.map(b => b.rating).filter((r): r is number => r != null);

    const tally = (keys: string[]) => {
      const m = new Map<string, number>();
      for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };

    const months = tally(all.map(b => (b.date_read || b.date_added).slice(0, 7)))
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12);

    return {
      total_books: all.length,
      books_read: count(b => b.status === 'read'),
      books_reading: count(b => b.status === 'reading'),
      books_want_to_read: count(b => b.status === 'want_to_read'),
      books_incomplete: count(b => b.status === 'incomplete'),
      favourites: count(b => b.is_favourite),
      avg_rating: rated.length ? Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 100) / 100 : null,
      top_sources: tally(all.map(b => b.source_site)).slice(0, 5).map(([source, count]) => ({ source, count })),
      top_tags: tally(all.flatMap(b => b.tags)).slice(0, 10).map(([tag, count]) => ({ tag, count })),
      top_ships: (await shipsApi.list()).slice(0, 6),
      most_reread: all.filter(b => (b.times_read ?? 0) > 1)
        .sort((a, b) => b.times_read - a.times_read || a.title.localeCompare(b.title))
        .slice(0, 5).map(b => ({ id: b.id, title: b.title, times_read: b.times_read })),
      top_characters: await (async () => {
        const chars = new Map((await db.getAll('characters')).map(c => [c.id, c]));
        const counts = new Map<number, number>();
        for (const b of all) for (const id of b.character_ids ?? []) counts.set(id, (counts.get(id) ?? 0) + 1);
        return [...counts.entries()]
          .filter(([id]) => chars.has(id))
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([id, count]) => ({ id, name: chars.get(id)!.name, photo: chars.get(id)!.photo, count }));
      })(),
      books_by_month: months.map(([month, count]) => ({ month, count })),
      words: wordStats(all),
    };
  },
};

// ─── Characters ──────────────────────────────────────────────────────────────

export type { MediaType };

export interface Character extends StoredCharacter {
  book_count: number;
}

export interface CharacterCreate {
  name: string;
  played_by?: string | null;
  aliases?: string[];
  photo?: string | null;
  fandom?: string | null;
  media_type?: MediaType | null;
  notes?: string | null;
}

export const MEDIA_TYPES: { value: MediaType; label: string; emoji: string }[] = [
  { value: 'book', label: 'Book', emoji: '📖' },
  { value: 'tv', label: 'TV', emoji: '📺' },
  { value: 'movie', label: 'Movie', emoji: '🎬' },
  { value: 'anime', label: 'Anime', emoji: '🌸' },
  { value: 'game', label: 'Game', emoji: '🎮' },
  { value: 'other', label: 'Other', emoji: '✨' },
];

const clean = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

export const charactersApi = {
  async getAll(): Promise<Character[]> {
    const db = await getDB();
    const chars = await db.getAll('characters');
    const withCounts = await Promise.all(chars.map(async c => ({
      ...c, book_count: await db.countFromIndex('books', 'by_character', c.id),
    })));
    return withCounts.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  },

  async create(data: CharacterCreate): Promise<Character> {
    const db = await getDB();
    const name = data.name.trim();
    if (!name) throw new Error('Name is required');
    const rec = {
      name, photo: data.photo ?? null, fandom: clean(data.fandom), media_type: data.media_type ?? null,
      notes: clean(data.notes), created_at: new Date().toISOString(),
      played_by: clean(data.played_by), aliases: (data.aliases ?? []).map(a => a.trim()).filter(Boolean),
    };
    const id = await db.add('characters', { ...rec, id: newId() } as StoredCharacter);
    return { ...rec, id, book_count: 0 };
  },

  async update(id: number, data: Partial<CharacterCreate>): Promise<Character> {
    const db = await getDB();
    const c = await db.get('characters', id);
    if (!c) throw new Error('Character not found');
    if (data.name !== undefined) c.name = data.name.trim() || c.name;
    if (data.photo !== undefined) c.photo = data.photo;
    if (data.fandom !== undefined) c.fandom = clean(data.fandom);
    if (data.media_type !== undefined) c.media_type = data.media_type;
    if (data.notes !== undefined) c.notes = clean(data.notes);
    if (data.played_by !== undefined) c.played_by = clean(data.played_by);
    if (data.aliases !== undefined) c.aliases = [...new Set(data.aliases.map(a => a.trim()).filter(Boolean))];
    await db.put('characters', c);
    return { ...c, book_count: await db.countFromIndex('books', 'by_character', id) };
  },

  async delete(id: number) {
    const db = await getDB();
    const tx = db.transaction(['books', 'characters'], 'readwrite');
    const books = await tx.objectStore('books').index('by_character').getAll(id);
    for (const b of books) {
      b.character_ids = b.character_ids.filter(x => x !== id);
      await tx.objectStore('books').put(b);
    }
    await tx.objectStore('characters').delete(id);
    await tx.done;
  },
};

// ─── Ships ───────────────────────────────────────────────────────────────────
// A book tagged with exactly two characters counts as a fic for that pairing.

export interface Ship {
  key: string;            // "smallerId-largerId"
  a: { id: number; name: string; photo: string | null };
  b: { id: number; name: string; photo: string | null };
  count: number;
  name: string | null;    // optional custom ship name
}

export const shipKey = (x: number, y: number) => (x < y ? `${x}-${y}` : `${y}-${x}`);

export const shipsApi = {
  async names(): Promise<Record<string, string>> {
    return getSetting<Record<string, string>>('ship_names', {});
  },

  async setName(key: string, name: string) {
    const names = await shipsApi.names();
    if (name.trim()) names[key] = name.trim(); else delete names[key];
    await setSetting('ship_names', names);
  },

  async list(): Promise<Ship[]> {
    const db = await getDB();
    const [books, chars, names] = await Promise.all([db.getAll('books'), db.getAll('characters'), shipsApi.names()]);
    const byId = new Map(chars.map(c => [c.id, c]));
    const counts = new Map<string, number>();
    for (const b of books) {
      const ids = [...new Set(b.character_ids ?? [])].filter(id => byId.has(id));
      if (ids.length === 2) {
        const k = shipKey(ids[0], ids[1]);
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
    }
    const pick = (id: number) => { const c = byId.get(id)!; return { id, name: c.name, photo: c.photo }; };
    return [...counts.entries()]
      .map(([key, count]) => {
        const [x, y] = key.split('-').map(Number);
        return { key, a: pick(x), b: pick(y), count, name: names[key] ?? null };
      })
      .sort((p, q) => q.count - p.count || p.a.name.localeCompare(q.a.name));
  },
};

// ─── Images ──────────────────────────────────────────────────────────────────

/** Downscale an image (blob or URL) to a JPEG data URL so it lives offline in IndexedDB. */
export async function toCompactDataUrl(src: Blob | string, maxW = 600, maxH = 800): Promise<string> {
  const url = typeof src === 'string' ? src : URL.createObjectURL(src);
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    if (typeof src !== 'string') URL.revokeObjectURL(url);
  }
}

/** Center-crop to a square and downscale – for round character photos. */
export async function toSquareDataUrl(src: Blob, size = 320): Promise<string> {
  const url = URL.createObjectURL(src);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(size, side);
    canvas.getContext('2d')!.drawImage(
      img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side,
      0, 0, canvas.width, canvas.height,
    );
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Character photo from a link. Tries to download and keep a local copy (works offline);
 * if the site blocks that, keeps the link itself (shown when online, then cached by the app).
 */
export async function photoFromUrl(raw: string): Promise<{ photo: string; saved: boolean }> {
  const url = raw.trim();
  if (!/^https?:\/\//i.test(url)) throw new Error('Paste a link that starts with http(s)://');

  // Make sure it really is an image we can show.
  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Couldn't load an image from that link"));
    img.src = url;
  });

  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error();
    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) throw new Error();
    return { photo: await toSquareDataUrl(blob), saved: true };
  } catch {
    return { photo: url, saved: false };
  }
}

export const scrapeApi = {
  archive: async (url: string): Promise<ArchiveWork> =>
    fetchArchiveWork(url, await getSetting<string>('archive_proxy', '')),

  /** Generate a cover with Pollinations directly from the browser and keep a local copy. */
  async generateCover(prompt: string): Promise<{ cover_url: string }> {
    const seed = Math.floor(Math.random() * 1e6);
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=600&height=800&nologo=true&seed=${seed}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Pollinations returned ${res.status}`);
    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) throw new Error('Pollinations did not return an image');
    return { cover_url: await toCompactDataUrl(blob) };
  },
};
