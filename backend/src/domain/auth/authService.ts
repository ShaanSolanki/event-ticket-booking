import type { Role } from '../../generated/prisma/enums.js';
import { hashPassword } from './passwords.js';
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

function toPublicUser(user: PublicUser): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

/**
 * Creates a new account. Every self-registered account is a USER: the role is
 * never taken from the request, so admins can only be created by the seed or
 * by hand in the database.
 */
export async function register(input: RegisterInput): Promise<AuthResult> {
  const user = await userRepo.create({
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
  });
  return { token: signToken({ userId: user.id, role: user.role }), user: toPublicUser(user) };
}
