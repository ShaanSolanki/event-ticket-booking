import type { ErrorRequestHandler } from 'express';
import { ConflictError, DomainError } from '../../domain/errors.js';

/** The one table that turns domain errors into HTTP status codes. */
const STATUS_BY_ERROR: ReadonlyArray<[new (...args: never[]) => DomainError, number]> = [
  [ConflictError, 409],
];

function statusFor(error: DomainError): number {
  return STATUS_BY_ERROR.find(([ErrorClass]) => error instanceof ErrorClass)?.[1] ?? 500;
}

/**
 * Last middleware in the chain. Every error leaves the API in the same shape:
 * { "error": { "code", "message", "details" } }. Unexpected errors are logged
 * and reported as a generic 500 so internals never leak to clients.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof DomainError) {
    res.status(statusFor(err)).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
    return;
  }

  console.error(err);
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.', details: {} },
  });
};
