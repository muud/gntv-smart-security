"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSecurityAlert = createSecurityAlert;
const db_1 = __importDefault(require("../db"));
const websocket_1 = require("../services/websocket");
async function createSecurityAlert(type, severity, details) {
    try {
        const insertQuery = `
      INSERT INTO security_alerts (type, severity, details, is_resolved, created_at)
      VALUES ($1, $2, $3, false, NOW())
      RETURNING id, type, severity, details, is_resolved as "isResolved", created_at as "createdAt";
    `;
        const res = await db_1.default.query(insertQuery, [type, severity, details]);
        const alert = res.rows[0];
        console.log(`[Security Alert] Incident created: ${type} - ${severity}`);
        // Broadcast update signal so admin dashboard SWR re-fetches
        (0, websocket_1.broadcast)({
            type: 'LIVE_CHECKIN', // Under this type, admin dashboard triggers mutateStats() and mutateAlerts()
            employeeName: 'Security System',
            department: type,
            status: severity,
            timestamp: new Date().toISOString()
        });
        return alert;
    }
    catch (error) {
        console.error('[Security Alert Service] Failed to create security alert:', error);
    }
}
