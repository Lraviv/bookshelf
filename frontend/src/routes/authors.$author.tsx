import { createFileRoute, Link } from '@tanstack/react-router';
import { ChevronLeft, ExternalLink, Star, Heart, BookCheck, CircleDashed } from 'lucide-react';
import { useAuthors } from '../api/hooks';
import { ARCHIVE_HOST, archiveEnabled } from '../api/archive';
import { CharacterAvatar } from '../components/CharacterAvatar';
import { BooksGrid } from '../components/BooksGrid';
import styles from '../components/Authors.module.css';

const AuthorPage = () => {
  const { author } = Route.useParams();
  const { data: authors, isLoading } = useAuthors();
  const a = authors?.find(x => x.name.toLowerCase() === author.trim().toLowerCase());

  if (isLoading) return null;
  if (!a) {
    return <div className={styles.empty}><p>No fics by “{author}”.</p><Link to="/authors">All authors</Link></div>;
  }

  // Archive usernames have no spaces; only then can we link to their profile
  const profileUrl = archiveEnabled && /^[\w-]+$/.test(a.name) ? `https://${ARCHIVE_HOST}/users/${a.name}/works` : null;

  return (
    <div className={styles.page}>
      <Link to="/authors" className={`${styles.back} desktop-only`}><ChevronLeft size={16} /> Authors</Link>

      <section className={styles.profile}>
        <CharacterAvatar name={a.name} size={80} />
        <h1 className={styles.profileName}>{a.name}</h1>

        <div className={styles.stats}>
          <Stat icon={<BookCheck size={16} />} value={a.count} label={a.count === 1 ? 'fic' : 'fics'} />
          <Stat icon={<Star size={16} />} value={a.avg_rating ?? '—'} label="avg rating" />
          <Stat icon={<Heart size={16} />} value={a.favourites} label="favourites" />
          {a.incomplete > 0 && <Stat icon={<CircleDashed size={16} />} value={a.incomplete} label="incomplete" />}
        </div>

        {a.top_tags.length > 0 && (
          <div className={styles.tags} aria-label="Their tropes you read most">
            {a.top_tags.map(t => <span key={t.tag} className={styles.tag}>{t.tag} <small>{t.count}</small></span>)}
          </div>
        )}
        {a.ships.length > 0 && (
          <p className={styles.ships}>Writes {a.ships.map(s => `${s.a.split(' ')[0]} × ${s.b.split(' ')[0]}`).join(', ')}</p>
        )}

        {profileUrl && (
          <a href={profileUrl} target="_blank" rel="noreferrer" className={`btn-ghost ${styles.profileLink}`}>
            <ExternalLink size={15} /> Their works on Archive
          </a>
        )}
      </section>

      <BooksGrid key={a.name} view={{ type: 'author', name: a.name }} />
    </div>
  );
};

function Stat({ icon, value, label }: { icon: React.ReactNode; value: React.ReactNode; label: string }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statValue}>{icon} {value}</span>
      <span className={styles.statLabel}>{label}</span>
    </div>
  );
}

export const Route = createFileRoute('/authors/$author')({
  component: AuthorPage,
});
