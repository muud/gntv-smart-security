import { Router } from 'express';
import { verifyGateAccess, checkAccess } from './accessController';
import { authenticateJWT } from '../auth/authMiddleware';

const router = Router();

// Legacy access verification
router.post('/gate', authenticateJWT as any, verifyGateAccess as any);

// Secure QR entry validation at security gates (Module 5)
router.post('/check', authenticateJWT as any, checkAccess as any);

export default router;
