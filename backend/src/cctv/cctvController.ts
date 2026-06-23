import { Request, Response } from 'express';
import pool from '../db';
import { captureSnapshot } from './cctvService';
import { AuthenticatedRequest } from '../auth/authMiddleware';
import { logAudit } from '../audit/auditService';

export async function getCameras(req: AuthenticatedRequest, res: Response) {
  try {
    const query = 'SELECT id, camera_name, location, rtsp_url, status, created_at FROM cctv_cameras ORDER BY camera_name ASC;';
    const result = await pool.query(query);
    return res.status(200).json({ cameras: result.rows });
  } catch (error) {
    console.error('[CCTV Controller] Fetch cameras error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

export async function addCamera(req: AuthenticatedRequest, res: Response) {
  try {
    const { camera_name, location, rtsp_url, status } = req.body;

    if (!camera_name || !location || !rtsp_url) {
      return res.status(400).json({ error: 'Camera name, location, and RTSP stream URL are required' });
    }

    const insertQuery = `
      INSERT INTO cctv_cameras (camera_name, location, rtsp_url, status, created_at)
      VALUES ($1, $2, $3, $4, NOW())
      RETURNING id, camera_name, location, rtsp_url, status;
    `;
    const result = await pool.query(insertQuery, [
      camera_name,
      location,
      rtsp_url,
      status || 'active'
    ]);

    await logAudit(
      'CCTV_CAMERA_ADDED',
      req.user?.employeeId || null,
      `Registered new CCTV camera feed: ${camera_name} (ID: ${result.rows[0].id})`
    );

    return res.status(251).json({
      message: 'CCTV Camera registered successfully',
      camera: result.rows[0]
    });
  } catch (error: any) {
    console.error('[CCTV Controller] Add camera error:', error);
    if (error.code === '23505') { // Unique constraint violation
      return res.status(400).json({ error: 'A camera with this name already exists' });
    }
    return res.status(500).json({ error: 'Internal server error' });
  }
}

export async function triggerManualSnapshot(req: AuthenticatedRequest, res: Response) {
  try {
    const { camera_id, employee_id } = req.body;

    if (!camera_id || !employee_id) {
      return res.status(400).json({ error: 'Camera ID and Employee ID are required to capture frame' });
    }

    // Query camera details
    const camQuery = 'SELECT id, camera_name, rtsp_url FROM cctv_cameras WHERE id = $1;';
    const camRes = await pool.query(camQuery, [camera_id]);

    if (camRes.rows.length === 0) {
      return res.status(404).json({ error: 'IP Camera feed details not found' });
    }

    const camera = camRes.rows[0];
    const imagePath = await captureSnapshot(camera.id, camera.rtspUrl, employee_id, 'SECURITY');

    await logAudit(
      'CCTV_MANUAL_TRIGGER',
      req.user?.employeeId || null,
      `Manual CCTV snapshot triggered for Camera ID ${camera_id} by Employee ${employee_id}`
    );

    return res.status(200).json({
      message: 'Frame captured successfully',
      snapshotPath: imagePath
    });

  } catch (error) {
    console.error('[CCTV Controller] Trigger snapshot error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

export async function getSnapshots(req: AuthenticatedRequest, res: Response) {
  try {
    const query = `
      SELECT id, camera_id, employee_id, attendance_id, image_url, captured_at, event_type
      FROM cctv_snapshots
      ORDER BY captured_at DESC
      LIMIT 100;
    `;
    const result = await pool.query(query);
    return res.status(200).json({ snapshots: result.rows });
  } catch (error) {
    console.error('[CCTV Controller] Fetch snapshots error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
