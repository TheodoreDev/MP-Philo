import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BookOpen, FolderOpen, Home, LogOut, Menu, Network, Quote, X } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';

const NAV_ITEMS = [
  { to: '/', label: 'Accueil', icon: Home, end: true },
  { to: '/cartes-mentales', label: 'Cartes mentales', icon: Network, end: false },
  { to: '/citations', label: 'Citations', icon: Quote, end: false },
  { to: '/cours', label: 'Cours', icon: FolderOpen, end: false },
];

export function Layout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-page text-ink flex flex-col">
      <header className="fixed top-0 left-0 right-0 z-40 border-b border-line bg-card/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1140px] items-center justify-between gap-4 px-4 sm:px-6">
          <NavLink
            to="/"
            className="flex items-center gap-2.5 font-bold text-[0.95rem] tracking-tight text-ink whitespace-nowrap"
          >
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ background: 'linear-gradient(135deg, #3b82f6, #db2777)' }}
            />
            <span>Les arcanes de la création</span>
            <span className="hidden lg:inline-flex items-center rounded-full bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink-light">
              CPGE MP
            </span>
          </NavLink>

          {/* Navigation desktop */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-1 rounded-[10px] bg-subtle p-1"
          >
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[0.84rem] transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-card text-ink font-semibold shadow-soft'
                      : 'text-ink-muted font-medium hover:text-ink'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-card px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-line-med hover:text-ink transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              Déconnexion
            </button>
          </div>

          {/* Menu burger mobile */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            className="md:hidden rounded-[10px] border border-line bg-card p-2 text-ink-muted hover:text-ink cursor-pointer"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Panneau mobile */}
        {menuOpen && (
          <div className="md:hidden border-t border-line bg-card px-4 py-3 shadow-hover">
            <nav className="flex flex-col gap-1" aria-label="Navigation mobile">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-sm transition-colors ${
                      isActive
                        ? 'bg-subtle text-ink font-semibold'
                        : 'text-ink-muted font-medium hover:bg-subtle/60 hover:text-ink'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 flex items-center gap-2.5 rounded-[10px] border border-line px-3 py-2.5 text-sm font-medium text-ink-muted hover:bg-subtle hover:text-ink cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Déconnexion
              </button>
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1140px] flex-1 px-4 sm:px-6 pt-22 pb-16">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-card/60 py-5 text-center text-xs text-ink-light">
        <span className="inline-flex items-center gap-1.5">
          <BookOpen className="h-3.5 w-3.5" />
          Français-Philosophie CPGE MP · Platon, Zola, Woolf
        </span>
      </footer>
    </div>
  );
}
