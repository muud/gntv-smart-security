"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = __importDefault(require("./index"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
async function seed() {
    console.log('[Seed] Initializing PostgreSQL database tables...');
    try {
        // 1. Create Departments table
        await index_1.default.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) UNIQUE NOT NULL,
        description TEXT
      );
    `);
        // 2. Create Employees table
        await index_1.default.query(`
      CREATE TABLE IF NOT EXISTS employees (
        employee_id VARCHAR(50) PRIMARY KEY,
        full_name VARCHAR(150) NOT NULL,
        email VARCHAR(150) UNIQUE NOT NULL,
        phone VARCHAR(50),
        department VARCHAR(100) NOT NULL,
        role VARCHAR(50) NOT NULL,
        status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
        // 3. Create Users table
        await index_1.default.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        employee_id VARCHAR(50) REFERENCES employees(employee_id) ON DELETE CASCADE,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL CHECK (role IN ('SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER', 'EMPLOYEE')),
        last_login TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
        // 4. Create QR Sessions table
        await index_1.default.query(`
      CREATE TABLE IF NOT EXISTS qr_sessions (
        id SERIAL PRIMARY KEY,
        session_token TEXT NOT NULL,
        location_id VARCHAR(100) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        expires_at TIMESTAMP NOT NULL,
        is_active BOOLEAN DEFAULT true
      );
    `);
        // 5. Create Attendance Logs table
        await index_1.default.query(`
      CREATE TABLE IF NOT EXISTS attendance_logs (
        id SERIAL PRIMARY KEY,
        employee_id VARCHAR(50) REFERENCES employees(employee_id) ON DELETE CASCADE,
        qr_session_id INTEGER REFERENCES qr_sessions(id) ON DELETE SET NULL,
        check_in_time TIMESTAMP NOT NULL,
        check_out_time TIMESTAMP,
        status VARCHAR(50) NOT NULL CHECK (status IN ('CHECKED_IN', 'ABSENT', 'LATE')),
        gps_lat DOUBLE PRECISION,
        gps_lng DOUBLE PRECISION,
        device_id VARCHAR(100)
      );
    `);
        // 6. Create CCTV Cameras table
        await index_1.default.query(`
      CREATE TABLE IF NOT EXISTS cctv_cameras (
        id SERIAL PRIMARY KEY,
        camera_name VARCHAR(150) UNIQUE NOT NULL,
        location VARCHAR(100) NOT NULL,
        rtsp_url TEXT NOT NULL,
        status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
        // 7. Create CCTV Snapshots table
        await index_1.default.query(`
      CREATE TABLE IF NOT EXISTS cctv_snapshots (
        id SERIAL PRIMARY KEY,
        camera_id INTEGER REFERENCES cctv_cameras(id) ON DELETE CASCADE,
        employee_id VARCHAR(50) REFERENCES employees(employee_id) ON DELETE CASCADE,
        attendance_id INTEGER REFERENCES attendance_logs(id) ON DELETE SET NULL,
        image_url TEXT NOT NULL,
        captured_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        event_type VARCHAR(50) NOT NULL CHECK (event_type IN ('ATTENDANCE', 'SECURITY', 'MOTION'))
      );
    `);
        // 8. Create Access Logs table
        await index_1.default.query(`
      CREATE TABLE IF NOT EXISTS access_logs (
        id SERIAL PRIMARY KEY,
        employee_id VARCHAR(50) REFERENCES employees(employee_id) ON DELETE CASCADE,
        access_area VARCHAR(100) NOT NULL CHECK (access_area IN ('STUDIO', 'SERVER_ROOM', 'EDITING_ROOM', 'MAIN_OFFICE')),
        access_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        access_status VARCHAR(20) NOT NULL CHECK (access_status IN ('GRANTED', 'DENIED')),
        reason TEXT
      );
    `);
        // 9. Create Devices table
        await index_1.default.query(`
      CREATE TABLE IF NOT EXISTS devices (
        id SERIAL PRIMARY KEY,
        employee_id VARCHAR(50) REFERENCES employees(employee_id) ON DELETE CASCADE,
        device_fingerprint VARCHAR(100) NOT NULL,
        device_name VARCHAR(100),
        last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        is_trusted BOOLEAN DEFAULT true
      );
    `);
        // 10. Create Audit Logs table
        await index_1.default.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id SERIAL PRIMARY KEY,
        action_type VARCHAR(100) NOT NULL,
        employee_id VARCHAR(50),
        description TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
        // 11. Create Security Alerts table
        await index_1.default.query(`
      CREATE TABLE IF NOT EXISTS security_alerts (
        id SERIAL PRIMARY KEY,
        type VARCHAR(100) NOT NULL,
        severity VARCHAR(20) DEFAULT 'MEDIUM' CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH')),
        details TEXT NOT NULL,
        is_resolved BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
        // Add required indexes for performance optimization
        await index_1.default.query('CREATE INDEX IF NOT EXISTS idx_employees_id ON employees(employee_id);');
        await index_1.default.query('CREATE INDEX IF NOT EXISTS idx_users_employee ON users(employee_id);');
        await index_1.default.query('CREATE INDEX IF NOT EXISTS idx_attendance_employee ON attendance_logs(employee_id);');
        await index_1.default.query('CREATE INDEX IF NOT EXISTS idx_attendance_qr ON attendance_logs(qr_session_id);');
        await index_1.default.query('CREATE INDEX IF NOT EXISTS idx_snapshots_attendance ON cctv_snapshots(attendance_id);');
        await index_1.default.query('CREATE INDEX IF NOT EXISTS idx_audit_time ON audit_logs(created_at);');
        await index_1.default.query('CREATE INDEX IF NOT EXISTS idx_security_alerts_time ON security_alerts(created_at);');
        console.log('[Seed] Tables created successfully. Seeding initial data...');
        // Seed Departments
        await index_1.default.query("INSERT INTO departments (name, description) VALUES ('IT', 'Tech Infrastructure') ON CONFLICT DO NOTHING;");
        await index_1.default.query("INSERT INTO departments (name, description) VALUES ('Newsroom', 'Broadcast Editors') ON CONFLICT DO NOTHING;");
        await index_1.default.query("INSERT INTO departments (name, description) VALUES ('Production', 'Studio Operators') ON CONFLICT DO NOTHING;");
        // Seed CCTV Cameras
        await index_1.default.query(`
      INSERT INTO cctv_cameras (camera_name, location, rtsp_url, status)
      VALUES ('Camera 1: Main entrance', 'ENTRANCE', 'rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mov', 'active')
      ON CONFLICT DO NOTHING;
    `);
        await index_1.default.query(`
      INSERT INTO cctv_cameras (camera_name, location, rtsp_url, status)
      VALUES ('Camera 2: Studio wide view', 'STUDIO', 'rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mov', 'active')
      ON CONFLICT DO NOTHING;
    `);
        const passwordHash = await bcryptjs_1.default.hash('password123', 10);
        // Seed Employees & Users
        const employees = [
            { id: 'GNTV-001', name: 'Super Admin', email: 'admin@gntv.com', role: 'SUPER_ADMIN', dept: 'IT' },
            { id: 'GNTV-002', name: 'Sarah HR', email: 'hr@gntv.com', role: 'HR_MANAGER', dept: 'IT' },
            { id: 'GNTV-003', name: 'Officer Bob', email: 'security@gntv.com', role: 'SECURITY_OFFICER', dept: 'IT' },
            { id: 'GNTV-101', name: 'John Doe', email: 'john@gntv.com', role: 'EMPLOYEE', dept: 'IT' },
            { id: 'GNTV-102', name: 'Emma Watson', email: 'emma@gntv.com', role: 'EMPLOYEE', dept: 'Production' }
        ];
        for (const emp of employees) {
            await index_1.default.query(`
        INSERT INTO employees (employee_id, full_name, email, phone, department, role, status)
        VALUES ($1, $2, $3, '555-0100', $4, $5, 'active')
        ON CONFLICT (employee_id) DO NOTHING;
      `, [emp.id, emp.name, emp.email, emp.dept, emp.role]);
            await index_1.default.query(`
        INSERT INTO users (employee_id, password_hash, role)
        VALUES ($1, $2, $3)
        ON CONFLICT DO NOTHING;
      `, [emp.id, passwordHash, emp.role]);
        }
        // Pre-create an active testing QR session (so we can immediately test check-ins)
        const futureExpiry = new Date(Date.now() + 2 * 3600000); // 2 hours validity
        await index_1.default.query(`
      INSERT INTO qr_sessions (id, session_token, location_id, expires_at, is_active)
      VALUES (1, 'gntv_active_test_session_token_123', 'MAIN_ENTRANCE', $1, true)
      ON CONFLICT DO NOTHING;
    `, [futureExpiry]);
        // Seed initial security alerts
        await index_1.default.query(`
      INSERT INTO security_alerts (id, type, severity, details, is_resolved)
      VALUES (1, 'GEOFENCE_BREACH', 'HIGH', 'Employee GNTV-102 check-in failed: geofence breach detected (75m away)', false)
      ON CONFLICT DO NOTHING;
    `);
        await index_1.default.query(`
      INSERT INTO security_alerts (id, type, severity, details, is_resolved)
      VALUES (2, 'UNTRUSTED_DEVICE', 'MEDIUM', 'Employee GNTV-101 check-in warning: untrusted device fingerprint logged', false)
      ON CONFLICT DO NOTHING;
    `);
        console.log('[Seed] Database initialization and seeding completed successfully!');
    }
    catch (error) {
        console.error('[Seed] Failed to seed database:', error);
    }
    finally {
        await index_1.default.end();
    }
}
seed();
