import type { EventItem } from '../api/types';

/** Why an event cannot be booked right now, worded for the disabled Book button. */
export type NotBookableReason = 'Sold out' | 'Started';

/**
 * The same two rules the API enforces when booking: the event must not have
 * started (starting exactly now counts as started) and must have a seat
 * left. The API stays the authority; this only stops a doomed request.
 */
export function whyNotBookable(event: Pick<EventItem, 'startsAt' | 'seatsAvailable'>, now: Date): NotBookableReason | undefined {
  if (new Date(event.startsAt) <= now) return 'Started';
  if (event.seatsAvailable <= 0) return 'Sold out';
  return undefined;
}
