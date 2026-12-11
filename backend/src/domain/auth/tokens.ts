import jwt from 'jsonwebtoken';
import { config } from '../../config.js';
import type { Role } from '../../generated/prisma/enums.js';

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
