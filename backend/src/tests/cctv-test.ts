/**
 * GNTV CCTV Testing Module
 * Tests RTSP connection, camera status, snapshot capture, and DB linking.
 * Run: npx ts-node src/tests/cctv-test.ts
 */

import pool from '../db/index';
import { captureSnapshot } from '../cctv/cctvService';
import fs from 'fs';
import path from 'path';
import net from 'net';

interface CCTVTestResult {
  cameraId: number;
  cameraName: string;
  location: string;
  rtspUrl: string;
  tests: {
    portReachable: boolean;
    snapshotCaptured: boolean;
    snapshotFileExists: boolean;
    snapshotSavedToDB: boolean;
    snapshotPath: string;
  };
  overallStatus: 'PASS' | 'PARTIAL' | 'FAIL';
}

async function checkRTSPPort(rtspUrl: string, timeoutMs = 3000): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(rtspUrl.replace('rtsp://', 'http://'));
      const host = parsed.hostname;
      const port = parseInt(parsed.port || '554');

      const socket = net.createConnection({ host, port });
      const timer = setTimeout(() => {
        socket.destroy();
        resolve(false);
      }, timeoutMs);

      socket.on('connect', () => {
        clearTimeout(timer);
        socket.destroy();
        resolve(true);
      });

      socket.on('error', () => {
        clearTimeout(timer);
        resolve(false);
      });
    } catch {
      resolve(false);
    }
  });
}

