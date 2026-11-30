import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { RouterProvider, createRouter, createHashHistory } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';
import './index.css';

// Hash routing works on GitHub Pages (no server rewrites) and inside an installed PWA.
const router = createRouter({ routeTree, history: createHashHistory() });

declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}

// Data is local, so there's nothing to "go stale" behind our back.
import { noteChange } from './backup';
import { scheduleSync, setOnRemoteChange, startAutoSync } from './sync';

const qc = new QueryClient({ defaultOptions: { queries: { retry: 0, staleTime: Infinity, networkMode: 'always' }, mutations: { networkMode: 'always' } } });

// Every successful change (add/edit/delete/+1/lists/characters…) counts towards the backup reminder
qc.getMutationCache().subscribe(e => {
  if (e.type === 'updated' && e.action.type === 'success') {
    noteChange();
    scheduleSync(); // copy the change to your other devices (if sync is on)
  }
});

// Changes that arrived from another device: refresh every screen
setOnRemoteChange(() => { void qc.invalidateQueries(); });
startAutoSync();

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
      <Toaster
        position="top-center"
        containerStyle={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}
        toastOptions={{
          style: {
            background: 'var(--bg-2)',
            color: 'var(--text)',
            border: '1px solid var(--border)',
            fontFamily: 'DM Sans, sans-serif',
            fontSize: '.9rem',
            boxShadow: 'var(--shadow)',
            borderRadius: 'var(--radius)',
          },
        }}
      />
    </QueryClientProvider>
  );
}
