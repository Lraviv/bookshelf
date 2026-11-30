import { useStats } from '../api/hooks';
import { Link } from '@tanstack/react-router';
import { CharacterAvatar } from './CharacterAvatar';
import { ShipCards } from './ShipCards';
import { BookOpen, Heart, Star, Clock, Bookmark, CircleDashed, Type, CalendarDays } from 'lucide-react';
import { formatWords } from '../api/client';
import styles from './StatsPage.module.css';

export function StatsPage() {
  const { data: stats, isLoading } = useStats();

  if (isLoading) return <div className={styles.loading}>Loading stats…</div>;
  if (!stats) return null;

  const maxMonthCount = Math.max(...stats.books_by_month.map(b => b.count), 1);

  return (
    <div className={styles.container}>
      <h1 className={`${styles.heading} page-title`}>Your Reading Stats</h1>

      {/* KPI row */}
      <div className={styles.kpiGrid}>
        <KPI icon={<BookOpen size={18} />} label="Total books" value={stats.total_books} color="var(--accent)" />
        <KPI icon={<Clock size={18} />} label="Currently reading" value={stats.books_reading} color="var(--blue)" />
        <KPI icon={<Bookmark size={18} />} label="Want to read" value={stats.books_want_to_read} color="var(--green)" />
        <KPI icon={<CircleDashed size={18} />} label="Incomplete" value={stats.books_incomplete} color="var(--yellow)" />
        <KPI icon={<Heart size={18} />} label="Favourites" value={stats.favourites} color="var(--red)" />
        <KPI
          icon={<Star size={18} />}
          label="Avg. rating"
          value={stats.avg_rating != null ? stats.avg_rating.toFixed(1) + ' / 5' : '—'}
          color="var(--accent)"
        />
        {stats.words.counted > 0 && <>
          <KPI icon={<Type size={18} />} label="Words read" value={formatWords(stats.words.total)} color="var(--blue)" />
          <KPI icon={<CalendarDays size={18} />} label={`Words in ${new Date().getFullYear()}`} value={formatWords(stats.words.this_year)} color="var(--green)" />
        </>}
      </div>
      {(stats.words.longest || stats.words.missing > 0) && (
        <p className={styles.wordsNote}>
          {stats.words.longest && <>Longest: <strong dir="auto">{stats.words.longest.title}</strong> ({formatWords(stats.words.longest.words)} words). </>}
          {stats.words.counted > 0 && <>Word totals include rereads. </>}
          {stats.words.missing > 0 && <>{stats.words.missing} read {stats.words.missing === 1 ? 'fic doesn\'t' : 'fics don\'t'} have a word count yet – open one and use “Update from Archive” to add it.</>}
        </p>
      )}

      <div className={styles.row}>
        {/* Books by month */}
        {stats.books_by_month.length > 1 && (
        <div className={`${styles.card} ${styles.wide}`}>
          <h2 className={styles.cardTitle}>Books over time</h2>
          {stats.books_by_month.length === 0
            ? <p className={styles.empty}>No data yet</p>
            : <div className={styles.barChart}>
              {stats.books_by_month.map(b => (
                <div key={b.month} className={styles.bar}>
                  <div
                    className={styles.barFill}
                    style={{ height: `${(b.count / maxMonthCount) * 100}%` }}
                    title={`${b.count} books`}
                  >
                    <span className={styles.barValue}>{b.count}</span>
                  </div>
                  <span className={styles.barLabel}>{b.month.slice(5)}</span>
                </div>
              ))}
            </div>
          }
        </div>
        )}

        {/* Top sources */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Top sources</h2>
          {stats.top_sources.length === 0
            ? <p className={styles.empty}>No data yet</p>
            : <div className={styles.listChart}>
              {stats.top_sources.map((s, i) => (
                <div key={s.source} className={styles.listRow}>
                  <span className={styles.rank}>{i + 1}</span>
                  <span className={styles.listLabel}>{s.source}</span>
                  <div className={styles.listBar}>
                    <div
                      className={styles.listBarFill}
                      style={{ width: `${(s.count / stats.top_sources[0].count) * 100}%` }}
                    />
                  </div>
                  <span className={styles.listCount}>{s.count}</span>
                </div>
              ))}
            </div>
          }
        </div>
      </div>

      {/* Top characters */}
      {stats.top_characters.length > 0 && (
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Top characters</h2>
          <div style={{ display: 'flex', gap: '1rem', overflowX: 'auto', paddingBottom: '.25rem' }}>
            {stats.top_characters.map(c => (
              <Link
                key={c.id}
                to="/characters/$characterId"
                params={{ characterId: String(c.id) }}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '.3rem', minWidth: 72, textDecoration: 'none', color: 'inherit' }}
              >
                <CharacterAvatar name={c.name} photo={c.photo} size={60} />
                <span style={{ fontSize: '.78rem', fontWeight: 600, textAlign: 'center', lineHeight: 1.2 }}>{c.name}</span>
                <span style={{ fontSize: '.72rem', color: 'var(--text-3)' }}>{c.count} book{c.count !== 1 ? 's' : ''}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Most reread */}
      {stats.most_reread.length > 0 && (
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Most reread</h2>
          <ol style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {stats.most_reread.map((b, i) => (
              <li key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ width: 20, color: 'var(--text-3)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{i + 1}</span>
                <span dir="auto" style={{ flex: 1, minWidth: 0, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.title}</span>
                <span style={{ fontWeight: 800, color: 'var(--st-reading-fg)', background: 'var(--st-reading-bg)', borderRadius: 20, padding: '2px 10px', fontVariantNumeric: 'tabular-nums' }}>×{b.times_read}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Top ships */}
      {stats.top_ships.length > 0 && (
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Top ships</h2>
          <ShipCards ships={stats.top_ships} />
        </div>
      )}

      {/* Top tags */}
      <div className={styles.card}>
        <h2 className={styles.cardTitle}>Top tags</h2>
        {stats.top_tags.length === 0
          ? <p className={styles.empty}>No tags yet</p>
          : <div className={styles.tagCloud}>
            {stats.top_tags.map(t => (
              <span
                key={t.tag}
                className={styles.tagItem}
                style={{ fontSize: `${0.75 + (t.count / stats.top_tags[0].count) * 0.5}rem` }}
              >
                {t.tag} <span className={styles.tagNum}>{t.count}</span>
              </span>
            ))}
          </div>
        }
      </div>
    </div>
  );
}

function KPI({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string | number; color: string }) {
  return (
    <div className={styles.kpi}>
      <div className={styles.kpiIcon} style={{ color, background: `${color}18` }}>{icon}</div>
      <div>
        <div className={styles.kpiValue}>{value}</div>
        <div className={styles.kpiLabel}>{label}</div>
      </div>
    </div>
  );
}
