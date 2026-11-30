import { createFileRoute, Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Plus, Search, Users } from 'lucide-react';
import { useCharacters, useShips } from '../api/hooks';
import { ShipCards } from '../components/ShipCards';
import { HeartIcon } from '../components/HeartIcon';
import { MEDIA_TYPES, type MediaType } from '../api/client';
import { CharacterAvatar } from '../components/CharacterAvatar';
import { CharacterFormModal } from '../components/CharacterFormModal';
import styles from '../components/Characters.module.css';

const typeInfo = (t: MediaType | null) => MEDIA_TYPES.find(m => m.value === t);

const CharactersPage = () => {
  const { data: characters = [], isLoading } = useCharacters();
  const { data: ships = [] } = useShips();
  const [q, setQ] = useState('');
  const [type, setType] = useState<MediaType | 'all'>('all');
  const [adding, setAdding] = useState(false);

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = characters.filter(c =>
      (type === 'all' || c.media_type === type) &&
      (!needle || c.name.toLowerCase().includes(needle) || (c.fandom ?? '').toLowerCase().includes(needle)));
    const map = new Map<string, typeof filtered>();
    for (const c of filtered) {
      const key = c.fandom ?? '';
      map.set(key, [...(map.get(key) ?? []), c]);
    }
    // Named fandoms A–Z, "no fandom" last
    return [...map.entries()].sort(([a], [b]) => (!a ? 1 : !b ? -1 : a.localeCompare(b)));
  }, [characters, q, type]);

  const usedTypes = MEDIA_TYPES.filter(t => characters.some(c => c.media_type === t.value));

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className="page-title">Characters</h1>
          <span className={styles.count}>{characters.length} character{characters.length !== 1 ? 's' : ''}</span>
        </div>
        <button className="btn-primary desktop-only" onClick={() => setAdding(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: '.35rem' }}>
          <Plus size={15} /> Add character
        </button>
      </div>

      <button className="fab" onClick={() => setAdding(true)} aria-label="Add character">
        <Plus size={22} strokeWidth={2.5} /> Add character
      </button>

      {characters.length > 0 && (
        <div className={styles.filters}>
          <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
            <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name or fandom…" aria-label="Search characters" type="search" style={{ paddingLeft: 34, width: '100%' }} />
          </div>
          {usedTypes.length > 1 && (
            <div style={{ display: 'flex', gap: '.35rem', overflowX: 'auto' }}>
              <button className={`${styles.filterChip} ${type === 'all' ? styles.filterChipActive : ''}`} aria-pressed={type === 'all'} onClick={() => setType('all')}>All</button>
              {usedTypes.map(t => (
                <button key={t.value} className={`${styles.filterChip} ${type === t.value ? styles.filterChipActive : ''}`} aria-pressed={type === t.value} onClick={() => setType(t.value)}>
                  {t.emoji} {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!isLoading && characters.length === 0 && (
        <div className={styles.empty}>
          <Users size={36} color="var(--text-3)" />
          <p>No characters yet. Add them here, or straight from a book's form.</p>
          <button className="btn-primary" onClick={() => setAdding(true)}>Add your first character</button>
        </div>
      )}

      {ships.length > 0 && !q && type === 'all' && (
        <section className={styles.group}>
          <h2><HeartIcon size={13} /> Your ships</h2>
          <ShipCards ships={ships} />
        </section>
      )}

      {groups.map(([fandom, list]) => (
        <section key={fandom || '_none'} className={styles.group}>
          <h2>{typeInfo(list.find(c => c.media_type)?.media_type ?? null)?.emoji} {fandom || 'Other'}</h2>
          <div className={styles.grid}>
            {list.map(c => (
              <Link key={c.id} to="/characters/$characterId" params={{ characterId: String(c.id) }} className={styles.card}>
                <CharacterAvatar name={c.name} photo={c.photo} size={84} />
                <span className={styles.cardName}>{c.name}</span>
                <span className={styles.cardMeta}>{c.book_count} book{c.book_count !== 1 ? 's' : ''}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}

      {characters.length > 0 && (
        <div className={`${styles.grid} desktop-only`}>
          <button className={styles.addCard} onClick={() => setAdding(true)}>
            <span className={styles.addCircle}><Plus size={24} /></span>
            Add
          </button>
        </div>
      )}

      {adding && <CharacterFormModal onClose={() => setAdding(false)} />}
    </div>
  );
};

export const Route = createFileRoute('/characters/')({
  component: CharactersPage,
});
