import { Router } from 'express';
import { registerSchema } from '../../domain/auth/authSchemas.js';
import * as authService from '../../domain/auth/authService.js';
import { parseInput } from '../validate.js';

/** Public routes: register and log in. */
export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const input = parseInput(registerSchema, req.body);
  const result = await authService.register(input);
  res.status(201).json(result);
});
