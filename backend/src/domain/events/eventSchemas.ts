import { z } from 'zod';

export const CATEGORIES = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE', 'OTHER'] as const;

/** Upper bounds that keep values sane and far from Postgres INTEGER overflow. */
export const MAX_PRICE_PAISE = 10_000_000; // ₹1,00,000 per ticket
export const MAX_SEATS = 100_000;

/** A whole, non-negative number. Strings like "100" are rejected on purpose: clients must send JSON numbers. */
function wholeNumber(label: string, max: number) {
  return z
    .number({ error: `${label} is required and must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(0, `${label} cannot be negative.`)
    .max(max, `${label} must be at most ${max.toLocaleString('en-IN')}.`);
}

function requiredText(label: string, max: number) {
  return z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be at most ${max} characters.`);
}

/**
 * The full set of event details, used for both create (POST) and update (PUT).
 * Whether startsAt is in the future depends on the clock, so the service
 * checks that, not this schema.
 */
export const eventInputSchema = z.object({
  code: z
    .string({ error: 'Code is required.' })
    .trim()
    .regex(/^[A-Za-z0-9-]{3,30}$/, 'Code must be 3 to 30 letters, digits or dashes.'),
  name: requiredText('Name', 120),
  venue: requiredText('Venue', 160),
  category: z.enum(CATEGORIES, { error: `Category must be one of ${CATEGORIES.join(', ')}.` }),
  startsAt: z.iso
    .datetime({
      offset: true,
      error: 'Start time must be an ISO date-time with a time zone, e.g. 2030-02-14T19:30:00+05:30.',
    })
    .transform((value) => new Date(value)),
  pricePaise: wholeNumber('Price', MAX_PRICE_PAISE),
  seatsAvailable: wholeNumber('Seats', MAX_SEATS),
});

/** An optional ISO date-time with a time zone, as a Date. */
function optionalDateTime(label: string) {
  return z.iso
    .datetime({ offset: true, error: `${label} must be an ISO date-time with a time zone.` })
    .transform((value) => new Date(value))
    .optional();
}

/** An optional whole number of paise. Query strings are text, so digits are converted here. */
function optionalPaise(label: string) {
  return z
    .string({ error: `${label} must be a single value.` })
    .regex(/^\d{1,9}$/, `${label} must be a whole number of paise.`)
    .transform(Number)
    .optional();
}

/** Optional text filter from the query string: blank means "no filter". */
const optionalText = z
  .string({ error: 'Must be a single text value.' })
  .trim()
  .max(100, 'Must be at most 100 characters.')
  .optional()
  .transform((value) => (value ? value : undefined));

/**
 * Query-string filters for GET /api/events/search. A range whose ends are
 * the wrong way round is reported on its upper end (to / maxPrice), which is
 * where the frontend shows the message.
 */
export const eventSearchSchema = z
  .object({
    name: optionalText,
    venue: optionalText,
    category: z.enum(CATEGORIES, { error: `Category must be one of ${CATEGORIES.join(', ')}.` }).optional(),
    from: optionalDateTime('From'),
    to: optionalDateTime('To'),
    minPrice: optionalPaise('Minimum price'),
    maxPrice: optionalPaise('Maximum price'),
  })
  .refine((f) => !(f.from && f.to && f.from > f.to), {
    path: ['to'],
    message: 'To must be on or after From.',
  })
  .refine((f) => !(f.minPrice !== undefined && f.maxPrice !== undefined && f.minPrice > f.maxPrice), {
    path: ['maxPrice'],
    message: 'Maximum price must be at least the minimum price.',
  });

/** Body of POST /api/events/:id/add-seats: a whole JSON number of at least 1 (never a removal). */
export const addSeatsSchema = z.object({
  seats: z
    .number({ error: 'Seats must be a whole number of at least 1.' })
    .int('Seats must be a whole number of at least 1.')
    .min(1, 'Seats must be a whole number of at least 1.')
    .max(MAX_SEATS, `Seats must be at most ${MAX_SEATS.toLocaleString('en-IN')} at a time.`),
});
