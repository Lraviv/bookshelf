import toast from 'react-hot-toast';
import { exportBackup, setSetting } from './api/db';

// Backup bookkeeping lives in localStorage (small, synchronous); the data itself is in IndexedDB.
const KEY = 'bookshelf_backup_state';
export const REMIND_AFTER_CHANGES = 15;
export const REMIND_AFTER_DAYS = 14;
const SNOOZE_DAYS = 3;
const DAY = 24 * 60 * 60 * 1000;

export interface BackupState {
  changes: number;            // changes since the last backup
  lastBackup: string | null;  // ISO date
  snoozedUntil: string | null;
  enabled: boolean;
}

const DEFAULT: BackupState = { changes: 0, lastBackup: null, snoozedUntil: null, enabled: true };
const listeners = new Set<() => void>();

export function getBackupState(): BackupState {
  try {
    return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return DEFAULT;
  }
}

function save(patch: Partial<BackupState>) {
  const next = { ...getBackupState(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
  listeners.forEach(l => l());
}

export const subscribeBackup = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const noteChange = (n = 1) => save({ changes: getBackupState().changes + n });
export const markBackedUp = () => save({ changes: 0, lastBackup: new Date().toISOString(), snoozedUntil: null });
export const snoozeBackup = () => save({ snoozedUntil: new Date(Date.now() + SNOOZE_DAYS * DAY).toISOString() });
export const setBackupReminders = (enabled: boolean) => save({ enabled });

export function shouldRemind(s = getBackupState(), now = Date.now()): boolean {
  if (!s.enabled || s.changes === 0) return false;
  if (s.snoozedUntil && now < Date.parse(s.snoozedUntil)) return false;
  const stale = !s.lastBackup || now - Date.parse(s.lastBackup) > REMIND_AFTER_DAYS * DAY;
  return s.changes >= REMIND_AFTER_CHANGES || (stale && s.changes >= 3 && !!s.lastBackup);
}

export function timeAgo(iso: string | null): string {
  if (!iso) return 'never';
  const d = Math.floor((Date.now() - Date.parse(iso)) / DAY);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
}

/** Export everything as a JSON file: share sheet on phones, download elsewhere. */
export async function runBackup(): Promise<boolean> {
  const data = await exportBackup();
  const name = `bookshelf-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Bookshelf backup' });
      await setSetting('last_backup', data.exported_at);
      markBackedUp();
      toast.success('Backup saved');
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  await setSetting('last_backup', data.exported_at);
  markBackedUp();
  toast.success(`Exported ${data.books.length} books`);
  return true;
}
