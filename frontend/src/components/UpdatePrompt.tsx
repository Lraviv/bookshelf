import { useRegisterSW } from 'virtual:pwa-register/react';

/** Shows a small banner when a new version of the app has been downloaded. */
export function UpdatePrompt() {
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Check for a new deploy every hour while the app is open.
      if (reg) setInterval(() => { void reg.update(); }, 60 * 60 * 1000);
    },
  });

  if (!needRefresh) return null;
  return (
    <div className="update-banner" role="status">
      <span>New version available</span>
      <button className="btn-primary" onClick={() => updateServiceWorker(true)}>Update</button>
      <button className="btn-ghost" onClick={() => setNeedRefresh(false)}>Later</button>
    </div>
  );
}
