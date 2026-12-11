import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { authHeader, makeAdmin, makeBooking, makeEvent, makeUser } from './helpers/factories.js';
import { appAtNow as app } from './helpers/clock.js';

/**
 * Capacity is the event's size: seats still for sale plus tickets held by
 * confirmed bookings. The UI's seat meter ("128 / 400 left") needs it.
 * It is derived, not stored, so it can never drift from the bookings.
 */
describe('event capacity', () => {
  it('in the list, is seats left plus tickets in confirmed bookings; cancelled bookings do not count', async () => {
    const { user, token } = await makeUser();
    const event = await makeEvent({ seatsAvailable: 95 });
    await makeBooking(user, event, { tickets: 3 });
    await makeBooking(user, event, { tickets: 2 });
    await makeBooking(user, event, { tickets: 4, status: 'CANCELLED' });
    const untouched = await makeEvent({ seatsAvailable: 40, startsAt: new Date('2030-07-01T14:00:00Z') });

    const res = await request(app).get('/api/events').set(authHeader(token));

    expect(res.status).toBe(200);
    const byId = new Map(res.body.events.map((e: { id: string; capacity: number }) => [e.id, e.capacity]));
    expect(byId.get(event.id)).toBe(100);
    expect(byId.get(untouched.id)).toBe(40);
  });

  it('in search results, is included the same way', async () => {
    const { user, token } = await makeUser();
    const event = await makeEvent({ name: 'Capacity Check', seatsAvailable: 0 });
    await makeBooking(user, event, { tickets: 50 });

    const res = await request(app).get('/api/events/search?name=capacity').set(authHeader(token));

    expect(res.body.events).toHaveLength(1);
    expect(res.body.events[0]).toMatchObject({ seatsAvailable: 0, capacity: 50 });
  });

  it('after a booking, stays the same while seats left go down', async () => {
    const { token } = await makeUser();
    const event = await makeEvent({ seatsAvailable: 10 });
    await request(app).post(`/api/events/${event.id}/book`).set(authHeader(token)).send({ tickets: 4 }).expect(201);

    const res = await request(app).get('/api/events').set(authHeader(token));

    expect(res.body.events[0]).toMatchObject({ seatsAvailable: 6, capacity: 10 });
  });

  it('is returned by create, update and add-seats', async () => {
    const { token } = await makeAdmin();
    const body = {
      code: 'CAP-1',
      name: 'Capacity Show',
      venue: 'Hall',
      category: 'OTHER',
      startsAt: '2030-05-01T18:00:00+05:30',
      pricePaise: 1000,
      seatsAvailable: 20,
    };

    const created = await request(app).post('/api/events').set(authHeader(token)).send(body);
    expect(created.body.event.capacity).toBe(20);

    const updated = await request(app)
      .put(`/api/events/${created.body.event.id}`)
      .set(authHeader(token))
      .send({ ...body, seatsAvailable: 30 });
    expect(updated.body.event.capacity).toBe(30);

    const added = await request(app)
      .post(`/api/events/${created.body.event.id}/add-seats`)
      .set(authHeader(token))
      .send({ seats: 5 });
    expect(added.body.event.capacity).toBe(35);
  });
});
