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
