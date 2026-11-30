// Android "Share → Bookshelf" (Web Share Target) lands on ./?url=…&text=…
// We pull an Archive link out of it once, then clean the address bar.

const KEY = 'bookshelf_pending_share';

export function captureShareTarget() {
  const params = new URLSearchParams(window.location.search);
  const blob = [params.get('url'), params.get('text'), params.get('title')].filter(Boolean).join(' ');
  if (!blob) return;
  const m = blob.match(/https?:\/\/\S+/);
  if (m) sessionStorage.setItem(KEY, m[0]);
  history.replaceState(null, '', window.location.pathname + '#/books/all');
}

export function peekPendingShare(): string | null {
  return sessionStorage.getItem(KEY);
}

export function clearPendingShare() {
  sessionStorage.removeItem(KEY);
}
