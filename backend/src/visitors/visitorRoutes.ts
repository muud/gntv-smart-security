import { Router } from 'express';
import { registerVisitor, listVisitors, checkoutVisitor } from './visitorController';
import { authenticateJWT, requireRole } from '../auth/authMiddleware';

const router = Router();

// Only Super Admin, HR, and Security Officers can register or view visitors
router.post('/register', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER']) as any, registerVisitor as any);
router.get('/', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER']) as any, listVisitors as any);
router.post('/:id/checkout', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER']) as any, checkoutVisitor as any);

export default router;
