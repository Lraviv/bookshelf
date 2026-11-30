import { useEffect, useState } from 'react';

/** useState that survives refreshes (localStorage). Pass key = null to keep it in memory only. */
export function usePersistentState<T>(key: string | null, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    const fallback = typeof initial === 'function' ? (initial as () => T)() : initial;
    if (!key) return fallback;
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      const parsed = JSON.parse(raw);
      // merge objects so newly added fields get their defaults
      return fallback && typeof fallback === 'object' && !Array.isArray(fallback) ? { ...fallback, ...parsed } : parsed;
    } catch {
      return fallback;
    }
  });

  useEffect(() => {
    if (!key) return;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full / private mode */ }
  }, [key, value]);

  return [value, setValue] as const;
}
