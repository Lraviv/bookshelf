import { useMemo, useState } from 'react';
import { Plus, X, Check } from 'lucide-react';
import { useFacets } from '../api/hooks';
import styles from './TagPicker.module.css';

// Ready-made tags, grouped. Your own tags always come first under "Yours".
export const TAG_GROUPS: { id: string; label: string; emoji: string; tags: string[] }[] = [
  {
    id: 'tropes', label: 'Tropes', emoji: '💞', tags: [
      'Slow burn', 'Enemies to lovers', 'Friends to lovers', 'Best friends to lovers', 'Fake dating', 'Soulmates',
      'Body writing', 'Mates', 'Mutual pining', 'Forced proximity', 'Only one bed', 'Secret relationship',
      'Second chance', 'Rivals', 'Opposites attract', 'Love triangle', 'Hurt/Comfort', 'Coming out',
      'Time loop', 'Body swap', 'Letters', 'Celebrity', 'Bodyguard', 'Neighbors', 'Roommates',
    ],
  },
  {
    id: 'aus', label: 'AUs', emoji: '🌍', tags: [
      'High school AU', 'College AU', 'Coffee shop AU', 'Royalty AU', 'Office AU', 'Spider-Man AU',
      'Star Wars AU', 'The Last of Us AU', 'The Bear AU', 'Notting Hill AU', 'Waitress AU', 'Canon divergence',
    ],
  },
  {
    id: 'world', label: 'World & jobs', emoji: '✨', tags: [
      'Vampire', 'Werewolf', 'Witches', 'Magic', 'Dragons', 'Greek mythology', 'Supernatural', 'Multiverse',
      'Time travel', 'Teacher', 'Doctor', 'Firefighter', 'Chef', 'Sports', 'Theater', 'Library', 'YouTuber',
      'Christmas', "Valentine's", 'Summer camp',
    ],
  },
  {
    id: 'vibe', label: 'Vibe & length', emoji: '🎭', tags: [
      'Fluff', 'Angst', 'Funny', 'Oneshot', 'Short', 'Long', 'WIP',
    ],
  },
];

const norm = (s: string) => s.trim().toLowerCase();

interface Props {
  value: string[];
  onChange: (tags: string[]) => void;
}

export function TagPicker({ value, onChange }: Props) {
  const { data: facets } = useFacets();
  const yours = facets?.tags ?? [];
  const [tabChoice, setTab] = useState<string | null>(null);
  // Default to your own tags once they've loaded
  const tab = tabChoice ?? (yours.length ? 'yours' : 'tropes');
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(false);

  const selected = new Set(value.map(norm));
  // Prefer the casing you already use for a tag
  const yourCasing = useMemo(() => new Map(yours.map(t => [norm(t.tag), t.tag])), [yours]);
  const countOf = useMemo(() => new Map(yours.map(t => [norm(t.tag), t.count])), [yours]);

  const add = (raw: string) => {
    const t = raw.trim();
    if (!t || selected.has(norm(t))) return;
    onChange([...value, yourCasing.get(norm(t)) ?? t]);
  };
  const remove = (t: string) => onChange(value.filter(x => norm(x) !== norm(t)));
  const toggle = (t: string) => (selected.has(norm(t)) ? remove(t) : add(t));

  const query = norm(q);
  const options = useMemo(() => {
    if (query) {
      // Search across your tags and every group
      const all = [...yours.map(t => t.tag), ...TAG_GROUPS.flatMap(g => g.tags)];
      const seen = new Set<string>();
      return all.filter(t => { const k = norm(t); if (seen.has(k) || !k.includes(query)) return false; seen.add(k); return true; });
    }
    if (tab === 'yours') return yours.map(t => t.tag);
    return TAG_GROUPS.find(g => g.id === tab)?.tags ?? [];
  }, [query, tab, yours]);

  const limit = 18;
  const visible = showAll || query ? options : options.slice(0, limit);
  const exactExists = options.some(t => norm(t) === query);

  return (
    <div className={styles.picker}>
      {value.length > 0 && (
        <div className={styles.selected} aria-label="Selected tags">
          {value.map(t => (
            <span key={t} className={styles.selChip}>
              <span dir="auto">{t}</span>
              <button type="button" onClick={() => remove(t)} aria-label={`Remove tag ${t}`}><X size={14} /></button>
            </span>
          ))}
        </div>
      )}

      <div className={styles.inputRow}>
        <input
          id="book-tags"
          type="search"
          value={q}
          onChange={e => { setQ(e.target.value); }}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (q.trim()) { add(q); setQ(''); } } }}
          placeholder="Search or add a tag…"
          aria-label="Search or add a tag"
        />
        <button
          type="button"
          className={styles.addBtn}
          onClick={() => { add(q); setQ(''); }}
          disabled={!q.trim()}
          aria-label={q.trim() ? `Add tag ${q.trim()}` : 'Add tag'}
        >
          <Plus size={18} />
        </button>
      </div>

      {!query && (
        <div className={styles.tabs} role="tablist" aria-label="Tag groups">
          {yours.length > 0 && (
            <button type="button" role="tab" aria-selected={tab === 'yours'} className={tab === 'yours' ? styles.tabOn : ''} onClick={() => { setTab('yours'); setShowAll(false); }}>
              ⭐ Yours
            </button>
          )}
          {TAG_GROUPS.map(g => (
            <button key={g.id} type="button" role="tab" aria-selected={tab === g.id} className={tab === g.id ? styles.tabOn : ''} onClick={() => { setTab(g.id); setShowAll(false); }}>
              {g.emoji} {g.label}
            </button>
          ))}
        </div>
      )}

      <div className={styles.options}>
        {visible.map(t => {
          const on = selected.has(norm(t));
          const n = countOf.get(norm(t));
          return (
            <button key={t} type="button" className={`${styles.opt} ${on ? styles.optOn : ''}`} onClick={() => toggle(t)} aria-pressed={on}>
              {on && <Check size={14} strokeWidth={3} />}
              <span dir="auto">{yourCasing.get(norm(t)) ?? t}</span>
              {n != null && (tab === 'yours' || query) && <span className={styles.n}>{n}</span>}
            </button>
          );
        })}
        {query && !exactExists && (
          <button type="button" className={`${styles.opt} ${styles.optNew}`} onClick={() => { add(q); setQ(''); }}>
            <Plus size={14} /> Add “{q.trim()}”
          </button>
        )}
      </div>

      {!query && !showAll && options.length > limit && (
        <button type="button" className={styles.more} onClick={() => setShowAll(true)}>Show all {options.length}</button>
      )}
    </div>
  );
}
