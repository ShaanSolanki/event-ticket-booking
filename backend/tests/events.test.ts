import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { authHeader, makeAdmin, makeEvent } from './helpers/factories.js';

/** Every test runs at this fixed moment, so "upcoming" and "past" never depend on the real clock. */
const NOW = new Date('2030-01-01T10:00:00.000Z');
const app = createApp({ now: () => NOW });

const jazzNight = {
  code: 'JAZZ-PUNE-01',
  name: 'Jazz by the Lake',
  venue: 'Lakeside Amphitheatre, Pune',
  category: 'CONCERT',
  startsAt: '2030-02-14T14:00:00.000Z',
  pricePaise: 149900,
  seatsAvailable: 400,
};

let adminToken: string;

beforeEach(async () => {
  adminToken = (await makeAdmin()).token;
});

describe('POST /api/events', () => {
  it('lets an admin create an event and returns it with its id', async () => {
    const res = await request(app).post('/api/events').set(authHeader(adminToken)).send(jazzNight);

    expect(res.status).toBe(201);
    expect(res.body.event).toEqual({
      ...jazzNight,
      id: expect.any(String),
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: res.body.event.id } });
    expect(stored.startsAt.toISOString()).toBe(jazzNight.startsAt);
    expect(stored.pricePaise).toBe(149900);
  });
});

describe('POST /api/events with a code that is already taken', () => {
  it('rejects it with 409 EVENT_CODE_TAKEN, even when only the letter case differs', async () => {
    await makeEvent({ code: 'JAZZ-PUNE-01' });

    const res = await request(app)
      .post('/api/events')
      .set(authHeader(adminToken))
      .send({ ...jazzNight, code: 'jazz-pune-01', name: 'A different event' });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'EVENT_CODE_TAKEN', message: expect.any(String) });
    expect(await prisma.event.count()).toBe(1);
  });
});
