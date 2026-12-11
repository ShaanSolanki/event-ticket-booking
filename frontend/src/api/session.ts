import type { Session } from './types';

const KEY = 'box-office.session';

/**
 * The logged-in session, kept in localStorage so a refresh does not log the
 * user out. The token is a bearer token for this API only; the app renders
 * no user-supplied HTML, which keeps the usual XSS risk of localStorage low.
 */
export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(KEY);
}
