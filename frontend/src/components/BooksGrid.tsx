import { useState } from 'react';
import { peekPendingShare, clearPendingShare } from '../share';
import { Search, Grid3X3, List, Plus, SlidersHorizontal, X } from 'lucide-react';
import { useBooks, useLists } from '../api/hooks';
import { UpdateCheck } from './UpdateCheck';
import { usePersistentState } from '../usePersistentState';
import { FiltersSheet, EMPTY_FILTERS, countActive, toBookFilters, type AdvancedFilters } from './FiltersSheet';
import { BookCard } from './BookCard';
import { BookFormModal } from './BookFormModal';
import type { Book, BookFilters } from '../api/client';
import styles from './BooksGrid.module.css';

export type View = { type: 'all' | 'favourites' | 'reading' | 'want' | 'incomplete' | 'stats' } | { type: 'list'; id: number } | { type: 'character'; id: number; name?: string } | { type: 'ship'; ids: [number, number]; name?: string } | { type: 'author'; name: string };

interface Props {
  view: View;
  /** Start with these tags selected in Filters (e.g. a trope tapped on a ship page) */
  initialTags?: string[];
}

const EMPTY_COPY: Partial<Record<View['type'], [string, string]>> = {
  all: ['Your shelf is empty', 'Add a fic, or bring in your list from Settings → Add books from file.'],
  reading: ['Nothing in progress', 'Start something from Want to read, or add a fic you just began.'],
  want: ['Your to-read list is empty', 'Save fics you want to read later here.'],
  incomplete: ['No unfinished fics', 'Fics you stop reading partway land here.'],
  favourites: ['No favourites yet', 'Tap the ♡ on a card to keep it here.'],
};

/** Stable id for a page, used to remember its filters. */
function viewId(v: View): string {
  switch (v.type) {
    case 'list': case 'character': return `${v.type}:${v.id}`;
    case 'ship': return `ship:${v.ids.join('-')}`;
    case 'author': return `author:${v.name.toLowerCase()}`;
    default: return v.type;
  }
}

