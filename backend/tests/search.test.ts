import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { authHeader, makeEvent, makeUser } from './helpers/factories.js';

const NOW = new Date('2030-01-01T10:00:00.000Z');
const app = createApp({ now: () => NOW });

let token: string;

beforeEach(async () => {
  token = (await makeUser()).token;
});

/** Runs a search and returns just the codes of the matching events, in response order. */
async function searchCodes(query: Record<string, string>) {
  const res = await request(app).get('/api/events/search').query(query).set(authHeader(token));
  expect(res.status).toBe(200);
  return res.body.events.map((e: { code: string }) => e.code);
}

describe('GET /api/events/search', () => {
  it('rejects a request without a token with 401 UNAUTHENTICATED', async () => {
    const res = await request(app).get('/api/events/search').query({ name: 'jazz' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('matches part of the name, ignoring letter case', async () => {
    await makeEvent({ code: 'LAKE-JAZZ', name: 'Jazz by the Lake', startsAt: new Date('2030-02-01T14:00:00Z') });
    await makeEvent({ code: 'BRUNCH', name: 'Smooth JAZZ Brunch', startsAt: new Date('2030-03-01T06:00:00Z') });
    await makeEvent({ code: 'ROCK', name: 'Rock Night' });

    expect(await searchCodes({ name: 'jaZZ' })).toEqual(['LAKE-JAZZ', 'BRUNCH']);
  });
});
