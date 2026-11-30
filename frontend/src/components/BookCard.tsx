import { Heart, ExternalLink, Trash2, Pencil, BookOpen, Repeat } from 'lucide-react';
import { ProgressBar, showsProgress } from './ProgressBar';
import { Link } from '@tanstack/react-router';
import { isPlaceholderAuthor, shipKey, type Book } from '../api/client';
import { useToggleFavourite, useDeleteBook, useCharacterMap, charactersOf, useShips } from '../api/hooks';
import { CharacterStack } from './CharacterAvatar';
import { CharacterCover } from './CharacterCover';
import { StarRating } from './StarRating';
import styles from './BookCard.module.css';

const STATUS_LABEL: Record<string, { label: string; color: string; bg: string }> = {
  read: { label: 'Read', color: 'var(--st-read-fg)', bg: 'var(--st-read-bg)' },
  reading: { label: 'Reading', color: 'var(--st-reading-fg)', bg: 'var(--st-reading-bg)' },
  want_to_read: { label: 'Want to read', color: 'var(--st-want-fg)', bg: 'var(--st-want-bg)' },
  incomplete: { label: 'Incomplete', color: 'var(--st-incomplete-fg)', bg: 'var(--st-incomplete-bg)' },
};

interface Props {
  book: Book;
  onEdit: (book: Book) => void;
}

export function BookCard({ book, onEdit }: Props) {
  const toggle = useToggleFavourite();
  const del = useDeleteBook();

  const status = STATUS_LABEL[book.status];
  const characters = charactersOf(book.character_ids, useCharacterMap());
  const { data: ships } = useShips();
  // Named ship for a two-character fic (e.g. "Dramione")
  const ship = characters.length === 2 ? ships?.find(s => s.key === shipKey(characters[0].id, characters[1].id)) : undefined;
  const characterCover = !book.cover_url && characters.length > 0;

  return (
    <div className={styles.card}>
      {/* Cover */}
      <div className={styles.cover}>
        {book.cover_url
          ? <img src={book.cover_url} alt={book.title} />
          : characterCover
            ? <CharacterCover characters={characters} />
            : <div className={styles.coverPlaceholder}>
              <BookOpen size={28} color="var(--text-3)" />
            </div>
        }
        {/* Quick open link */}
        {book.source_url && (
          <a
            href={book.source_url}
            target="_blank"
            rel="noreferrer"
            className={styles.linkBtn}
            title="Open link"
            aria-label={`Open ${book.title} in a new tab`}
          >
            <ExternalLink size={17} />
          </a>
        )}
        {/* Favourite button */}
        <button
          className={styles.favBtn}
          onClick={() => toggle.mutate(book.id)}
          title={book.is_favourite ? 'Remove from favourites' : 'Add to favourites'}
          aria-label={book.is_favourite ? 'Remove from favourites' : 'Add to favourites'}
          aria-pressed={book.is_favourite}
        >
          <Heart
            size={18}
            fill={book.is_favourite ? 'var(--red)' : 'none'}
            color={book.is_favourite ? 'var(--red)' : 'var(--text-3)'}
          />
        </button>
        {(book.new_chapters ?? 0) > 0 && (
          <span className={styles.newBadge} aria-label={`${book.new_chapters} new chapters`}>✨ +{book.new_chapters} new</span>
        )}
        {characters.length > 0 && !characterCover && <CharacterStack characters={characters} size={44} className={styles.characters} />}
      </div>

      {/* Body */}
      <div className={styles.body}>
        <div className={styles.meta}>
          <span className={styles.statusBadge} style={{ color: status.color, background: status.bg, borderColor: 'transparent' }}>
            {status.label}
          </span>
          {(book.times_read ?? 0) > 1 && (
            <span className={styles.rereadBadge} title={`Read ${book.times_read} times`} aria-label={`Read ${book.times_read} times`}>
              <Repeat size={12} strokeWidth={2.5} /> ×{book.times_read}
            </span>
          )}
          <span className={styles.source}>{book.source_site}</span>
        </div>

        <h2 className={styles.title} dir="auto">{book.title}</h2>
        {ship?.name && (
          <Link to="/ships/$shipKey" params={{ shipKey: ship.key }} className={styles.shipName} dir="auto">♥ {ship.name}</Link>
        )}
        {book.author.trim() && !isPlaceholderAuthor(book.author)
          ? <Link to="/authors/$author" params={{ author: book.author.trim() }} className={styles.author} dir="auto">{book.author}</Link>
          : <p className={styles.author}>{book.author || '\u00a0'}</p>}

        {showsProgress(book) && <ProgressBar book={book} />}

        {book.rating !== null && (
          <StarRating value={book.rating} readOnly size={14} />
        )}

        {book.description && (
          <p className={styles.desc} dir="auto">{book.description}</p>
        )}

        {book.tags.length > 0 && (
          <div className={styles.tags}>
            {book.tags.slice(0, 4).map(t => (
              <span key={t} className={styles.tag}>{t}</span>
            ))}
            {book.tags.length > 4 && (
              <span className={styles.tag}>+{book.tags.length - 4}</span>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className={styles.actions}>
        <button className={styles.actionBtn} onClick={() => onEdit(book)} title="Edit" aria-label={`Edit ${book.title}`}>
          <Pencil size={16} />
        </button>
        <button
          className={`${styles.actionBtn} ${styles.dangerBtn}`}
          onClick={() => {
            if (confirm(`Delete "${book.title}"?`)) del.mutate(book.id);
          }}
          title="Delete"
          aria-label={`Delete ${book.title}`}
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}
