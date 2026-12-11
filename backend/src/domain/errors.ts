/**
 * Business-rule failures. Services throw these; the HTTP layer maps each
 * subclass to a status code in one place (http/middleware/errorHandler.ts),
 * so domain code never thinks about HTTP.
 */
export abstract class DomainError extends Error {
  constructor(
    /** Stable, machine-readable code the frontend can switch on, e.g. EMAIL_TAKEN. */
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** The request clashes with existing data, e.g. a duplicate email or event code. */
export class ConflictError extends DomainError {}

/** The request body or query failed validation. `details.fields` maps each bad field to a message. */
export class ValidationError extends DomainError {}

/** The caller is not authenticated: bad credentials, or a missing, invalid or expired token. */
export class UnauthorizedError extends DomainError {}

/** The caller is authenticated but not allowed to do this, e.g. a USER on an admin route. */
export class ForbiddenError extends DomainError {}

/** The thing the request refers to does not exist (or is not visible to the caller). */
export class NotFoundError extends DomainError {}

/** The single "you are not logged in" error, shared by every auth check so the message never drifts. */
export function notAuthenticated(): UnauthorizedError {
  return new UnauthorizedError('UNAUTHENTICATED', 'Please log in to continue.');
}

/** A ValidationError for one field, in the same shape parseInput produces. */
export function invalidField(field: string, message: string): ValidationError {
  return new ValidationError('VALIDATION_FAILED', 'Some fields are invalid.', { fields: { [field]: message } });
}
