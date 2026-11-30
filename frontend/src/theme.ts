// Theme: 'system' follows the phone; 'light' / 'dark' are fixed.
// Stored in localStorage (synchronous) so the right theme is applied before first paint.

export type ThemePref = 'system' | 'light' | 'dark';
const KEY = 'bookshelf_theme';
const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function resolvedTheme(pref = getThemePref()): 'light' | 'dark' {
  return pref === 'system' ? (media?.matches ? 'dark' : 'light') : pref;
}

export function applyTheme(pref = getThemePref()) {
  const t = resolvedTheme(pref);
  const root = document.documentElement;
  if (t === 'dark') root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
  // Phone status bar / browser UI colour
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim() || (t === 'dark' ? '#16131b' : '#fdfbf7');
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', bg));
}

export function setThemePref(pref: ThemePref) {
  try {
    if (pref === 'system') localStorage.removeItem(KEY); else localStorage.setItem(KEY, pref);
  } catch { /* private mode – still apply for this session */ }
  applyTheme(pref);
}

/** Keep "Match phone" in sync when the phone switches between light and dark. */
export function watchSystemTheme() {
  media?.addEventListener('change', () => { if (getThemePref() === 'system') applyTheme('system'); });
}
