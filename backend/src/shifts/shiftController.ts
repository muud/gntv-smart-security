import { Response } from 'express';
import pool from '../db';
import { logAudit } from '../audit/auditService';
import { AuthenticatedRequest } from '../auth/authMiddleware';

// List shifts
export async function getShifts(req: AuthenticatedRequest, res: Response) {
  try {
    const shiftsRes = await pool.query('SELECT * FROM shifts ORDER BY name ASC;');
    return res.status(200).json({ shifts: shiftsRes.rows });
  } catch (error) {
    console.error('[Shift Controller] Get shifts error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// Create shift
export async function createShift(req: AuthenticatedRequest, res: Response) {
  try {
    const { name, start_time, end_time, grace_period } = req.body;

    if (!name || !start_time || !end_time) {
      return res.status(400).json({ error: 'Shift Name, Start Time, and End Time are required' });
    }

    const checkName = await pool.query('SELECT id FROM shifts WHERE name = $1;', [name]);
    if (checkName.rows.length > 0) {
      return res.status(400).json({ error: 'Shift name already exists' });
    }

    const newShift = await pool.query(`
      INSERT INTO shifts (name, start_time, end_time, grace_period)
      VALUES ($1, $2, $3, COALESCE($4, 15))
      RETURNING *;
    `, [name, start_time, end_time, grace_period || 15]);

    await logAudit('SHIFT_CREATED', req.user?.employeeId || null, `Created shift: ${name} (${start_time} - ${end_time})`);

    return res.status(201).json({ message: 'Shift created successfully', shift: newShift.rows[0] });
  } catch (error) {
    console.error('[Shift Controller] Create shift error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// Assign shift to employee or department
export async function assignShift(req: AuthenticatedRequest, res: Response) {
  try {
    const { shift_id, employee_id, department } = req.body;

    if (!shift_id) {
      return res.status(400).json({ error: 'Shift ID is required' });
    }

    // Verify shift exists
    const checkShift = await pool.query('SELECT name FROM shifts WHERE id = $1;', [shift_id]);
    if (checkShift.rows.length === 0) {
      return res.status(404).json({ error: 'Shift not found' });
    }
    const shiftName = checkShift.rows[0].name;

    if (employee_id) {
      // Assign to individual
      const empRes = await pool.query('UPDATE employees SET shift_id = $1 WHERE employee_id = $2 RETURNING employee_id;', [shift_id, employee_id]);
      if (empRes.rows.length === 0) {
        return res.status(404).json({ error: 'Employee not found' });
      }
      await logAudit('SHIFT_ASSIGNED', req.user?.employeeId || null, `Assigned shift "${shiftName}" to employee: ${employee_id}`);
      return res.status(200).json({ message: `Shift successfully assigned to employee: ${employee_id}` });
    } else if (department) {
      // Assign to entire department
      await pool.query('UPDATE employees SET shift_id = $1 WHERE department = $2;', [shift_id, department]);
      await logAudit('SHIFT_ASSIGNED_DEPT', req.user?.employeeId || null, `Assigned shift "${shiftName}" to department: ${department}`);
      return res.status(200).json({ message: `Shift successfully assigned to department: ${department}` });
    }

    return res.status(400).json({ error: 'Please specify employee_id or department for assignment' });
  } catch (error) {
    console.error('[Shift Controller] Assign shift error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
