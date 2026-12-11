import bcrypt from 'bcryptjs';

/** bcrypt work factor: about 50-100 ms per hash, slow enough to resist brute force, fast enough for tests. */
const BCRYPT_COST = 10;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_COST);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
