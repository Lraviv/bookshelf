import { colorFor, initials } from './CharacterAvatar';
import styles from './CharacterCover.module.css';
import { HeartIcon } from './HeartIcon';

type C = { id: number; name: string; photo: string | null };

/**
 * Cover for books without an image: the characters' portraits as circles on a soft
 * gradient made from their colours. A pair gets a little heart between them.
 */
export function CharacterCover({ characters }: { characters: C[] }) {
  const shown = characters.slice(0, 3);
  const extra = characters.length - shown.length;
  const colors = shown.map(c => colorFor(c.name));
  const bg = colors.length === 1
    ? `radial-gradient(120% 90% at 50% 20%, color-mix(in srgb, ${colors[0]} 55%, var(--bg-2)), color-mix(in srgb, ${colors[0]} 85%, var(--bg-3)))`
    : `linear-gradient(120deg, ${colors.map((c, i) => `color-mix(in srgb, ${c} 70%, var(--bg-2)) ${Math.round((i / (colors.length - 1)) * 100)}%`).join(', ')})`;
  const size = shown.length === 1 ? 'lg' : shown.length === 2 ? 'md' : 'sm';

  return (
    <div className={styles.cover} style={{ background: bg }} role="img" aria-label={`Cover: ${characters.map(c => c.name).join(' and ')}`}>
      <span className={styles.glow} aria-hidden />
      <div className={`${styles.row} ${styles[size]}`}>
        {shown.map((c, i) => (
          <span key={c.id} className={styles.item} style={{ zIndex: shown.length - i }}>
            {c.photo
              ? <img src={c.photo} alt="" loading="lazy" className={styles.portrait} />
              : <span className={`${styles.portrait} ${styles.initials}`} style={{ background: colors[i] }}>{initials(c.name)}</span>}
          </span>
        ))}
        {extra > 0 && <span className={`${styles.portrait} ${styles.more}`}>+{extra}</span>}
        {shown.length === 2 && <span className={styles.heart} aria-hidden><HeartIcon size={14} /></span>}
      </div>
    </div>
  );
}
