import { Star, Heart, BookCheck, CircleDashed, Trophy, Clock } from 'lucide-react';
import type { BookFilters } from '../api/client';
import { useSummary } from '../api/hooks';
import styles from './GroupStats.module.css';

interface Props {
  filters: BookFilters;
  /** Currently selected trope (shown as active) */
  activeTag?: string | null;
  onTagClick?: (tag: string | null) => void;
}

/** Stats for a ship or a character: KPIs, their top tropes (tap to filter) and the best fic. */
export function GroupStats({ filters, activeTag, onTagClick }: Props) {
  const { data: s } = useSummary(filters);
  if (!s || s.count === 0) return null;

  return (
    <section className={styles.wrap} aria-label="Stats">
      <div className={styles.kpis}>
        <Kpi icon={<BookCheck size={16} />} value={s.count} label={s.count === 1 ? 'fic' : 'fics'} />
        <Kpi icon={<Star size={16} />} value={s.avg_rating ?? '—'} label="avg rating" />
        <Kpi icon={<Heart size={16} />} value={s.favourites} label="favourites" />
        {s.reading > 0 && <Kpi icon={<Clock size={16} />} value={s.reading} label="reading" />}
        {s.incomplete > 0 && <Kpi icon={<CircleDashed size={16} />} value={s.incomplete} label="incomplete" />}
      </div>

      {s.best && (
        <div className={styles.best}>
          <Trophy size={18} aria-hidden />
          <span className={styles.bestLabel}>Best fic</span>
          <span className={styles.bestTitle} dir="auto">{s.best.title}</span>
          {s.best.rating != null && <span className={styles.bestRating}><Star size={13} fill="currentColor" aria-hidden /> {s.best.rating}</span>}
        </div>
      )}

      {s.top_tags.length > 0 && (
        <div>
          <h3 className={styles.h}>Top tropes {onTagClick && <small>– tap to filter</small>}</h3>
          <div className={styles.tags}>
            {s.top_tags.map(t => {
              const on = activeTag === t.tag;
              return onTagClick ? (
                <button key={t.tag} type="button" className={`${styles.tag} ${on ? styles.tagOn : ''}`} aria-pressed={on} onClick={() => onTagClick(on ? null : t.tag)}>
                  {t.tag} <small>{t.count}</small>
                </button>
              ) : <span key={t.tag} className={styles.tag}>{t.tag} <small>{t.count}</small></span>;
            })}
          </div>
        </div>
      )}
    </section>
  );
}

function Kpi({ icon, value, label }: { icon: React.ReactNode; value: React.ReactNode; label: string }) {
  return (
    <div className={styles.kpi}>
      <span className={styles.kpiValue}>{icon} {value}</span>
      <span className={styles.kpiLabel}>{label}</span>
    </div>
  );
}
