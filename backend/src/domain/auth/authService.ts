import { isUniqueViolation } from '../../db/errors.js';
import type { Role } from '../../generated/prisma/enums.js';
import { ConflictError, UnauthorizedError } from '../errors.js';
import { hashPassword, TIMING_SAFE_DUMMY_HASH, verifyPassword } from './passwords.js';
import { signToken } from './tokens.js';
import { userRepo } from './userRepo.js';

/** The user fields that are safe to send to clients (never the password hash). */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

/** Builds the response for a successful register or login: a new token plus the safe user fields. */
function authResultFor(user: PublicUser): AuthResult {
  return {
    token: signToken({ userId: user.id, role: user.role }),
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}

/** Emails are compared case-insensitively, so they are stored trimmed and lower-cased. */
export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Creates a new account. Every self-registered account is a USER: the role is
 * never taken from the request, so admins can only be created by the seed or
 * by hand in the database.
 *
 * Duplicate emails are caught by the database's unique index rather than a
 * "look up, then insert" check, which two simultaneous requests could both pass.
 */
export async function register(input: RegisterInput): Promise<AuthResult> {
  try {
    const user = await userRepo.create({
      name: input.name,
      email: normaliseEmail(input.email),
      passwordHash: await hashPassword(input.password),
    });
    return authResultFor(user);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError('EMAIL_TAKEN', 'An account with this email already exists.');
    }
    throw error;
  }
}

/**
 * Exchanges an email and password for a fresh access token. An unknown email
 * and a wrong password fail identically (same error, similar timing), so the
 * endpoint cannot be used to find out who has an account.
 */
export async function login(input: LoginInput): Promise<AuthResult> {
  const user = await userRepo.findByEmail(normaliseEmail(input.email));
  const passwordMatches = await verifyPassword(input.password, user?.passwordHash ?? TIMING_SAFE_DUMMY_HASH);

  if (!user || !passwordMatches) {
    throw new UnauthorizedError('INVALID_CREDENTIALS', 'Email or password is incorrect.');
  }
  return authResultFor(user);
}
