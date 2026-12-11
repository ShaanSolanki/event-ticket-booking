import express, { type RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { signToken } from '../src/domain/auth/tokens.js';
import { errorHandler } from '../src/http/middleware/errorHandler.js';
import { requireAuth } from '../src/http/middleware/requireAuth.js';
import { requireAdmin } from '../src/http/middleware/requireAdmin.js';

/**
 * A throwaway app with one route behind the given guards, so the middleware is
 * tested on its own. The real routes are covered again in their own test files.
 */
function appGuardedBy(...guards: RequestHandler[]) {
  const app = express();
  app.get('/guarded', ...guards, (req, res) => {
    res.json({ auth: req.auth });
  });
  app.use(errorHandler);
  return app;
}

const secret = process.env.JWT_SECRET!;

describe('requireAuth', () => {
  const app = appGuardedBy(requireAuth);

  it.each([
    ['no Authorization header', undefined],
    ['a header that is not a Bearer token', 'Basic dXNlcjpwYXNz'],
    ['a token signed with a different secret', `Bearer ${jwt.sign({ role: 'USER' }, 'not-our-secret', { subject: 'u1' })}`],
    ['an expired token', `Bearer ${jwt.sign({ role: 'USER' }, secret, { subject: 'u1', expiresIn: -60 })}`],
    ['a garbage token', 'Bearer not.a.jwt'],
  ])('rejects a request with %s with 401 UNAUTHENTICATED', async (_case, header) => {
    const req = request(app).get('/guarded');
    const res = await (header ? req.set('Authorization', header) : req);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('lets a valid token through and exposes who the caller is', async () => {
    const token = signToken({ userId: 'user-123', role: 'USER' });

    const res = await request(app).get('/guarded').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.auth).toEqual({ userId: 'user-123', role: 'USER' });
  });
});

describe('requireAdmin (always mounted after requireAuth)', () => {
  const app = appGuardedBy(requireAuth, requireAdmin);

  it('rejects a USER with 403 FORBIDDEN', async () => {
    const token = signToken({ userId: 'user-123', role: 'USER' });

    const res = await request(app).get('/guarded').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('lets an ADMIN through', async () => {
    const token = signToken({ userId: 'admin-1', role: 'ADMIN' });

    const res = await request(app).get('/guarded').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.auth).toEqual({ userId: 'admin-1', role: 'ADMIN' });
  });

  it('still answers 401, not 403, when there is no token at all', async () => {
    const res = await request(app).get('/guarded');

    expect(res.status).toBe(401);
  });
});
