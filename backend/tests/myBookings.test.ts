import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { authHeader, makeBooking, makeEvent, makeUser } from './helpers/factories.js';

const NOW = new Date('2030-01-01T10:00:00.000Z');
const app = createApp({ now: () => NOW });

describe('GET /api/bookings/me', () => {
  it('rejects a request without a token with 401 UNAUTHENTICATED', async () => {
    const res = await request(app).get('/api/bookings/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it("returns only the caller's bookings, newest first, with event details and whether each can be cancelled", async () => {
    const me = await makeUser();
    const someoneElse = await makeUser();
    const concert = await makeEvent({ code: 'CONCERT-1', name: 'Arijit Live', pricePaise: 250000 });
    const pastShow = await makeEvent({ code: 'PAST-1', startsAt: new Date('2029-12-20T14:00:00Z') });

    const upcoming = await makeBooking(me.user, concert, { tickets: 2, bookedAt: new Date('2029-12-10T10:00:00Z') });
    const cancelled = await makeBooking(me.user, concert, {
      tickets: 1,
      status: 'CANCELLED',
      bookedAt: new Date('2029-12-05T10:00:00Z'),
    });
    const attended = await makeBooking(me.user, pastShow, { tickets: 4, bookedAt: new Date('2029-11-01T10:00:00Z') });
    await makeBooking(someoneElse.user, concert, { tickets: 3 });

    // A later price change must not rewrite what was paid.
    await prisma.event.update({ where: { id: concert.id }, data: { pricePaise: 999900 } });

    const res = await request(app).get('/api/bookings/me').set(authHeader(me.token));

    expect(res.status).toBe(200);
    expect(res.body.bookings.map((b: { id: string }) => b.id)).toEqual([upcoming.id, cancelled.id, attended.id]);
    expect(res.body.bookings[0]).toEqual({
      id: upcoming.id,
      userId: me.user.id,
      eventId: concert.id,
      tickets: 2,
      unitPricePaise: 250000,
      totalPaise: 500000,
      status: 'CONFIRMED',
      bookedAt: '2029-12-10T10:00:00.000Z',
      cancelledAt: null,
      canCancel: true,
      event: {
        id: concert.id,
        code: 'CONCERT-1',
        name: 'Arijit Live',
        venue: concert.venue,
        category: 'CONCERT',
        startsAt: concert.startsAt.toISOString(),
      },
    });
    expect(res.body.bookings.map((b: { canCancel: boolean }) => b.canCancel)).toEqual([true, false, false]);
  });

  it('returns an empty list for a user with no bookings', async () => {
    const { token } = await makeUser();

    const res = await request(app).get('/api/bookings/me').set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ bookings: [] });
  });
});
