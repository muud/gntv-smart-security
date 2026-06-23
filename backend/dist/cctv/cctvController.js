"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCameras = getCameras;
exports.addCamera = addCamera;
exports.triggerManualSnapshot = triggerManualSnapshot;
exports.getSnapshots = getSnapshots;
const db_1 = __importDefault(require("../db"));
const cctvService_1 = require("./cctvService");
const auditService_1 = require("../audit/auditService");
async function getCameras(req, res) {
    try {
        const query = 'SELECT id, camera_name, location, rtsp_url, status, created_at FROM cctv_cameras ORDER BY camera_name ASC;';
        const result = await db_1.default.query(query);
        return res.status(200).json({ cameras: result.rows });
    }
    catch (error) {
        console.error('[CCTV Controller] Fetch cameras error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function addCamera(req, res) {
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
        const result = await db_1.default.query(insertQuery, [
            camera_name,
            location,
            rtsp_url,
            status || 'active'
        ]);
        await (0, auditService_1.logAudit)('CCTV_CAMERA_ADDED', req.user?.employeeId || null, `Registered new CCTV camera feed: ${camera_name} (ID: ${result.rows[0].id})`);
        return res.status(251).json({
            message: 'CCTV Camera registered successfully',
            camera: result.rows[0]
        });
    }
    catch (error) {
        console.error('[CCTV Controller] Add camera error:', error);
        if (error.code === '23505') { // Unique constraint violation
            return res.status(400).json({ error: 'A camera with this name already exists' });
        }
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function triggerManualSnapshot(req, res) {
    try {
        const { camera_id, employee_id } = req.body;
        if (!camera_id || !employee_id) {
            return res.status(400).json({ error: 'Camera ID and Employee ID are required to capture frame' });
        }
        // Query camera details
        const camQuery = 'SELECT id, camera_name, rtsp_url FROM cctv_cameras WHERE id = $1;';
        const camRes = await db_1.default.query(camQuery, [camera_id]);
        if (camRes.rows.length === 0) {
            return res.status(404).json({ error: 'IP Camera feed details not found' });
        }
        const camera = camRes.rows[0];
        const imagePath = await (0, cctvService_1.captureSnapshot)(camera.id, camera.rtspUrl, employee_id, 'SECURITY');
        await (0, auditService_1.logAudit)('CCTV_MANUAL_TRIGGER', req.user?.employeeId || null, `Manual CCTV snapshot triggered for Camera ID ${camera_id} by Employee ${employee_id}`);
        return res.status(200).json({
            message: 'Frame captured successfully',
            snapshotPath: imagePath
        });
    }
    catch (error) {
        console.error('[CCTV Controller] Trigger snapshot error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function getSnapshots(req, res) {
    try {
        const query = `
      SELECT id, camera_id, employee_id, attendance_id, image_url, captured_at, event_type
      FROM cctv_snapshots
      ORDER BY captured_at DESC
      LIMIT 100;
    `;
        const result = await db_1.default.query(query);
        return res.status(200).json({ snapshots: result.rows });
    }
    catch (error) {
        console.error('[CCTV Controller] Fetch snapshots error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
