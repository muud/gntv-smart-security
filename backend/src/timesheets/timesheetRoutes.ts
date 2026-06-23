import { Router } from 'express';
import { getTimesheets } from './timesheetController';
import { authenticateJWT, requireRole } from '../auth/authMiddleware';

const router = Router();

router.get('/', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER', 'EMPLOYEE']) as any, getTimesheets as any);

export default router;
