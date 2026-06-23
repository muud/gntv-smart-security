import http from 'http';
import pool from '../db/index';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5001';

interface TestResult {
  test: string;
  passed: boolean;
  message: string;
  status?: number;
}

const results: TestResult[] = [];
let passedCount = 0;
let failedCount = 0;

function httpRequest(
  method: string,
  path: string,
  body?: any,
  token?: string
): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const bodyStr = body ? JSON.stringify(body) : '';

    const options = {
      hostname: url.hostname,
      port: url.port || 80,
      path: url.pathname + url.search,
      method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(bodyStr),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    };

    const req = http.request(options, (res) => {
      let raw = '';
      res.on('data', (chunk) => (raw += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode || 0, data: JSON.parse(raw) });
        } catch {
          resolve({ status: res.statusCode || 0, data: raw });
        }
      });
    });

    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

function assert(test: string, condition: boolean, message: string, status?: number) {
  results.push({ test, passed: condition, message, status });
  const icon = condition ? '✅' : '❌';
  console.log(`  ${icon} ${test} — ${message} (Status: ${status || 'N/A'})`);
  if (condition) passedCount++;
  else failedCount++;
}

async function runOnboardingTests() {
  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║       GNTV Onboarding & Access Control Test Suite            ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');

  let adminToken = '';
  let employeeToken = '';
  let testEmployeeId = '';
  let testQRToken = '';
  let testVisitorId = 0;
  let testVisitorQR = '';

  try {
    // 1. Log in as Super Admin
    const loginAdminRes = await httpRequest('POST', '/api/auth/login', {
      email: 'admin@gntv.com',
      password: 'Test@GNTV2024'
    });
    adminToken = loginAdminRes.data?.token;
    assert('Admin Login', loginAdminRes.status === 200 && !!adminToken, 'Admin logged in successfully', loginAdminRes.status);

    // 2. Log in as a regular employee (John Doe) to verify RBAC
    const loginEmpRes = await httpRequest('POST', '/api/auth/login', {
      email: 'john@gntv.com',
      password: 'Test@GNTV2024'
    });
    employeeToken = loginEmpRes.data?.token;
    assert('Employee Login', loginEmpRes.status === 200 && !!employeeToken, 'Regular employee logged in successfully', loginEmpRes.status);

    // 3. Try to register an employee as regular employee (should fail)
    const registerEmpFailRes = await httpRequest('POST', '/api/employees/register', {
      full_name: 'Hack Test',
      email: 'hack@gntv.com',
      department: 'Production',
      role: 'EMPLOYEE'
    }, employeeToken);
    assert('Register Employee (Unauthorized)', registerEmpFailRes.status === 403, 'Regular employee is blocked from registering new employees', registerEmpFailRes.status);

    // 4. Register an employee as Super Admin (should succeed and auto-generate ID)
    const registerEmpSuccessRes = await httpRequest('POST', '/api/employees/register', {
      full_name: 'Test Anchor Operator',
      email: 'testoperator@gntv.com',
      phone: '555-9876',
      department: 'Production',
      role: 'EMPLOYEE',
      job_title: 'Studio Operator',
      employment_type: 'Contract',
      permission_level: 2,
      access_areas: ['Studio', 'Editing Room']
    }, adminToken);

    testEmployeeId = registerEmpSuccessRes.data?.employee?.employee_id;
    testQRToken = registerEmpSuccessRes.data?.qrToken;

    assert('Register Employee (Admin)', registerEmpSuccessRes.status === 201 && !!testEmployeeId && !!testQRToken, 
      `Registered employee: ${testEmployeeId}, secure QR token length: ${testQRToken?.length || 0}`, registerEmpSuccessRes.status);

    // 5. Try registering the same email again (duplicate check)
    const registerDupRes = await httpRequest('POST', '/api/employees/register', {
      full_name: 'Test Anchor Operator 2',
      email: 'testoperator@gntv.com',
      department: 'Production',
      role: 'EMPLOYEE'
    }, adminToken);
    assert('Register Employee Duplicate Email', registerDupRes.status === 400, 'Duplicate email registration rejected', registerDupRes.status);

    // 6. Get employee list (Admin)
    const listRes = await httpRequest('GET', '/api/employees', undefined, adminToken);
    assert('List Employees', listRes.status === 200 && Array.isArray(listRes.data?.employees), 'Fetched all employees list', listRes.status);

    // 7. Get employee profile details (Security/Admin)
    const getProfileRes = await httpRequest('GET', `/api/employees/${testEmployeeId}`, undefined, adminToken);
    assert('Retrieve Employee Details', getProfileRes.status === 200 && getProfileRes.data?.employee?.employee_id === testEmployeeId, 
      `Profile loaded: ${getProfileRes.data?.employee?.full_name} with job title: ${getProfileRes.data?.employee?.job_title}`, getProfileRes.status);

    // 8. Update employee profile and custom access permissions (Admin)
    const updateRes = await httpRequest('PUT', `/api/employees/${testEmployeeId}`, {
      job_title: 'Lead Camera Operator',
      access_areas: ['Studio', 'Editing Room', 'Control Room']
    }, adminToken);
    assert('Update Employee Details', updateRes.status === 200, 'Employee profile details updated successfully', updateRes.status);

    // 9. Check Access - ALLOWED area (Production department has default access to STUDIO)
    const checkAccessStudio = await httpRequest('POST', '/api/access/check', {
      qr_token: testQRToken,
      access_area: 'Studio'
    }, adminToken);
    assert('Access Check: Allowed Area', checkAccessStudio.status === 200 && checkAccessStudio.data?.access === 'ALLOW', 
      `Access to Studio is ALLOWED. CCTV Snapshot path: ${checkAccessStudio.data?.cctvSnapshot}`, checkAccessStudio.status);

    // 10. Check Access - DENIED area (Production department does NOT have default access to Server Room)
    const checkAccessServer = await httpRequest('POST', '/api/access/check', {
      qr_token: testQRToken,
      access_area: 'Server Room'
    }, adminToken);
    assert('Access Check: Denied Area', checkAccessServer.status === 403 && checkAccessServer.data?.access === 'DENY', 
      `Access to Server Room is DENIED. Reason: ${checkAccessServer.data?.reason}`, checkAccessServer.status);

    // 11. Check Access - Override to ALLOW (we explicitly added Control Room during update)
    const checkAccessControl = await httpRequest('POST', '/api/access/check', {
      qr_token: testQRToken,
      access_area: 'Control Room'
    }, adminToken);
    assert('Access Check: Explicit Override (ALLOW)', checkAccessControl.status === 200 && checkAccessControl.data?.access === 'ALLOW', 
      'Access to Control Room is ALLOWED via custom override permissions', checkAccessControl.status);

    // 12. Check Access - Main Entrance Check-in
    const checkAccessEntrance = await httpRequest('POST', '/api/access/check', {
      qr_token: testQRToken,
      access_area: 'Main Entrance'
    }, adminToken);
    assert('Access Check: Main Entrance (Check-in)', checkAccessEntrance.status === 200 && checkAccessEntrance.data?.access === 'ALLOW', 
      'Access to Main Entrance allowed, attendance check-in record generated', checkAccessEntrance.status);

    // Verify attendance log exists in DB for this check-in
    const attendanceCheck = await pool.query('SELECT * FROM attendance_logs WHERE employee_id = $1 ORDER BY check_in_time DESC LIMIT 1;', [testEmployeeId]);
    assert('Attendance Record Created', attendanceCheck.rows.length > 1 || (attendanceCheck.rows.length === 1 && attendanceCheck.rows[0].status !== 'ABSENT'), 
      `Verified attendance record in DB (ID: ${attendanceCheck.rows[0]?.id})`, 200);

    // Verify CCTV snapshot exists in DB for this log
    const snapshotCheck = await pool.query('SELECT * FROM cctv_snapshots WHERE employee_id = $1 ORDER BY captured_at DESC LIMIT 1;', [testEmployeeId]);
    assert('CCTV Snapshot Recorded', snapshotCheck.rows.length > 0 && !!snapshotCheck.rows[0].image_url, 
      `Verified CCTV snapshot stored in DB (Path: ${snapshotCheck.rows[0]?.image_url})`, 200);

    // 13. Rotate/Re-generate QR code
    const rotateRes = await httpRequest('POST', '/api/employees/generate-qr', {
      employee_id: testEmployeeId
    }, adminToken);
    const newQRToken = rotateRes.data?.qrToken;
    assert('Rotate QR Token', rotateRes.status === 200 && !!newQRToken && newQRToken !== testQRToken, 
      'QR Token successfully rotated/re-generated', rotateRes.status);

    // 14. Check Access using OLD QR token -> Should be rejected
    const oldQRCheck = await httpRequest('POST', '/api/access/check', {
      qr_token: testQRToken,
      access_area: 'Studio'
    }, adminToken);
    assert('Access Check: Rotated/Old Token (Rejected)', oldQRCheck.status === 403, 
      `Access check with old QR token rejected: "${oldQRCheck.data?.error}"`, oldQRCheck.status);

    // 15. Revoke QR Code
    const revokeQRRes = await httpRequest('POST', '/api/employees/revoke-qr', {
      employee_id: testEmployeeId
    }, adminToken);
    assert('Revoke QR Badge', revokeQRRes.status === 200, 'Employee QR Badge successfully revoked in database', revokeQRRes.status);

    // 16. Check Access using REVOKED QR token -> Should be rejected
    const revokedQRCheck = await httpRequest('POST', '/api/access/check', {
      qr_token: newQRToken,
      access_area: 'Studio'
    }, adminToken);
    assert('Access Check: Revoked Token (Rejected)', revokedQRCheck.status === 403, 
      `Access check with revoked QR token rejected: "${revokedQRCheck.data?.error}"`, revokedQRCheck.status);

    // 17. Register Visitor (Security Officer)
    const registerVisitorRes = await httpRequest('POST', '/api/visitors/register', {
      visitor_name: 'Micky Guest',
      phone: '555-1122',
      purpose: 'Technical Inspection',
      person_to_visit: 'John Doe'
    }, adminToken);

    testVisitorId = registerVisitorRes.data?.visitor?.id;
    testVisitorQR = registerVisitorRes.data?.visitor?.pass_token;

    assert('Register Visitor', registerVisitorRes.status === 201 && !!testVisitorId && !!testVisitorQR, 
      `Registered visitor ID: ${testVisitorId}, pass token generated`, registerVisitorRes.status);

    // 18. Verify Visitor pass at Main Entrance (should succeed)
    const verifyVisitorEntrance = await httpRequest('POST', '/api/access/check', {
      qr_token: testVisitorQR,
      access_area: 'Main Entrance'
    }, adminToken);
    assert('Visitor Pass: Main Entrance', verifyVisitorEntrance.status === 200 && verifyVisitorEntrance.data?.access === 'ALLOW', 
      'Visitor temporary pass verified successfully at Main Entrance', verifyVisitorEntrance.status);

    // 19. Verify Visitor pass at STUDIO (should fail - restricted to entrance)
    const verifyVisitorStudio = await httpRequest('POST', '/api/access/check', {
      qr_token: testVisitorQR,
      access_area: 'Studio'
    }, adminToken);
    assert('Visitor Pass: Restricted Area (Rejected)', verifyVisitorStudio.status === 403, 
      `Visitor pass scan at Studio rejected: "${verifyVisitorStudio.data?.error}"`, verifyVisitorStudio.status);

    // 20. Visitor Checkout
    const checkoutVisitorRes = await httpRequest('POST', `/api/visitors/${testVisitorId}/checkout`, {}, adminToken);
    assert('Visitor Checkout', checkoutVisitorRes.status === 200 && checkoutVisitorRes.data?.visitor?.check_out_time !== null, 
      `Visitor checked out. Check-out time set to: ${checkoutVisitorRes.data?.visitor?.check_out_time}`, checkoutVisitorRes.status);

    // 21. Verify checked out visitor pass (should fail)
    const verifyCheckedOutVisitor = await httpRequest('POST', '/api/access/check', {
      qr_token: testVisitorQR,
      access_area: 'Main Entrance'
    }, adminToken);
    assert('Visitor Pass: Already Checked Out (Rejected)', verifyCheckedOutVisitor.status === 403, 
      `Checked-out visitor pass rejected: "${verifyCheckedOutVisitor.data?.error}"`, verifyCheckedOutVisitor.status);

    // 22. Cleanup: Delete test employee profile
    const deleteEmpRes = await httpRequest('DELETE', `/api/employees/${testEmployeeId}`, undefined, adminToken);
    assert('Delete Test Employee', deleteEmpRes.status === 200, 'Cleaned up test employee profile successfully', deleteEmpRes.status);

  } catch (error: any) {
    console.error('\n[FATAL] Integration test runner crashed:', error.message);
  }

  // Summary
  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║                    TEST RESULTS SUMMARY                     ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log(`║  Total Tests : ${String(results.length).padEnd(46)}║`);
  console.log(`║  ✅ Passed   : ${String(passedCount).padEnd(46)}║`);
  console.log(`║  ❌ Failed   : ${String(failedCount).padEnd(46)}║`);
  console.log('╚══════════════════════════════════════════════════════════════╝\n');

  await pool.end();
  process.exit(failedCount > 0 ? 1 : 0);
}

runOnboardingTests();
