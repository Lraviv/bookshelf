import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { ChevronLeft, Pencil, Check } from 'lucide-react';
import { useCharacterMap, useShips, useSetShipName } from '../api/hooks';
import { ShipAvatars } from '../components/CharacterAvatar';
import { BooksGrid } from '../components/BooksGrid';
import { GroupStats } from '../components/GroupStats';
import styles from '../components/Characters.module.css';

const ShipPage = () => {
  const { shipKey } = Route.useParams();
  const [x, y] = shipKey.split('-').map(Number);
  const chars = useCharacterMap();
  const { data: ships } = useShips();
  const setName = useSetShipName();
  const ship = ships?.find(s => s.key === shipKey);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [trope, setTrope] = useState<string | null>(null);

  const a = chars.get(x), b = chars.get(y);
  if (!a || !b) {
    return chars.size ? <div className={styles.empty}><p>Ship not found.</p><Link to="/characters">Back</Link></div> : null;
  }

  const pairLabel = `${a.name} × ${b.name}`;
  const save = () => { setName.mutate({ key: shipKey, name: draft }); setEditing(false); };

  return (
    <div className={styles.page}>
      <Link to="/characters" className={`${styles.back} desktop-only`}><ChevronLeft size={16} /> Characters</Link>

      <div className={styles.profile} style={{ flexDirection: 'column', textAlign: 'center' }}>
        <ShipAvatars a={a} b={b} size={96} />
        <div className={styles.profileInfo} style={{ alignItems: 'center' }}>
          {editing ? (
            <div className={styles.shipTitleRow}>
              <input
                autoFocus
                value={draft}
                onChange={e => setDraft(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false); }}
                placeholder="Ship name, e.g. Dramione"
              />
              <button className="btn-primary" onClick={save} aria-label="Save"><Check size={16} /></button>
            </div>
          ) : (
            <div className={styles.shipTitleRow}>
              <h1>{ship?.name ?? `${a.name.split(' ')[0]} × ${b.name.split(' ')[0]}`}</h1>
              <button className="btn-ghost" style={{ padding: '.3rem .45rem' }} onClick={() => { setDraft(ship?.name ?? ''); setEditing(true); }} title="Name this ship" aria-label="Name this ship">
                <Pencil size={14} />
              </button>
            </div>
          )}
          <span className={styles.profileMeta}>
            <Link to="/characters/$characterId" params={{ characterId: String(a.id) }}>{a.name}</Link>
            {' × '}
            <Link to="/characters/$characterId" params={{ characterId: String(b.id) }}>{b.name}</Link>
          </span>
        </div>
      </div>

      <GroupStats filters={{ with_characters: [x, y] }} activeTag={trope} onTagClick={setTrope} />

      <BooksGrid key={`${shipKey}-${trope ?? ''}`} view={{ type: 'ship', ids: [x, y], name: ship?.name ?? pairLabel }} initialTags={trope ? [trope] : undefined} />
      {!ship?.name && <span className="sr-only">This ship has no name yet</span>}
    </div>
  );
};

export const Route = createFileRoute('/ships/$shipKey')({
  component: ShipPage,
});
