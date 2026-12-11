import type { RequestHandler } from 'express';
import { type TokenClaims, verifyToken } from '../../domain/auth/tokens.js';
import { UnauthorizedError } from '../../domain/errors.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth: who is calling. Undefined on public routes. */
      auth?: TokenClaims;
    }
  }
}

/** Requires an `Authorization: Bearer <jwt>` header and records the caller on req.auth. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
  if (scheme !== 'Bearer' || !token) {
    throw new UnauthorizedError('UNAUTHENTICATED', 'Please log in to continue.');
  }
  req.auth = verifyToken(token);
  next();
};
