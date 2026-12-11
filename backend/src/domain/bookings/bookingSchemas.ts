import { z } from 'zod';
import { MAX_SEATS } from '../events/eventSchemas.js';

/**
 * Body of POST /api/events/:id/book. Tickets must be a whole JSON number of at
 * least 1; a string such as "2" is rejected rather than converted. Whether
 * enough seats are left is checked against the database, not here.
 */
export const bookTicketsSchema = z.object({
  tickets: z
    .number({ error: 'Tickets must be a whole number of at least 1.' })
    .int('Tickets must be a whole number of at least 1.')
    .min(1, 'Tickets must be a whole number of at least 1.')
    .max(MAX_SEATS, `Tickets must be at most ${MAX_SEATS.toLocaleString('en-IN')}.`),
});
