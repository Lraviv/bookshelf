import { useMemo, useState } from 'react';
import { X, Star, Heart, Check } from 'lucide-react';
import type { BookFilters, BookStatus } from '../api/client';
import { useBooks, useCharacters, useFacets } from '../api/hooks';
import { CharacterAvatar } from './CharacterAvatar';
import styles from './FiltersSheet.module.css';
import { useEscape } from '../useEscape';

export interface AdvancedFilters {
  statuses: BookStatus[];
  minRating: number | null;
  favourite: boolean;
  tags: string[];
  sources: string[];
  fandoms: string[];
  characters: number[];
}

export const EMPTY_FILTERS: AdvancedFilters = {
  statuses: [], minRating: null, favourite: false, tags: [], sources: [], fandoms: [], characters: [],
};

export const countActive = (f: AdvancedFilters) =>
  f.statuses.length + (f.minRating != null ? 1 : 0) + (f.favourite ? 1 : 0)
  + f.tags.length + f.sources.length + f.fandoms.length + f.characters.length;

/** Turn sheet state into list filters (merged on top of the page's own filters). */
export function toBookFilters(f: AdvancedFilters, base: BookFilters): BookFilters {
  return {
    ...base,
    statuses: f.statuses.length ? f.statuses : undefined,
    min_rating: f.minRating ?? undefined,
    favourite: f.favourite ? true : base.favourite,
    tags_all: f.tags.length ? f.tags : undefined,
    sources: f.sources.length ? f.sources : undefined,
    fandoms: f.fandoms.length ? f.fandoms : undefined,
    with_characters: [...(base.with_characters ?? []), ...f.characters].length
      ? [...new Set([...(base.with_characters ?? []), ...f.characters])] : undefined,
  };
}

const STATUSES: { value: BookStatus; label: string }[] = [
  { value: 'read', label: 'Read' },
  { value: 'reading', label: 'Reading' },
  { value: 'want_to_read', label: 'Want to read' },
  { value: 'incomplete', label: 'Incomplete' },
];
const RATINGS = [3, 4, 4.5, 5];

interface Props {
  value: AdvancedFilters;
  base: BookFilters;
  hideStatus?: boolean;
  hideFavourite?: boolean;
  onApply: (f: AdvancedFilters) => void;
  onClose: () => void;
}

const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]);

