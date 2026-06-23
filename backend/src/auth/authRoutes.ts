import { Router } from 'express';
import { login, verify } from './authController';
import { authenticateJWT } from './authMiddleware';

const router = Router();

router.post('/login', login);
router.post('/verify', authenticateJWT as any, verify as any);

export default router;
