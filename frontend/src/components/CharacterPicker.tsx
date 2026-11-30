import { useMemo, useRef, useState } from 'react';
import { Plus, X, Sparkles } from 'lucide-react';
import { useCharacters, useCreateCharacter } from '../api/hooks';
import { CharacterAvatar } from './CharacterAvatar';
import styles from './Characters.module.css';

interface Props {
  value: number[];
  onChange: (ids: number[]) => void;
  /** Character names found on an imported page – offered as one-tap chips. */
  suggestions?: string[];
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();

export function CharacterPicker({ value, onChange, suggestions = [] }: Props) {
  const { data: all = [] } = useCharacters();
  const create = useCreateCharacter();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const byId = useMemo(() => new Map(all.map(c => [c.id, c])), [all]);
  const selected = value.map(id => byId.get(id)).filter(Boolean) as typeof all;

  const query = norm(q);
  const matches = all
    .filter(c => !value.includes(c.id))
    .filter(c => !query || norm(c.name).includes(query) || norm(c.fandom ?? '').includes(query) || (c.aliases ?? []).some(a => norm(a).includes(query)))
    .slice(0, 8);
  const exact = all.find(c => norm(c.name) === query);

  // Suggestions from an imported page: match existing characters by name (or first name), else offer to create.
  const suggestionChips = useMemo(() => {
    const out: { label: string; id?: number }[] = [];
    const seen = new Set<string>();
    for (const raw of suggestions) {
      const n = norm(raw);
      if (!n || seen.has(n)) continue;
      seen.add(n);
      const hit = all.find(c => norm(c.name) === n || (c.aliases ?? []).some(a => norm(a) === n)) ?? all.find(c => n.startsWith(norm(c.name) + ' '));
      if (hit && value.includes(hit.id)) continue;
      out.push(hit ? { label: hit.name, id: hit.id } : { label: raw.replace(/\s*\(.*?\)\s*/g, '').trim() });
    }
    return out.slice(0, 8);
  }, [suggestions, all, value]);

  const add = (id: number) => { onChange([...value, id]); setQ(''); };
  const remove = (id: number) => onChange(value.filter(x => x !== id));

  const createAndAdd = async (name: string) => {
    const n = name.trim();
    if (!n) return;
    const existing = all.find(c => norm(c.name) === norm(n));
    if (existing) { if (!value.includes(existing.id)) add(existing.id); setQ(''); return; }
    const c = await create.mutateAsync({ name: n });
    onChange([...value, c.id]);
    setQ('');
  };

  return (
    <div className={styles.picker}>
      {selected.length > 0 && (
        <div className={styles.chips}>
          {selected.map(c => (
            <span key={c.id} className={styles.chip}>
              <CharacterAvatar name={c.name} photo={c.photo} size={22} />
              {c.name}
              <button type="button" onClick={() => remove(c.id)} aria-label={`Remove ${c.name}`}><X size={14} /></button>
            </span>
          ))}
        </div>
      )}

      <div className={styles.pickerInputRow}>
        <input
          ref={inputRef}
          value={q}
          onChange={e => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (matches[0] && query && norm(matches[0].name).startsWith(query)) add(matches[0].id);
              else void createAndAdd(q);
            }
          }}
          placeholder={all.length ? 'Search or add a character…' : 'Add a character…'}
          id="book-characters"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
        />
        <button
          type="button"
          className={styles.pickerAddBtn}
          onClick={() => (q.trim() ? createAndAdd(q) : (setOpen(true), inputRef.current?.focus()))}
          title={q.trim() ? `Add "${q.trim()}"` : 'Add character'}
          aria-label={q.trim() ? `Add ${q.trim()}` : 'Add character'}
        >
          <Plus size={16} />
        </button>

        {open && (matches.length > 0 || (query && !exact)) && (
          <div className={styles.dropdown}>
            {matches.map(c => (
              <button type="button" key={c.id} className={styles.option} onMouseDown={e => e.preventDefault()} onClick={() => add(c.id)}>
                <CharacterAvatar name={c.name} photo={c.photo} size={28} />
                <span className={styles.optionText}>
                  <span>{c.name}</span>
                  {c.fandom && <small>{c.fandom}</small>}
                </span>
              </button>
            ))}
            {query && !exact && (
              <button type="button" className={`${styles.option} ${styles.optionCreate}`} onMouseDown={e => e.preventDefault()} onClick={() => createAndAdd(q)}>
                <span className={styles.plusCircle}><Plus size={14} /></span>
                <span>Create “{q.trim()}”</span>
              </button>
            )}
          </div>
        )}
      </div>

      {suggestionChips.length > 0 && (
        <div className={styles.suggestions}>
          <span className={styles.suggestLabel}><Sparkles size={12} /> In this fic:</span>
          {suggestionChips.map(s => (
            <button
              type="button"
              key={s.label}
              className={`${styles.suggestChip} ${s.id ? styles.suggestKnown : ''}`}
              onClick={() => (s.id ? add(s.id) : createAndAdd(s.label))}
              title={s.id ? 'Add' : 'Create and add'}
            >
              {s.id ? '' : '+ '}{s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
