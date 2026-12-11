import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { saveSession } from '../api/session';
import type { User } from '../api/types';
import { AppRoutes } from '../AppRoutes';
import { AuthProvider } from '../auth/AuthProvider';
import { ClockProvider } from '../lib/clock';
import { NOW } from './fixtures';

export const ASHA: User = { id: 'user-asha', name: 'Asha Rao', email: 'asha@example.com', role: 'USER' };
export const ADMIN: User = { id: 'user-admin', name: 'Admin', email: 'admin@example.com', role: 'ADMIN' };

/** Shows the current URL so tests can assert on navigation and URL-synced filters. */
function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
}

/**
 * Renders the whole app at `path`, as `user` if given, with a fresh query
 * cache and no retries, so every test starts from nothing and an API error
 * shows at once. The app's clock is frozen at NOW.
 */
export function renderApp(path: string, { user }: { user?: User } = {}) {
  if (user) saveSession({ token: `token-for-${user.id}`, user });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ClockProvider now={() => NOW}>
        <MemoryRouter initialEntries={[path]}>
          <AuthProvider>
            <AppRoutes />
            <LocationProbe />
          </AuthProvider>
        </MemoryRouter>
      </ClockProvider>
    </QueryClientProvider>,
  );
}
