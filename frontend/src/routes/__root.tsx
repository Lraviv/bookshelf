import { createRootRoute, Outlet, Navigate, useRouterState } from '@tanstack/react-router';
import { useState } from 'react';
import { Menu } from 'lucide-react';
import { Sidebar } from '../components/Sidebar';
import { useAuth } from '../context/AuthContext';

const RootComponent = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isAuthenticated } = useAuth();
  const pathname = useRouterState({ select: s => s.location.pathname });

  const isAuthRoute = pathname === '/login' || pathname === '/register' || pathname === '/verify-email';

  if (!isAuthenticated && !isAuthRoute) {
    return <Navigate to="/login" replace />;
  }

  if (!isAuthenticated || isAuthRoute) {
    return <Outlet />;
  }

  return (
    <div className="app-container" style={{ display: 'flex', minHeight: '100vh', padding: '1rem', gap: '1rem', background: 'var(--bg)' }}>
      <div className="mobile-header" style={{ display: 'none', alignItems: 'center', marginBottom: '1rem' }}>
        <button className="btn-ghost" onClick={() => setIsMobileMenuOpen(true)}>
          <Menu size={24} />
        </button>
        <h1 style={{ marginLeft: '1rem', fontSize: '1.2rem', margin: 0 }}>Bookshelf</h1>
      </div>

      <Sidebar 
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />
      
      <main style={{ flex: 1, minWidth: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        <Outlet />
      </main>
      
      <style>{`
        @media (max-width: 768px) {
          .mobile-header {
            display: flex !important;
          }
          .app-container {
            flex-direction: column !important;
            padding: 0.5rem !important;
          }
        }
      `}</style>
    </div>
  );
};

export const Route = createRootRoute({
  component: RootComponent,
});
