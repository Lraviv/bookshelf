import { colorFor, initials } from './CharacterAvatar';
import styles from './CharacterCover.module.css';

type C = { id: number; name: string; photo: string | null };

/** Book cover made of its characters: full image for one, a diagonal split for a pair, a grid for more. */
export function CharacterCover({ characters }: { characters: C[] }) {
  const shown = characters.slice(0, 4);
  const layout = shown.length === 1 ? styles.one : shown.length === 2 ? styles.two : shown.length === 3 ? styles.three : styles.four;

  return (
    <div className={`${styles.cover} ${layout}`} role="img" aria-label={`Cover: ${characters.map(c => c.name).join(' and ')}`}>
      {shown.map((c, i) => (
        <div key={c.id} className={`${styles.pane} ${styles['p' + i]}`} style={{ background: colorFor(c.name) }}>
          {c.photo
            ? <img src={c.photo} alt="" loading="lazy" />
            : <span className={styles.initials}>{initials(c.name)}</span>}
        </div>
      ))}
      {shown.length === 2 && (
        <>
          <svg className={styles.divider} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <line x1="60" y1="0" x2="40" y2="100" />
          </svg>
          <span className={styles.heart} aria-hidden>♥</span>
        </>
      )}
      {characters.length > 4 && <span className={styles.more}>+{characters.length - 4}</span>}
    </div>
  );
}
