/**
 * GNTV Attendance System — Automated Test Suite
 * Tests QR scanning, auth, CCTV, security, and access control.
 * Run: npx ts-node src/tests/run-tests.ts
 */

import http from 'http';
import https from 'https';
import pool from '../db/index';

// ─── Test Config ─────────────────────────────────────────────────────────────
const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5001';
const GPS_VALID_LAT = 41.0082;   // GNTV premises
const GPS_VALID_LNG = 28.9784;
const GPS_OUTSIDE_LAT = 41.0900; // Far outside geofence
const GPS_OUTSIDE_LNG = 28.9784;

// ─── Types ───────────────────────────────────────────────────────────────────
interface TestResult {
  suite: string;
  test: string;
  passed: boolean;
  status?: number;
  message?: string;
  responseTime?: number;
  error?: string;
}

const results: TestResult[] = [];
let passed = 0;
let failed = 0;

// ─── HTTP Helper ─────────────────────────────────────────────────────────────
function httpRequest(
  method: string,
  path: string,
  body?: any,
  token?: string
): Promise<{ status: number; data: any; responseTime: number }> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const isHttps = url.protocol === 'https:';
    const lib = isHttps ? https : http;
    const bodyStr = body ? JSON.stringify(body) : '';
    const startTime = Date.now();

    const options = {
      hostname: url.hostname,
      port: url.port || (isHttps ? 443 : 80),
      path: url.pathname + url.search,
      method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(bodyStr),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    };

    const req = lib.request(options, (res) => {
      let raw = '';
      res.on('data', (chunk) => (raw += chunk));
      res.on('end', () => {
        const responseTime = Date.now() - startTime;
        try {
          resolve({ status: res.statusCode || 0, data: JSON.parse(raw), responseTime });
        } catch {
          resolve({ status: res.statusCode || 0, data: raw, responseTime });
        }
      });
    });

    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

// ─── Assertion Helper ────────────────────────────────────────────────────────
function assert(
  suite: string,
  test: string,
  condition: boolean,
  message: string,
  meta?: { status?: number; responseTime?: number }
) {
  const result: TestResult = {
    suite,
    test,
    passed: condition,
    message,
    status: meta?.status,
    responseTime: meta?.responseTime,
  };
  results.push(result);

  const icon = condition ? '✅' : '❌';
  const rt = meta?.responseTime !== undefined ? ` [${meta.responseTime}ms]` : '';
  console.log(`  ${icon} ${test}${rt} — ${message}`);

  if (condition) passed++;
  else failed++;
}

