import { NotFoundError } from '../errors.js';

/** 404 for an event id that does not exist; shared by event management and booking. */
export function eventNotFound(id: string): NotFoundError {
  return new NotFoundError('EVENT_NOT_FOUND', 'This event does not exist.', { id });
}
