import { useState } from 'react';
import styles from './StarRating.module.css';

interface Props {
  value: number | null;
  onChange?: (val: number | null) => void;
  readOnly?: boolean;
  size?: number;
  labelledBy?: string;
}

export function StarRating({ value, onChange, readOnly = false, size = 18, labelledBy }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const display = hover ?? value ?? 0;

  const handleMouseMove = (e: React.MouseEvent<HTMLSpanElement>, n: number) => {
    if (readOnly) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const isHalf = e.clientX - rect.left < rect.width / 2;
    setHover(isHalf ? n - 0.5 : n);
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
      <div
        className={styles.stars}
        style={{ gap: size * 0.2 }}
        {...(readOnly
          ? { role: 'img', 'aria-label': value != null ? `Rated ${value} out of 5` : 'Not rated' }
          : {
            role: 'slider', tabIndex: 0,
            'aria-labelledby': labelledBy, 'aria-label': labelledBy ? undefined : 'Rating',
            'aria-valuemin': 0, 'aria-valuemax': 5, 'aria-valuenow': value ?? 0,
            'aria-valuetext': value != null ? `${value} out of 5 stars` : 'Not rated',
            onKeyDown: (e: React.KeyboardEvent) => {
              if (!onChange) return;
              const cur = value ?? 0;
              if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); onChange(Math.min(5, cur + 0.5)); }
              if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); const n = cur - 0.5; onChange(n <= 0 ? null : n); }
            },
          })}
      >
        {[1, 2, 3, 4, 5].map(n => {
          const isFilled = n <= display;
          const isHalfFilled = !isFilled && display === n - 0.5;

          return (
            <span
              key={n}
              aria-hidden
              className={styles.star}
              style={{
                fontSize: size,
                cursor: readOnly ? 'default' : 'pointer',
                position: 'relative',
                display: 'inline-block',
                color: 'var(--border-2)',
              }}
              onMouseMove={(e) => handleMouseMove(e, n)}
              onMouseLeave={() => !readOnly && setHover(null)}
              onClick={() => {
                if (readOnly || !onChange) return;
                onChange(display === value ? null : display);
              }}
            >
              ★
              {(isFilled || isHalfFilled) && (
                <span
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    overflow: 'hidden',
                    width: isHalfFilled ? '50%' : '100%',
                    color: 'var(--accent)',
                    pointerEvents: 'none',
                    transition: 'width .1s',
                  }}
                >
                  ★
                </span>
              )}
            </span>
          );
        })}
      </div>
      {!readOnly && display > 0 && (
        <span style={{ fontSize: size * 0.8, color: 'var(--text-2)', fontWeight: 600, minWidth: '2.5rem' }}>
          {display} / 5
        </span>
      )}
    </div>
  );
}
