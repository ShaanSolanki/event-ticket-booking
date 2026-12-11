import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

const app = createApp();

const asha = { name: 'Asha Rao', email: 'asha@example.com', password: 'correct-horse-1' };

describe('POST /api/auth/register', () => {
  it('creates a USER account and returns a token with the public user', async () => {
    const res = await request(app).post('/api/auth/register').send(asha);

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Asha Rao',
      email: 'asha@example.com',
      role: 'USER',
    });

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'asha@example.com' } });
    expect(stored.passwordHash).not.toContain(asha.password);
  });

  it('ignores a role sent in the request body, so nobody can register as ADMIN', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...asha, role: 'ADMIN' });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('USER');
  });
});

describe('POST /api/auth/register with an email that is already taken', () => {
  it('rejects it with 409 EMAIL_TAKEN, even when only the letter case differs', async () => {
    await request(app).post('/api/auth/register').send(asha).expect(201);

    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...asha, name: 'Someone Else', email: 'ASHA@Example.com' });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'EMAIL_TAKEN', message: expect.any(String) });
    expect(await prisma.user.count()).toBe(1);
  });
});
