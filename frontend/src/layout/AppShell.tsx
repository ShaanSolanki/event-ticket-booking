import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { Wordmark } from './Wordmark';

function NavItem({ to, children }: { to: string; children: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cx(
          'inline-flex h-11 items-center border-b-2 text-14 font-semibold uppercase tracking-wider transition-colors duration-150',
          isActive ? 'border-ink text-ink' : 'border-transparent text-ink-2 hover:text-ink',
        )
      }
    >
      {children}
    </NavLink>
  );
}

/** The frame around every logged-in page: masthead, navigation and who is logged in. */
export function AppShell() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        Skip to content
      </a>
      <header className="border-b border-ink bg-paper">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-3 sm:px-6">
          <Wordmark />
          <nav aria-label="Main" className="order-3 flex w-full gap-6 sm:order-none sm:w-auto">
            <NavItem to="/events">Events</NavItem>
            <NavItem to="/bookings">My bookings</NavItem>
            {user?.role === 'ADMIN' && <NavItem to="/admin/events">Admin</NavItem>}
          </nav>
          <div className="flex items-center gap-3">
            <span className="hidden text-14 text-ink-2 sm:inline">{user?.name}</span>
            <Button variant="quiet" size="sm" onClick={logout}>
              Log out
            </Button>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-[1200px] px-4 pb-24 pt-8 outline-none sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
