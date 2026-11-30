import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { ChevronLeft, Pencil } from 'lucide-react';
import { useCharacters, useShips } from '../api/hooks';
import { ShipCards } from '../components/ShipCards';
import { HeartIcon } from '../components/HeartIcon';
import { MEDIA_TYPES } from '../api/client';
import { CharacterAvatar } from '../components/CharacterAvatar';
import { CharacterFormModal } from '../components/CharacterFormModal';
import { BooksGrid } from '../components/BooksGrid';
import { GroupStats } from '../components/GroupStats';
import styles from '../components/Characters.module.css';

const CharacterPage = () => {
  const { characterId } = Route.useParams();
  const id = Number(characterId);
  const navigate = useNavigate();
  const { data: characters, isLoading } = useCharacters();
  const { data: ships = [] } = useShips();
  const [editing, setEditing] = useState(false);
  const [trope, setTrope] = useState<string | null>(null);
  const c = characters?.find(x => x.id === id);

  if (isLoading) return null;
  if (!c) {
    return (
      <div className={styles.empty}>
        <p>Character not found.</p>
        <Link to="/characters">Back to characters</Link>
      </div>
    );
  }

  const type = MEDIA_TYPES.find(t => t.value === c.media_type);

  return (
    <div className={styles.page}>
      <Link to="/characters" className={`${styles.back} desktop-only`}><ChevronLeft size={16} /> Characters</Link>

      <div className={styles.profile}>
        <CharacterAvatar name={c.name} photo={c.photo} size={104} />
        <div className={styles.profileInfo}>
          <h1>{c.name}</h1>
          {(c.fandom || type) && (
            <span className={styles.profileMeta}>
              {type && `${type.emoji} ${type.label}`}{type && c.fandom && ' · '}{c.fandom}
            </span>
          )}
          {c.played_by && <span className={styles.profileMeta}>🎭 Played by {c.played_by}</span>}
          {(c.aliases?.length ?? 0) > 0 && <span className={styles.profileMeta}>Also known as {c.aliases!.join(', ')}</span>}
          {c.notes && <p className={styles.profileNotes} dir="auto">{c.notes}</p>}
        </div>
        <button className="btn-ghost" onClick={() => setEditing(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: '.35rem' }}>
          <Pencil size={14} /> Edit
        </button>
      </div>

      {ships.some(s => s.a.id === c.id || s.b.id === c.id) && (
        <section className={styles.group}>
          <h2><HeartIcon size={13} /> Ships</h2>
          <ShipCards ships={ships.filter(s => s.a.id === c.id || s.b.id === c.id)} />
        </section>
      )}

      <GroupStats filters={{ character_id: c.id }} activeTag={trope} onTagClick={setTrope} />

      <BooksGrid key={`${c.id}-${trope ?? ''}`} view={{ type: 'character', id: c.id, name: c.name }} initialTags={trope ? [trope] : undefined} />

      {editing && (
        <CharacterFormModal
          character={c}
          onClose={() => setEditing(false)}
          onDeleted={() => navigate({ to: '/characters' })}
        />
      )}
    </div>
  );
};

export const Route = createFileRoute('/characters/$characterId')({
  component: CharacterPage,
});
