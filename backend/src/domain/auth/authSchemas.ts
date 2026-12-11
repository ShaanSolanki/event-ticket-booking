import { z } from 'zod';

/**
 * Registration input. The password limit of 72 matches bcrypt, which ignores
 * anything past 72 bytes; accepting longer passwords would silently weaken them.
 */
export const registerSchema = z.object({
  name: z
    .string({ error: 'Name is required.' })
    .trim()
    .min(1, 'Name is required.')
    .max(100, 'Name must be at most 100 characters.'),
  email: z
    .string({ error: 'Email is required.' })
    .trim()
    .pipe(z.email('Enter a valid email address.')),
  password: z
    .string({ error: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password must be at most 72 characters.'),
});

/** Login input. Only presence is checked here; whether the pair is right is the service's job. */
export const loginSchema = z.object({
  email: z.string({ error: 'Email is required.' }).trim().min(1, 'Email is required.'),
  password: z.string({ error: 'Password is required.' }).min(1, 'Password is required.'),
});