export function FiltersSheet({ value, base, hideStatus, hideFavourite, onApply, onClose }: Props) {
  const [draft, setDraft] = useState<AdvancedFilters>(value);
  useEscape(onClose);
  const [tagQuery, setTagQuery] = useState('');
  const [showAllTags, setShowAllTags] = useState(false);
  const { data: facets } = useFacets();
  const { data: characters = [] } = useCharacters();
  const { data: preview } = useBooks(toBookFilters(draft, base));
  const set = <K extends keyof AdvancedFilters>(k: K, v: AdvancedFilters[K]) => setDraft(d => ({ ...d, [k]: v }));

  const charsWithBooks = useMemo(() => characters.filter(c => c.book_count > 0)
    .sort((a, b) => b.book_count - a.book_count), [characters]);
  const tags = useMemo(() => {
    const q = tagQuery.trim().toLowerCase();
    const all = (facets?.tags ?? []).filter(t => !q || t.tag.toLowerCase().includes(q));
    // selected tags always visible
    const top = showAllTags || q ? all : all.slice(0, 16);
    const missing = draft.tags.filter(t => !top.some(x => x.tag === t)).map(t => ({ tag: t, count: 0 }));
    return [...missing, ...top];
  }, [facets, tagQuery, showAllTags, draft.tags]);

  const total = preview?.total ?? 0;
  const active = countActive(draft);

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="filters-title" onClick={e => e.stopPropagation()}>
        <div className={styles.handle} aria-hidden />
        <header className={styles.header}>
          <h2 id="filters-title">Filters</h2>
          <button className={styles.close} onClick={onClose} aria-label="Close filters"><X size={20} /></button>
        </header>

        <div className={styles.body}>
          {!hideStatus && (
            <section>
              <h3>Status</h3>
              <div className={styles.chips}>
                {STATUSES.map(s => (
                  <Chip key={s.value} on={draft.statuses.includes(s.value)} onClick={() => set('statuses', toggle(draft.statuses, s.value))}>{s.label}</Chip>
                ))}
              </div>
            </section>
          )}

          <section>
            <h3>Rating</h3>
            <div className={styles.chips}>
              <Chip on={draft.minRating == null} onClick={() => set('minRating', null)}>Any</Chip>
              {RATINGS.map(r => (
                <Chip key={r} on={draft.minRating === r} onClick={() => set('minRating', draft.minRating === r ? null : r)}>
                  <Star size={14} fill="currentColor" /> {r}{r < 5 ? '+' : ''}
                </Chip>
              ))}
            </div>
          </section>

          {!hideFavourite && (
            <section>
              <div className={styles.chips}>
                <Chip on={draft.favourite} onClick={() => set('favourite', !draft.favourite)}>
                  <Heart size={14} fill={draft.favourite ? 'currentColor' : 'none'} /> Favourites only
                </Chip>
              </div>
            </section>
          )}

          {(facets?.fandoms.length ?? 0) > 0 && (
            <section>
              <h3>Fandom</h3>
              <div className={styles.chips}>
                {facets!.fandoms.map(f => (
                  <Chip key={f.fandom} on={draft.fandoms.includes(f.fandom)} onClick={() => set('fandoms', toggle(draft.fandoms, f.fandom))}>
                    {f.fandom} <span className={styles.n}>{f.count}</span>
                  </Chip>
                ))}
              </div>
            </section>
          )}

          {charsWithBooks.length > 0 && (
            <section>
              <h3>Characters <small>– books with all selected</small></h3>
              <div className={styles.charRow}>
                {charsWithBooks.map(c => {
                  const on = draft.characters.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`${styles.charBtn} ${on ? styles.charOn : ''}`}
                      onClick={() => set('characters', toggle(draft.characters, c.id))}
                      aria-pressed={on}
                    >
                      <span className={styles.charAvatar}>
                        <CharacterAvatar name={c.name} photo={c.photo} size={52} />
                        {on && <span className={styles.charCheck}><Check size={12} strokeWidth={3} /></span>}
                      </span>
                      <span className={styles.charName}>{c.name.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {(facets?.tags.length ?? 0) > 0 && (
            <section>
              <h3>Tags <small>– books with all selected</small></h3>
              {(facets!.tags.length > 16) && (
                <input
                  className={styles.search}
                  type="search"
                  value={tagQuery}
                  onChange={e => setTagQuery(e.target.value)}
                  placeholder="Search tags…"
                  aria-label="Search tags"
                />
              )}
              <div className={styles.chips}>
                {tags.map(t => (
                  <Chip key={t.tag} on={draft.tags.includes(t.tag)} onClick={() => set('tags', toggle(draft.tags, t.tag))}>
                    {t.tag} {t.count > 0 && <span className={styles.n}>{t.count}</span>}
                  </Chip>
                ))}
              </div>
              {!tagQuery && !showAllTags && facets!.tags.length > 16 && (
                <button className={styles.more} onClick={() => setShowAllTags(true)}>Show all {facets!.tags.length} tags</button>
              )}
            </section>
          )}

          {(facets?.sources.length ?? 0) > 1 && (
            <section>
              <h3>Source</h3>
              <div className={styles.chips}>
                {facets!.sources.map(s => (
                  <Chip key={s.source} on={draft.sources.includes(s.source)} onClick={() => set('sources', toggle(draft.sources, s.source))}>
                    {s.source} <span className={styles.n}>{s.count}</span>
                  </Chip>
                ))}
              </div>
            </section>
          )}
        </div>

        <footer className={styles.footer}>
          <button className="btn-ghost" onClick={() => setDraft(EMPTY_FILTERS)} disabled={!active}>Clear all</button>
          <button className="btn-primary" onClick={() => { onApply(draft); onClose(); }}>
            Show {total} book{total !== 1 ? 's' : ''}
          </button>
        </footer>
      </div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className={`${styles.chip} ${on ? styles.chipOn : ''}`} onClick={onClick} aria-pressed={on}>
      {children}
    </button>
  );
}