export function BooksGrid({ view, initialTags }: Props) {
  const [search, setSearch] = useState('');
  // Filters & sort are remembered per page (survive refreshes); layout is remembered app-wide.
  // A trope tapped on a ship/character page is a temporary view, so it isn't saved.
  const viewKey = initialTags?.length ? null : `bookshelf_view:${viewId(view)}`;
  const [prefs, setPrefs] = usePersistentState<{ sortBy: BookFilters['sort_by']; sortDir: 'asc' | 'desc'; adv: AdvancedFilters }>(
    viewKey, () => ({ sortBy: 'date_added', sortDir: 'desc', adv: { ...EMPTY_FILTERS, tags: initialTags ?? [] } }),
  );
  const { sortBy, sortDir } = prefs;
  const setSortBy = (v: BookFilters['sort_by']) => setPrefs(p => ({ ...p, sortBy: v }));
  const setSortDir = (v: 'asc' | 'desc') => setPrefs(p => ({ ...p, sortDir: v }));
  const [layout, setLayout] = usePersistentState<'grid' | 'list'>('bookshelf_layout', 'grid');
  const [editBook, setEditBook] = useState<Book | null | undefined>(() => (peekPendingShare() ? null : undefined)); // undefined = closed
  const savedAdv: AdvancedFilters = { ...EMPTY_FILTERS, ...prefs.adv };
  const setAdv = (v: AdvancedFilters | ((a: AdvancedFilters) => AdvancedFilters)) =>
    setPrefs(p => ({ ...p, adv: typeof v === 'function' ? v({ ...EMPTY_FILTERS, ...p.adv }) : v }));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const charMap = useCharacterMap();
  const { data: lists } = useLists();
  const [sharedUrl, setSharedUrl] = useState<string | null>(() => peekPendingShare());

  const baseFilters: BookFilters = {
    search: search || undefined,
    sort_by: sortBy,
    sort_dir: sortDir,
    favourite: view.type === 'favourites' ? true : undefined,
    status: view.type === 'reading' ? 'reading'
      : view.type === 'want' ? 'want_to_read'
      : view.type === 'incomplete' ? 'incomplete'
        : undefined,
    list_id: view.type === 'list' ? view.id : undefined,
    character_id: view.type === 'character' ? view.id : undefined,
    with_characters: view.type === 'ship' ? view.ids : undefined,
    author: view.type === 'author' ? view.name : undefined,
  };
  // Ignore remembered characters that have since been deleted
  const adv: AdvancedFilters = charMap.size
    ? { ...savedAdv, characters: savedAdv.characters.filter(id => charMap.has(id)) }
    : savedAdv;
  const filters = toBookFilters(adv, baseFilters);
  const activeCount = countActive(adv);
  const STATUS_LABEL: Record<string, string> = { read: 'Read', reading: 'Reading', want_to_read: 'Want to read', incomplete: 'Incomplete' };
  const activeChips: { key: string; label: string; remove: () => void }[] = [
    ...adv.statuses.map(s => ({ key: 's' + s, label: STATUS_LABEL[s], remove: () => setAdv(a => ({ ...a, statuses: a.statuses.filter(x => x !== s) })) })),
    ...(adv.minRating != null ? [{ key: 'r', label: `★ ${adv.minRating}${adv.minRating < 5 ? '+' : ''}`, remove: () => setAdv(a => ({ ...a, minRating: null })) }] : []),
    ...(adv.favourite ? [{ key: 'fav', label: 'Favourites', remove: () => setAdv(a => ({ ...a, favourite: false })) }] : []),
    ...adv.fandoms.map(f => ({ key: 'f' + f, label: f, remove: () => setAdv(a => ({ ...a, fandoms: a.fandoms.filter(x => x !== f) })) })),
    ...adv.characters.map(id => ({ key: 'c' + id, label: charMap.get(id)?.name ?? 'Character', remove: () => setAdv(a => ({ ...a, characters: a.characters.filter(x => x !== id) })) })),
    ...adv.tags.map(t => ({ key: 't' + t, label: '#' + t, remove: () => setAdv(a => ({ ...a, tags: a.tags.filter(x => x !== t) })) })),
    ...adv.sources.map(s => ({ key: 'src' + s, label: s, remove: () => setAdv(a => ({ ...a, sources: a.sources.filter(x => x !== s) })) })),
  ];

  const { data, isLoading } = useBooks(filters);
  const books = data?.items ?? [];
  const total = data?.total ?? 0;

  const listName = view.type === 'list'
    ? lists?.find(l => l.id === view.id)?.name
    : undefined;

  const heading =
    view.type === 'all' ? 'All Books'
      : view.type === 'favourites' ? 'Favourites'
        : view.type === 'reading' ? 'Currently Reading'
          : view.type === 'want' ? 'Want to Read'
          : view.type === 'incomplete' ? 'Incomplete'
            : view.type === 'character' ? `Books with ${view.name ?? 'this character'}`
            : view.type === 'ship' ? 'Their fics'
            : view.type === 'author' ? 'Their fics'
              : listName ?? 'List';

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerInfo}>
          <h1 className={`${styles.heading} ${view.type === 'character' || view.type === 'ship' || view.type === 'author' ? styles.subHeading : 'page-title'}`}>{heading}</h1>
          <span className={styles.count}>{total} book{total !== 1 ? 's' : ''}</span>
          <UpdateCheck books={books} />
        </div>
        <button className="btn-primary desktop-only" onClick={() => setEditBook(null)}>
          <Plus size={15} style={{ marginRight: '.35rem' }} /> Add book
        </button>
      </div>

      <button className="fab" onClick={() => setEditBook(null)} aria-label="Add book">
        <Plus size={22} strokeWidth={2.5} /> Add book
      </button>

      {/* Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <Search size={14} color="var(--text-3)" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search title, author or tag…"
            aria-label="Search books"
            type="search"
          />
        </div>

        <div className={styles.toolbarRight}>
          <button
            className={`${styles.filterBtn} ${activeCount ? styles.filterBtnOn : ''}`}
            onClick={() => setFiltersOpen(true)}
            aria-label={activeCount ? `Filters, ${activeCount} active` : 'Filters'}
          >
            <SlidersHorizontal size={16} />
            <span>Filters</span>
            {activeCount > 0 && <span className={styles.filterCount}>{activeCount}</span>}
          </button>

          <select
            value={`${sortBy}:${sortDir}`}
            onChange={e => {
              const [sb, sd] = e.target.value.split(':');
              setSortBy(sb as BookFilters['sort_by']);
              setSortDir(sd as 'asc' | 'desc');
            }}
            className={styles.select}
            aria-label="Sort books"
          >
            <option value="date_added:desc">Newest first</option>
            <option value="date_added:asc">Oldest first</option>
            <option value="title:asc">Title A–Z</option>
            <option value="title:desc">Title Z–A</option>
            <option value="author:asc">Author A–Z</option>
            <option value="rating:desc">Highest rated</option>
            <option value="date_read:desc">Recently read</option>
          </select>

          <div className={styles.layoutToggle}>
            <button
              className={layout === 'grid' ? styles.layoutActive : ''}
              onClick={() => setLayout('grid')}
              title="Grid view"
              aria-label="Grid view"
              aria-pressed={layout === 'grid'}
            ><Grid3X3 size={15} /></button>
            <button
              className={layout === 'list' ? styles.layoutActive : ''}
              onClick={() => setLayout('list')}
              title="List view"
              aria-label="List view"
              aria-pressed={layout === 'list'}
            ><List size={15} /></button>
          </div>
        </div>
      </div>

      {activeChips.length > 0 && (
        <div className={styles.activeFilters}>
          {activeChips.map(c => (
            <button key={c.key} className={styles.activeChip} onClick={c.remove} aria-label={`Remove filter ${c.label}`}>
              <span dir="auto">{c.label}</span> <X size={14} />
            </button>
          ))}
          <button className={styles.clearAll} onClick={() => setAdv(EMPTY_FILTERS)}>Clear all</button>
        </div>
      )}

      {/* Books */}
      {isLoading ? (
        <div className={styles.loading}>Loading…</div>
      ) : books.length === 0 ? (
        <div className={styles.empty}>
          {activeCount > 0 || search ? (
            <>
              <span>No matches</span>
              <p>Nothing here fits your search or filters.</p>
              <button className="btn-ghost" onClick={() => { setSearch(''); setAdv(EMPTY_FILTERS); }}>Clear search & filters</button>
            </>
          ) : (
            <>
              <span>{EMPTY_COPY[view.type]?.[0] ?? 'No books yet'}</span>
              <p>{EMPTY_COPY[view.type]?.[1] ?? 'Tap “Add book” to add one.'}</p>
              <button className="btn-primary" onClick={() => setEditBook(null)}><Plus size={15} style={{ marginRight: 6 }} /> Add book</button>
            </>
          )}
        </div>
      ) : layout === 'grid' ? (
        <div className={styles.grid}>
          {books.map(b => (
            <BookCard key={b.id} book={b} onEdit={setEditBook} />
          ))}
        </div>
      ) : (
        <div className={styles.listView}>
          {books.map(b => <BookListRow key={b.id} book={b} onEdit={setEditBook} />)}
        </div>
      )}

      {/* Modal */}
      {editBook !== undefined && (
        <BookFormModal book={editBook} initialArchiveUrl={sharedUrl} presetCharacterIds={view.type === 'character' ? [view.id] : view.type === 'ship' ? view.ids : undefined}
          presetAuthor={view.type === 'author' ? view.name : undefined} onClose={() => { setEditBook(undefined); setSharedUrl(null); clearPendingShare(); }} />
      )}

      {filtersOpen && (
        <FiltersSheet
          value={adv}
          base={baseFilters}
          hideStatus={view.type === 'reading' || view.type === 'want' || view.type === 'incomplete'}
          hideFavourite={view.type === 'favourites'}
          onApply={setAdv}
          onClose={() => setFiltersOpen(false)}
        />
      )}
    </div>
  );
}

