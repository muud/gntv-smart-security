import pool from '../db';
import { broadcast } from '../services/websocket';

export async function createSecurityAlert(
  type: string,
  severity: 'LOW' | 'MEDIUM' | 'HIGH',
  details: string
) {
  try {
    const insertQuery = `
      INSERT INTO security_alerts (type, severity, details, is_resolved, created_at)
      VALUES ($1, $2, $3, false, NOW())
      RETURNING id, type, severity, details, is_resolved as "isResolved", created_at as "createdAt";
    `;
    const res = await pool.query(insertQuery, [type, severity, details]);
    const alert = res.rows[0];
    
    console.log(`[Security Alert] Incident created: ${type} - ${severity}`);

    // Broadcast update signal so admin dashboard SWR re-fetches
    broadcast({
      type: 'LIVE_CHECKIN', // Under this type, admin dashboard triggers mutateStats() and mutateAlerts()
      employeeName: 'Security System',
      department: type,
      status: severity,
      timestamp: new Date().toISOString()
    });

    return alert;
  } catch (error) {
    console.error('[Security Alert Service] Failed to create security alert:', error);
  }
}
