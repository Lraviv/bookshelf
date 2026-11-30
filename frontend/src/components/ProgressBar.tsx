import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import type { Book } from '../api/client';
import { useBumpProgress, useFinishBook } from '../api/hooks';
import styles from './ProgressBar.module.css';

/** Whether a book should show reading progress on its card. */
export const showsProgress = (b: Book) =>
  b.status === 'reading' || ((b.chapters_read ?? 0) > 0 && b.status !== 'read');

export function ProgressBar({ book, compact = false }: { book: Book; compact?: boolean }) {
  const bump = useBumpProgress();
  const finish = useFinishBook();
  const read = book.chapters_read ?? 0;
  const total = book.chapters_total;
  const pct = total ? Math.min(100, Math.round((read / total) * 100)) : null;
  const label = `Ch ${read}${total ? ` / ${total}` : read ? ' / ?' : ''}`;

  const plusOne = async (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.vibrate?.(8);
    const { reachedEnd } = await bump.mutateAsync({ id: book.id, delta: 1 });
    if (reachedEnd) {
      toast(t => (
        <span className={styles.toast}>
          Last chapter of <b dir="auto">{book.title}</b>!
          <button className="btn-primary" onClick={() => { finish.mutate(book.id); toast.dismiss(t.id); }}>Mark as read</button>
        </span>
      ), { duration: 6000 });
    }
  };

  return (
    <div className={`${styles.wrap} ${compact ? styles.compact : ''}`}>
      <div className={styles.info}>
        <span className={styles.label}>{label}</span>
        {pct != null && !compact && <span className={styles.pct}>{pct}%</span>}
      </div>
      <div className={styles.row}>
        <div
          className={styles.track}
          role="progressbar"
          aria-label={`Progress for ${book.title}`}
          aria-valuemin={0}
          aria-valuemax={total ?? undefined}
          aria-valuenow={read}
          aria-valuetext={label}
        >
          <div className={`${styles.fill} ${pct == null ? styles.unknown : ''}`} style={{ width: pct != null ? `${pct}%` : undefined }} />
        </div>
        {(total == null || read < total) && (
          <button
            type="button"
            className={styles.plus}
            onClick={plusOne}
            aria-label={`Read one more chapter of ${book.title}`}
            disabled={bump.isPending}
          >
            <Plus size={16} strokeWidth={2.6} /> 1
          </button>
        )}
      </div>
    </div>
  );
}
