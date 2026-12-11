import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { authHeader, makeAdmin, makeEvent, makeUser } from './helpers/factories.js';

const NOW = new Date('2030-01-01T10:00:00.000Z');
const app = createApp({ now: () => NOW });

let adminToken: string;

beforeEach(async () => {
  adminToken = (await makeAdmin()).token;
});

async function seatsLeft(eventId: string) {
  return (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).seatsAvailable;
}

describe('POST /api/events/:id/add-seats', () => {
  it('lets an admin add seats, increasing seatsAvailable by exactly that amount', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(authHeader(adminToken))
      .send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ id: event.id, seatsAvailable: 60 });
    expect(await seatsLeft(event.id)).toBe(60);
  });

  it('answers 404 EVENT_NOT_FOUND for an event that does not exist', async () => {
    const res = await request(app)
      .post('/api/events/00000000-0000-0000-0000-000000000000/add-seats')
      .set(authHeader(adminToken))
      .send({ seats: 5 });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
  });
});

describe('POST /api/events/:id/add-seats with an invalid seat count', () => {
  it.each([
    ['zero', { seats: 0 }],
    ['a negative number', { seats: -1 }],
    ['a fraction', { seats: 1.5 }],
    ['a string', { seats: '50' }],
    ['a missing value', {}],
  ])('rejects %s with 400 VALIDATION_FAILED and leaves the seats unchanged', async (_case, body) => {
    const event = await makeEvent({ seatsAvailable: 10 });

    const res = await request(app).post(`/api/events/${event.id}/add-seats`).set(authHeader(adminToken)).send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.fields).toHaveProperty('seats');
    expect(await seatsLeft(event.id)).toBe(10);
  });
});

describe('POST /api/events/:id/add-seats access', () => {
  it('rejects a USER with 403 FORBIDDEN and leaves the seats unchanged', async () => {
    const { token } = await makeUser();
    const event = await makeEvent({ seatsAvailable: 10 });

    const res = await request(app).post(`/api/events/${event.id}/add-seats`).set(authHeader(token)).send({ seats: 50 });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('rejects a request without a token with 401 and leaves the seats unchanged', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });

    const res = await request(app).post(`/api/events/${event.id}/add-seats`).send({ seats: 50 });

    expect(res.status).toBe(401);
    expect(await seatsLeft(event.id)).toBe(10);
  });
});
