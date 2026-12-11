import { z } from 'zod';

/**
 * Field rules shared by the request schemas, so every form reports the same
 * kind of mistake with the same wording.
 *
 * Numbers must arrive as JSON numbers: a string such as "2" is rejected on
 * purpose rather than converted, so clients cannot rely on loose input.
 */

/** Required text: trimmed, not blank, at most `max` characters. */
export function requiredText(label: string, max: number) {
  return z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be at most ${max} characters.`);
}

/** A whole number from 0 to `max`, e.g. a price or a starting seat count. */
export function wholeNumber(label: string, max: number) {
  return z
    .number({ error: `${label} is required and must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(0, `${label} cannot be negative.`)
    .max(max, `${label} must be at most ${max.toLocaleString('en-IN')}.`);
}

/**
 * A whole number from 1 to `max`, e.g. tickets to book or seats to add. Every
 * way of getting it wrong (missing, a string, a fraction, zero, negative)
 * gets the same plain message.
 */
export function countOfAtLeastOne(label: string, max: number, tooManyMessage: string) {
  const message = `${label} must be a whole number of at least 1.`;
  return z.number({ error: message }).int(message).min(1, message).max(max, tooManyMessage);
}
