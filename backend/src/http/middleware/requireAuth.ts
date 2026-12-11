import type { Request, RequestHandler } from 'express';
import { type TokenClaims, verifyToken } from '../../domain/auth/tokens.js';
import { notAuthenticated } from '../../domain/errors.js';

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
    throw notAuthenticated();
  }
  req.auth = verifyToken(token);
  next();
};

/**
 * The caller recorded by requireAuth. Fails closed with 401 if a route ever
 * uses it without requireAuth in front, instead of trusting a `!` assertion.
 */
export function callerOf(req: Request): TokenClaims {
  if (!req.auth) throw notAuthenticated();
  return req.auth;
}
