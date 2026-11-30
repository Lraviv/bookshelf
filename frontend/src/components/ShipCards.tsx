import { Link } from '@tanstack/react-router';
import type { Ship } from '../api/client';
import { ShipAvatars } from './CharacterAvatar';
import styles from './Characters.module.css';

/** Horizontal row of ship cards – used on Stats, Characters and a character's page. */
export function ShipCards({ ships }: { ships: Ship[] }) {
  if (!ships.length) return null;
  return (
    <div className={styles.shipRow}>
      {ships.map(s => (
        <Link key={s.key} to="/ships/$shipKey" params={{ shipKey: s.key }} className={styles.shipCard}>
          <ShipAvatars a={s.a} b={s.b} size={46} />
          <span className={styles.shipName}>{s.name ?? `${s.a.name.split(' ')[0]} × ${s.b.name.split(' ')[0]}`}</span>
          {s.name && <span className={styles.shipSub}>{s.a.name.split(' ')[0]} × {s.b.name.split(' ')[0]}</span>}
          <span className={styles.shipSub}>{s.count} fic{s.count !== 1 ? 's' : ''}</span>
        </Link>
      ))}
    </div>
  );
}
