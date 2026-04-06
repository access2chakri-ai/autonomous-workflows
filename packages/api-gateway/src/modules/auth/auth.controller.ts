import { Router, Request, Response } from 'express';
import { AuthService } from './auth.service';
import { authGuard, AuthRequest } from '../../common/guards/auth.guard';
import { z } from 'zod';

const router = Router();
const authService = new AuthService();

// Validation schemas
const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  role: z.enum(['admin', 'developer', 'operator', 'viewer']).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

// POST /auth/register
router.post('/register', async (req: Request, res: Response, next) => {
  try {
    const dto = registerSchema.parse(req.body) as any;
    const tokens = await authService.register(dto);
    res.status(201).json(tokens);
  } catch (error) {
    next(error);
  }
});

// POST /auth/login
router.post('/login', async (req: Request, res: Response, next) => {
  try {
    const dto = loginSchema.parse(req.body);
    const tokens = await authService.login(dto);
    res.json(tokens);
  } catch (error) {
    next(error);
  }
});

// POST /auth/refresh
router.post('/refresh', async (req: Request, res: Response, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ error: 'Refresh token required' });
    }
    const tokens = await authService.refreshToken(refreshToken);
    res.json(tokens);
  } catch (error) {
    next(error);
  }
});

// POST /auth/logout
router.post('/logout', authGuard, async (req: AuthRequest, res: Response, next) => {
  try {
    const { refreshToken } = req.body;
    await authService.logout(req.user!.sub, refreshToken);
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
});

// GET /auth/me
router.get('/me', authGuard, async (req: AuthRequest, res: Response, next) => {
  try {
    res.json(req.user);
  } catch (error) {
    next(error);
  }
});

export default router;
