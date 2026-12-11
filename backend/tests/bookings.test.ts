import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { authHeader, makeEvent, makeUser } from './helpers/factories.js';

/** Every test runs at this fixed moment, so "past" and "upcoming" never depend on the real clock. */
const NOW = new Date('2030-01-01T10:00:00.000Z');
const app = createApp({ now: () => NOW });

/** Reads an event's current seat count straight from the database. */
async function seatsLeft(eventId: string) {
  return (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).seatsAvailable;
}

function book(eventId: string, token: string, body: unknown) {
  return request(app).post(`/api/events/${eventId}/book`).set(authHeader(token)).send(body as object);
}

describe('POST /api/events/:id/book', () => {
  it('books tickets: seats go down and the booking stores the price snapshot and total', async () => {
    const { user, token } = await makeUser();
    const event = await makeEvent({ pricePaise: 149900, seatsAvailable: 10 });

    const res = await book(event.id, token, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toEqual({
      id: expect.any(String),
      userId: user.id,
      eventId: event.id,
      tickets: 3,
      unitPricePaise: 149900,
      totalPaise: 449700,
      status: 'CONFIRMED',
      bookedAt: NOW.toISOString(),
      cancelledAt: null,
    });
    expect(await seatsLeft(event.id)).toBe(7);
    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: res.body.booking.id } });
    expect(stored).toMatchObject({ tickets: 3, unitPricePaise: 149900, totalPaise: 449700n, status: 'CONFIRMED' });
  });

  it('rejects a request without a token with 401 and leaves the seats alone', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });

    const res = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });

    expect(res.status).toBe(401);
    expect(await seatsLeft(event.id)).toBe(10);
  });
});

describe('POST /api/events/:id/book with an invalid ticket count', () => {
  it.each([
    ['zero', { tickets: 0 }],
    ['a negative number', { tickets: -1 }],
    ['a fraction', { tickets: 1.5 }],
    ['a string', { tickets: '2' }],
    ['null', { tickets: null }],
    ['a missing value', {}],
  ])('rejects %s with 400 VALIDATION_FAILED and leaves the seats unchanged', async (_case, body) => {
    const { token } = await makeUser();
    const event = await makeEvent({ seatsAvailable: 10 });

    const res = await book(event.id, token, body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.fields).toHaveProperty('tickets');
    expect(await seatsLeft(event.id)).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });
});

describe('POST /api/events/:id/book when there are not enough seats', () => {
  it('rejects more tickets than seats left with 409 NOT_ENOUGH_SEATS and leaves the seats unchanged', async () => {
    const { token } = await makeUser();
    const event = await makeEvent({ seatsAvailable: 3 });

    const res = await book(event.id, token, { tickets: 4 });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'NOT_ENOUGH_SEATS', details: { seatsAvailable: 3 } });
    expect(await seatsLeft(event.id)).toBe(3);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects any booking on a sold-out event with 409 NOT_ENOUGH_SEATS', async () => {
    const { token } = await makeUser();
    const event = await makeEvent({ seatsAvailable: 0 });

    const res = await book(event.id, token, { tickets: 1 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_ENOUGH_SEATS');
    expect(await seatsLeft(event.id)).toBe(0);
  });

  it('allows booking exactly the seats that are left', async () => {
    const { token } = await makeUser();
    const event = await makeEvent({ seatsAvailable: 3 });

    const res = await book(event.id, token, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(await seatsLeft(event.id)).toBe(0);
  });
});

describe('POST /api/events/:id/book for an event that cannot be booked', () => {
  it.each([
    ['already under way', new Date('2029-12-31T20:00:00.000Z')],
    ['starting exactly now', NOW],
  ])('rejects an event that is %s with 409 EVENT_STARTED and leaves the seats unchanged', async (_case, startsAt) => {
    const { token } = await makeUser();
    const event = await makeEvent({ startsAt, seatsAvailable: 10 });

    const res = await book(event.id, token, { tickets: 1 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_STARTED');
    expect(await seatsLeft(event.id)).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('answers 404 EVENT_NOT_FOUND for an event that does not exist', async () => {
    const { token } = await makeUser();

    const res = await book('00000000-0000-0000-0000-000000000000', token, { tickets: 1 });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
  });
});

describe('POST /api/events/:id/book under concurrency', () => {
  it('never oversells: 10 simultaneous requests for the last 5 seats give exactly 5 bookings', async () => {
    const event = await makeEvent({ seatsAvailable: 5 });
    const buyers = await Promise.all(Array.from({ length: 10 }, () => makeUser()));

    const responses = await Promise.all(buyers.map(({ token }) => book(event.id, token, { tickets: 1 })));

    const statuses = responses.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 201, 201, 201, 201, 409, 409, 409, 409, 409]);
    expect(await seatsLeft(event.id)).toBe(0);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(5);
  });
});
