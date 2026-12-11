import { isForeignKeyViolation, isRecordNotFound, isUniqueViolation } from '../../db/errors.js';
import { ConflictError, invalidField } from '../errors.js';
import { eventNotFound } from './eventErrors.js';
import { eventRepo } from './eventRepo.js';
import type { EventInput, EventSearchFilters } from './eventTypes.js';

/** What the event service needs from the outside world. `now` is injected so time rules are testable. */
export interface EventServiceDeps {
  now: () => Date;
}

export type EventService = ReturnType<typeof createEventService>;

/** Event codes are compared case-insensitively, so they are stored trimmed and upper-cased. */
export function normaliseCode(code: string): string {
  return code.trim().toUpperCase();
}

/**
 * Runs a write and turns a unique-index violation on the code into 409.
 * The database index is the source of truth: a "check, then insert" would let
 * two simultaneous requests both pass the check.
 */
async function withUniqueCode<T>(code: string, write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError('EVENT_CODE_TAKEN', `Another event already uses the code ${code}.`, { code });
    }
    throw error;
  }
}

/** Runs a write on one event and turns "no such row" (Prisma P2025) into 404 EVENT_NOT_FOUND. */
async function withExistingEvent<T>(id: string, write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (isRecordNotFound(error)) throw eventNotFound(id);
    throw error;
  }
}

function eventHasBookings(id: string): ConflictError {
  return new ConflictError(
    'EVENT_HAS_BOOKINGS',
    'This event has confirmed bookings, so it cannot be deleted. Those bookings must be cancelled first.',
    { id },
  );
}

/**
 * Adds capacity to each event: seats still for sale plus tickets held by
 * confirmed bookings. It is derived rather than stored because PUT may set
 * seatsAvailable directly, and a stored total would then drift from the
 * bookings. One grouped query covers the whole list.
 */
async function withCapacity<E extends { id: string; seatsAvailable: number }>(events: E[]) {
  const held = await eventRepo.confirmedTicketsByEvent(events.map((e) => e.id));
  return events.map((e) => ({ ...e, capacity: e.seatsAvailable + (held.get(e.id) ?? 0) }));
}

async function oneWithCapacity<E extends { id: string; seatsAvailable: number }>(event: E) {
  const [withIt] = await withCapacity([event]);
  return withIt!;
}

export function createEventService({ now }: EventServiceDeps) {
  /** Events are created and rescheduled for the future only; booking a past event is impossible anyway. */
  function assertStartsInFuture(startsAt: Date): void {
    if (startsAt <= now()) {
      throw invalidField('startsAt', 'Start time must be in the future.');
    }
  }

  return {
    /**
     * Adds a new event (admin only; the route enforces that). Rules: the code
     * is unique ignoring letter case, and the event must start in the future.
     */
    async create(input: EventInput) {
      assertStartsInFuture(input.startsAt);
      const event = { ...input, code: normaliseCode(input.code) };
      return oneWithCapacity(await withUniqueCode(event.code, () => eventRepo.create(event)));
    },

    /**
     * Replaces an event's details (admin only). Same rules as create: a unique
     * code (keeping its own code is fine) and a start time in the future.
     */
    async update(id: string, input: EventInput) {
      assertStartsInFuture(input.startsAt);
      const event = { ...input, code: normaliseCode(input.code) };
      return oneWithCapacity(
        await withExistingEvent(id, () => withUniqueCode(event.code, () => eventRepo.update(id, event))),
      );
    },

    /** Adds seats to an event (admin only). The schema guarantees at least 1, so this can never remove seats. */
    async addSeats(id: string, seats: number) {
      return oneWithCapacity(await withExistingEvent(id, () => eventRepo.addSeats(id, seats)));
    },

    /**
     * Removes an event (admin only). Our rule where the brief is silent: an
     * event with confirmed bookings cannot be deleted, because people hold
     * tickets for it. Its cancelled bookings are deleted along with it.
     */
    async remove(id: string): Promise<void> {
      if ((await eventRepo.countConfirmedBookings(id)) > 0) throw eventHasBookings(id);
      try {
        await eventRepo.deleteWithCancelledBookings(id);
      } catch (error) {
        if (isRecordNotFound(error)) throw eventNotFound(id);
        // A booking was confirmed between the count above and the delete.
        if (isForeignKeyViolation(error)) throw eventHasBookings(id);
        throw error;
      }
    },

    /**
     * Upcoming events only, soonest first. An event starting exactly now has
     * started, so it is left out (it can no longer be booked either).
     */
    async listUpcoming() {
      return withCapacity(await eventRepo.findStartingAfter(now()));
    },

    /** Upcoming events matching the filters. Like the list, search never shows events that have started. */
    async search(filters: EventSearchFilters) {
      return withCapacity(await eventRepo.findStartingAfter(now(), filters));
    },
  };
}
