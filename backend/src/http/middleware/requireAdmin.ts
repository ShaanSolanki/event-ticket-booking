import type { RequestHandler } from 'express';
import { ForbiddenError, UnauthorizedError } from '../../domain/errors.js';

/**
 * Allows only ADMIN callers. Mount it after requireAuth. If it is ever mounted
 * alone it still fails closed with 401 rather than letting the request through.
 */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.auth) {
    throw new UnauthorizedError('UNAUTHENTICATED', 'Please log in to continue.');
  }
  if (req.auth.role !== 'ADMIN') {
    throw new ForbiddenError('FORBIDDEN', 'Only admins can do this.');
  }
  next();
};
