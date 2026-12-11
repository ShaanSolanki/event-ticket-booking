import jwt from 'jsonwebtoken';
import { config } from '../../config.js';
import type { Role } from '../../generated/prisma/enums.js';
import { UnauthorizedError } from '../errors.js';

/** What a signed access token proves about its bearer. */
export interface TokenClaims {
  userId: string;
  role: Role;
}

/** Access tokens last one day; there are no refresh tokens in this kata. */
const TOKEN_LIFETIME = '1d';

export function signToken(claims: TokenClaims): string {
  return jwt.sign({ role: claims.role }, config.jwtSecret, {
    subject: claims.userId,
    expiresIn: TOKEN_LIFETIME,
  });
}

const ROLES: readonly Role[] = ['USER', 'ADMIN'];

/**
 * Checks a token's signature, expiry and shape, and returns its claims.
 * Any problem becomes the same 401, so callers learn nothing about why a
 * token was refused.
 */
export function verifyToken(token: string): TokenClaims {
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    if (typeof payload === 'object' && typeof payload.sub === 'string' && ROLES.includes(payload.role)) {
      return { userId: payload.sub, role: payload.role };
    }
  } catch {
    // Fall through: bad signature, expired, or malformed.
  }
  throw new UnauthorizedError('UNAUTHENTICATED', 'Please log in to continue.');
}
