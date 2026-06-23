import { Router } from 'express';
import { getCameras, addCamera, triggerManualSnapshot, getSnapshots } from './cctvController';
import { authenticateJWT, requireRole } from '../auth/authMiddleware';

const router = Router();

router.get('/cameras', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'SECURITY_OFFICER', 'HR_MANAGER']) as any, getCameras as any);
router.get('/snapshots', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'SECURITY_OFFICER', 'HR_MANAGER']) as any, getSnapshots as any);
router.post('/add', authenticateJWT as any, requireRole(['SUPER_ADMIN']) as any, addCamera as any);
router.post('/snapshot/trigger', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'SECURITY_OFFICER']) as any, triggerManualSnapshot as any);

export default router;
