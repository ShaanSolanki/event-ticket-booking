import type { EventItem, MyBooking } from '../api/types';

/** The moment component tests treat as "now": 1 Feb 2026, 10:00 in India. */
export const NOW = new Date('2026-02-01T04:30:00.000Z');

let n = 0;

/** An upcoming event with plenty of seats; override what a test cares about. */
export function anEvent(overrides: Partial<EventItem> = {}): EventItem {
  n += 1;
  return {
    id: `event-${n}`,
    code: `EVT-${n}`,
    name: `Event ${n}`,
    venue: 'Shanmukhananda Hall, Mumbai',
    category: 'CONCERT',
    startsAt: '2026-02-14T14:00:00.000Z',
    pricePaise: 149900,
    seatsAvailable: 128,
    capacity: 400,
    ...overrides,
  };
}

/** A confirmed booking of 2 tickets for an upcoming event that can still be cancelled. */
export function aBooking(overrides: Partial<MyBooking> = {}): MyBooking {
  n += 1;
  const event = overrides.event ?? {
    id: `event-${n}`,
    code: `EVT-${n}`,
    name: `Event ${n}`,
    venue: 'Prithvi Theatre, Mumbai',
    category: 'THEATRE' as const,
    startsAt: '2026-02-20T14:30:00.000Z',
  };
  return {
    id: `booking-${n}`,
    userId: 'user-asha',
    eventId: event.id,
    tickets: 2,
    unitPricePaise: 80000,
    totalPaise: 160000,
    status: 'CONFIRMED',
    bookedAt: '2026-01-20T06:00:00.000Z',
    cancelledAt: null,
    canCancel: true,
    ...overrides,
    event,
  };
}
