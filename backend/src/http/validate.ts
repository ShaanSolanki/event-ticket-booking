import type { z } from 'zod';
import { ValidationError } from '../domain/errors.js';

/**
 * Parses untrusted input with a zod schema. On failure throws a ValidationError
 * whose details.fields maps each invalid field (dot path) to its first message,
 * which the frontend shows next to the matching input.
 */
export function parseInput<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = issue.path.join('.') || 'body';
    fields[field] ??= issue.message;
  }
  throw new ValidationError('VALIDATION_FAILED', 'Some fields are invalid.', { fields });
}
