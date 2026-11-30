import { createFileRoute, Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Search, Star, Heart, PenLine } from 'lucide-react';
import { useAuthors } from '../api/hooks';
import { CharacterAvatar } from '../components/CharacterAvatar';
import styles from '../components/Authors.module.css';

type Sort = 'count' | 'rating' | 'name';

const AuthorsPage = () => {
  const { data: authors = [], isLoading } = useAuthors();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('count');

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return authors
      .filter(a => !needle || a.name.toLowerCase().includes(needle))
      .sort((a, b) =>
        sort === 'name' ? a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
          : sort === 'rating' ? (b.avg_rating ?? -1) - (a.avg_rating ?? -1) || b.count - a.count
            : b.count - a.count || a.name.localeCompare(b.name));
  }, [authors, q, sort]);

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className="page-title">Authors</h1>
        <span className={styles.count}>{authors.length} author{authors.length !== 1 ? 's' : ''}</span>
      </div>

      {authors.length > 0 && (
        <div className={styles.controls}>
          <div className={styles.search}>
            <Search size={15} aria-hidden />
            <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search authors…" aria-label="Search authors" />
          </div>
          <div className="segmented" role="radiogroup" aria-label="Sort authors">
            {([['count', 'Most fics'], ['rating', 'Top rated'], ['name', 'A–Z']] as const).map(([v, label]) => (
              <button key={v} role="radio" aria-checked={sort === v} className={sort === v ? 'on' : undefined} onClick={() => setSort(v)}>{label}</button>
            ))}
          </div>
        </div>
      )}

      {!isLoading && authors.length === 0 && (
        <div className={styles.empty}>
          <PenLine size={32} aria-hidden />
          <p>No authors yet. Add an author to a book and they'll show up here.</p>
        </div>
      )}

      <ul className={styles.list}>
        {list.map(a => (
          <li key={a.name}>
            <Link to="/authors/$author" params={{ author: a.name }} className={styles.row}>
              <CharacterAvatar name={a.name} size={44} />
              <span className={styles.info}>
                <span className={styles.name}>{a.name}</span>
                <span className={styles.meta}>
                  {a.count} fic{a.count !== 1 ? 's' : ''}
                  {a.avg_rating != null && <> · <Star size={12} fill="currentColor" aria-hidden /> {a.avg_rating}</>}
                  {a.favourites > 0 && <> · <Heart size={12} fill="currentColor" aria-hidden /> {a.favourites}</>}
                </span>
              </span>
              <span className={styles.badge}>{a.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

export const Route = createFileRoute('/authors/')({
  component: AuthorsPage,
});
