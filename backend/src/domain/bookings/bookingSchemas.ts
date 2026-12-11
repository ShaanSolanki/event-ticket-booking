import { z } from 'zod';
import { MAX_SEATS } from '../events/eventSchemas.js';
import { countOfAtLeastOne } from '../schemaFields.js';

/**
 * Body of POST /api/events/:id/book. Tickets must be a whole JSON number of at
 * least 1; a string such as "2" is rejected rather than converted. Whether
 * enough seats are left is checked against the database, not here.
 */
export const bookTicketsSchema = z.object({
  tickets: countOfAtLeastOne('Tickets', MAX_SEATS, `Tickets must be at most ${MAX_SEATS.toLocaleString('en-IN')}.`),
});
