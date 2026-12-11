import { Navigate, Route, Routes } from 'react-router';
import { PublicOnly, RequireAdmin, RequireAuth } from './auth/guards';
import { AppShell } from './layout/AppShell';
import { AdminEventsPage } from './pages/AdminEventsPage';
import { EventFormPage } from './pages/EventFormPage';
import { EventsPage } from './pages/EventsPage';
import { LoginPage } from './pages/LoginPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { RegisterPage } from './pages/RegisterPage';
import { StyleguidePage } from './pages/StyleguidePage';

/** Every route in the app. Kept apart from the router itself so tests can render it in a MemoryRouter. */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route path="/styleguide" element={<StyleguidePage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/events" element={<EventsPage />} />
          <Route path="/bookings" element={<MyBookingsPage />} />
          <Route element={<RequireAdmin />}>
            <Route path="/admin/events" element={<AdminEventsPage />} />
            <Route path="/admin/events/new" element={<EventFormPage />} />
            <Route path="/admin/events/:id/edit" element={<EventFormPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/events" replace />} />
    </Routes>
  );
}
