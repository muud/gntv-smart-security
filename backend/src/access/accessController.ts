import { Response } from 'express';
import pool from '../db';
import { logAudit } from '../audit/auditService';
import { AuthenticatedRequest } from '../auth/authMiddleware';
import { createSecurityAlert } from '../alert/securityAlertService';
import { decryptQR, decryptVisitorPass } from '../utils/qrCrypto';
import { captureSnapshot } from '../cctv/cctvService';
import { broadcastCheckIn } from '../services/websocket';

// Department-based default access policies (Module 3)
const AREA_POLICIES: Record<string, string[]> = {
  'SERVER_ROOM': ['IT', 'Engineering', 'Admin'],
  'STUDIO': ['Production', 'Creative', 'Anchor', 'Editorial', 'IT'],
  'EDITING_ROOM': ['Production', 'Creative', 'IT'],
  'CONTROL_ROOM': ['Production', 'IT', 'Engineering']
};

/**
 * Legacy gate verification (requires authentication, expects employee_id and access_area)
 */
export async function verifyGateAccess(req: AuthenticatedRequest, res: Response) {
  try {
    const { access_area, employee_id } = req.body;

    if (!access_area || !employee_id) {
      return res.status(400).json({ error: 'Access area and Employee ID are required' });
    }

    const empQuery = 'SELECT employee_id, full_name, department, role, status FROM employees WHERE employee_id = $1;';
    const empRes = await pool.query(empQuery, [employee_id]);

    if (empRes.rows.length === 0) {
      return res.status(404).json({ error: 'Employee identity not found in database' });
    }

    const employee = empRes.rows[0];

    if (employee.status !== 'active') {
      await recordAccessLog(employee_id, access_area, 'DENIED', 'Employee account status is inactive');
      await logAudit('ACCESS_DENIED', employee_id, `Access to ${access_area} denied: employee is inactive`);
      return res.status(403).json({ error: 'Employee account status is inactive', access: 'DENIED' });
    }

    const allowedDepartments = AREA_POLICIES[access_area.toUpperCase().replace(/\s+/g, '_')];
    let isAllowed = false;
    let reason = null;

    if (!allowedDepartments || access_area.toUpperCase() === 'MAIN_ENTRANCE' || access_area.toUpperCase() === 'MAIN ENTRANCE') {
      isAllowed = true;
    } else {
      isAllowed = allowedDepartments.includes(employee.department) || employee.role === 'SUPER_ADMIN';
      if (!isAllowed) {
        reason = `Access restricted: Employee department (${employee.department}) does not match policy limits`;
      }
    }

    const accessStatus = isAllowed ? 'GRANTED' : 'DENIED';
    await recordAccessLog(employee_id, access_area, accessStatus, reason);
    await logAudit(
      isAllowed ? 'ACCESS_GRANTED' : 'ACCESS_DENIED',
      employee_id,
      `Physical security gate check at ${access_area}: Status: ${accessStatus} (Reason: ${reason || 'Success'})`
    );

    if (!isAllowed) {
      await createSecurityAlert(
        'ACCESS_DENIED',
        'HIGH',
        `Employee ${employee_id} (${employee.full_name}) access DENIED to area ${access_area}. Reason: ${reason}`
      );
      return res.status(403).json({
        message: `Access denied to ${access_area}. Permission restricted`,
        access: 'DENIED',
        reason
      });
    }

    return res.status(200).json({
      message: `Access to ${access_area} granted successfully. Gate unlocked`,
      access: 'GRANTED'
    });

  } catch (error) {
    console.error('[Access Controller] Gate verification error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Secure gate verification via QR Code scanning (Module 5)
 * POST /access/check
 */
export async function checkAccess(req: AuthenticatedRequest, res: Response) {
  try {
    const { qr_token, access_area } = req.body;

    if (!qr_token || !access_area) {
      return res.status(400).json({ error: 'QR token and access area are required' });
    }

    const normalizedArea = access_area.toUpperCase().replace(/\s+/g, '_');

    // 1. Try to decrypt token as employee or visitor
    let payload: any = null;
    let isEmployee = false;
    let isVisitor = false;

    try {
      payload = decryptQR(qr_token);
      isEmployee = true;
    } catch (empErr) {
      try {
        payload = decryptVisitorPass(qr_token);
        isVisitor = true;
      } catch (visitErr) {
        // Both decryption attempts failed
        await createSecurityAlert(
          'INVALID_QR_SCAN',
          'MEDIUM',
          `An invalid or corrupted QR code scan was attempted at area: ${access_area}`
        );
        return res.status(400).json({
          access: 'DENY',
          error: 'Invalid or unrecognized secure QR code token'
        });
      }
    }

    // 2. Process Employee Access Flow
    if (isEmployee) {
      const { employeeId } = payload;

      // Validate QR code in the employee_qrs table (revocation check)
      const qrCheck = await pool.query(
        'SELECT is_active FROM employee_qrs WHERE employee_id = $1 AND qr_token = $2;',
        [employeeId, qr_token]
      );

      if (qrCheck.rows.length === 0 || !qrCheck.rows[0].is_active) {
        await recordAccessLog(employeeId, access_area, 'DENIED', 'Revoked or expired QR token scanned');
        await createSecurityAlert(
          'REVOKED_QR_ATTEMPT',
          'HIGH',
          `Employee ${employeeId} attempted entry to ${access_area} using a revoked QR code`
        );
        return res.status(403).json({
          access: 'DENY',
          error: 'This QR code badge has been revoked or rotated. Please use your active QR code'
        });
      }

      // Fetch employee profile details
      const empRes = await pool.query(
        'SELECT employee_id, full_name, status, role, department FROM employees WHERE employee_id = $1;',
        [employeeId]
      );

      if (empRes.rows.length === 0) {
        return res.status(404).json({ access: 'DENY', error: 'Employee not found in database' });
      }

      const employee = empRes.rows[0];

      // Verify employee account is active
      if (employee.status !== 'active') {
        await recordAccessLog(employeeId, access_area, 'DENIED', 'Employee account status is inactive');
        await createSecurityAlert(
          'INACTIVE_ACCOUNT_ACCESS_ATTEMPT',
          'HIGH',
          `Inactive employee ${employeeId} (${employee.full_name}) attempted entry to ${access_area}`
        );
        return res.status(403).json({
          access: 'DENY',
          error: 'Employee account status is inactive. Access denied.'
        });
      }

      // Check access permission rules (Rbac, Department, Custom overrides)
      let isAllowed = false;
      let reason = '';

      // Check Custom overriding permission table first
      const overrideRes = await pool.query(
        'SELECT permission FROM access_permissions WHERE employee_id = $1 AND UPPER(area_name) = $2;',
        [employeeId, normalizedArea]
      );

      if (overrideRes.rows.length > 0) {
        const override = overrideRes.rows[0].permission;
        isAllowed = override === 'ALLOW';
        if (!isAllowed) {
          reason = `Custom access policy: Explicitly DENIED for area ${access_area}`;
        }
      } else {
        // Fallback to department & role rules
        if (employee.role === 'SUPER_ADMIN') {
          isAllowed = true;
        } else if (normalizedArea === 'MAIN_ENTRANCE' || normalizedArea === 'MAIN_OFFICE') {
          isAllowed = true;
        } else {
          const allowedDepts = AREA_POLICIES[normalizedArea];
          if (allowedDepts && allowedDepts.includes(employee.department)) {
            isAllowed = true;
          } else {
            reason = `Department access policy: Department ${employee.department} is restricted from area ${access_area}`;
          }
        }
      }

      const accessStatus: 'GRANTED' | 'DENIED' = isAllowed ? 'GRANTED' : 'DENIED';

      // Record access event log
      await recordAccessLog(employeeId, access_area, accessStatus, reason || null);

      if (!isAllowed) {
        await logAudit('ACCESS_DENIED', employeeId, `Access check failed for area ${access_area}. Reason: ${reason}`);
        await createSecurityAlert(
          'ACCESS_DENIED',
          'HIGH',
          `Employee ${employeeId} (${employee.full_name}) access DENIED to area ${access_area}. Reason: ${reason}`
        );
        return res.status(403).json({
          access: 'DENY',
          error: `Access denied to ${access_area}. Permission restricted`,
          reason
        });
      }

      // If ALLOWED: Create / check attendance logs at main gates
      let attendanceId: number | null = null;
      if (normalizedArea === 'MAIN_ENTRANCE') {
        // Check if checked in today
        const todayRes = await pool.query(
          'SELECT id FROM attendance_logs WHERE employee_id = $1 AND check_in_time >= CURRENT_DATE;',
          [employeeId]
        );

        if (todayRes.rows.length === 0) {
          // Determine status (Late threshold: after 09:15)
          const now = new Date();
          let attendanceStatus = 'CHECKED_IN';
          const currentHour = now.getHours();
          const currentMin = now.getMinutes();
          if (currentHour > 9 || (currentHour === 9 && currentMin > 15)) {
            attendanceStatus = 'LATE';
          }

          const insertAttRes = await pool.query(`
            INSERT INTO attendance_logs (employee_id, check_in_time, status, gps_lat, gps_lng)
            VALUES ($1, NOW(), $2, 41.0082, 28.9784)
            RETURNING id;
          `, [employeeId, attendanceStatus]);

          attendanceId = insertAttRes.rows[0].id;
          broadcastCheckIn(employee.full_name, employee.department, attendanceStatus);
        } else {
          attendanceId = todayRes.rows[0].id;
        }
      }

      // Trigger CCTV Snapshot capture
      let cctvPath = '';
      try {
        const camQuery = 'SELECT id, rtsp_url FROM cctv_cameras WHERE UPPER(location) = $1 OR UPPER(camera_name) LIKE $2 LIMIT 1;';
        const camRes = await pool.query(camQuery, [normalizedArea, `%${normalizedArea}%`]);
        if (camRes.rows.length > 0) {
          const camera = camRes.rows[0];
          cctvPath = await captureSnapshot(camera.id, camera.rtsp_url, employeeId, 'ATTENDANCE', attendanceId);
        } else {
          // Fallback camera
          cctvPath = await captureSnapshot(1, 'rtsp://192.168.1.100/entrance', employeeId, 'ATTENDANCE', attendanceId);
        }
      } catch (camErr) {
        console.error('[Access Check] CCTV snapshot capture failed:', camErr);
      }

      await logAudit(
        'ACCESS_GRANTED',
        employeeId,
        `Access check passed for area ${access_area}. Snapshot: ${cctvPath}`
      );

      return res.status(200).json({
        access: 'ALLOW',
        message: `Access to ${access_area} granted successfully. Gate unlocked`,
        employee: {
          employee_id: employee.employee_id,
          full_name: employee.full_name,
          department: employee.department,
          role: employee.role
        },
        cctvSnapshot: cctvPath
      });
    }

    // 3. Process Visitor Access Flow
    if (isVisitor) {
      const { visitorId, expiresAt } = payload;

      const now = Date.now();
      if (now > expiresAt) {
        return res.status(403).json({
          access: 'DENY',
          error: 'Temporary visitor pass has expired'
        });
      }

      // Fetch visitor details
      const visitorRes = await pool.query(
        'SELECT id, visitor_name, phone, purpose, person_to_visit, is_active FROM visitor_logs WHERE id = $1 AND pass_token = $2;',
        [visitorId, qr_token]
      );

      if (visitorRes.rows.length === 0 || !visitorRes.rows[0].is_active) {
        return res.status(403).json({
          access: 'DENY',
          error: 'Visitor pass is invalid or has already been checked out'
        });
      }

      const visitor = visitorRes.rows[0];

      // Visitors are only allowed at Main Entrance
      if (normalizedArea !== 'MAIN_ENTRANCE') {
        await createSecurityAlert(
          'VISITOR_TRESPASS_WARNING',
          'HIGH',
          `Visitor ${visitor.visitor_name} (ID: ${visitorId}) attempted access to restricted area: ${access_area}`
        );
        return res.status(403).json({
          access: 'DENY',
          error: `Access denied. Visitor passes are restricted to the Main Entrance`
        });
      }

      await logAudit('VISITOR_ENTRY', null, `Visitor ${visitor.visitor_name} verified at security gate: ${access_area}`);

      return res.status(200).json({
        access: 'ALLOW',
        message: `Visitor pass verified successfully. Gate unlocked`,
        visitor: {
          id: visitor.id,
          visitor_name: visitor.visitor_name,
          person_to_visit: visitor.person_to_visit,
          purpose: visitor.purpose
        }
      });
    }

  } catch (error) {
    console.error('[Access Controller] Check access error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Record access events helper
 */
async function recordAccessLog(employeeId: string, area: string, status: 'GRANTED' | 'DENIED', reason: string | null) {
  const query = `
    INSERT INTO access_logs (employee_id, access_area, access_status, reason, access_time)
    VALUES ($1, $2, $3, $4, NOW());
  `;
  await pool.query(query, [employeeId, area, status, reason]);
}
