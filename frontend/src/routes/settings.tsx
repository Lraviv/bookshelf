import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { Sun, Moon, Smartphone, Palette, Settings, Download, Upload, FilePlus, Trash2, HardDrive, ShieldCheck, ShieldAlert, Link2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { exportBackup, importBackup, mergeBooks, clearAll, getSetting, setSetting, requestPersistentStorage } from '../api/db';
import { useInvalidateAll } from '../api/hooks';
import { getThemePref, setThemePref, type ThemePref } from '../theme';
import { archiveEnabled } from '../api/archive';

const card: React.CSSProperties = {
  background: 'var(--bg-2)', padding: '1.25rem', borderRadius: 'var(--radius)',
  boxShadow: 'var(--shadow)', border: '1px solid var(--border)',
  display: 'flex', flexDirection: 'column', gap: '.75rem',
};
const row: React.CSSProperties = { display: 'flex', gap: '.5rem', flexWrap: 'wrap' };
const btn: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: '.45rem' };
const hint: React.CSSProperties = { fontSize: '.85rem', color: 'var(--text-2)', lineHeight: 1.5 };

function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 ** 2).toFixed(1)} MB`;
}

const SettingsPage = () => {
  const invalidateAll = useInvalidateAll();
  const fileRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLInputElement>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [usage, setUsage] = useState<{ used: number; quota: number } | null>(null);
  const [proxy, setProxy] = useState('');
  const [theme, setTheme] = useState<ThemePref>(getThemePref);

  const refreshStorage = async () => {
    setPersisted((await navigator.storage?.persisted?.()) ?? null);
    const est = await navigator.storage?.estimate?.();
    if (est?.usage != null && est.quota) setUsage({ used: est.usage, quota: est.quota });
  };

  useEffect(() => {
    // async external reads; state is set in callbacks
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshStorage();
    void getSetting<string>('archive_proxy', '').then(setProxy);
  }, []);

  const handleExport = async () => {
    const data = await exportBackup();
    const json = JSON.stringify(data, null, 2);
    const name = `bookshelf-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([json], name, { type: 'application/json' });

    // On phones, the share sheet lets you send it straight to Drive / Files / WhatsApp.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Bookshelf backup' });
        await setSetting('last_backup', data.exported_at);
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    await setSetting('last_backup', data.exported_at);
    toast.success(`Exported ${data.books.length} books`);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      if (!confirm(`Replace everything on this device with the ${parsed.books?.length ?? 0} books in this backup?`)) return;
      const res = await importBackup(parsed);
      await invalidateAll();
      toast.success(`Restored ${res.books} books and ${res.lists} lists`);
    } catch (err) {
      toast.error((err as Error).message || 'Could not read backup');
    }
  };

  const handleAddFromFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const res = await mergeBooks(JSON.parse(await f.text()));
      await invalidateAll();
      const extra = [res.skipped && `${res.skipped} skipped as duplicates or missing a title`, res.listsCreated && `${res.listsCreated} new lists`, res.charactersCreated && `${res.charactersCreated} new characters`].filter(Boolean).join(', ');
      toast.success(`Added ${res.added} books${extra ? ` (${extra})` : ''}`);
    } catch (err) {
      toast.error((err as Error).message || 'Could not read file');
    }
  };

  const handleClear = async () => {
    if (!confirm('Delete ALL books and lists from this device? Export a backup first if you might want them back.')) return;
    await clearAll();
    await invalidateAll();
    toast.success('All data cleared');
  };

  const handlePersist = async () => {
    const ok = await requestPersistentStorage();
    await refreshStorage();
    toast[ok ? 'success' : 'error'](ok ? 'Storage is now persistent' : 'The browser declined – install the app to your home screen and try again');
  };

  const saveProxy = async () => {
    await setSetting('archive_proxy', proxy.trim());
    toast.success(proxy.trim() ? 'Proxy saved' : 'Using public proxies');
  };

  return (
    <div style={{ padding: '1rem 0', maxWidth: 600, width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
        <Settings size={26} color="var(--accent-strong)" className="desktop-only" aria-hidden />
        <h1 className="page-title" style={{ fontSize: '1.7rem', margin: 0 }}>Settings</h1>
      </div>

      <section style={card}>
        <h2 style={{ fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center', gap: '.5rem' }}><Palette size={18} /> Appearance</h2>
        <div className="segmented" role="radiogroup" aria-label="Theme">
          {([['system', 'Match phone', Smartphone], ['light', 'Light', Sun], ['dark', 'Dark', Moon]] as const).map(([v, label, Icon]) => (
            <button
              key={v}
              role="radio"
              aria-checked={theme === v}
              className={theme === v ? 'on' : undefined}
              onClick={() => { setTheme(v); setThemePref(v); }}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>
      </section>

      <section style={card}>
        <h2 style={{ fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center', gap: '.5rem' }}><HardDrive size={18} /> Your data</h2>
        <p style={hint}>
          Everything is stored only on this device, inside the browser. Nothing is sent to a server.
          Export a backup now and then — it's the only copy if you clear site data or change phones.
        </p>
        <div style={row}>
          <button className="btn-primary" style={btn} onClick={handleExport}><Download size={16} /> Export backup</button>
          <button className="btn-ghost" style={btn} onClick={() => fileRef.current?.click()}><Upload size={16} /> Restore backup</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={handleImport} />
        </div>
        <div style={row}>
          <button className="btn-ghost" style={btn} onClick={() => addRef.current?.click()}><FilePlus size={16} /> Add books from file</button>
          <input ref={addRef} type="file" accept="application/json,.json" hidden onChange={handleAddFromFile} />
        </div>
        <p style={hint}><b>Restore</b> replaces everything. <b>Add books</b> keeps your library and only adds books you don't have yet.</p>
        <div style={{ ...hint, display: 'flex', alignItems: 'center', gap: '.4rem' }}>
          {persisted
            ? <><ShieldCheck size={16} color="var(--ok)" /> Storage is persistent – the browser won't auto-delete it.</>
            : <><ShieldAlert size={16} color="var(--warn)" /> Storage isn't persistent yet.
              <button className="btn-ghost" style={{ padding: '.2rem .6rem', fontSize: '.8rem' }} onClick={handlePersist}>Make persistent</button></>}
        </div>
        {usage && <div style={hint}>Using {fmtBytes(usage.used)} of ~{fmtBytes(usage.quota)} available.</div>}
      </section>

      {archiveEnabled && (
      <section style={card}>
        <h2 style={{ fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center', gap: '.5rem' }}><Link2 size={18} /> Archive import proxy</h2>
        <p style={hint}>
          Archive blocks direct requests from web apps, so imports go through a CORS proxy. Leave this empty to use free
          public proxies. For something more reliable, deploy the tiny worker in <code>archive-proxy/</code> to Cloudflare
          (free) and paste its URL, e.g. <code>https://archive-proxy.you.workers.dev/?url=</code>
        </p>
        <div style={{ display: 'flex', gap: '.5rem' }}>
          <input value={proxy} onChange={e => setProxy(e.target.value)} placeholder="Public proxies (default)" inputMode="url" />
          <button className="btn-ghost" onClick={saveProxy}>Save</button>
        </div>
      </section>
      )}

      <section style={card}>
        <h2 style={{ fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center', gap: '.5rem', color: 'var(--danger)' }}><Trash2 size={18} /> Danger zone</h2>
        <div><button className="btn-danger" style={{ ...btn, color: 'var(--danger)', border: '1px solid var(--red)' }} onClick={handleClear}>Delete all data on this device</button></div>
      </section>
    </div>
  );
};

export const Route = createFileRoute('/settings')({
  component: SettingsPage,
});
