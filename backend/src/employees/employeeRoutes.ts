import { Router } from 'express';
import {
  registerEmployee,
  listEmployees,
  getEmployeeById,
  updateEmployeeById,
  deleteEmployeeById,
  generateEmployeeQR,
  revokeEmployeeQR
} from './employeeController';
import { authenticateJWT, requireRole } from '../auth/authMiddleware';

const router = Router();

// Only HR and Super Admin can register new employees
router.post('/register', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, registerEmployee as any);

// Admins and Security can see employee directory lists
router.get('/', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER']) as any, listEmployees as any);

// Employees themselves can view their own details, security and HR can view anyone
router.get('/:id', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER', 'EMPLOYEE']) as any, getEmployeeById as any);

// Only HR and Super Admin can update or delete
router.put('/:id', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, updateEmployeeById as any);
router.delete('/:id', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, deleteEmployeeById as any);

// QR Management (Only HR and Super Admin)
router.post('/generate-qr', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, generateEmployeeQR as any);
router.post('/revoke-qr', authenticateJWT as any, requireRole(['SUPER_ADMIN', 'HR_MANAGER']) as any, revokeEmployeeQR as any);

export default router;
