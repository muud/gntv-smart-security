import { Response } from 'express';
import pool from '../db';
import bcrypt from 'bcryptjs';
import { logAudit } from '../audit/auditService';
import { AuthenticatedRequest } from '../auth/authMiddleware';
import { encryptQR } from '../utils/qrCrypto';

/**
 * Auto-generate sequential employee code: GNTV-XXXX (e.g. GNTV-0004)
 */
async function generateEmployeeId(): Promise<string> {
  const res = await pool.query("SELECT employee_id FROM employees WHERE employee_id LIKE 'GNTV-%';");
  let maxNum = 0;
  for (const row of res.rows) {
    const parts = row.employee_id.split('-');
    if (parts.length === 2) {
      const num = parseInt(parts[1], 10);
      if (!isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }
  const nextNum = maxNum + 1;
  return `GNTV-${nextNum.toString().padStart(4, '0')}`;
}

/**
 * Register a new employee (Module 1, 2)
 */
export async function registerEmployee(req: AuthenticatedRequest, res: Response) {
  const client = await pool.connect();
  try {
    const {
      full_name,
      profile_photo,
      phone,
      email,
      date_of_birth,
      department,
      job_title,
      employment_type,
      joining_date,
      status,
      role,
      permission_level,
      access_areas
    } = req.body;

    if (!full_name || !email || !department || !role) {
      return res.status(400).json({ error: 'Full Name, Email, Department, and Role are required' });
    }

    // Check if email already exists
    const emailCheck = await client.query('SELECT employee_id FROM employees WHERE email = $1;', [email]);
    if (emailCheck.rows.length > 0) {
      return res.status(400).json({ error: 'An employee with this email already exists' });
    }

    await client.query('BEGIN');

    // 1. Generate unique employee code
    const generatedId = await generateEmployeeId();

    // 2. Insert into employees
    const empInsertQuery = `
      INSERT INTO employees (
        employee_id, full_name, email, phone, department, role, status,
        profile_photo, job_title, employment_type, joining_date, date_of_birth, permission_level
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, COALESCE($11, CURRENT_DATE), $12, $13)
      RETURNING *;
    `;
    const empRes = await client.query(empInsertQuery, [
      generatedId,
      full_name,
      email,
      phone || '',
      department,
      role,
      status || 'active',
      profile_photo || null,
      job_title || 'Staff',
      employment_type || 'Full-Time',
      joining_date || null,
      date_of_birth || null,
      permission_level ? parseInt(permission_level, 10) : 1
    ]);

    // 3. Create user account
    const defaultPassword = 'Test@GNTV2026';
    const passwordHash = await bcrypt.hash(defaultPassword, 10);
    await client.query(`
      INSERT INTO users (employee_id, password_hash, role)
      VALUES ($1, $2, $3);
    `, [generatedId, passwordHash, role]);

    // 4. Assign permissions / access areas
    let areasToAssign: string[] = [];
    if (access_areas) {
      if (Array.isArray(access_areas)) {
        areasToAssign = access_areas;
      } else if (typeof access_areas === 'string') {
        areasToAssign = access_areas.split(/[+,;\s]+/).map(a => a.trim()).filter(a => a.length > 0);
      }
    }

    for (const area of areasToAssign) {
      // Normalize name to UPPERCASE to fit access logs / constraints if needed, but let's store clean names
      await client.query(`
        INSERT INTO access_permissions (employee_id, area_name, permission)
        VALUES ($1, $2, 'ALLOW')
        ON CONFLICT (employee_id, area_name) DO NOTHING;
      `, [generatedId, area]);
    }

    // 5. Generate secure QR token
    const secureToken = encryptQR(generatedId);
    await client.query(`
      INSERT INTO employee_qrs (employee_id, qr_token, is_active)
      VALUES ($1, $2, true)
      ON CONFLICT (employee_id) DO UPDATE SET qr_token = EXCLUDED.qr_token, is_active = true;
    `, [generatedId, secureToken]);

    // 6. Create audit log
    await client.query(`
      INSERT INTO audit_logs (action_type, employee_id, description)
      VALUES ($1, $2, $3);
    `, ['EMPLOYEE_REGISTRATION', req.user?.employeeId || null, `Registered new employee: ${full_name} (${generatedId})`]);

    await client.query('COMMIT');

    return res.status(201).json({
      message: 'Employee successfully registered',
      employee: empRes.rows[0],
      qrToken: secureToken,
      defaultPassword
    });

  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('[Employee Registration Controller] Registration error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
}

/**
 * Get all employees list
 */
export async function listEmployees(req: AuthenticatedRequest, res: Response) {
  try {
    const listRes = await pool.query(`
      SELECT e.*, q.qr_token, q.is_active as qr_active
      FROM employees e
      LEFT JOIN employee_qrs q ON e.employee_id = q.employee_id
      ORDER BY e.full_name ASC;
    `);
    return res.status(200).json({ employees: listRes.rows });
  } catch (error) {
    console.error('[Employee Controller] List employees error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Get single employee profile
 */
export async function getEmployeeById(req: AuthenticatedRequest, res: Response) {
  try {
    const { id } = req.params;

    const empRes = await pool.query(`
      SELECT e.*, q.qr_token, q.is_active as qr_active
      FROM employees e
      LEFT JOIN employee_qrs q ON e.employee_id = q.employee_id
      WHERE e.employee_id = $1;
    `, [id]);

    if (empRes.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    const employee = empRes.rows[0];

    const permissionsRes = await pool.query('SELECT area_name, permission FROM access_permissions WHERE employee_id = $1;', [id]);
    const documentsRes = await pool.query('SELECT * FROM employee_documents WHERE employee_id = $1 ORDER BY uploaded_at DESC;', [id]);

    return res.status(200).json({
      employee,
      permissions: permissionsRes.rows,
      documents: documentsRes.rows
    });
  } catch (error) {
    console.error('[Employee Controller] Get employee by id error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Update employee details
 */
export async function updateEmployeeById(req: AuthenticatedRequest, res: Response) {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const {
      full_name,
      profile_photo,
      phone,
      email,
      date_of_birth,
      department,
      job_title,
      employment_type,
      joining_date,
      status,
      role,
      permission_level,
      access_areas
    } = req.body;

    // Verify employee exists
    const empCheck = await client.query('SELECT employee_id FROM employees WHERE employee_id = $1;', [id]);
    if (empCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    await client.query('BEGIN');

    // Update details
    await client.query(`
      UPDATE employees SET
        full_name = COALESCE($1, full_name),
        profile_photo = COALESCE($2, profile_photo),
        phone = COALESCE($3, phone),
        email = COALESCE($4, email),
        date_of_birth = COALESCE($5, date_of_birth),
        department = COALESCE($6, department),
        job_title = COALESCE($7, job_title),
        employment_type = COALESCE($8, employment_type),
        joining_date = COALESCE($9, joining_date),
        status = COALESCE($10, status),
        role = COALESCE($11, role),
        permission_level = COALESCE($12, permission_level)
      WHERE employee_id = $13;
    `, [
      full_name || null,
      profile_photo || null,
      phone || null,
      email || null,
      date_of_birth || null,
      department || null,
      job_title || null,
      employment_type || null,
      joining_date || null,
      status || null,
      role || null,
      permission_level ? parseInt(permission_level, 10) : null,
      id
    ]);

    // Sync role inside users table
    if (role) {
      await client.query('UPDATE users SET role = $1 WHERE employee_id = $2;', [role, id]);
    }

    // If access_areas specified, rewrite them
    if (access_areas) {
      // Delete old permissions
      await client.query('DELETE FROM access_permissions WHERE employee_id = $1;', [id]);

      let areasToAssign: string[] = [];
      if (Array.isArray(access_areas)) {
        areasToAssign = access_areas;
      } else if (typeof access_areas === 'string') {
        areasToAssign = access_areas.split(/[+,;\s]+/).map(a => a.trim()).filter(a => a.length > 0);
      }

      for (const area of areasToAssign) {
        await client.query(`
          INSERT INTO access_permissions (employee_id, area_name, permission)
          VALUES ($1, $2, 'ALLOW')
          ON CONFLICT (employee_id, area_name) DO NOTHING;
        `, [id, area]);
      }
    }

    // Log audit
    await client.query(`
      INSERT INTO audit_logs (action_type, employee_id, description)
      VALUES ($1, $2, $3);
    `, ['EMPLOYEE_UPDATED', req.user?.employeeId || null, `Updated employee profile: ${id}`]);

    await client.query('COMMIT');
    return res.status(200).json({ message: 'Employee profile updated successfully' });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[Employee Controller] Update employee error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
}

/**
 * Delete employee
 */
export async function deleteEmployeeById(req: AuthenticatedRequest, res: Response) {
  try {
    const { id } = req.params;

    const deleteRes = await pool.query('DELETE FROM employees WHERE employee_id = $1 RETURNING employee_id;', [id]);
    if (deleteRes.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    // Log audit
    await pool.query(`
      INSERT INTO audit_logs (action_type, employee_id, description)
      VALUES ($1, $2, $3);
    `, ['EMPLOYEE_DELETED', req.user?.employeeId || null, `Deleted employee profile & credentials: ${id}`]);

    return res.status(200).json({ message: 'Employee successfully deleted' });
  } catch (error) {
    console.error('[Employee Controller] Delete employee error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Generate secure QR identity (Module 4)
 */
export async function generateEmployeeQR(req: AuthenticatedRequest, res: Response) {
  try {
    const { employee_id } = req.body;

    if (!employee_id) {
      return res.status(400).json({ error: 'Employee ID is required' });
    }

    // Verify employee exists
    const empCheck = await pool.query('SELECT employee_id, status FROM employees WHERE employee_id = $1;', [employee_id]);
    if (empCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    if (empCheck.rows[0].status !== 'active') {
      return res.status(400).json({ error: 'Cannot generate QR for inactive employee' });
    }

    const secureToken = encryptQR(employee_id);

    // Save/update active QR token in employee_qrs
    await pool.query(`
      INSERT INTO employee_qrs (employee_id, qr_token, is_active)
      VALUES ($1, $2, true)
      ON CONFLICT (employee_id)
      DO UPDATE SET qr_token = EXCLUDED.qr_token, is_active = true, created_at = CURRENT_TIMESTAMP;
    `, [employee_id, secureToken]);

    await logAudit('QR_ROTATE', req.user?.employeeId || null, `Generated/rotated secure QR badge for employee: ${employee_id}`);

    return res.status(200).json({
      message: 'Secure QR identity generated successfully',
      employee_id,
      qrToken: secureToken
    });
  } catch (error) {
    console.error('[Employee Controller] Generate QR error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Revoke secure QR identity (Module 4, 9)
 */
export async function revokeEmployeeQR(req: AuthenticatedRequest, res: Response) {
  try {
    const { employee_id } = req.body;

    if (!employee_id) {
      return res.status(400).json({ error: 'Employee ID is required' });
    }

    const revokeRes = await pool.query(`
      UPDATE employee_qrs
      SET is_active = false
      WHERE employee_id = $1
      RETURNING id;
    `, [employee_id]);

    if (revokeRes.rows.length === 0) {
      return res.status(404).json({ error: 'No active QR identity found for this employee' });
    }

    await logAudit('QR_REVOKED', req.user?.employeeId || null, `Revoked QR badge for employee: ${employee_id}`);

    return res.status(200).json({
      message: 'Secure QR identity successfully revoked',
      employee_id
    });
  } catch (error) {
    console.error('[Employee Controller] Revoke QR error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
