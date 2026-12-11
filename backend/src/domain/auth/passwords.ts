import bcrypt from 'bcryptjs';

/** bcrypt work factor: about 50-100 ms per hash, slow enough to resist brute force, fast enough for tests. */
const BCRYPT_COST = 10;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_COST);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/**
 * A hash of a throwaway password. Login compares against it when the email is
 * unknown, so that case takes as long as a wrong password and response timing
 * does not reveal which emails have accounts.
 */
export const TIMING_SAFE_DUMMY_HASH = bcrypt.hashSync('no-such-user-placeholder', BCRYPT_COST);
