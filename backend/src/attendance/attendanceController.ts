import { Response } from 'express';
import pool from '../db';
import { logAudit } from '../audit/auditService';
import { captureSnapshot } from '../cctv/cctvService';
import { AuthenticatedRequest } from '../auth/authMiddleware';
import { createSecurityAlert } from '../alert/securityAlertService';
import { broadcastCheckIn, broadcastFailure } from '../services/websocket';

const GNTV_LAT = 41.0082;
const GNTV_LNG = 28.9784;
const ALLOWED_RADIUS_M = 50.0; // 50 meters

function calculateDistance(lat1: number, lon1: number, lat2: number = GNTV_LAT, lon2: number = GNTV_LNG): number {
  const R = 6371e3; // Earth's radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // distance in meters
}

export async function scanQR(req: AuthenticatedRequest, res: Response) {
  try {
    const { qr_session_id, gps_lat, gps_lng, device_id } = req.body;

    if (!qr_session_id) {
      return res.status(400).json({ error: 'QR Session ID is required' });
    }

    if (!req.user || !req.user.employeeId) {
      return res.status(401).json({ error: 'Authenticated employee context required' });
    }

    const employeeId = req.user.employeeId.toString();

    // 1. Validate Employee exists in DB and is active
    const employeeQuery = 'SELECT employee_id, full_name, status FROM employees WHERE employee_id = $1;';
    const employeeRes = await pool.query(employeeQuery, [employeeId]);
    
    if (employeeRes.rows.length === 0) {
      broadcastFailure(null, 'Employee identity not found');
      return res.status(404).json({ error: 'Employee identity not found in database' });
    }

    const employee = employeeRes.rows[0];
    if (employee.status !== 'active') {
      await logAudit('ATTENDANCE_FAILED', employeeId, 'Check-in blocked: Employee is inactive');
      broadcastFailure(employee.full_name, 'Account is inactive');
      return res.status(403).json({ error: 'Employee account status is inactive' });
    }

    // 2. Validate QR Session
    const sessionQuery = 'SELECT id, session_token, location_id, expires_at, is_active FROM qr_sessions WHERE session_token = $1;';
    const sessionRes = await pool.query(sessionQuery, [qr_session_id]);

    if (sessionRes.rows.length === 0) {
      broadcastFailure(employee.full_name, 'Invalid QR code session');
      return res.status(400).json({ error: 'Invalid or unregistered QR code session' });
    }

    const session = sessionRes.rows[0];
    if (!session.is_active) {
      broadcastFailure(employee.full_name, 'QR code session is no longer active');
      return res.status(400).json({ error: 'QR code session is no longer active' });
    }

    const now = new Date();
    if (now > new Date(session.expires_at)) {
      // Invalidate expired session
      await pool.query('UPDATE qr_sessions SET is_active = false WHERE id = $1;', [session.id]);
      broadcastFailure(employee.full_name, 'QR code has expired');
      return res.status(400).json({ error: 'QR code has expired. Please scan the current rotating code' });
    }

    // Anti-replay: Ensure this QR session has not been scanned by this employee yet
    const duplicateLogQuery = 'SELECT id FROM attendance_logs WHERE employee_id = $1 AND qr_session_id = $2;';
    const duplicateLogRes = await pool.query(duplicateLogQuery, [employeeId, session.id]);
    if (duplicateLogRes.rows.length > 0) {
      await logAudit('ATTENDANCE_REPLAY_ATTEMPT', employeeId, `Replay scan attempt on QR Session ${session.id}`);
      await createSecurityAlert('REPLAY_ATTEMPT', 'HIGH', `Employee ${employeeId} (${employee.full_name}) attempted a replay scan on expired or used session ${session.id}`);
      broadcastFailure(employee.full_name, 'Replay scan blocked (Already used)');
      return res.status(400).json({ error: 'Replay scan blocked: Attendance already registered for this session' });
    }

    // 3. Optional GPS Verification (Geofencing)
    if (gps_lat !== undefined && gps_lng !== undefined) {
      const distance = calculateDistance(parseFloat(gps_lat), parseFloat(gps_lng));
      if (distance > ALLOWED_RADIUS_M) {
        await logAudit(
          'ATTENDANCE_GEOFENCE_BREACH',
          employeeId,
          `Geofence verification failed. Distance: ${Math.round(distance)}m`
        );
        await createSecurityAlert('GEOFENCE_VIOLATION', 'HIGH', `Employee ${employeeId} (${employee.full_name}) check-in failed: geofence breach detected (${Math.round(distance)}m away from GNTV premises)`);
        broadcastFailure(employee.full_name, `Geofence breach (${Math.round(distance)}m away)`);
        return res.status(400).json({
          error: `Geofencing verification failed. You are ${Math.round(distance)}m away from GNTV premises (maximum allowed: 50m)`
        });
      }
    } else {
      return res.status(400).json({ error: 'GPS location coordinates are required for check-in verification' });
    }

    // 4. Device verification tracking
    if (device_id) {
      const deviceQuery = 'SELECT id, is_trusted FROM devices WHERE employee_id = $1 AND device_fingerprint = $2;';
      const deviceRes = await pool.query(deviceQuery, [employeeId, device_id]);
      if (deviceRes.rows.length === 0) {
        // Register first device as trusted automatically
        await pool.query(
          'INSERT INTO devices (employee_id, device_fingerprint, device_name, last_seen, is_trusted) VALUES ($1, $2, $3, NOW(), true);',
          [employeeId, device_id, 'Mobile Browser Scan']
        );
      } else {
        const deviceRecord = deviceRes.rows[0];
        if (!deviceRecord.is_trusted) {
          await logAudit('ATTENDANCE_UNTRUSTED_DEVICE', employeeId, `Check-in warning: Scanning from untrusted device ${device_id}`);
          await createSecurityAlert('DEVICE_MISMATCH', 'MEDIUM', `Employee ${employeeId} (${employee.full_name}) check-in warning: scanned from untrusted device fingerprint ${device_id}`);
        }
        await pool.query('UPDATE devices SET last_seen = NOW() WHERE id = $1;', [deviceRecord.id]);
      }
    }

    // Determine status (Late check-in threshold: after 09:15)
    let status = 'CHECKED_IN';
    const currentHour = now.getHours();
    const currentMin = now.getMinutes();
    if (currentHour > 9 || (currentHour === 9 && currentMin > 15)) {
      status = 'LATE';
    }

    // 5. Insert Attendance record into DB
    const insertLogQuery = `
      INSERT INTO attendance_logs (employee_id, qr_session_id, check_in_time, status, gps_lat, gps_lng, device_id)
      VALUES ($1, $2, NOW(), $3, $4, $5, $6)
      RETURNING id, check_in_time, status;
    `;
    const logRes = await pool.query(insertLogQuery, [
      employeeId,
      session.id,
      status,
      parseFloat(gps_lat),
      parseFloat(gps_lng),
      device_id || null
    ]);

    const newLog = logRes.rows[0];

    // Invalidate the QR session immediately after scan to prevent screenshot sharing
    await pool.query('UPDATE qr_sessions SET is_active = false WHERE id = $1;', [session.id]);

    // 6. Connect to IP Camera and trigger Snapshot verification proof
    let cameraSnapshotPath = '';
    try {
      // Find active camera at Main Entrance
      const camQuery = "SELECT id, rtsp_url FROM cctv_cameras WHERE location = 'ENTRANCE' OR location = 'Lobby' LIMIT 1;";
      const camRes = await pool.query(camQuery);
      if (camRes.rows.length > 0) {
        const camera = camRes.rows[0];
        cameraSnapshotPath = await captureSnapshot(camera.id, camera.rtspUrl, employeeId, 'ATTENDANCE', newLog.id);
      } else {
        // Fallback: If no cameras seeded yet, trigger snapshot with dummy camera values
        cameraSnapshotPath = await captureSnapshot(1, 'rtsp://192.168.1.100/entrance', employeeId, 'ATTENDANCE', newLog.id);
      }
    } catch (camError) {
      console.error('[Attendance Scan] Failed to capture CCTV snapshot frame:', camError);
    }

    await logAudit(
      'ATTENDANCE_SUCCESS',
      employeeId,
      `Attendance check-in logged successfully. Status: ${status}, Snapshot: ${cameraSnapshotPath}`
    );

    // Broadcast live check-in to connected dashboard clients
    broadcastCheckIn(employee.full_name, employee.department, status);

    return res.status(200).json({
      message: 'Attendance checked in successfully',
      attendance: {
        id: newLog.id,
        checkInTime: newLog.check_in_time,
        status: newLog.status,
        snapshotPath: cameraSnapshotPath
      }
    });

  } catch (error: any) {
    console.error('[Attendance Controller] Scan error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

export async function getHistory(req: AuthenticatedRequest, res: Response) {
  try {
    const { employee_id } = req.params;

    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized context' });
    }

    // Role restriction: Employees can only view their own history. HR / Admin can view any.
    if (req.user.role === 'EMPLOYEE' && req.user.employeeId !== employee_id) {
      return res.status(403).json({ error: 'Access denied: Cannot fetch other employee logs' });
    }

    const historyQuery = `
      SELECT 
        a.id, 
        a.check_in_time, 
        a.check_out_time, 
        a.status, 
        a.gps_lat, 
        a.gps_lng, 
        s.image_url AS snapshot_path, 
        c.camera_name
      FROM attendance_logs a
      LEFT JOIN cctv_snapshots s ON a.id = s.attendance_id
      LEFT JOIN cctv_cameras c ON s.camera_id = c.id
      WHERE a.employee_id = $1
      ORDER BY a.check_in_time DESC;
    `;
    const result = await pool.query(historyQuery, [employee_id]);

    return res.status(200).json({
      employeeId: employee_id,
      logs: result.rows
    });
  } catch (error) {
    console.error('[Attendance Controller] Fetch history error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
