import { useEffect, useState, useSyncExternalStore } from 'react';
import { Cloud, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { getSetting } from '../api/db';
import {
  disableSync, enableSync, getSyncConfig, getSyncStatus, NeedsChoiceError, subscribeSync, syncNow, testSync,
} from '../sync';

const card: React.CSSProperties = {
  background: 'var(--bg-2)', padding: '1.25rem', borderRadius: 'var(--radius)',
  boxShadow: 'var(--shadow)', border: '1px solid var(--border)',
  display: 'flex', flexDirection: 'column', gap: '.75rem',
};
const hint: React.CSSProperties = { fontSize: '.85rem', color: 'var(--text-2)', lineHeight: 1.5, margin: 0 };
const btn: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: '.45rem' };
const SETUP_URL = 'https://github.com/Lraviv/bookshelf/blob/main/archive-proxy/README.md#sync-between-devices';

function ago(iso: string | null) {
  if (!iso) return 'never';
  const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString();
}

export function SyncSettings() {
  const status = useSyncExternalStore(subscribeSync, getSyncStatus);
  const [url, setUrl] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState<{ local: number; remote: number } | null>(null);
  const [, tick] = useState(0);
  const on = status.state !== 'off';

  useEffect(() => {
    // Most people use the same worker for import and sync
    void getSetting<string>('archive_proxy', '').then(p => setUrl(u => u || p));
    const t = setInterval(() => tick(n => n + 1), 30_000); // keep "x min ago" fresh
    return () => clearInterval(t);
  }, []);

  const run = async (prefer?: 'local' | 'remote') => {
    setBusy(true);
    try {
      await syncNow(prefer);
      setChoice(null);
      const s = getSyncStatus();
      toast.success(s.received ? `Synced – ${s.received} change${s.received === 1 ? '' : 's'} from your other devices` : 'Synced');
    } catch (e) {
      if (e instanceof NeedsChoiceError) setChoice({ local: e.localCount, remote: e.remoteCount });
      else toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const turnOn = async () => {
    const cfg = { url: url.trim(), password };
    if (!cfg.url || !cfg.password) return;
    setBusy(true);
    try {
      await testSync(cfg); // checks address + password before saving anything
      await enableSync(cfg);
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
      return;
    }
    setPassword('');
    await run();
  };

  const turnOff = () => {
    if (!confirm('Turn off sync on this device? Your books stay here, and the synced copy stays on your worker.')) return;
    disableSync();
    setChoice(null);
  };

  return (
    <section style={card} aria-labelledby="sync-title">
      <h2 id="sync-title" style={{ fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center', gap: '.5rem' }}>
        <Cloud size={18} /> Sync between devices
      </h2>

      {!on ? (
        <>
          <p style={hint}>
            Keep your iPhone, iPad and Mac in sync. Your library is copied to your own Cloudflare worker (the same
            one as Archive import), protected by a password you choose. One-time setup on the worker:{' '}
            <a href={SETUP_URL} target="_blank" rel="noreferrer">follow these steps</a>. Then turn it on here on each device.
          </p>
          <form style={{ display: 'flex', flexDirection: 'column', gap: '.5rem' }} onSubmit={e => { e.preventDefault(); void turnOn(); }}>
            <input value={url} onChange={e => setUrl(e.target.value.trim())} placeholder="https://your-worker.you.workers.dev"
              type="url" inputMode="url" aria-label="Worker address" autoComplete="off" />
            <input value={password} onChange={e => setPassword(e.target.value)} placeholder="Sync password"
              type="password" aria-label="Sync password" autoComplete="current-password" />
            <div>
              <button className="btn-primary" style={btn} type="submit" disabled={busy || !url || !password}>
                <RefreshCw size={15} className={busy ? 'spinner' : undefined} /> {busy ? 'Connecting…' : 'Turn on sync'}
              </button>
            </div>
          </form>
        </>
      ) : choice || status.state === 'needs_choice' ? (
        <>
          <p style={hint}>
            <b>This device and the synced copy both have books.</b> Which library do you want to keep? The other one is replaced.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '.5rem' }}>
            <button className="btn-primary" disabled={busy} onClick={() => void run('remote')}>
              Use the synced library{choice ? ` (${choice.remote} ${choice.remote === 1 ? 'book' : 'books'})` : ''}
            </button>
            <button className="btn-ghost" disabled={busy}
              onClick={() => confirm('Replace the synced copy with this device\'s library? Your other devices will get this one too.') && void run('local')}>
              Keep this device's library{choice ? ` (${choice.local} ${choice.local === 1 ? 'book' : 'books'})` : ''}
            </button>
            <button className="btn-ghost" disabled={busy} onClick={turnOff}>Cancel – turn sync off</button>
          </div>
        </>
      ) : (
        <>
          <div role="status" aria-live="polite" style={{ ...hint, display: 'flex', alignItems: 'center', gap: '.4rem' }}>
            {status.state === 'error'
              ? <><AlertCircle size={16} color="var(--danger)" /> {status.error}</>
              : status.state === 'syncing'
                ? <><RefreshCw size={16} className="spinner" /> Syncing…</>
                : <><CheckCircle2 size={16} color="var(--ok)" /> Synced {ago(status.lastSync)}</>}
          </div>
          <p style={hint}>Changes sync on their own a few seconds after you make them, and whenever you open the app. The synced copy also counts as your backup.</p>
          <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
            <button className="btn-ghost" style={btn} disabled={busy || status.state === 'syncing'} onClick={() => void run()}>
              <RefreshCw size={15} className={busy ? 'spinner' : undefined} /> Sync now
            </button>
            <button className="btn-ghost" onClick={turnOff}>Turn off</button>
          </div>
          <p style={{ ...hint, fontSize: '.8rem', color: 'var(--text-3)' }}>Worker: {getSyncConfig()?.url}</p>
        </>
      )}
    </section>
  );
}