// ── Compact list row ──────────────────────────────────────────────────────────
import { Heart, ExternalLink } from 'lucide-react';
import { useToggleFavourite, useCharacterMap, charactersOf } from '../api/hooks';
import { CharacterStack } from './CharacterAvatar';
import { showsProgress } from './ProgressBar';
import { StarRating } from './StarRating';

function BookListRow({ book, onEdit }: { book: Book; onEdit: (b: Book) => void }) {
  const toggle = useToggleFavourite();
  const characters = charactersOf(book.character_ids, useCharacterMap());
  const STATUS_COLOR: Record<string, string> = {
    read: 'var(--green)', reading: 'var(--accent)', want_to_read: 'var(--blue)', incomplete: 'var(--yellow)',
  };

  return (
    <div className={styles.listRow}>
      <div className={styles.listRowDot} style={{ background: STATUS_COLOR[book.status] }} />
      <div className={styles.listRowMainWrap}>
        <div className={styles.listRowMain}>
          <button type="button" className={styles.listRowOpen} onClick={() => onEdit(book)} aria-label={`Open ${book.title}`}>
            <span className={styles.listRowTitle} dir="auto">{book.title}</span>
          </button>
          <span className={styles.listRowAuthor}>{book.author}{showsProgress(book) ? ` · Ch ${book.chapters_read ?? 0}${book.chapters_total ? '/' + book.chapters_total : ''}` : ''}{(book.times_read ?? 0) > 1 ? ` · ×${book.times_read}` : ''}{(book.new_chapters ?? 0) > 0 ? ` · ✨ +${book.new_chapters} new` : ''}</span>
        </div>
        <CharacterStack characters={characters} size={32} />
      </div>
      <span className={styles.listRowSource}>{book.source_site}</span>
      {book.rating != null && <StarRating value={book.rating} readOnly size={13} />}
      <div className={styles.listRowTags}>
        {book.tags.slice(0, 1).map(t => <span key={t} className={styles.tag}>{t}</span>)}
        {book.tags.length > 1 && (
          <span className={styles.tag} style={{ background: 'transparent', padding: '0 0.2rem', color: 'var(--text-3)' }}>
            +{book.tags.length - 1}
          </span>
        )}
      </div>
      <div className={styles.listRowActions}>
        <button onClick={() => { navigator.vibrate?.(8); toggle.mutate(book.id); }} className={styles.iconBtn} aria-label={book.is_favourite ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={book.is_favourite}>
          <Heart size={16} fill={book.is_favourite ? 'var(--red)' : 'none'} color={book.is_favourite ? 'var(--red)' : 'var(--text-3)'} />
        </button>
        {book.source_url && (
          <a href={book.source_url} target="_blank" rel="noreferrer" className={styles.iconBtn} aria-label="Open link">
            <ExternalLink size={16} />
          </a>
        )}
      </div>
    </div>
  );
}
