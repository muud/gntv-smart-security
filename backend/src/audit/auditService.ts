import pool from '../db';

export async function logAudit(
  actionType: string,
  employeeId: string | number | null,
  description: string
) {
  try {
    const insertQuery = `
      INSERT INTO audit_logs (action_type, employee_id, description, created_at)
      VALUES ($1, $2, $3, NOW())
      RETURNING id;
    `;
    const res = await pool.query(insertQuery, [actionType, employeeId, description]);
    console.log(`[Audit Service] Security event logged (ID: ${res.rows[0].id}) - Action: ${actionType}`);
  } catch (error) {
    console.error('[Audit Service] Failed to save security audit log:', error);
  }
}
