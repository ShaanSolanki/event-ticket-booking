import { loadSession } from './session';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

/** Any failed request, in one shape the screens can rely on. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    /** The API's stable code, e.g. NOT_ENOUGH_SEATS, or NETWORK_ERROR if it was never reached. */
    readonly code: string,
    message: string,
    /** Field name to message, from a 400 VALIDATION_FAILED. */
    readonly fields: Record<string, string> = {},
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let onUnauthorized: () => void = () => {};

/** Set by the auth provider: what to do when the API says the session is no longer valid. */
export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Query-string parameters; empty values are left out. */
  params?: Record<string, string | undefined>;
}

/** Calls the API with the saved token and returns the parsed body, or throws an ApiError. */
export async function api<T>(path: string, { method = 'GET', body, params }: RequestOptions = {}): Promise<T> {
  const url = new URL(path, BASE_URL);
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value) url.searchParams.set(key, value);
  }
  const headers: Record<string, string> = {};
  const token = loadSession()?.token;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the box office. Check your connection and try again.');
  }

  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (response.ok) return data as T;

  if (response.status === 401) onUnauthorized();
  const error = (data as { error?: { code?: string; message?: string; details?: Record<string, unknown> } } | null)
    ?.error;
  const details = error?.details ?? {};
  throw new ApiError(
    response.status,
    error?.code ?? 'UNKNOWN_ERROR',
    error?.message ?? 'Something went wrong. Please try again.',
    (details.fields as Record<string, string> | undefined) ?? {},
    details,
  );
}