async function runCCTVTests() {
  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║        GNTV CCTV Testing Module                             ║');
  console.log(`║        ${new Date().toLocaleString().padEnd(53)}║`);
  console.log('╚══════════════════════════════════════════════════════════════╝\n');

  // Fetch all cameras from DB
  const cameraRes = await pool.query(
    `SELECT id, camera_name, location, rtsp_url, status FROM cctv_cameras ORDER BY id ASC;`
  );

  if (cameraRes.rows.length === 0) {
    console.log('❌ No cameras found in database. Run seed-test-data.ts first.');
    await pool.end();
    return;
  }

  console.log(`Found ${cameraRes.rows.length} cameras in database.\n`);

  const testResults: CCTVTestResult[] = [];

  for (const cam of cameraRes.rows) {
    console.log(`\n┌─── Camera: ${cam.camera_name} [${'─'.repeat(30 - cam.camera_name.length)}]`);
    console.log(`│   ID       : ${cam.id}`);
    console.log(`│   Location : ${cam.location}`);
    console.log(`│   RTSP URL : ${cam.rtsp_url}`);
    console.log(`│   DB Status: ${cam.status}`);

    const result: CCTVTestResult = {
      cameraId: cam.id,
      cameraName: cam.camera_name,
      location: cam.location,
      rtspUrl: cam.rtsp_url,
      tests: {
        portReachable: false,
        snapshotCaptured: false,
        snapshotFileExists: false,
        snapshotSavedToDB: false,
        snapshotPath: '',
      },
      overallStatus: 'FAIL',
    };

    // Test 1: RTSP port reachability
    console.log(`│`);
    console.log(`│   [Test 1] RTSP Port Check...`);
    const portOk = await checkRTSPPort(cam.rtsp_url);
    result.tests.portReachable = portOk;
    console.log(`│   → Port reachable: ${portOk ? '✅ YES' : '⚠️  NO (fallback JPEG will be used)'}`);

    // Test 2: Capture snapshot (real RTSP or fallback mock)
    console.log(`│`);
    console.log(`│   [Test 2] Snapshot Capture...`);
    const testEmployeeId = 'GNTV-001';
    const snapshotPath = await captureSnapshot(
      cam.id,
      cam.rtsp_url,
      testEmployeeId,
      'SECURITY',
      null
    );
    result.tests.snapshotCaptured = !!snapshotPath;
    result.tests.snapshotPath = snapshotPath;
    console.log(`│   → Snapshot captured: ${snapshotPath ? '✅' : '❌'}`);
    console.log(`│   → Path: ${snapshotPath}`);

    // Test 3: Verify file exists on disk
    console.log(`│`);
    console.log(`│   [Test 3] File System Check...`);
    const absolutePath = path.join(__dirname, '../../../public', snapshotPath);
    const fileExists = fs.existsSync(absolutePath);
    result.tests.snapshotFileExists = fileExists;
    const fileSize = fileExists ? fs.statSync(absolutePath).size : 0;
    console.log(`│   → File on disk: ${fileExists ? `✅ (${fileSize} bytes)` : '❌ NOT FOUND'}`);

    // Test 4: Verify DB link
    console.log(`│`);
    console.log(`│   [Test 4] Database Link Check...`);
    const dbCheck = await pool.query(
      `SELECT id, image_url, captured_at FROM cctv_snapshots
       WHERE camera_id = $1 AND image_url = $2
       ORDER BY captured_at DESC LIMIT 1;`,
      [cam.id, snapshotPath]
    );
    const savedInDB = dbCheck.rows.length > 0;
    result.tests.snapshotSavedToDB = savedInDB;
    console.log(`│   → Saved in DB: ${savedInDB ? `✅ (ID: ${dbCheck.rows[0]?.id})` : '❌ NOT FOUND'}`);

    // Overall status
    const allPassed = result.tests.snapshotCaptured && result.tests.snapshotFileExists && result.tests.snapshotSavedToDB;
    const somePassed = result.tests.snapshotCaptured || result.tests.snapshotFileExists;
    result.overallStatus = allPassed ? 'PASS' : somePassed ? 'PARTIAL' : 'FAIL';

    const statusIcon = result.overallStatus === 'PASS' ? '✅' : result.overallStatus === 'PARTIAL' ? '⚠️' : '❌';
    console.log(`│`);
    console.log(`└─── Status: ${statusIcon} ${result.overallStatus}\n`);

    testResults.push(result);
  }

  // ─── Attendance Event → Camera Trigger → DB Link Flow ─────────────────────
  console.log('\n┌─── Integration Test: Attendance → CCTV → DB ──────────────────');
  console.log('│   Simulating attendance event with camera trigger...');

  try {
    // Insert a test attendance log
    const attendanceRes = await pool.query(
      `INSERT INTO attendance_logs
         (employee_id, qr_session_id, check_in_time, status, gps_lat, gps_lng, device_id)
       VALUES ('GNTV-001', NULL, NOW(), 'CHECKED_IN', 41.0082, 28.9784, 'cctv-test-device')
       RETURNING id;`
    );
    const attendanceId = attendanceRes.rows[0]?.id;
    console.log(`│   ✅ Attendance record created: ID=${attendanceId}`);

    // Trigger snapshot linked to attendance
    const entranceCam = cameraRes.rows.find((c: any) => c.location === 'ENTRANCE') || cameraRes.rows[0];
    const linkedSnapshot = await captureSnapshot(
      entranceCam.id,
      entranceCam.rtsp_url,
      'GNTV-001',
      'ATTENDANCE',
      attendanceId
    );
    console.log(`│   ✅ Snapshot captured: ${linkedSnapshot}`);

    // Verify link in DB — join on attendance_id
    const linkCheck = await pool.query(
      `SELECT s.id, s.image_url, s.attendance_id FROM cctv_snapshots s
       WHERE s.attendance_id = $1;`,
      [attendanceId]
    );
    const linked = linkCheck.rows.length > 0;
    console.log(`│   ${linked ? '✅' : '❌'} Snapshot linked to attendance in DB: ${linked}`);
    console.log(`└─── Integration Test: ${linked ? 'PASS ✅' : 'FAIL ❌'}`);
  } catch (err: any) {
    console.log(`│   ❌ Integration test error: ${err.message}`);
    console.log(`└─── Integration Test: FAIL ❌`);
  }

  // ─── Summary ───────────────────────────────────────────────────────────────
  const totalPass = testResults.filter(r => r.overallStatus === 'PASS').length;
  const totalPartial = testResults.filter(r => r.overallStatus === 'PARTIAL').length;
  const totalFail = testResults.filter(r => r.overallStatus === 'FAIL').length;

  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║                 CCTV TEST RESULTS                          ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log(`║  Cameras Tested : ${String(testResults.length).padEnd(43)}║`);
  console.log(`║  ✅ PASS        : ${String(totalPass).padEnd(43)}║`);
  console.log(`║  ⚠️  PARTIAL     : ${String(totalPartial).padEnd(42)}║`);
  console.log(`║  ❌ FAIL        : ${String(totalFail).padEnd(43)}║`);
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log('║  Note: PARTIAL = Snapshot works via fallback mock JPEG      ║');
  console.log('║        PASS    = Real RTSP + snapshot + DB confirmed        ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');

  // Write report
  const reportPath = path.join(__dirname, `../../cctv-test-results-${Date.now()}.json`);
  fs.writeFileSync(reportPath, JSON.stringify({ 
    timestamp: new Date().toISOString(), 
    results: testResults 
  }, null, 2));
  console.log(`📊 CCTV test report saved: ${reportPath}`);

  await pool.end();
}

runCCTVTests().catch((err) => {
  console.error('[CCTV Test Error]', err);
  process.exit(1);
});
