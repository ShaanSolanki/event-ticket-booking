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

describe('GET /api/events/search: upcoming only', () => {
  it('never returns an event that has already started, even when it matches', async () => {
    await makeEvent({ code: 'JAZZ-PAST', name: 'Jazz Classics', startsAt: new Date('2029-12-20T14:00:00Z') });
    await makeEvent({ code: 'JAZZ-NOW', name: 'Jazz Live', startsAt: NOW });
    await makeEvent({ code: 'JAZZ-NEXT', name: 'Jazz Next Week', startsAt: new Date('2030-01-08T14:00:00Z') });

    expect(await searchCodes({ name: 'jazz' })).toEqual(['JAZZ-NEXT']);
  });

  it('returns every upcoming event when no filter is given', async () => {
    await makeEvent({ code: 'PAST', startsAt: new Date('2029-12-20T14:00:00Z') });
    await makeEvent({ code: 'B-LATER', startsAt: new Date('2030-05-01T14:00:00Z') });
    await makeEvent({ code: 'A-SOONER', startsAt: new Date('2030-02-01T14:00:00Z') });

    expect(await searchCodes({})).toEqual(['A-SOONER', 'B-LATER']);
  });
});

describe('GET /api/events/search: venue', () => {
  it('matches part of the venue, ignoring letter case', async () => {
    await makeEvent({ code: 'PUNE-1', venue: 'Lakeside Amphitheatre, Pune' });
    await makeEvent({ code: 'MUMBAI-1', venue: 'NSCI Dome, Mumbai' });
    await makeEvent({ code: 'PUNE-2', venue: 'PUNE Cricket Ground', startsAt: new Date('2030-07-01T10:00:00Z') });

    expect(await searchCodes({ venue: 'pune' })).toEqual(['PUNE-1', 'PUNE-2']);
  });
});

describe('GET /api/events/search: category', () => {
  it('returns only events in the given category', async () => {
    await makeEvent({ code: 'IPL', category: 'SPORTS' });
    await makeEvent({ code: 'HAMLET', category: 'THEATRE' });
    await makeEvent({ code: 'ISL', category: 'SPORTS', startsAt: new Date('2030-08-01T10:00:00Z') });

    expect(await searchCodes({ category: 'SPORTS' })).toEqual(['IPL', 'ISL']);
  });
});

describe('GET /api/events/search: date range', () => {
  beforeEach(async () => {
    await makeEvent({ code: 'JAN', startsAt: new Date('2030-01-20T14:00:00.000Z') });
    await makeEvent({ code: 'FEB-START', startsAt: new Date('2030-02-01T00:00:00.000Z') });
    await makeEvent({ code: 'FEB-MID', startsAt: new Date('2030-02-15T14:00:00.000Z') });
    await makeEvent({ code: 'MAR', startsAt: new Date('2030-03-01T14:00:00.000Z') });
  });

  it('returns events starting between from and to, both ends included', async () => {
    const codes = await searchCodes({ from: '2030-02-01T00:00:00.000Z', to: '2030-02-15T14:00:00.000Z' });

    expect(codes).toEqual(['FEB-START', 'FEB-MID']);
  });

  it('accepts only one end of the range', async () => {
    expect(await searchCodes({ from: '2030-02-10T00:00:00+05:30' })).toEqual(['FEB-MID', 'MAR']);
    expect(await searchCodes({ to: '2030-01-31T23:59:59Z' })).toEqual(['JAN']);
  });
});

describe('GET /api/events/search: price range', () => {
  beforeEach(async () => {
    await makeEvent({ code: 'FREE', pricePaise: 0, startsAt: new Date('2030-02-01T10:00:00Z') });
    await makeEvent({ code: 'RS-499', pricePaise: 49900, startsAt: new Date('2030-02-02T10:00:00Z') });
    await makeEvent({ code: 'RS-1499', pricePaise: 149900, startsAt: new Date('2030-02-03T10:00:00Z') });
    await makeEvent({ code: 'RS-4999', pricePaise: 499900, startsAt: new Date('2030-02-04T10:00:00Z') });
  });

  it('returns events priced between minPrice and maxPrice (paise), both ends included', async () => {
    expect(await searchCodes({ minPrice: '49900', maxPrice: '149900' })).toEqual(['RS-499', 'RS-1499']);
  });

  it('accepts only one end of the range', async () => {
    expect(await searchCodes({ maxPrice: '0' })).toEqual(['FREE']);
    expect(await searchCodes({ minPrice: '150000' })).toEqual(['RS-4999']);
  });
});

describe('GET /api/events/search: combined filters', () => {
  beforeEach(async () => {
    await makeEvent({ code: 'PUNE-JAZZ-FEB', name: 'Jazz Night', venue: 'Pune Club', category: 'CONCERT', pricePaise: 99900, startsAt: new Date('2030-02-10T14:00:00Z') });
    await makeEvent({ code: 'PUNE-JAZZ-PRICEY', name: 'Jazz Gala', venue: 'Pune Club', category: 'CONCERT', pricePaise: 999900, startsAt: new Date('2030-02-11T14:00:00Z') });
    await makeEvent({ code: 'MUMBAI-JAZZ-FEB', name: 'Jazz Night', venue: 'Mumbai Hall', category: 'CONCERT', pricePaise: 99900, startsAt: new Date('2030-02-12T14:00:00Z') });
    await makeEvent({ code: 'PUNE-JAZZ-TALK', name: 'Jazz History Talk', venue: 'Pune Club', category: 'CONFERENCE', pricePaise: 0, startsAt: new Date('2030-02-13T14:00:00Z') });
    await makeEvent({ code: 'PUNE-JAZZ-APR', name: 'Jazz Night', venue: 'Pune Club', category: 'CONCERT', pricePaise: 99900, startsAt: new Date('2030-04-10T14:00:00Z') });
  });

  it('requires every given filter to match', async () => {
    const codes = await searchCodes({
      name: 'jazz',
      venue: 'pune',
      category: 'CONCERT',
      from: '2030-02-01T00:00:00Z',
      to: '2030-02-28T23:59:59Z',
      maxPrice: '200000',
    });

    expect(codes).toEqual(['PUNE-JAZZ-FEB']);
  });

  it('returns 200 with an empty list when nothing matches', async () => {
    const res = await request(app)
      .get('/api/events/search')
      .query({ name: 'opera', venue: 'pune' })
      .set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ events: [] });
  });
});

describe('GET /api/events/search with invalid filters', () => {
  it.each([
    ['an unknown category', { category: 'OPERA' }, 'category'],
    ['a from that is not a date-time', { from: 'tomorrow' }, 'from'],
    ['a to without a time zone', { to: '2030-02-01T10:00:00' }, 'to'],
    ['a price that is not whole paise', { minPrice: '99.50' }, 'minPrice'],
    ['a negative price', { maxPrice: '-1' }, 'maxPrice'],
    ['a from after the to', { from: '2030-03-01T00:00:00Z', to: '2030-02-01T00:00:00Z' }, 'to'],
    ['a minPrice above the maxPrice', { minPrice: '5000', maxPrice: '100' }, 'maxPrice'],
  ])('rejects %s with 400 VALIDATION_FAILED naming the field', async (_case, query, field) => {
    const res = await request(app).get('/api/events/search').query(query).set(authHeader(token));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.fields).toHaveProperty(field);
  });
});
