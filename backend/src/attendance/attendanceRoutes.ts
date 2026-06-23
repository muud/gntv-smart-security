import { Router } from 'express';
import { scanQR, getHistory } from './attendanceController';
import { authenticateJWT } from '../auth/authMiddleware';

const router = Router();

router.post('/scan', authenticateJWT as any, scanQR as any);
router.get('/history/:employee_id', authenticateJWT as any, getHistory as any);

export default router;
