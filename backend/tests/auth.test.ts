import jwt from 'jsonwebtoken';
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

describe('POST /api/auth/register with invalid input', () => {
  it.each([
    ['a malformed email', { ...asha, email: 'not-an-email' }, 'email'],
    ['a password shorter than 8 characters', { ...asha, password: 'short' }, 'password'],
    ['a missing name', { email: asha.email, password: asha.password }, 'name'],
    ['a blank name', { ...asha, name: '   ' }, 'name'],
  ])('rejects %s with 400 VALIDATION_FAILED naming the field', async (_case, body, field) => {
    const res = await request(app).post('/api/auth/register').send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.fields).toHaveProperty(field);
    expect(await prisma.user.count()).toBe(0);
  });

  it('rejects a body that is not valid JSON with 400 INVALID_JSON', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"email": ');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});

describe('POST /api/auth/login', () => {
  it('returns a signed JWT carrying the user id and role, with the public user', async () => {
    const registered = await request(app).post('/api/auth/register').send(asha).expect(201);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'Asha@Example.com', password: asha.password });

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual(registered.body.user);
    const claims = jwt.verify(res.body.token, process.env.JWT_SECRET!) as jwt.JwtPayload;
    expect(claims.sub).toBe(registered.body.user.id);
    expect(claims.role).toBe('USER');
    expect(claims.exp).toBeGreaterThan(Date.now() / 1000);
  });
});

describe('POST /api/auth/login with bad credentials', () => {
  it('rejects a wrong password with 401 INVALID_CREDENTIALS and no token', async () => {
    await request(app).post('/api/auth/register').send(asha).expect(201);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: asha.email, password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.body.token).toBeUndefined();
  });

  it('answers an unknown email exactly like a wrong password, so accounts cannot be discovered', async () => {
    await request(app).post('/api/auth/register').send(asha).expect(201);
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: asha.email, password: 'wrong-password' });

    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'whatever-123' });

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });
});
