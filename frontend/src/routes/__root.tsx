import { createRootRoute, Outlet, Link, useRouterState, useRouter } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Menu, BarChart2, List as ListIcon, Clock, Bookmark, Users, ChevronLeft } from 'lucide-react';
import { Sidebar } from '../components/Sidebar';
import { UpdatePrompt } from '../components/UpdatePrompt';
import { BackupReminder } from '../components/BackupReminder';
import { useCharacterMap, useLists, useShips } from '../api/hooks';

const TABS = [
  { to: '/', icon: BarChart2, label: 'Stats' },
  { to: '/books/all', icon: ListIcon, label: 'All' },
  { to: '/books/reading', icon: Clock, label: 'Reading' },
  { to: '/books/want', icon: Bookmark, label: 'Want' },
  { to: '/characters', icon: Users, label: 'Characters' },
] as const;

const STATIC_TITLES: Record<string, string> = {
  '/': 'Reading stats',
  '/books/all': 'All books',
  '/books/reading': 'Currently reading',
  '/books/want': 'Want to read',
  '/books/incomplete': 'Incomplete',
  '/books/favourites': 'Favourites',
  '/characters': 'Characters',
  '/authors': 'Authors',
  '/settings': 'Settings',
};

/** Title (+ small context line) for the mobile toolbar, and whether this is a detail page with a back button. */
function usePageInfo(pathname: string) {
  const { data: lists } = useLists();
  const chars = useCharacterMap();
  const { data: ships } = useShips();

  const path = pathname.replace(/\/+$/, '') || '/';
  if (STATIC_TITLES[path]) return { title: STATIC_TITLES[path], eyebrow: null, back: null as string | null, dot: null as string | null };

  let m = path.match(/^\/lists\/(\d+)$/);
  if (m) {
    const l = lists?.find(x => x.id === Number(m![1]));
    return { title: l?.name ?? 'List', eyebrow: 'Reading list', back: null, dot: l?.color ?? null };
  }
  m = path.match(/^\/characters\/(\d+)$/);
  if (m) return { title: chars.get(Number(m[1]))?.name ?? 'Character', eyebrow: 'Character', back: '/characters', dot: null };
  m = path.match(/^\/authors\/(.+)$/);
  if (m) return { title: decodeURIComponent(m[1]), eyebrow: 'Author', back: '/authors', dot: null };
  m = path.match(/^\/ships\/(\d+)-(\d+)$/);
  if (m) {
    const s = ships?.find(x => x.key === `${m![1]}-${m![2]}`);
    const a = chars.get(Number(m[1]))?.name.split(' ')[0], b = chars.get(Number(m[2]))?.name.split(' ')[0];
    return { title: s?.name ?? (a && b ? `${a} × ${b}` : 'Ship'), eyebrow: 'Ship', back: '/characters', dot: null };
  }
  return { title: 'Bookshelf', eyebrow: null, back: null, dot: null };
}

const RootComponent = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = useRouterState({ select: s => s.location.pathname });
  const router = useRouter();
  const { title, eyebrow, back, dot } = usePageInfo(pathname);

  // Close the menu whenever the page changes (back gesture, links, etc.)
  useEffect(() => { setIsMobileMenuOpen(false); }, [pathname]);

  useEffect(() => {
    document.title = title === 'Bookshelf' ? 'Bookshelf' : `${title} · Bookshelf`;
  }, [title]);

  const isActive = (to: string) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(to + '/'))
    || (to === '/characters' && pathname.startsWith('/ships/'));

  return (
    <div className="app-container">
      <header className="mobile-header">
        {back ? (
          <button
            className="toolbar-btn"
            onClick={() => (window.history.length > 1 ? router.history.back() : router.navigate({ to: back }))}
            aria-label="Back"
          >
            <ChevronLeft size={24} />
          </button>
        ) : (
          <button className="toolbar-btn" onClick={() => setIsMobileMenuOpen(true)} aria-label="Open menu" aria-expanded={isMobileMenuOpen}>
            <Menu size={22} />
          </button>
        )}
        <div className="toolbar-title" aria-live="polite">
          {eyebrow && <span className="toolbar-eyebrow">{dot && <i style={{ background: dot }} />}{eyebrow}</span>}
          <h1>{title}</h1>
        </div>
      </header>

      <Sidebar
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      <main className="app-main">
        <BackupReminder />
        <Outlet />
      </main>

      <nav className="bottom-nav" aria-label="Main">
        {TABS.map(({ to, icon: Icon, label }) => {
          const active = isActive(to);
          return (
            <Link key={to} to={to} className={active ? 'active' : undefined} aria-current={active ? 'page' : undefined}>
              <span className="tab-pill"><Icon size={22} strokeWidth={active ? 2.4 : 2} /></span>
              <span className="tab-label">{label}</span>
            </Link>
          );
        })}
      </nav>

      <UpdatePrompt />
    </div>
  );
};

export const Route = createRootRoute({
  component: RootComponent,
});
