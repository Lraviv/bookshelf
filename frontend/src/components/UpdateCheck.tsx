import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import { updatesApi, canCheckForUpdates, type Book } from '../api/client';
import styles from './UpdateCheck.module.css';

const pause = (ms: number) => new Promise(r => setTimeout(r, ms));

/** "Check for updates" for the unfinished, linked fics in the current list. */
export function UpdateCheck({ books }: { books: Book[] }) {
  const qc = useQueryClient();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const targets = books.filter(canCheckForUpdates);
  if (!targets.length) return null;

  const run = async () => {
    setProgress({ done: 0, total: targets.length });
    const results = [];
    for (let i = 0; i < targets.length; i++) {
      results.push(await updatesApi.checkOne(targets[i].id));
      setProgress({ done: i + 1, total: targets.length });
      if (i < targets.length - 1) await pause(1200); // be gentle with the site/proxy
    }
    setProgress(null);
    qc.invalidateQueries({ queryKey: ['books'] });

    const updated = results.filter(r => r.newChapters > 0);
    const completed = results.filter(r => r.completed);
    const failed = results.filter(r => r.error);
    const parts = [
      updated.length ? `${updated.length} fic${updated.length > 1 ? 's have' : ' has'} new chapters` : 'No new chapters',
      completed.length ? `${completed.length} now complete` : '',
      failed.length ? `${failed.length} couldn't be checked` : '',
    ].filter(Boolean);
    (updated.length ? toast.success : failed.length === results.length ? toast.error : toast)(parts.join(' · '), { duration: 5000 });
  };

  return (
    <button className={styles.btn} onClick={run} disabled={!!progress} aria-live="polite">
      <RefreshCw size={16} className={progress ? 'spinner' : undefined} aria-hidden />
      {progress ? `Checking ${progress.done} / ${progress.total}…` : `Check ${targets.length} for updates`}
    </button>
  );
}
