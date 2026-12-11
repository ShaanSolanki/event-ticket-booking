import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './AuthProvider';

interface FromState {
  from?: string;
}

/** Pages for logged-in users. Anyone else goes to login, which brings them back here afterwards. */
export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search } satisfies FromState} />;
  return <Outlet />;
}

/**
 * Admin pages. The API enforces this too (403); hiding the pages only
 * spares a regular user screens that could never work for them.
 */
export function RequireAdmin() {
  const { user } = useAuth();
  if (user?.role !== 'ADMIN') return <Navigate to="/events" replace />;
  return <Outlet />;
}

/**
 * Login and register. Once logged in, the user moves on to where they were
 * going (or the events page), so logging in needs no navigation code of its own.
 */
export function PublicOnly() {
  const { user } = useAuth();
  const location = useLocation();
  if (user) return <Navigate to={(location.state as FromState | null)?.from ?? '/events'} replace />;
  return <Outlet />;
}
