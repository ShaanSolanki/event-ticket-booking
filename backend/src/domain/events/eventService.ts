import { eventRepo } from './eventRepo.js';
import type { EventInput } from './eventTypes.js';

/** What the event service needs from the outside world. `now` is injected so time rules are testable. */
export interface EventServiceDeps {
  now: () => Date;
}

export type EventService = ReturnType<typeof createEventService>;

export function createEventService(_deps: EventServiceDeps) {
  return {
    /** Adds a new event (admin only; the route enforces that). */
    create(input: EventInput) {
      return eventRepo.create(input);
    },
  };
}
