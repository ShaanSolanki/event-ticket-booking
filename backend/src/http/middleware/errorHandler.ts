import type { ErrorRequestHandler } from 'express';
import {
  ConflictError,
  DomainError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../domain/errors.js';

/** The one table that turns domain errors into HTTP status codes. */
const STATUS_BY_ERROR: ReadonlyArray<[new (...args: never[]) => DomainError, number]> = [
  [ValidationError, 400],
  [UnauthorizedError, 401],
  [ForbiddenError, 403],
  [NotFoundError, 404],
  [ConflictError, 409],
];

function statusFor(error: DomainError): number {
  return STATUS_BY_ERROR.find(([ErrorClass]) => error instanceof ErrorClass)?.[1] ?? 500;
}

/** express.json() reports a body it cannot parse as an error with this type. */
function isMalformedJson(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.parse.failed';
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

  if (isMalformedJson(err)) {
    res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'The request body is not valid JSON.', details: {} },
    });
    return;
  }

  console.error(err);
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.', details: {} },
  });
};
