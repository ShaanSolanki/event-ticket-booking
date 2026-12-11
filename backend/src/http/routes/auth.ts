import { Router } from 'express';
import * as authService from '../../domain/auth/authService.js';

/** Public routes: register and log in. */
export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  const result = await authService.register({ name, email, password });
  res.status(201).json(result);
});
