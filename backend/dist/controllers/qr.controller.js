"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateScan = validateScan;
const db_1 = __importDefault(require("../config/db"));
const crypto_1 = require("../utils/crypto");
const geofence_1 = require("../utils/geofence");
const audit_1 = require("../utils/audit");
const websocket_1 = require("../services/websocket");
const cctvService_1 = require("../services/cctvService");
// Define department restrictions for access control
const AREA_RESTRICTIONS = {
    'Server Room': ['IT', 'Engineering', 'Admin'],
    'Studio': ['Production', 'Creative', 'Anchor', 'Editorial', 'IT'],
    'Newsroom': ['Editorial', 'Anchor', 'IT', 'Production'],
    'Editing rooms': ['Production', 'Creative', 'IT'],
    'Production area': ['Production', 'Creative', 'IT']
};
async function validateScan(req, res) {
    try {
        const { token, lat, lng, deviceFingerprint, areaName } = req.body;
        if (!token) {
            return res.status(400).json({ error: 'QR Token is required' });
        }
        if (!req.user || !req.user.employeeId) {
            return res.status(401).json({ error: 'Authenticated employee context required' });
        }
        const employeeId = req.user.employeeId;
        // 1. Decrypt Token
        const payload = (0, crypto_1.decryptToken)(token);
        if (!payload) {
            await (0, audit_1.logAudit)(req.user.id, 'SCAN_FAILED', { reason: 'Decryption failed', token }, req.ip);
            return res.status(400).json({ error: 'Invalid QR code signature or corrupted token' });
        }
        // 2. Validate Time Window (10-30 seconds expiration, allowing small server time drift)
        const now = Date.now();
        const tokenAgeSec = (now - payload.timestamp) / 1000;
        if (tokenAgeSec > 30 || tokenAgeSec < -5) {
            await (0, audit_1.logAudit)(req.user.id, 'SCAN_FAILED', { reason: 'Token expired', tokenAgeSec, payload }, req.ip);
            return res.status(400).json({ error: 'QR Code has expired. Please scan the current rotating QR' });
        }
        // 3. Validate GPS Geofencing
        if (lat !== undefined && lng !== undefined) {
            const { within, distance } = (0, geofence_1.isWithinGeofence)(parseFloat(lat), parseFloat(lng));
            if (!within) {
                // Create Geofence Violation Alert in SecurityAlerts table
                await db_1.default.securityAlert.create({
                    data: {
                        type: 'GEOFENCE_VIOLATION',
                        severity: 'HIGH',
                        details: `Geofence breach: Employee accessed system from ${Math.round(distance)}m away. Coordinates: ${lat}, ${lng}`
                    }
                });
                await (0, audit_1.logAudit)(req.user.id, 'SCAN_FAILED_GEOFENCE', { reason: 'Outside radius', distance, lat, lng, allowedRadius: 50 }, req.ip);
                return res.status(400).json({
                    error: `Geofencing verification failed. You are ${Math.round(distance)}m away from GNTV premises (maximum allowed: 50m)`
                });
            }
        }
        else {
            return res.status(400).json({ error: 'GPS location coordinates are required for verification' });
        }
        // 4. Validate and invalidate session (Anti-Replay Protection)
        const session = await db_1.default.qRSession.findUnique({
            where: { id: payload.sessionId }
        });
        if (!session) {
            return res.status(400).json({ error: 'QR session not found or unregistered' });
        }
        if (session.isUsed) {
            // Create Replay Attempt Alert
            await db_1.default.securityAlert.create({
                data: {
                    type: 'REPLAY_ATTEMPT',
                    severity: 'HIGH',
                    details: `Replay attack detected: QR code session ${payload.sessionId} scanned multiple times.`
                }
            });
            await (0, audit_1.logAudit)(req.user.id, 'REPLAY_ATTEMPT', { sessionId: payload.sessionId }, req.ip);
            return res.status(400).json({ error: 'This QR code has already been scanned. Re-scan is prevented' });
        }
        // Update session to Used immediately to prevent parallel replay
        await db_1.default.qRSession.update({
            where: { id: payload.sessionId },
            data: { isUsed: true }
        });
        // Fetch employee details
        const employee = await db_1.default.employee.findUnique({
            where: { id: employeeId },
            include: { department: true, shift: true, devices: true }
        });
        if (!employee) {
            return res.status(404).json({ error: 'Employee details not found' });
        }
        const employeeName = `${employee.firstName} ${employee.lastName}`;
        // 5. Device Fingerprint Verification
        if (deviceFingerprint) {
            const knownDevices = employee.devices;
            if (knownDevices.length === 0) {
                // Register the first device automatically as trusted
                await db_1.default.device.create({
                    data: {
                        employeeId,
                        fingerprint: deviceFingerprint,
                        deviceName: 'Registered Mobile Device',
                        isTrusted: true
                    }
                });
            }
            else {
                const matchesFingerprint = knownDevices.some(d => d.fingerprint === deviceFingerprint && d.isTrusted);
                if (!matchesFingerprint) {
                    // Log a Device Mismatch Alert
                    await db_1.default.securityAlert.create({
                        data: {
                            type: 'DEVICE_MISMATCH',
                            severity: 'MEDIUM',
                            details: `Device mismatch alert: Employee ${employeeName} checked in using an untrusted or new fingerprint: ${deviceFingerprint}`
                        }
                    });
                    // Save device registration request as untrusted for records
                    const exists = knownDevices.find(d => d.fingerprint === deviceFingerprint);
                    if (!exists) {
                        await db_1.default.device.create({
                            data: {
                                employeeId,
                                fingerprint: deviceFingerprint,
                                deviceName: 'New Untrusted Device',
                                isTrusted: false
                            }
                        });
                    }
                    await (0, audit_1.logAudit)(req.user.id, 'DEVICE_WARNING', { deviceFingerprint }, req.ip);
                }
            }
        }
        // 6. Access Control Routing vs Standard Check-in
        if (areaName && areaName !== 'Main office') {
            const restrictedDeps = AREA_RESTRICTIONS[areaName];
            let hasAccess = false;
            if (!restrictedDeps) {
                hasAccess = true;
            }
            else {
                hasAccess = restrictedDeps.includes(employee.department.name) || req.user.role === 'SUPER_ADMIN';
            }
            // Record physical access log
            await db_1.default.accessLog.create({
                data: {
                    employeeId,
                    areaName,
                    status: hasAccess ? 'GRANTED' : 'DENIED',
                    reason: hasAccess ? null : `Access restricted to ${restrictedDeps?.join(', ')} departments`
                }
            });
            await (0, audit_1.logAudit)(req.user.id, hasAccess ? 'ACCESS_GRANTED' : 'ACCESS_DENIED', { areaName, department: employee.department.name }, req.ip);
            if (!hasAccess) {
                return res.status(403).json({
                    error: `Access denied to ${areaName}. Your department (${employee.department.name}) does not have access permissions`
                });
            }
            // Trigger CCTV Snapshot for Proof of Entry (e.g. Studio Camera or Server Room Camera)
            const cameraName = areaName === 'Studio' ? 'Camera 2: Studio wide view' : `Camera: ${areaName}`;
            const snapshot = await (0, cctvService_1.captureCameraSnapshot)(cameraName, employeeName);
            return res.status(200).json({
                message: `Access to ${areaName} granted successfully. Gate unlocked`,
                area: areaName,
                granted: true,
                snapshotUrl: snapshot?.imagePath
            });
        }
        // 7. Standard Attendance Check-In / Check-Out
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        // Check if employee already checked in today
        const existingLog = await db_1.default.attendanceLog.findUnique({
            where: {
                employeeId_date: {
                    employeeId,
                    date: today
                }
            }
        });
        // Determine camera based on location / default lobby
        const cameraName = 'Camera 1: Main entrance';
        const snapshot = await (0, cctvService_1.captureCameraSnapshot)(cameraName, employeeName);
        if (!existingLog) {
            // Perform Check-in
            let status = 'PRESENT';
            let lateMinutes = 0;
            if (employee.shift) {
                const checkInTime = new Date();
                const [shiftHour, shiftMin] = employee.shift.startTime.split(':').map(Number);
                const shiftStart = new Date();
                shiftStart.setHours(shiftHour, shiftMin, 0, 0);
                const diffMs = checkInTime.getTime() - shiftStart.getTime();
                const diffMin = Math.floor(diffMs / 60000);
                if (diffMin > employee.shift.gracePeriod) {
                    status = 'LATE';
                    lateMinutes = diffMin;
                }
            }
            const newLog = await db_1.default.attendanceLog.create({
                data: {
                    employeeId,
                    date: today,
                    checkIn: new Date(),
                    status,
                    lateMinutes,
                    deviceFingerprint,
                    latitude: parseFloat(lat),
                    longitude: parseFloat(lng),
                    snapshotId: snapshot?.snapshotId
                }
            });
            (0, websocket_1.broadcastCheckIn)(employeeName, employee.department.name, status);
            await (0, audit_1.logAudit)(req.user.id, 'ATTENDANCE_CHECKIN', { status, lateMinutes, snapshotId: snapshot?.snapshotId }, req.ip);
            return res.status(200).json({
                message: 'Checked in successfully',
                attendance: newLog,
                employeeName,
                snapshotUrl: snapshot?.imagePath
            });
        }
        else {
            // Check-out (update checking log checkout time)
            const updatedLog = await db_1.default.attendanceLog.update({
                where: {
                    employeeId_date: {
                        employeeId,
                        date: today
                    }
                },
                data: {
                    checkOut: new Date(),
                    snapshotId: snapshot?.snapshotId
                }
            });
            let overtimeMin = 0;
            if (updatedLog.checkIn && updatedLog.checkOut) {
                const workedMs = updatedLog.checkOut.getTime() - updatedLog.checkIn.getTime();
                const workedHours = workedMs / 3600000;
                if (workedHours > 8) {
                    overtimeMin = Math.round((workedHours - 8) * 60);
                    await db_1.default.attendanceLog.update({
                        where: { id: updatedLog.id },
                        data: { overtimeMin }
                    });
                }
            }
            await (0, audit_1.logAudit)(req.user.id, 'ATTENDANCE_CHECKOUT', { overtimeMin, snapshotId: snapshot?.snapshotId }, req.ip);
            return res.status(200).json({
                message: 'Checked out successfully',
                attendance: { ...updatedLog, overtimeMin },
                employeeName,
                snapshotUrl: snapshot?.imagePath
            });
        }
    }
    catch (error) {
        console.error('Scan validation error:', error);
        return res.status(500).json({ error: error.message || 'Internal server error' });
    }
}