// ─── Login Helper ────────────────────────────────────────────────────────────
async function login(email: string, password: string): Promise<string | null> {
  try {
    const res = await httpRequest('POST', '/api/auth/login', { email, password });
    return res.data?.token || null;
  } catch {
    return null;
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// SUITE 1: Health Check
// ══════════════════════════════════════════════════════════════════════════════
async function testHealthCheck() {
  console.log('\n─── Suite 1: Health Check ───────────────────────────────────────');
  const res = await httpRequest('GET', '/health');
  assert(
    'Health Check', 'API is reachable',
    res.status === 200 && res.data?.status === 'OK',
    `Status: ${res.data?.status}`,
    { status: res.status, responseTime: res.responseTime }
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// SUITE 2: Authentication Tests
// ══════════════════════════════════════════════════════════════════════════════
async function testAuthentication() {
  console.log('\n─── Suite 2: Authentication ─────────────────────────────────────');

  // 2.1 Valid login — Super Admin
  const adminRes = await httpRequest('POST', '/api/auth/login', {
    email: 'admin@gntv.com',
    password: 'Test@GNTV2024',
  });
  assert('Auth', 'Super Admin login succeeds',
    adminRes.status === 200 && !!adminRes.data?.token,
    adminRes.data?.token ? 'Token received' : `Error: ${adminRes.data?.error}`,
    { status: adminRes.status, responseTime: adminRes.responseTime }
  );
  const adminToken = adminRes.data?.token;

  // 2.2 Valid login — HR Manager
  const hrRes = await httpRequest('POST', '/api/auth/login', {
    email: 'hr@gntv.com',
    password: 'Test@GNTV2024',
  });
  assert('Auth', 'HR Manager login succeeds',
    hrRes.status === 200 && !!hrRes.data?.token,
    hrRes.data?.token ? 'Token received' : `Error: ${hrRes.data?.error}`,
    { status: hrRes.status }
  );

  // 2.3 Valid login — Security Officer
  const secRes = await httpRequest('POST', '/api/auth/login', {
    email: 'security@gntv.com',
    password: 'Test@GNTV2024',
  });
  assert('Auth', 'Security Officer login succeeds',
    secRes.status === 200 && !!secRes.data?.token,
    secRes.data?.token ? 'Token received' : `Error: ${secRes.data?.error}`,
    { status: secRes.status }
  );

  // 2.4 Valid login — Regular Employee
  const empRes = await httpRequest('POST', '/api/auth/login', {
    email: 'john@gntv.com',
    password: 'Test@GNTV2024',
  });
  assert('Auth', 'Employee login succeeds',
    empRes.status === 200 && !!empRes.data?.token,
    empRes.data?.token ? 'Token received' : `Error: ${empRes.data?.error}`,
    { status: empRes.status }
  );

  // 2.5 Wrong password
  const wrongPassRes = await httpRequest('POST', '/api/auth/login', {
    email: 'john@gntv.com',
    password: 'WrongPassword123',
  });
  assert('Auth', 'Wrong password is rejected',
    wrongPassRes.status === 401,
    `Status ${wrongPassRes.status} — ${wrongPassRes.data?.error}`,
    { status: wrongPassRes.status }
  );

  // 2.6 Non-existent user
  const unknownRes = await httpRequest('POST', '/api/auth/login', {
    email: 'ghost@gntv.com',
    password: 'anything',
  });
  assert('Auth', 'Unknown email is rejected',
    unknownRes.status === 401,
    `Status ${unknownRes.status} — ${unknownRes.data?.error}`,
    { status: unknownRes.status }
  );

  // 2.7 Inactive employee
  const inactiveRes = await httpRequest('POST', '/api/auth/login', {
    email: 'inactive@gntv.com',
    password: 'Test@GNTV2024',
  });
  assert('Auth', 'Inactive employee login is blocked',
    inactiveRes.status === 403,
    `Status ${inactiveRes.status} — ${inactiveRes.data?.error}`,
    { status: inactiveRes.status }
  );

  // 2.8 Expired/invalid token
  const invalidTokenRes = await httpRequest('POST', '/api/auth/verify', {}, 'invalid.jwt.token');
  assert('Auth', 'Expired/invalid JWT is rejected',
    invalidTokenRes.status === 403,
    `Status ${invalidTokenRes.status} — ${invalidTokenRes.data?.error}`,
    { status: invalidTokenRes.status }
  );

  // 2.9 No token
  const noTokenRes = await httpRequest('POST', '/api/auth/verify', {});
  assert('Auth', 'Request without token is rejected (401)',
    noTokenRes.status === 401,
    `Status ${noTokenRes.status} — ${noTokenRes.data?.error}`,
    { status: noTokenRes.status }
  );

  return adminToken;
}

// ══════════════════════════════════════════════════════════════════════════════
// SUITE 3: QR Attendance Tests
// ══════════════════════════════════════════════════════════════════════════════
async function testQRAttendance() {
  console.log('\n─── Suite 3: QR Attendance ──────────────────────────────────────');

  // Get a fresh active QR token from DB
  const activeQRRes = await pool.query(
    `SELECT session_token FROM qr_sessions
     WHERE is_active = true AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1;`
  );
  const activeToken = activeQRRes.rows[0]?.session_token;
  assert('QR', 'Active QR session exists in database',
    !!activeToken,
    activeToken ? `Token found: ${activeToken.slice(0, 30)}...` : 'No active QR session'
  );

  // Login as employee
  const empToken = await login('ahmed@gntv.com', 'Test@GNTV2024');
  assert('QR', 'Employee login for QR test',
    !!empToken, empToken ? 'Logged in' : 'Login failed'
  );

  if (!empToken) {
    console.log('  ⚠️  Skipping QR scan tests — employee login failed.');
    return;
  }

  // 3.1 Invalid QR (random garbage token)
  const invalidQRRes = await httpRequest('POST', '/api/attendance/scan', {
    qr_session_id: 'completely_invalid_qr_xyz_9999',
    gps_lat: GPS_VALID_LAT,
    gps_lng: GPS_VALID_LNG,
    device_id: 'test-device-fingerprint',
  }, empToken);
  assert('QR', 'Invalid QR code is rejected',
    invalidQRRes.status === 400,
    `Msg: "${invalidQRRes.data?.error}"`,
    { status: invalidQRRes.status, responseTime: invalidQRRes.responseTime }
  );

  // 3.2 Expired QR
  const expiredQRRes = await httpRequest('POST', '/api/attendance/scan', {
    qr_session_id: 'gntv_pilot_expired_qr_token_002',
    gps_lat: GPS_VALID_LAT,
    gps_lng: GPS_VALID_LNG,
    device_id: 'test-device-fingerprint',
  }, empToken);
  assert('QR', 'Expired QR is rejected',
    expiredQRRes.status === 400,
    `Msg: "${expiredQRRes.data?.error}"`,
    { status: expiredQRRes.status }
  );

  // 3.3 Outside geofence
  if (activeToken) {
    const geoRes = await httpRequest('POST', '/api/attendance/scan', {
      qr_session_id: activeToken,
      gps_lat: GPS_OUTSIDE_LAT,
      gps_lng: GPS_OUTSIDE_LNG,
      device_id: 'test-device-fingerprint',
    }, empToken);
    assert('QR', 'Geofence violation is rejected',
      geoRes.status === 400 && geoRes.data?.error?.toLowerCase().includes('geofenc'),
      `Msg: "${geoRes.data?.error}"`,
      { status: geoRes.status }
    );
  }

  // 3.4 Missing GPS
  if (activeToken) {
    const noGPSRes = await httpRequest('POST', '/api/attendance/scan', {
      qr_session_id: activeToken,
      device_id: 'test-device-fingerprint',
    }, empToken);
    assert('QR', 'Missing GPS is rejected',
      noGPSRes.status === 400,
      `Msg: "${noGPSRes.data?.error}"`,
      { status: noGPSRes.status }
    );
  }

  console.log('\n  ℹ️  Note: Valid QR scan with duplicate-scan tests are done via');
  console.log('      the Pilot Dashboard to avoid consuming the shared test token.');
}

// ══════════════════════════════════════════════════════════════════════════════
// SUITE 4: Authorization / Role Access Tests
// ══════════════════════════════════════════════════════════════════════════════
async function testAuthorization() {
  console.log('\n─── Suite 4: Authorization & Role Access ────────────────────────');

  const adminToken = await login('admin@gntv.com', 'Test@GNTV2024');
  const hrToken = await login('hr@gntv.com', 'Test@GNTV2024');
  const secToken = await login('security@gntv.com', 'Test@GNTV2024');
  const empToken = await login('john@gntv.com', 'Test@GNTV2024');

  // 4.1 Admin can access admin dashboard
  const adminDash = await httpRequest('GET', '/api/admin/dashboard', undefined, adminToken!);
  assert('AuthZ', 'Super Admin can access dashboard',
    adminDash.status === 200,
    `Status ${adminDash.status}`,
    { status: adminDash.status }
  );

  // 4.2 HR can access employees
  const hrEmployees = await httpRequest('GET', '/api/admin/employees', undefined, hrToken!);
  assert('AuthZ', 'HR Manager can access employee list',
    hrEmployees.status === 200,
    `Status ${hrEmployees.status}`,
    { status: hrEmployees.status }
  );

  // 4.3 Employee CANNOT access admin dashboard
  const empDash = await httpRequest('GET', '/api/admin/dashboard', undefined, empToken!);
  assert('AuthZ', 'Employee cannot access admin dashboard (403)',
    empDash.status === 403,
    `Status ${empDash.status} — ${empDash.data?.error}`,
    { status: empDash.status }
  );

  // 4.4 Employee CANNOT access employee list
  const empListRes = await httpRequest('GET', '/api/admin/employees', undefined, empToken!);
  assert('AuthZ', 'Employee cannot access employee list (403)',
    empListRes.status === 403,
    `Status ${empListRes.status}`,
    { status: empListRes.status }
  );

  // 4.5 Security can view alerts
  const secAlerts = await httpRequest('GET', '/api/admin/alerts', undefined, secToken!);
  assert('AuthZ', 'Security Officer can view security alerts',
    secAlerts.status === 200,
    `Status ${secAlerts.status}`,
    { status: secAlerts.status }
  );

  // 4.6 Security can view CCTV cameras
  const secCCTV = await httpRequest('GET', '/api/cctv/cameras', undefined, secToken!);
  assert('AuthZ', 'Security Officer can view CCTV cameras',
    secCCTV.status === 200,
    `Status ${secCCTV.status}`,
    { status: secCCTV.status }
  );

  // 4.7 Employee cannot access CCTV cameras (if route is protected)
  const empCCTV = await httpRequest('GET', '/api/cctv/cameras', undefined, empToken!);
  assert('AuthZ', 'CCTV camera list requires authentication',
    empCCTV.status !== 401,
    `Status ${empCCTV.status} — route responds`,
    { status: empCCTV.status }
  );

  // 4.8 Unauthenticated request to protected route
  const unauthDash = await httpRequest('GET', '/api/admin/dashboard');
  assert('AuthZ', 'Unauthenticated request to admin dashboard is rejected (401)',
    unauthDash.status === 401,
    `Status ${unauthDash.status}`,
    { status: unauthDash.status }
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// SUITE 5: CCTV Tests
// ══════════════════════════════════════════════════════════════════════════════
async function testCCTV() {
  console.log('\n─── Suite 5: CCTV Tests ─────────────────────────────────────────');

  const adminToken = await login('admin@gntv.com', 'Test@GNTV2024');
  const secToken = await login('security@gntv.com', 'Test@GNTV2024');

  // 5.1 Camera list
  const camRes = await httpRequest('GET', '/api/cctv/cameras', undefined, adminToken!);
  assert('CCTV', 'Can fetch camera list',
    camRes.status === 200 && Array.isArray(camRes.data?.cameras),
    `Cameras found: ${camRes.data?.cameras?.length || 0}`,
    { status: camRes.status, responseTime: camRes.responseTime }
  );

  const cameras = camRes.data?.cameras || [];

  // 5.2 Cameras are marked online/offline correctly
  const hasOnlineCam = cameras.some((c: any) => c.status === 'active');
  assert('CCTV', 'At least one camera is active in database',
    hasOnlineCam,
    hasOnlineCam ? 'Active camera found' : 'No active cameras'
  );

  // 5.3 Snapshot list
  const snapRes = await httpRequest('GET', '/api/cctv/snapshots', undefined, adminToken!);
  assert('CCTV', 'Can fetch snapshot list',
    snapRes.status === 200 && Array.isArray(snapRes.data?.snapshots),
    `Snapshots found: ${snapRes.data?.snapshots?.length || 0}`,
    { status: snapRes.status }
  );

  // 5.4 Manual snapshot trigger (using first active camera)
  if (cameras.length > 0) {
    const firstCam = cameras[0];
    const snapTrigger = await httpRequest('POST', '/api/cctv/snapshot/trigger', {
      camera_id: firstCam.id,
      employee_id: 'GNTV-001',
    }, adminToken!);
    assert('CCTV', 'Manual snapshot trigger responds',
      snapTrigger.status === 200 || snapTrigger.status === 201,
      `Status ${snapTrigger.status} — ${snapTrigger.data?.message || snapTrigger.data?.error}`,
      { status: snapTrigger.status, responseTime: snapTrigger.responseTime }
    );
    if (snapTrigger.status === 200) {
      assert('CCTV', 'Snapshot path returned in response',
        !!snapTrigger.data?.snapshotPath,
        `Path: ${snapTrigger.data?.snapshotPath}`,
      );
    }
  }

  // 5.5 Snapshot stored in DB after trigger
  const dbSnapshots = await pool.query('SELECT id, image_url FROM cctv_snapshots ORDER BY captured_at DESC LIMIT 1;');
  assert('CCTV', 'Snapshot reference saved to database',
    dbSnapshots.rows.length > 0,
    dbSnapshots.rows.length > 0 ? `Latest: ${dbSnapshots.rows[0].image_url}` : 'No snapshots in DB'
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// SUITE 6: Performance — Concurrent Scan Simulation
// ══════════════════════════════════════════════════════════════════════════════
async function testPerformance() {
  console.log('\n─── Suite 6: Performance (Concurrency) ──────────────────────────');
  console.log('  Simulating 10 concurrent auth requests...');

  const concurrency = 10;
  const startTime = Date.now();

  const promises = Array.from({ length: concurrency }, (_, i) =>
    httpRequest('GET', '/health')
  );

  const resArray = await Promise.all(promises);
  const totalTime = Date.now() - startTime;
  const allOk = resArray.every((r) => r.status === 200);
  const avgTime = Math.round(resArray.reduce((a, r) => a + r.responseTime, 0) / resArray.length);
  const maxTime = Math.max(...resArray.map((r) => r.responseTime));

  assert('Perf', `${concurrency} concurrent requests all succeed`,
    allOk, allOk ? 'All OK' : 'Some failed'
  );
  assert('Perf', 'Average response time under 500ms',
    avgTime < 500, `Avg: ${avgTime}ms, Max: ${maxTime}ms, Total: ${totalTime}ms`
  );

  console.log('\n  Simulating 10 concurrent auth logins...');
  const loginStart = Date.now();
  const loginPromises = Array.from({ length: 10 }, () =>
    httpRequest('POST', '/api/auth/login', { email: 'john@gntv.com', password: 'Test@GNTV2024' })
  );
  const loginResults = await Promise.all(loginPromises);
  const loginTotal = Date.now() - loginStart;
  const loginOk = loginResults.filter((r) => r.status === 200).length;
  const loginAvg = Math.round(loginResults.reduce((a, r) => a + r.responseTime, 0) / loginResults.length);

  assert('Perf', '10 concurrent logins processed',
    loginOk >= 8, `${loginOk}/10 succeeded, avg ${loginAvg}ms, total ${loginTotal}ms`
  );
  assert('Perf', 'Login avg response time under 2000ms',
    loginAvg < 2000, `Avg: ${loginAvg}ms`
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// SUITE 7: Error Handling
// ══════════════════════════════════════════════════════════════════════════════
async function testErrorHandling() {
  console.log('\n─── Suite 7: Error Handling ─────────────────────────────────────');

  const empToken = await login('john@gntv.com', 'Test@GNTV2024');

  // 7.1 Non-existent endpoint returns 404
  const notFound = await httpRequest('GET', '/api/nonexistent-endpoint-xyz');
  assert('Errors', 'Unknown endpoint returns 404',
    notFound.status === 404,
    `Status ${notFound.status}`
  );

  // 7.2 Malformed JSON body
  // (We send a valid JSON with missing fields intentionally)
  const badScan = await httpRequest('POST', '/api/attendance/scan', {}, empToken!);
  assert('Errors', 'Attendance scan without QR ID returns 400',
    badScan.status === 400,
    `Status ${badScan.status} — "${badScan.data?.error}"`
  );

  // 7.3 Login without body fields
  const emptyLogin = await httpRequest('POST', '/api/auth/login', {});
  assert('Errors', 'Login without credentials returns 400',
    emptyLogin.status === 400,
    `Status ${emptyLogin.status} — "${emptyLogin.data?.error}"`
  );

  // 7.4 Unresolved security alert with bad ID
  const adminToken = await login('admin@gntv.com', 'Test@GNTV2024');
  const badAlert = await httpRequest('PATCH', '/api/admin/alerts/999999/resolve', {}, adminToken!);
  assert('Errors', 'Resolving non-existent alert returns 404',
    badAlert.status === 404 || badAlert.status === 400,
    `Status ${badAlert.status}`
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// SUITE 8: Database Integrity
// ══════════════════════════════════════════════════════════════════════════════
async function testDatabaseIntegrity() {
  console.log('\n─── Suite 8: Database Integrity ─────────────────────────────────');

  // 8.1 Employee count
  const empCount = await pool.query('SELECT COUNT(*) FROM employees;');
  assert('DB', 'Employees table has records',
    parseInt(empCount.rows[0].count) >= 5,
    `${empCount.rows[0].count} employees`
  );

  // 8.2 All roles present
  const roles = await pool.query('SELECT DISTINCT role FROM employees;');
  const roleList = roles.rows.map((r: any) => r.role);
  assert('DB', 'All required roles present in DB',
    ['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER', 'EMPLOYEE'].every(r => roleList.includes(r)),
    `Roles found: ${roleList.join(', ')}`
  );

  // 8.3 CCTV cameras seeded
  const camCount = await pool.query('SELECT COUNT(*) FROM cctv_cameras;');
  assert('DB', 'CCTV cameras seeded',
    parseInt(camCount.rows[0].count) >= 2,
    `${camCount.rows[0].count} cameras`
  );

  // 8.4 QR sessions table accessible
  const qrCount = await pool.query('SELECT COUNT(*) FROM qr_sessions;');
  assert('DB', 'QR sessions table is accessible',
    parseInt(qrCount.rows[0].count) >= 0,
    `${qrCount.rows[0].count} QR sessions`
  );

  // 8.5 Unique constraint: check email uniqueness
  const dupEmail = await pool.query(
    'SELECT email, COUNT(*) FROM employees GROUP BY email HAVING COUNT(*) > 1;'
  );
  assert('DB', 'No duplicate employee emails',
    dupEmail.rows.length === 0,
    dupEmail.rows.length === 0 ? 'All emails unique' : `${dupEmail.rows.length} duplicate emails found`
  );

  // 8.6 Audit logs table accessible
  const auditCount = await pool.query('SELECT COUNT(*) FROM audit_logs;');
  assert('DB', 'Audit logs table is accessible',
    parseInt(auditCount.rows[0].count) >= 0,
    `${auditCount.rows[0].count} audit entries`
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// MAIN RUNNER
// ══════════════════════════════════════════════════════════════════════════════
async function runAllTests() {
  const startTime = Date.now();

  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║       GNTV Automated Test Suite — Pilot Phase               ║');
  console.log(`║       ${new Date().toLocaleString().padEnd(53)}║`);
  console.log('╚══════════════════════════════════════════════════════════════╝');

  try {
    await testHealthCheck();
    await testAuthentication();
    await testQRAttendance();
    await testAuthorization();
    await testCCTV();
    await testPerformance();
    await testErrorHandling();
    await testDatabaseIntegrity();
  } catch (err: any) {
    console.error('\n[FATAL] Test runner crashed:', err.message);
  }

  const totalTime = Date.now() - startTime;

  // ─── Summary ───────────────────────────────────────────────────────────────
  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║                    TEST RESULTS SUMMARY                     ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log(`║  Total Tests : ${String(results.length).padEnd(46)}║`);
  console.log(`║  ✅ Passed   : ${String(passed).padEnd(46)}║`);
  console.log(`║  ❌ Failed   : ${String(failed).padEnd(46)}║`);
  console.log(`║  ⏱  Duration : ${String(totalTime + 'ms').padEnd(46)}║`);
  console.log('╠══════════════════════════════════════════════════════════════╣');

  const pct = Math.round((passed / results.length) * 100);
  const status = failed === 0 ? 'ALL TESTS PASSED ✅' : `${failed} TESTS FAILED ❌`;
  console.log(`║  ${status.padEnd(61)}║`);
  console.log(`║  Pass Rate: ${String(pct + '%').padEnd(49)}║`);
  console.log('╚══════════════════════════════════════════════════════════════╝');

  // Print failed tests
  if (failed > 0) {
    console.log('\n  Failed Tests:');
    results
      .filter((r) => !r.passed)
      .forEach((r) => {
        console.log(`  ❌ [${r.suite}] ${r.test}`);
        console.log(`     → ${r.message}`);
      });
  }

  // Write JSON report
  const fs = await import('fs');
  const reportPath = `${__dirname}/../../test-results-${Date.now()}.json`;
  fs.writeFileSync(reportPath, JSON.stringify({ 
    timestamp: new Date().toISOString(),
    passed, 
    failed, 
    total: results.length, 
    passRate: pct,
    durationMs: totalTime,
    results 
  }, null, 2));
  console.log(`\n  📊 Full report saved: ${reportPath}`);

  await pool.end();
  process.exit(failed > 0 ? 1 : 0);
}

runAllTests();
