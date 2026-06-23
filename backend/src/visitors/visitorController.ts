import { Response } from 'express';
import pool from '../db';
import { logAudit } from '../audit/auditService';
import { AuthenticatedRequest } from '../auth/authMiddleware';
import { encryptVisitorPass } from '../utils/qrCrypto';

/**
 * Register a visitor and generate a temporary pass (Module 6)
 */
export async function registerVisitor(req: AuthenticatedRequest, res: Response) {
  try {
    const { visitor_name, phone, purpose, person_to_visit } = req.body;

    if (!visitor_name || !phone || !purpose || !person_to_visit) {
      return res.status(400).json({ error: 'Visitor name, phone, purpose, and person to visit are required' });
    }

    // 1. Insert visitor record into visitor_logs (initially check_in_time is set to NOW(), check_out_time is null)
    // We also generate a temporary pass token and store it.
    // Wait, to encrypt visitor pass we first need the visitor ID, so we do it in a transaction.
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const insertQuery = `
        INSERT INTO visitor_logs (visitor_name, phone, purpose, person_to_visit, check_in_time, pass_token)
        VALUES ($1, $2, $3, $4, NOW(), 'TEMP_TOKEN')
        RETURNING id, check_in_time;
      `;
      const insertRes = await client.query(insertQuery, [
        visitor_name,
        phone,
        purpose,
        person_to_visit
      ]);

      const visitorId = insertRes.rows[0].id;

      // 2. Generate secure encrypted visitor pass token
      const passToken = encryptVisitorPass(visitorId);

      // 3. Update the record with the generated pass token
      await client.query(`
        UPDATE visitor_logs
        SET pass_token = $1
        WHERE id = $2;
      `, [passToken, visitorId]);

      await client.query('COMMIT');

      await logAudit('VISITOR_REGISTERED', req.user?.employeeId || null, `Registered visitor: ${visitor_name} to visit ${person_to_visit}`);

      return res.status(201).json({
        message: 'Visitor registered successfully. Pass generated.',
        visitor: {
          id: visitorId,
          visitor_name,
          phone,
          purpose,
          person_to_visit,
          check_in_time: insertRes.rows[0].check_in_time,
          pass_token: passToken
        }
      });
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('[Visitor Controller] Register visitor error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * List all visitor logs
 */
export async function listVisitors(req: AuthenticatedRequest, res: Response) {
  try {
    const listRes = await pool.query('SELECT * FROM visitor_logs ORDER BY check_in_time DESC;');
    return res.status(200).json({ visitors: listRes.rows });
  } catch (error) {
    console.error('[Visitor Controller] List visitors error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Log visitor checkout
 */
export async function checkoutVisitor(req: AuthenticatedRequest, res: Response) {
  try {
    const { id } = req.params;

    const checkoutRes = await pool.query(`
      UPDATE visitor_logs
      SET check_out_time = NOW(), is_active = false
      WHERE id = $1 AND check_out_time IS NULL
      RETURNING *;
    `, [id]);

    if (checkoutRes.rows.length === 0) {
      return res.status(404).json({ error: 'Visitor not found or already checked out' });
    }

    await logAudit('VISITOR_CHECKED_OUT', req.user?.employeeId || null, `Checked out visitor ID: ${id}`);

    return res.status(200).json({
      message: 'Visitor checked out successfully',
      visitor: checkoutRes.rows[0]
    });
  } catch (error) {
    console.error('[Visitor Controller] Checkout visitor error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
