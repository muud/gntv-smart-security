import { Request, Response } from 'express';
import pool from '../db';
import bcrypt from 'bcryptjs';
import { logAudit } from '../audit/auditService';
import { AuthenticatedRequest } from '../auth/authMiddleware';

// Get single employee full profile (with relations)
export async function getEmployeeProfile(req: AuthenticatedRequest, res: Response) {
  try {
    const { id } = req.params;

    // 1. Fetch employee & shift info
    const empRes = await pool.query(`
      SELECT e.*, s.name as shift_name, s.start_time, s.end_time 
      FROM employees e
      LEFT JOIN shifts s ON e.shift_id = s.id
      WHERE e.employee_id = $1;
    `, [id]);

    if (empRes.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    const employee = empRes.rows[0];

    // 2. Fetch documents
    const docRes = await pool.query('SELECT * FROM employee_documents WHERE employee_id = $1 ORDER BY uploaded_at DESC;', [id]);
    
    // 3. Fetch tasks
    const taskRes = await pool.query('SELECT * FROM tasks WHERE employee_id = $1 ORDER BY created_at DESC;', [id]);

    // 4. Fetch trainings
    const trainingRes = await pool.query('SELECT * FROM training_records WHERE employee_id = $1 ORDER BY completed_at DESC;', [id]);

    // 5. Fetch performance records
    const perfRes = await pool.query('SELECT * FROM performance_records WHERE employee_id = $1 ORDER BY period_end DESC LIMIT 5;', [id]);

    return res.status(200).json({
      employee,
      documents: docRes.rows,
      tasks: taskRes.rows,
      trainings: trainingRes.rows,
      performance: perfRes.rows
    });
  } catch (error) {
    console.error('[Employee Controller] Get profile error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// HR onboarding / Add Employee
export async function createEmployee(req: AuthenticatedRequest, res: Response) {
  try {
    const {
      employee_id,
      full_name,
      email,
      phone,
      department,
      role,
      job_title,
      employment_type,
      joining_date,
      emergency_contact,
      shift_id
    } = req.body;

    if (!employee_id || !full_name || !email || !department || !role) {
      return res.status(400).json({ error: 'ID, Full Name, Email, Department, and Role are required' });
    }

    // Check if employee code or email already exists
    const checkRes = await pool.query('SELECT employee_id FROM employees WHERE employee_id = $1 OR email = $2;', [employee_id, email]);
    if (checkRes.rows.length > 0) {
      return res.status(400).json({ error: 'Employee ID or Email already exists in GNTV database' });
    }

    // Insert into employees table
    await pool.query(`
      INSERT INTO employees (employee_id, full_name, email, phone, department, role, status, job_title, employment_type, joining_date, emergency_contact, shift_id)
      VALUES ($1, $2, $3, $4, $5, $6, 'active', $7, $8, COALESCE($9, CURRENT_DATE), $10, $11);
    `, [
      employee_id,
      full_name,
      email,
      phone || '',
      department,
      role,
      job_title || 'Staff',
      employment_type || 'Full-Time',
      joining_date || null,
      emergency_contact || '',
      shift_id || null
    ]);

    // Create user login record (default password: Test@GNTV2024)
    const passwordHash = await bcrypt.hash('Test@GNTV2024', 10);
    await pool.query(`
      INSERT INTO users (employee_id, password_hash, role)
      VALUES ($1, $2, $3);
    `, [employee_id, passwordHash, role]);

    // Generate onboarding tasks automatically
    const onboardingTasks = [
      { title: 'HR Paperwork & ID Issue', desc: 'Complete profile documentation and print smart QR physical card.' },
      { title: 'IT Credentials Setup', desc: 'Activate GNTV network access, emails, and workstation connections.' },
      { title: 'General Safety Training', desc: 'Review corporate access rules and security protocol guidelines.' }
    ];

    for (const task of onboardingTasks) {
      await pool.query(`
        INSERT INTO tasks (title, description, employee_id, status, due_date)
        VALUES ($1, $2, $3, 'PENDING', CURRENT_DATE + 7);
      `, [task.title, task.desc, employee_id]);
    }

    // Seed default training completion record
    await pool.query(`
      INSERT INTO training_records (employee_id, course_name, status)
      VALUES ($1, 'Corporate Information Security Protocol', 'IN_PROGRESS');
    `, [employee_id]);

    await logAudit('EMPLOYEE_ONBOARDED', req.user?.employeeId || null, `Onboarded new employee: ${full_name} (${employee_id})`);

    return res.status(201).json({ message: 'Employee successfully onboarded', employee_id });
  } catch (error) {
    console.error('[Employee Controller] Create employee error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// Edit Employee details
export async function updateEmployee(req: AuthenticatedRequest, res: Response) {
  try {
    const { id } = req.params;
    const {
      full_name,
      email,
      phone,
      department,
      role,
      job_title,
      employment_type,
      emergency_contact,
      shift_id,
      status
    } = req.body;

    // Verify employee exists
    const checkRes = await pool.query('SELECT employee_id FROM employees WHERE employee_id = $1;', [id]);
    if (checkRes.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    // Update employees details
    await pool.query(`
      UPDATE employees SET
        full_name = COALESCE($1, full_name),
        email = COALESCE($2, email),
        phone = COALESCE($3, phone),
        department = COALESCE($4, department),
        role = COALESCE($5, role),
        job_title = COALESCE($6, job_title),
        employment_type = COALESCE($7, employment_type),
        emergency_contact = COALESCE($8, emergency_contact),
        shift_id = $9,
        status = COALESCE($10, status)
      WHERE employee_id = $11;
    `, [
      full_name || null,
      email || null,
      phone || null,
      department || null,
      role || null,
      job_title || null,
      employment_type || null,
      emergency_contact || null,
      shift_id || null,
      status || null,
      id
    ]);

    // Sync role & status in users table
    if (role || status) {
      const userRole = role || 'EMPLOYEE';
      await pool.query(`
        UPDATE users SET role = $1 WHERE employee_id = $2;
      `, [userRole, id]);
    }

    await logAudit('EMPLOYEE_UPDATED', req.user?.employeeId || null, `Updated employee profile info: ${id}`);
    
    return res.status(200).json({ message: 'Employee profile updated successfully' });
  } catch (error) {
    console.error('[Employee Controller] Update employee error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// Delete Employee
export async function deleteEmployee(req: AuthenticatedRequest, res: Response) {
  try {
    const { id } = req.params;
    
    const deleteRes = await pool.query('DELETE FROM employees WHERE employee_id = $1 RETURNING employee_id;', [id]);
    if (deleteRes.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    await logAudit('EMPLOYEE_DELETED', req.user?.employeeId || null, `Removed employee from database: ${id}`);
    
    return res.status(200).json({ message: 'Employee profile deleted successfully' });
  } catch (error) {
    console.error('[Employee Controller] Delete employee error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// Upload document metadata
export async function uploadDocument(req: AuthenticatedRequest, res: Response) {
  try {
    const { employee_id, document_name, document_url } = req.body;

    if (!employee_id || !document_name || !document_url) {
      return res.status(400).json({ error: 'Employee ID, Document Name, and Document URL are required' });
    }

    const docInsert = await pool.query(`
      INSERT INTO employee_documents (employee_id, document_name, document_url)
      VALUES ($1, $2, $3)
      RETURNING *;
    `, [employee_id, document_name, document_url]);

    await logAudit('DOCUMENT_UPLOADED', req.user?.employeeId || null, `Uploaded document "${document_name}" for: ${employee_id}`);

    return res.status(201).json({ message: 'Document registered successfully', document: docInsert.rows[0] });
  } catch (error) {
    console.error('[Employee Controller] Document upload error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
