import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { authHeader, makeAdmin, makeBooking, makeEvent, makeUser } from './helpers/factories.js';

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

describe('POST /api/events with invalid input', () => {
  const { name: _omitName, ...withoutName } = jazzNight;

  it.each([
    ['a missing name', withoutName, 'name'],
    ['a blank venue', { ...jazzNight, venue: '  ' }, 'venue'],
    ['an unknown category', { ...jazzNight, category: 'OPERA' }, 'category'],
    ['a code with spaces or symbols', { ...jazzNight, code: 'JAZZ PUNE!' }, 'code'],
    ['a start time that is not a date', { ...jazzNight, startsAt: 'next friday' }, 'startsAt'],
    ['a start time with no time zone', { ...jazzNight, startsAt: '2030-02-14T19:30:00' }, 'startsAt'],
    ['a start time in the past', { ...jazzNight, startsAt: '2029-12-31T10:00:00.000Z' }, 'startsAt'],
    ['a negative price', { ...jazzNight, pricePaise: -1 }, 'pricePaise'],
    ['a fractional price', { ...jazzNight, pricePaise: 1499.5 }, 'pricePaise'],
    ['a price sent as a string', { ...jazzNight, pricePaise: '149900' }, 'pricePaise'],
    ['negative seats', { ...jazzNight, seatsAvailable: -1 }, 'seatsAvailable'],
    ['fractional seats', { ...jazzNight, seatsAvailable: 2.5 }, 'seatsAvailable'],
  ])('rejects %s with 400 VALIDATION_FAILED naming the field', async (_case, body, field) => {
    const res = await request(app).post('/api/events').set(authHeader(adminToken)).send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.fields).toHaveProperty(field);
    expect(await prisma.event.count()).toBe(0);
  });
});

describe('GET /api/events access', () => {
  it('rejects a request without a token with 401 UNAUTHENTICATED', async () => {
    const res = await request(app).get('/api/events');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('serves any logged-in user, not only admins', async () => {
    const { token } = await makeUser();

    const res = await request(app).get('/api/events').set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body.events).toEqual(expect.any(Array));
  });
});

describe('GET /api/events', () => {
  it('lists only upcoming events, soonest first', async () => {
    const { token } = await makeUser();
    await makeEvent({ code: 'LATER', startsAt: new Date('2030-03-01T10:00:00.000Z') });
    await makeEvent({ code: 'PAST', startsAt: new Date('2029-12-31T10:00:00.000Z') });
    await makeEvent({ code: 'SOON', startsAt: new Date('2030-01-01T10:01:00.000Z') });
    await makeEvent({ code: 'STARTING-NOW', startsAt: NOW });

    const res = await request(app).get('/api/events').set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { code: string }) => e.code)).toEqual(['SOON', 'LATER']);
  });
});

describe('PUT /api/events/:id', () => {
  it('lets an admin replace the event details, keeping its own code', async () => {
    const event = await makeEvent({ code: 'JAZZ-PUNE-01' });
    const changes = {
      ...jazzNight,
      name: 'Jazz by the Lake (moved indoors)',
      venue: 'Ganesh Kala Krida Hall, Pune',
      pricePaise: 99900,
      seatsAvailable: 250,
    };

    const res = await request(app).put(`/api/events/${event.id}`).set(authHeader(adminToken)).send(changes);

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ ...changes, id: event.id });
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.venue).toBe('Ganesh Kala Krida Hall, Pune');
    expect(stored.seatsAvailable).toBe(250);
  });

  it('answers 404 EVENT_NOT_FOUND for an id that does not exist', async () => {
    const res = await request(app)
      .put('/api/events/00000000-0000-0000-0000-000000000000')
      .set(authHeader(adminToken))
      .send(jazzNight);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('validates the new details the same way as create', async () => {
    const event = await makeEvent();

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set(authHeader(adminToken))
      .send({ ...jazzNight, seatsAvailable: -5 });

    expect(res.status).toBe(400);
    expect(res.body.error.details.fields).toHaveProperty('seatsAvailable');
  });
});

describe('PUT /api/events/:id with a code another event already uses', () => {
  it("rejects it with 409 EVENT_CODE_TAKEN and leaves the event unchanged", async () => {
    await makeEvent({ code: 'JAZZ-PUNE-01' });
    const other = await makeEvent({ code: 'COMEDY-NIGHT', name: 'Comedy Night' });

    const res = await request(app)
      .put(`/api/events/${other.id}`)
      .set(authHeader(adminToken))
      .send({ ...jazzNight, code: 'Jazz-Pune-01' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_CODE_TAKEN');
    const unchanged = await prisma.event.findUniqueOrThrow({ where: { id: other.id } });
    expect(unchanged).toMatchObject({ code: 'COMEDY-NIGHT', name: 'Comedy Night' });
  });
});

describe('DELETE /api/events/:id', () => {
  it('lets an admin delete an event with no bookings', async () => {
    const event = await makeEvent();

    const res = await request(app).delete(`/api/events/${event.id}`).set(authHeader(adminToken));

    expect(res.status).toBe(204);
    expect(await prisma.event.findUnique({ where: { id: event.id } })).toBeNull();
  });

  it('answers 404 EVENT_NOT_FOUND for an id that does not exist', async () => {
    const res = await request(app)
      .delete('/api/events/00000000-0000-0000-0000-000000000000')
      .set(authHeader(adminToken));

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
  });
});

describe('admin-only event routes', () => {
  /** Each write route, aimed at an existing event where it needs one. */
  const writes = [
    ['POST /api/events', (id: string) => request(app).post('/api/events').send({ ...jazzNight, code: `NEW-${id.slice(0, 8)}` })],
    ['PUT /api/events/:id', (id: string) => request(app).put(`/api/events/${id}`).send({ ...jazzNight, name: 'Hijacked' })],
    ['DELETE /api/events/:id', (id: string) => request(app).delete(`/api/events/${id}`)],
  ] as const;

  it.each(writes)('%s rejects a USER with 403 FORBIDDEN and changes nothing', async (_route, send) => {
    const { token } = await makeUser();
    const event = await makeEvent({ code: 'UNTOUCHED' });

    const res = await send(event.id).set(authHeader(token));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(await prisma.event.findMany()).toEqual([event]);
  });

  it.each(writes)('%s rejects a request with no token with 401 and changes nothing', async (_route, send) => {
    const event = await makeEvent({ code: 'UNTOUCHED' });

    const res = await send(event.id);

    expect(res.status).toBe(401);
    expect(await prisma.event.findMany()).toEqual([event]);
  });
});

describe('DELETE /api/events/:id when people have booked it', () => {
  it('refuses with 409 EVENT_HAS_BOOKINGS while any booking is confirmed', async () => {
    const event = await makeEvent();
    const { user } = await makeUser();
    await makeBooking(user, event, { status: 'CONFIRMED' });

    const res = await request(app).delete(`/api/events/${event.id}`).set(authHeader(adminToken));

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_HAS_BOOKINGS');
    expect(await prisma.event.findUnique({ where: { id: event.id } })).not.toBeNull();
    expect(await prisma.booking.count()).toBe(1);
  });

  it('deletes the event, and its cancelled bookings, when no booking is confirmed', async () => {
    const event = await makeEvent();
    const { user } = await makeUser();
    await makeBooking(user, event, { status: 'CANCELLED' });

    const res = await request(app).delete(`/api/events/${event.id}`).set(authHeader(adminToken));

    expect(res.status).toBe(204);
    expect(await prisma.event.findUnique({ where: { id: event.id } })).toBeNull();
    expect(await prisma.booking.count()).toBe(0);
  });
});
