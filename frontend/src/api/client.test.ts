import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { API, server } from '../test/server';
import { api, ApiError, setUnauthorizedHandler } from './client';
import { saveSession } from './session';

describe('api client', () => {
  it('sends the saved token as a Bearer header and returns the parsed body', async () => {
    saveSession({ token: 'tok-123', user: { id: 'u1', name: 'Asha', email: 'a@x.in', role: 'USER' } });
    server.use(
      http.get(`${API}/api/bookings/me`, ({ request }) =>
        HttpResponse.json({ auth: request.headers.get('Authorization') }),
      ),
    );

    await expect(api('/api/bookings/me')).resolves.toEqual({ auth: 'Bearer tok-123' });
  });

  it("turns the API's error body into an ApiError with its code, message and field errors", async () => {
    server.use(
      http.post(`${API}/api/auth/register`, () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_FAILED',
              message: 'Some fields are invalid.',
              details: { fields: { password: 'Password must be at least 8 characters.' } },
            },
          },
          { status: 400 },
        ),
      ),
    );

    const error = await api('/api/auth/register', { method: 'POST', body: {} }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: 'VALIDATION_FAILED',
      message: 'Some fields are invalid.',
      fields: { password: 'Password must be at least 8 characters.' },
    });
  });

  it('reports an unreachable server as a NETWORK_ERROR with a plain message', async () => {
    server.use(http.get(`${API}/api/events/search`, () => HttpResponse.error()));

    const error = await api('/api/events/search').catch((e: unknown) => e);

    expect(error).toMatchObject({ code: 'NETWORK_ERROR', message: expect.stringMatching(/could not reach/i) });
  });

  it('calls the unauthorized handler on a 401, so an expired session ends', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    server.use(
      http.get(`${API}/api/bookings/me`, () =>
        HttpResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Please log in to continue.', details: {} } }, { status: 401 }),
      ),
    );

    await api('/api/bookings/me').catch(() => {});

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});
