import { Router } from 'express';
import { 
  getDashboardStats, 
  getEmployees, 
  getSecurityAlerts, 
  resolveSecurityAlert, 
  exportReport 
} from './adminController';
import {
  getEmployeeProfile,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  uploadDocument
} from './employeeController';
import { authenticateJWT, requireRole } from '../auth/authMiddleware';

const router = Router();

router.get('/dashboard', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER']) as any, getDashboardStats as any);
router.get('/employees', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER']) as any, getEmployees as any);
router.get('/employees/:id', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER', 'EMPLOYEE']) as any, getEmployeeProfile as any);
router.post('/employees', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, createEmployee as any);
router.put('/employees/:id', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, updateEmployee as any);
router.delete('/employees/:id', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, deleteEmployee as any);
router.post('/employees/documents', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, uploadDocument as any);

router.get('/alerts', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'SECURITY_OFFICER']) as any, getSecurityAlerts as any);
router.patch('/alerts/:id/resolve', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'SECURITY_OFFICER']) as any, resolveSecurityAlert as any);
router.get('/reports/export', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, exportReport as any);

export default router;
