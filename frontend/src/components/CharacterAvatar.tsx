import styles from './Characters.module.css';
import { HeartIcon } from './HeartIcon';

const PASTELS = ['#d1bfe3', '#b4d3b2', '#b3cde3', '#f4b3b3', '#fce4b4', '#c9e4de', '#f6c6ea'];

export function colorFor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PASTELS[h % PASTELS.length];
}

export function initials(name: string, size = 40) {
  if (size < 36) return (name.trim()[0] ?? '').toUpperCase();
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

interface AvatarProps {
  name: string;
  photo?: string | null;
  size?: number;
  className?: string;
  title?: string;
}

export function CharacterAvatar({ name, photo, size = 40, className, title }: AvatarProps) {
  const style = { width: size, height: size, fontSize: Math.max(10, size * 0.38) };
  return photo
    ? <img src={photo} alt={name} title={title ?? name} className={`${styles.avatar} ${className ?? ''}`} style={style} />
    : (
      <span
        className={`${styles.avatar} ${styles.avatarFallback} ${className ?? ''}`}
        style={{ ...style, background: colorFor(name) }}
        title={title ?? name}
        aria-label={name}
      >
        {initials(name, size)}
      </span>
    );
}

interface StackProps {
  characters: { id: number; name: string; photo: string | null }[];
  size?: number;
  max?: number;
  className?: string;
}

/** Small overlapping avatars, e.g. on a book card. */
export function CharacterStack({ characters, size = 30, max = 3, className }: StackProps) {
  if (!characters.length) return null;
  const shown = characters.slice(0, characters.length > max ? max - 1 : max);
  const extra = characters.length - shown.length;
  return (
    <div className={`${styles.stack} ${className ?? ''}`} title={characters.map(c => c.name).join(' · ')}>
      {shown.map(c => <CharacterAvatar key={c.id} name={c.name} photo={c.photo} size={size} className={styles.stackItem} />)}
      {extra > 0 && (
        <span className={`${styles.avatar} ${styles.avatarFallback} ${styles.stackItem} ${styles.stackMore}`} style={{ width: size, height: size, fontSize: size * 0.36 }}>
          +{extra}
        </span>
      )}
    </div>
  );
}

interface PairProps {
  a: { name: string; photo: string | null };
  b: { name: string; photo: string | null };
  size?: number;
}

/** Two overlapping avatars with a little heart – a ship. */
export function ShipAvatars({ a, b, size = 44 }: PairProps) {
  const heart = Math.max(14, size * 0.38);
  return (
    <span className={styles.ship} style={{ height: size }}>
      <CharacterAvatar name={a.name} photo={a.photo} size={size} />
      <CharacterAvatar name={b.name} photo={b.photo} size={size} className={styles.shipSecond} />
      <span className={styles.shipHeart} style={{ width: heart, height: heart }}><HeartIcon size={Math.round(heart * 0.55)} /></span>
    </span>
  );
}
