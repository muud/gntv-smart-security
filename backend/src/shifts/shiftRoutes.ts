import { Router } from 'express';
import { getShifts, createShift, assignShift } from './shiftController';
import { authenticateJWT, requireRole } from '../auth/authMiddleware';

const router = Router();

router.get('/', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER', 'EMPLOYEE']) as any, getShifts as any);
router.post('/', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, createShift as any);
router.post('/assign', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, assignShift as any);

export default router;
