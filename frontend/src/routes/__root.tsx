import { createRootRoute, Outlet, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Menu, BarChart2, List as ListIcon, Clock, Bookmark, Users } from 'lucide-react';
import { Sidebar } from '../components/Sidebar';
import { UpdatePrompt } from '../components/UpdatePrompt';

const TABS = [
  { to: '/', icon: BarChart2, label: 'Stats' },
  { to: '/books/all', icon: ListIcon, label: 'All' },
  { to: '/books/reading', icon: Clock, label: 'Reading' },
  { to: '/books/want', icon: Bookmark, label: 'Want' },
  { to: '/characters', icon: Users, label: 'Characters' },
] as const;

const RootComponent = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="app-container">
      <div className="mobile-header">
        <button className="btn-ghost icon-btn" onClick={() => setIsMobileMenuOpen(true)} aria-label="Menu">
          <Menu size={22} />
        </button>
        <h1>Bookshelf</h1>
      </div>

      <Sidebar
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      <main className="app-main">
        <Outlet />
      </main>

      <nav className="bottom-nav" aria-label="Main">
        {TABS.map(({ to, icon: Icon, label }) => (
          <Link key={to} to={to} activeOptions={{ exact: to !== '/characters' }} activeProps={{ className: 'active' }}>
            <Icon size={20} />
            <span>{label}</span>
          </Link>
        ))}
      </nav>

      <UpdatePrompt />
    </div>
  );
};

export const Route = createRootRoute({
  component: RootComponent,
});
