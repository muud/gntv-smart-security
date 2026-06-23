/**
 * GNTV Attendance System — Pilot Test Data Seeder
 * Populates the PostgreSQL database with test employees for all roles.
 * Run: npx ts-node src/tests/seed-test-data.ts
 */

import pool from '../db/index';
import bcrypt from 'bcryptjs';

const TEST_PASSWORD = 'Test@GNTV2024';

async function seedTestData() {
  console.log('\n╔══════════════════════════════════════════════╗');
  console.log('║   GNTV Pilot Test Data Seeder               ║');
  console.log('╚══════════════════════════════════════════════╝\n');

  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);

  // ─── Departments ────────────────────────────────────────────
  console.log('[1/6] Ensuring departments exist...');
  const departments = ['IT', 'Newsroom', 'Production', 'Security', 'HR', 'Management', 'Editorial'];
  for (const dept of departments) {
    await pool.query(
      `INSERT INTO departments (name, description)
       VALUES ($1, $2)
       ON CONFLICT (name) DO NOTHING;`,
      [dept, `${dept} Department`]
    );
  }

  // ─── CCTV Cameras ───────────────────────────────────────────
  console.log('[2/6] Ensuring CCTV cameras exist...');
  const cameras = [
    { name: 'Camera 1: Main Entrance', location: 'ENTRANCE', rtsp: 'rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mov' },
    { name: 'Camera 2: Studio Wide View', location: 'STUDIO', rtsp: 'rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mov' },
    { name: 'Camera 3: Server Room', location: 'SERVER_ROOM', rtsp: 'rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mov' },
    { name: 'Camera 4: Lobby', location: 'Lobby', rtsp: 'rtsp://wowzaec2demo.streamlock.net/vod/mp4:BigBuckBunny_115k.mov' },
  ];
  for (const cam of cameras) {
    await pool.query(
      `INSERT INTO cctv_cameras (camera_name, location, rtsp_url, status)
       VALUES ($1, $2, $3, 'active')
       ON CONFLICT (camera_name) DO NOTHING;`,
      [cam.name, cam.location, cam.rtsp]
    );
  }

  // ─── Test Employees ─────────────────────────────────────────
  console.log('[3/6] Seeding pilot test employees...');

  const testEmployees = [
    // ── Core Role Accounts ──
    {
      id: 'GNTV-001',
      name: 'Super Admin',
      email: 'admin@gntv.com',
      phone: '555-0001',
      dept: 'IT',
      role: 'SUPER_ADMIN',
      status: 'active',
    },
    {
      id: 'GNTV-002',
      name: 'Sarah HR',
      email: 'hr@gntv.com',
      phone: '555-0002',
      dept: 'HR',
      role: 'HR_MANAGER',
      status: 'active',
    },
    {
      id: 'GNTV-003',
      name: 'Officer Bob',
      email: 'security@gntv.com',
      phone: '555-0003',
      dept: 'Security',
      role: 'SECURITY_OFFICER',
      status: 'active',
    },
    {
      id: 'GNTV-004',
      name: 'Manager Ali',
      email: 'manager@gntv.com',
      phone: '555-0004',
      dept: 'Management',
      role: 'EMPLOYEE',       // Maps to Department Manager in access rules
      status: 'active',
    },
    {
      id: 'GNTV-101',
      name: 'John Doe',
      email: 'john@gntv.com',
      phone: '555-0101',
      dept: 'IT',
      role: 'EMPLOYEE',
      status: 'active',
    },
    {
      id: 'GNTV-102',
      name: 'Emma Watson',
      email: 'emma@gntv.com',
      phone: '555-0102',
      dept: 'Production',
      role: 'EMPLOYEE',
      status: 'active',
    },
    {
      id: 'GNTV-103',
      name: 'Ahmed Yilmaz',
      email: 'ahmed@gntv.com',
      phone: '555-0103',
      dept: 'Newsroom',
      role: 'EMPLOYEE',
      status: 'active',
    },
    {
      id: 'GNTV-104',
      name: 'Fatima Al-Rashid',
      email: 'fatima@gntv.com',
      phone: '555-0104',
      dept: 'Editorial',
      role: 'EMPLOYEE',
      status: 'active',
    },
    // ── Inactive employee for testing blocked access ──
    {
      id: 'GNTV-999',
      name: 'Inactive Test',
      email: 'inactive@gntv.com',
      phone: '555-9999',
      dept: 'IT',
      role: 'EMPLOYEE',
      status: 'inactive',
    },
  ];

  for (const emp of testEmployees) {
    await pool.query(
      `INSERT INTO employees (employee_id, full_name, email, phone, department, role, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (employee_id) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         email = EXCLUDED.email,
         department = EXCLUDED.department,
         role = EXCLUDED.role,
         status = EXCLUDED.status;`,
      [emp.id, emp.name, emp.email, emp.phone, emp.dept, emp.role, emp.status]
    );

    // Upsert user auth record
    const existing = await pool.query('SELECT id FROM users WHERE employee_id = $1', [emp.id]);
    if (existing.rows.length === 0) {
      await pool.query(
        `INSERT INTO users (employee_id, password_hash, role)
         VALUES ($1, $2, $3);`,
        [emp.id, passwordHash, emp.role]
      );
    } else {
      await pool.query(
        `UPDATE users SET password_hash = $1, role = $2 WHERE employee_id = $3;`,
        [passwordHash, emp.role, emp.id]
      );
    }

    console.log(`   ✓ ${emp.id} — ${emp.name} (${emp.role}) [${emp.status}]`);
  }

  // ─── QR Test Sessions ────────────────────────────────────────
  console.log('[4/6] Creating QR test sessions...');

  const futureExpiry = new Date(Date.now() + 24 * 3600 * 1000); // 24 hours
  const pastExpiry = new Date(Date.now() - 3600 * 1000);          // 1 hour ago (expired)

  // Active valid session
  await pool.query(
    `INSERT INTO qr_sessions (session_token, location_id, expires_at, is_active)
     VALUES ('gntv_pilot_active_qr_token_001', 'GNTV-MAIN-HQ', $1, true)
     ON CONFLICT DO NOTHING;`,
    [futureExpiry]
  );

  // Expired session for negative testing
  await pool.query(
    `INSERT INTO qr_sessions (session_token, location_id, expires_at, is_active)
     VALUES ('gntv_pilot_expired_qr_token_002', 'GNTV-MAIN-HQ', $1, false)
     ON CONFLICT DO NOTHING;`,
    [pastExpiry]
  );

  console.log('   ✓ Active QR session: gntv_pilot_active_qr_token_001');
  console.log('   ✓ Expired QR session: gntv_pilot_expired_qr_token_002');

  // ─── Sample Attendance Logs ──────────────────────────────────
  console.log('[5/6] Creating sample historical attendance logs...');
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  // Yesterday's attendance for some employees
  const historyEmployees = ['GNTV-101', 'GNTV-102', 'GNTV-103'];
  for (const empId of historyEmployees) {
    const checkin = new Date(yesterday);
    checkin.setHours(9, Math.floor(Math.random() * 20), 0);
    const checkout = new Date(checkin);
    checkout.setHours(18, 0, 0);
    const status = checkin.getMinutes() > 15 ? 'LATE' : 'CHECKED_IN';

    await pool.query(
      `INSERT INTO attendance_logs
         (employee_id, qr_session_id, check_in_time, check_out_time, status, gps_lat, gps_lng, device_id)
       VALUES ($1, NULL, $2, $3, $4, 41.0082, 28.9784, 'pilot-device-fingerprint')
       ON CONFLICT DO NOTHING;`,
      [empId, checkin, checkout, status]
    );
    console.log(`   ✓ ${empId} — yesterday attendance (${status})`);
  }

  // ─── Sample Security Alerts ──────────────────────────────────
  console.log('[6/6] Creating sample security alerts...');

  const alerts = [
    { type: 'GEOFENCE_BREACH', severity: 'HIGH', details: 'Pilot test: GNTV-102 attempted check-in from outside premises (75m away)' },
    { type: 'UNTRUSTED_DEVICE', severity: 'MEDIUM', details: 'Pilot test: GNTV-101 check-in from unregistered device fingerprint' },
    { type: 'REPLAY_ATTEMPT', severity: 'HIGH', details: 'Pilot test: GNTV-103 duplicate QR scan detected and blocked' },
  ];

  for (const alert of alerts) {
    await pool.query(
      `INSERT INTO security_alerts (type, severity, details, is_resolved)
       VALUES ($1, $2, $3, false);`,
      [alert.type, alert.severity, alert.details]
    );
    console.log(`   ✓ Alert: ${alert.type} [${alert.severity}]`);
  }

  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║  ✅  Pilot test data seeded successfully!                    ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log('║  Test Password (all accounts): Test@GNTV2024                ║');
  console.log('║  Active QR Token: gntv_pilot_active_qr_token_001           ║');
  console.log('║  Expired QR Token: gntv_pilot_expired_qr_token_002         ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');

  await pool.end();
}

seedTestData().catch((err) => {
  console.error('[Seed Error]', err);
  process.exit(1);
});
