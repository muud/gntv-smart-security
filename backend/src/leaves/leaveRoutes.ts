import { Router } from 'express';
import { getLeaves, createLeave, approveLeave, confirmLeave } from './leaveController';
import { authenticateJWT, requireRole } from '../auth/authMiddleware';

const router = Router();

router.get('/', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER', 'EMPLOYEE']) as any, getLeaves as any);
router.post('/', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER', 'EMPLOYEE']) as any, createLeave as any);
router.patch('/:id/approve', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, approveLeave as any);
router.patch('/:id/confirm', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, confirmLeave as any);

export default router;
