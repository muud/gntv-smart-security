import pool from './index';

export async function runMigrations() {
  console.log('[Migration] Checking and applying database extensions...');
  try {
    // 1. Alter employees table to add new profile fields
    await pool.query(`
      ALTER TABLE employees 
      ADD COLUMN IF NOT EXISTS profile_photo VARCHAR(255),
      ADD COLUMN IF NOT EXISTS job_title VARCHAR(100) DEFAULT 'Staff',
      ADD COLUMN IF NOT EXISTS employment_type VARCHAR(50) DEFAULT 'Full-Time',
      ADD COLUMN IF NOT EXISTS joining_date DATE DEFAULT CURRENT_DATE,
      ADD COLUMN IF NOT EXISTS emergency_contact TEXT;
    `);

    // 2. Create shifts table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS shifts (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) UNIQUE NOT NULL,
        start_time TIME NOT NULL,
        end_time TIME NOT NULL,
        grace_period INTEGER DEFAULT 15,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 3. Add shift_id to employees reference
    await pool.query(`
      ALTER TABLE employees 
      ADD COLUMN IF NOT EXISTS shift_id INTEGER REFERENCES shifts(id) ON DELETE SET NULL;
    `);

    // 4. Create leave_requests table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS leave_requests (
        id SERIAL PRIMARY KEY,
        employee_id VARCHAR(50) REFERENCES employees(employee_id) ON DELETE CASCADE,
        leave_type VARCHAR(50) NOT NULL CHECK (leave_type IN ('Annual', 'Sick', 'Emergency')),
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        reason TEXT,
        status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
        approved_by VARCHAR(50) REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 5. Create employee_documents table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS employee_documents (
        id SERIAL PRIMARY KEY,
        employee_id VARCHAR(50) REFERENCES employees(employee_id) ON DELETE CASCADE,
        document_name VARCHAR(150) NOT NULL,
        document_url TEXT NOT NULL,
        uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 6. Create tasks table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS tasks (
        id SERIAL PRIMARY KEY,
        title VARCHAR(150) NOT NULL,
        description TEXT,
        employee_id VARCHAR(50) REFERENCES employees(employee_id) ON DELETE CASCADE,
        status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED')),
        due_date DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 7. Create training_records table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS training_records (
        id SERIAL PRIMARY KEY,
        employee_id VARCHAR(50) REFERENCES employees(employee_id) ON DELETE CASCADE,
        course_name VARCHAR(150) NOT NULL,
        completed_at DATE,
        status VARCHAR(20) DEFAULT 'COMPLETED' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 8. Create performance_records table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS performance_records (
        id SERIAL PRIMARY KEY,
        employee_id VARCHAR(50) REFERENCES employees(employee_id) ON DELETE CASCADE,
        attendance_score DOUBLE PRECISION DEFAULT 100.0,
        punctuality_score DOUBLE PRECISION DEFAULT 100.0,
        completed_tasks_count INTEGER DEFAULT 0,
        manager_feedback TEXT,
        period_start DATE NOT NULL,
        period_end DATE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Seed default shifts if none exist
    const shiftsCount = await pool.query('SELECT COUNT(*) FROM shifts;');
    if (parseInt(shiftsCount.rows[0].count, 10) === 0) {
      console.log('[Migration] Seeding default shifts...');
      await pool.query(`
        INSERT INTO shifts (name, start_time, end_time, grace_period) VALUES
        ('News Shift', '06:00:00', '14:00:00', 15),
        ('Production Shift', '09:00:00', '18:00:00', 15),
        ('Night Editing', '18:00:00', '00:00:00', 15)
        ON CONFLICT DO NOTHING;
      `);
    }

    // 9. Alter employees to add dob and permission_level
    await pool.query(`
      ALTER TABLE employees
      ADD COLUMN IF NOT EXISTS date_of_birth DATE,
      ADD COLUMN IF NOT EXISTS permission_level INTEGER DEFAULT 1;
    `);

    // Alter access_logs constraint to allow new area names
    await pool.query(`
      ALTER TABLE access_logs DROP CONSTRAINT IF EXISTS access_logs_access_area_check;
    `);

    // 10. Create access_permissions table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS access_permissions (
        id SERIAL PRIMARY KEY,
        employee_id VARCHAR(50) REFERENCES employees(employee_id) ON DELETE CASCADE,
        area_name VARCHAR(100) NOT NULL,
        permission VARCHAR(10) NOT NULL DEFAULT 'ALLOW' CHECK (permission IN ('ALLOW', 'DENY')),
        UNIQUE(employee_id, area_name)
      );
    `);

    // 11. Create employee_qrs table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS employee_qrs (
        id SERIAL PRIMARY KEY,
        employee_id VARCHAR(50) REFERENCES employees(employee_id) ON DELETE CASCADE UNIQUE,
        qr_token TEXT NOT NULL UNIQUE,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 12. Create visitor_logs table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS visitor_logs (
        id SERIAL PRIMARY KEY,
        visitor_name VARCHAR(150) NOT NULL,
        phone VARCHAR(50) NOT NULL,
        purpose TEXT NOT NULL,
        person_to_visit VARCHAR(150) NOT NULL,
        check_in_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        check_out_time TIMESTAMP,
        pass_token TEXT NOT NULL,
        is_active BOOLEAN DEFAULT true
      );
    `);

    // Add indexes for new tables
    await pool.query('CREATE INDEX IF NOT EXISTS idx_access_permissions_emp ON access_permissions(employee_id);');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_employee_qrs_emp ON employee_qrs(employee_id);');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_employee_qrs_token ON employee_qrs(qr_token);');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_visitor_logs_token ON visitor_logs(pass_token);');

    console.log('[Migration] Database migrations applied successfully.');
  } catch (err) {
    console.error('[Migration Error] Failed to run database migrations:', err);
    throw err;
  }
}

