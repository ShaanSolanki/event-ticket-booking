import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { authHeader, makeAdmin, makeBooking, makeEvent, makeUser } from './helpers/factories.js';

const NOW = new Date('2030-01-01T10:00:00.000Z');
const app = createApp({ now: () => NOW });

/**
 * An event with 8 seats left after `owner` booked 2 of its 10 seats.
 * (makeBooking does not touch seats, so the event starts at 8 to match.)
 */
async function bookedEvent(overrides: { startsAt?: Date } = {}) {
  const owner = await makeUser();
  const event = await makeEvent({ seatsAvailable: 8, ...overrides });
  const booking = await makeBooking(owner.user, event, { tickets: 2 });
  return { owner, event, booking };
}

async function seatsLeft(eventId: string) {
  return (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).seatsAvailable;
}

async function statusOf(bookingId: string) {
  return (await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })).status;
}

function cancel(bookingId: string, token?: string) {
  const req = request(app).post(`/api/bookings/${bookingId}/cancel`);
  return token ? req.set(authHeader(token)) : req;
}

describe('POST /api/bookings/:id/cancel', () => {
  it('lets the owner cancel: the booking is marked cancelled and its tickets go back on sale', async () => {
    const { owner, event, booking } = await bookedEvent();

    const res = await cancel(booking.id, owner.token);

    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({
      id: booking.id,
      status: 'CANCELLED',
      cancelledAt: NOW.toISOString(),
      tickets: 2,
    });
    expect(await statusOf(booking.id)).toBe('CANCELLED');
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('rejects a request without a token with 401 and changes nothing', async () => {
    const { event, booking } = await bookedEvent();

    const res = await cancel(booking.id);

    expect(res.status).toBe(401);
    expect(await statusOf(booking.id)).toBe('CONFIRMED');
    expect(await seatsLeft(event.id)).toBe(8);
  });

  it('answers 404 BOOKING_NOT_FOUND for a booking that does not exist', async () => {
    const { token } = await makeUser();

    const res = await cancel('00000000-0000-0000-0000-000000000000', token);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('BOOKING_NOT_FOUND');
  });
});

describe('POST /api/bookings/:id/cancel by someone other than the owner', () => {
  it.each([
    ['another user', makeUser],
    ['an admin', makeAdmin],
  ])('rejects %s with 403 FORBIDDEN and changes nothing', async (_who, makeCaller) => {
    const { event, booking } = await bookedEvent();
    const caller = await makeCaller();

    const res = await cancel(booking.id, caller.token);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(await statusOf(booking.id)).toBe('CONFIRMED');
    expect(await seatsLeft(event.id)).toBe(8);
  });
});

describe('POST /api/bookings/:id/cancel once the event has started', () => {
  it.each([
    ['already under way', new Date('2029-12-31T20:00:00.000Z')],
    ['starting exactly now', NOW],
  ])('rejects a booking for an event that is %s with 409 EVENT_STARTED and changes nothing', async (_case, startsAt) => {
    const { owner, event, booking } = await bookedEvent({ startsAt });

    const res = await cancel(booking.id, owner.token);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_STARTED');
    expect(await statusOf(booking.id)).toBe('CONFIRMED');
    expect(await seatsLeft(event.id)).toBe(8);
  });
});

describe('POST /api/bookings/:id/cancel on a booking that is already cancelled', () => {
  it('rejects a second cancel with 409 BOOKING_ALREADY_CANCELLED and returns the seats only once', async () => {
    const { owner, event, booking } = await bookedEvent();
    await cancel(booking.id, owner.token).expect(200);

    const res = await cancel(booking.id, owner.token);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('lets exactly one of two simultaneous cancels succeed, so the seats come back once', async () => {
    const { owner, event, booking } = await bookedEvent();

    const responses = await Promise.all([cancel(booking.id, owner.token), cancel(booking.id, owner.token)]);

    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await seatsLeft(event.id)).toBe(10);
  });
});
