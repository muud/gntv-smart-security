import { Router } from 'express';
import { 
  getPerformance, 
  postFeedback, 
  createTask, 
  updateTaskStatus, 
  enrollTraining, 
  updateTrainingStatus 
} from './performanceController';
import { authenticateJWT, requireRole } from '../auth/authMiddleware';

const router = Router();

// Employee views their own; Admin/HR/Manager can view others by passing employee_id
router.get('/', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER', 'EMPLOYEE']) as any, getPerformance as any);
router.get('/:id', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER', 'EMPLOYEE']) as any, getPerformance as any);

router.post('/feedback', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, postFeedback as any);

router.post('/tasks', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, createTask as any);
router.patch('/tasks/:id', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'EMPLOYEE']) as any, updateTaskStatus as any);

router.post('/training', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, enrollTraining as any);
router.patch('/training/:id', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'EMPLOYEE']) as any, updateTrainingStatus as any);

export default router;
