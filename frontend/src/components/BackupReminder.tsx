import { useEffect, useState, useSyncExternalStore } from 'react';
import { HardDriveDownload, X } from 'lucide-react';
import { getBackupState, shouldRemind, snoozeBackup, subscribeBackup, runBackup, timeAgo } from '../backup';

/** A soft banner when there are enough unsaved changes (or it's been a while). */
export function BackupReminder() {
  const raw = useSyncExternalStore(subscribeBackup, () => localStorage.getItem('bookshelf_backup_state') ?? '');
  const [, tick] = useState(0);
  // Re-evaluate time-based conditions now and then
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 60_000); return () => clearInterval(t); }, []);
  void raw;
  const s = getBackupState();
  const [busy, setBusy] = useState(false);
  if (!shouldRemind(s)) return null;

  return (
    <div className="backup-banner" role="region" aria-label="Backup reminder">
      <HardDriveDownload size={22} aria-hidden className="backup-icon" />
      <div className="backup-text">
        <strong>{s.changes} change{s.changes !== 1 ? 's' : ''} not backed up</strong>
        <span>Last backup: {timeAgo(s.lastBackup)}</span>
      </div>
      <button className="btn-primary" disabled={busy} onClick={async () => { setBusy(true); await runBackup(); setBusy(false); }}>
        Back up
      </button>
      <button className="backup-close" onClick={snoozeBackup} aria-label="Remind me later">
        <X size={18} />
      </button>
    </div>
  );
}
