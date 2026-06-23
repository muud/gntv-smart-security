# 🛰️ GNTV Smart Security & Attendance System
# Pilot Test Guide — v1.0

> **Status:** Testing & Pilot Phase  
> **Date:** June 2026  
> **System:** GNTV SD QR Attendance & Access Control System  

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Setup Steps](#setup-steps)
4. [Test Accounts](#test-accounts)
5. [Test Scenarios](#test-scenarios)
6. [Running Automated Tests](#running-automated-tests)
7. [Pilot Dashboard](#pilot-dashboard)
8. [CCTV Testing](#cctv-testing)
9. [Expected Results](#expected-results)
10. [Troubleshooting](#troubleshooting)

---

## 1. Overview

This guide covers the full pilot testing workflow for the GNTV Smart Security & Attendance System before production launch.

The pilot includes:
- ✅ Automated test suite (auth, QR, CCTV, authorization, performance, errors, DB)
- ✅ Seed data for all roles (Super Admin, HR Manager, Security Officer, Manager, Employee)
- ✅ Interactive Pilot Dashboard (`public/pilot-dashboard.html`)
- ✅ CCTV testing module with RTSP check + snapshot verification
- ✅ QR attendance flow testing (valid, expired, invalid, geofence, duplicate)

---

## 2. Prerequisites

| Requirement         | Version  | Notes                          |
|---------------------|----------|--------------------------------|
| Node.js             | ≥ 18.x   | LTS recommended                |
| PostgreSQL           | ≥ 14.x   | Running on port 5432           |
| FFmpeg              | Any      | For CCTV snapshot capture      |
| ts-node             | ≥ 10.x   | Installed via devDependencies  |

Verify installations:
```bash
node --version
psql --version
ffmpeg -version
```

---

## 3. Setup Steps

### Step 1 — Start the database

```bash
# If using Docker (from project root):
docker-compose up -d db

# Or ensure PostgreSQL is running locally:
pg_isready -h localhost -p 5432
```

### Step 2 — Set up environment

```bash
cd backend
cp ../.env.example .env
# Edit .env and set your DATABASE_URL if needed
```

Default `.env` values (no changes needed for local testing):
```
PORT=5001
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/gntv_attendance
JWT_SECRET=gntv_super_secret_jwt_key_987654321
```

### Step 3 — Install dependencies

```bash
cd backend
npm install
```

### Step 4 — Initialize & seed the database

```bash
# Run the initial schema seeder (creates tables + base data):
npm run seed

# Then run the pilot test data seeder:
npm run test:seed
```

### Step 5 — Start the backend server

```bash
npm run dev
# Server starts at http://localhost:5001
# WebSocket starts at ws://localhost:5001
```

### Step 6 — Open the Pilot Dashboard

Open `public/pilot-dashboard.html` directly in your browser:
```
file:///path/to/GNTV SD QR Attendance & Access Control System/public/pilot-dashboard.html
```

Or serve it via the backend (the `/snapshots` static route is already configured):
```
http://localhost:5001/pilot-dashboard.html
```

> **Note:** Open Chrome DevTools → Network tab to verify API calls are resolving correctly.

---

## 4. Test Accounts

All test accounts use the same password: **`Test@GNTV2024`**

| Role              | Email                  | Employee ID | Department  | Access Level                    |
|-------------------|------------------------|-------------|-------------|----------------------------------|
| **SUPER_ADMIN**   | admin@gntv.com         | GNTV-001    | IT          | Full access to everything        |
| **HR_MANAGER**    | hr@gntv.com            | GNTV-002    | HR          | Employees, reports, attendance   |
| **SECURITY_OFFICER** | security@gntv.com   | GNTV-003    | Security    | CCTV, alerts, access logs        |
| **EMPLOYEE**      | john@gntv.com          | GNTV-101    | IT          | Own attendance only              |
| **EMPLOYEE**      | emma@gntv.com          | GNTV-102    | Production  | Own attendance only              |
| **EMPLOYEE**      | ahmed@gntv.com         | GNTV-103    | Newsroom    | Own attendance only              |
| **EMPLOYEE**      | fatima@gntv.com        | GNTV-104    | Editorial   | Own attendance only              |
| **INACTIVE**      | inactive@gntv.com      | GNTV-999    | IT          | Login blocked (inactive status)  |

### QR Test Tokens

| Token                              | Status    | Purpose                      |
|-----------------------------------|-----------|------------------------------|
| `gntv_pilot_active_qr_token_001`  | ✅ Active  | Valid scan testing            |
| `gntv_pilot_expired_qr_token_002` | ⏰ Expired | Expired QR rejection testing  |
| `completely_invalid_qr_xyz_999`   | ❌ Invalid | Invalid token rejection       |

---

## 5. Test Scenarios

### 5.1 Authentication Tests

| Scenario                  | Input                          | Expected Result                  |
|---------------------------|--------------------------------|-----------------------------------|
| Valid login               | admin@gntv.com / Test@GNTV2024 | 200 OK + JWT token               |
| Wrong password            | john@gntv.com / WrongPass      | 401 Unauthorized                 |
| Unknown email             | ghost@gntv.com / anything      | 401 Unauthorized                 |
| Inactive account          | inactive@gntv.com / Test@GNTV2024 | 403 Forbidden                 |
| Invalid JWT               | Bearer invalid.jwt.token       | 403 Forbidden                    |
| No token                  | (no Authorization header)      | 401 Unauthorized                 |

### 5.2 QR Attendance Tests

| Scenario             | Input                                          | Expected Result                                    |
|----------------------|------------------------------------------------|----------------------------------------------------|
| **Valid QR**         | Active token + valid GPS (41.0082, 28.9784)    | 200 OK — Attendance created, CCTV triggered        |
| **Invalid QR**       | Random garbage token                           | 400 — "Invalid or unregistered QR code session"    |
| **Expired QR**       | `gntv_pilot_expired_qr_token_002`              | 400 — "QR code has expired"                        |
| **Geofence Fail**    | Valid token + GPS 41.0900, 28.9784 (far away)  | 400 — "Geofencing verification failed"             |
| **Missing GPS**      | Valid token + no lat/lng                       | 400 — "GPS location coordinates are required"      |
| **Duplicate Scan**   | Same employee scans same session twice         | 400 — "Replay scan blocked"                        |
| **Inactive Account** | Inactive employee scans valid QR               | 403 — "Employee account status is inactive"        |

### 5.3 Authorization Tests

| Scenario                          | Role              | Expected                    |
|-----------------------------------|-------------------|-----------------------------|
| Access admin dashboard            | SUPER_ADMIN       | 200 OK                      |
| Access admin dashboard            | EMPLOYEE          | 403 Forbidden               |
| Access employee list              | HR_MANAGER        | 200 OK                      |
| Access employee list              | EMPLOYEE          | 403 Forbidden               |
| View security alerts              | SECURITY_OFFICER  | 200 OK                      |
| View CCTV cameras                 | SECURITY_OFFICER  | 200 OK                      |
| Access without token              | —                 | 401 Unauthorized            |

### 5.4 CCTV Tests

| Test                         | Expected Result                                        |
|------------------------------|--------------------------------------------------------|
| Fetch camera list            | Array of camera objects with id, name, location, status|
| At least 1 active camera     | status = 'active'                                      |
| Manual snapshot trigger      | 200 OK + snapshotPath in response                      |
| Snapshot file on disk        | File exists in `public/snapshots/`                     |
| Snapshot linked in DB        | Record in `cctv_snapshots` table with camera_id        |
| RTSP port unreachable        | Fallback mock JPEG generated (system still works)      |

### 5.5 Complete Attendance Flow

```
Employee arrives at GNTV premises
         ↓
Scans QR code displayed on screen
         ↓
POST /api/attendance/scan
         ↓
Backend validates:
  ✓ Employee exists & status = active
  ✓ QR token is valid & not expired
  ✓ GPS within 50m of GNTV HQ (41.0082, 28.9784)
  ✓ No duplicate scan for this session
         ↓
Attendance record created in DB
         ↓
CCTV snapshot triggered at entrance camera
         ↓
Snapshot saved to public/snapshots/
         ↓
DB record created in cctv_snapshots
         ↓
WebSocket broadcasts LIVE_CHECKIN event
         ↓
Pilot Dashboard updates in real-time
```

### 5.6 Performance Benchmarks

| Metric                          | Target      | Acceptable   |
|---------------------------------|-------------|--------------|
| Health check response           | < 50ms      | < 200ms      |
| Login response time             | < 300ms     | < 1000ms     |
| QR scan (with CCTV trigger)     | < 2000ms    | < 5000ms     |
| 10 concurrent auth requests     | All succeed | ≥ 8/10       |
| 10 concurrent logins avg        | < 500ms     | < 2000ms     |

---

## 6. Running Automated Tests

### From the command line (backend directory):

```bash
# Seed test data first:
npm run test:seed

# Run full automated test suite:
npm run test:run

# Run CCTV-specific tests:
npm run test:cctv

# Run everything (seed + tests + CCTV):
npm run test:all
```

### From the Pilot Dashboard (browser):

1. Open `public/pilot-dashboard.html`
2. Log in as `admin@gntv.com / Test@GNTV2024`
3. Click the **🧪 Test Runner** tab
4. Click **▶ Run All Tests** or select individual test suites
5. Monitor results in the real-time log console

Test results are also exported as JSON to the `backend/` directory with timestamp.

---

## 7. Pilot Dashboard

The Pilot Dashboard (`public/pilot-dashboard.html`) is a standalone HTML file with:

### Tabs:

| Tab                  | Features                                                      |
|----------------------|---------------------------------------------------------------|
| 🔴 **Live Attendance**   | Real-time WebSocket feed, today's stats, attendance table     |
| 📷 **CCTV Cameras**      | Camera status cards, manual snapshot trigger, snapshot history|
| 🧪 **Test Runner**       | In-browser automated test suite with live log output          |
| 📱 **QR Scanner Test**   | Manual QR scan simulation with preset scenarios               |
| ⚙️ **System Status**     | API health, DB status, pilot progress bars                    |
| 👥 **Employees**         | All test accounts with roles and status                       |
| 🚨 **Security Alerts**   | Live alert feed with severity + resolve functionality         |

### Quick Test Flow:

1. Login → Click **QR Scanner Test**
2. Click **✅ Valid QR** → Click **📱 Test QR Scan** → See 200 OK
3. Click **⏰ Expired QR** → Scan → See 400 with expiry message
4. Click **❌ Invalid QR** → Scan → See 400 with invalid message
5. Click **🌍 Outside Geofence** → Scan → See 400 geofence error

---

## 8. CCTV Testing

### Manual CCTV Test Steps:

1. Navigate to the **📷 CCTV Cameras** tab
2. Verify cameras are listed with `ONLINE` status badge
3. Click **📸 Snapshot** on any camera
4. Confirm `snapshotPath` appears in the response
5. Click the `View 🔗` link in the Snapshots table to verify the image file

### RTSP Connection Behavior:

| Condition            | Behavior                                                  |
|----------------------|-----------------------------------------------------------|
| RTSP reachable        | Real frame captured via FFmpeg → saved as JPEG            |
| RTSP unreachable      | Mock 1×1 JPEG fallback generated → saved to disk          |
| Both cases           | Snapshot path returned, DB record created, flow continues |

> **Important:** The system is designed to **never block attendance check-in** due to a camera failure. CCTV is best-effort.

---

## 9. Expected Results

### Pass Criteria for Pilot Launch

| Area               | Required Pass Rate |
|--------------------|-------------------|
| Authentication     | 100%              |
| QR Attendance      | 100%              |
| Authorization/RBAC | 100%              |
| CCTV Snapshots     | ≥ 80% (network dependent) |
| Performance        | ≥ 90%             |
| Error Handling     | 100%              |
| DB Integrity       | 100%              |

**Overall target: ≥ 95% pass rate before production launch.**

---

## 10. Troubleshooting

### Issue: `Cannot connect to backend`
- Ensure backend server is running: `npm run dev`
- Check port 5001 is not blocked: `lsof -i :5001`
- Verify `.env` has correct `DATABASE_URL`

### Issue: `Login fails for all accounts`
- Re-run seed: `npm run test:seed`
- Check PostgreSQL is running: `pg_isready -h localhost -p 5432`
- Verify the `employees` and `users` tables exist: `psql -d gntv_attendance -c "\dt"`

### Issue: `QR scan fails with "Employee identity not found"`
- The backend uses a `pg` pool with raw SQL, not Prisma at runtime
- Ensure seed ran against the correct database schema (run `npm run seed` first)
- Verify employee exists: `psql -d gntv_attendance -c "SELECT * FROM employees LIMIT 5;"`

### Issue: `CCTV snapshot always shows fallback`
- This is expected in environments without live RTSP cameras
- The fallback mock JPEG ensures the system doesn't break
- Verify FFmpeg is installed: `ffmpeg -version`

### Issue: `WebSocket not connecting in dashboard`
- The dashboard connects to `ws://localhost:5001`
- Ensure the backend is running with WebSocket initialized
- Chrome may block WebSocket on `file://` protocol → serve via HTTP instead

### Issue: `Test runner shows CORS error`
- The backend has CORS set to `origin: '*'` for pilot testing
- If opening the dashboard from `file://`, some browsers restrict fetch
- Solution: Open via HTTP → `http://localhost:5001/pilot-dashboard.html` (after serving via express static)

---

## 📌 Quick Reference

```bash
# Start everything for pilot testing:
cd backend
npm run seed        # Initialize DB schema + base data
npm run test:seed   # Add pilot test employees + QR sessions
npm run dev         # Start API server

# Then open: public/pilot-dashboard.html
```

**API Base URL:** `http://localhost:5001`  
**WebSocket:** `ws://localhost:5001`  
**Snapshots:** `http://localhost:5001/snapshots/<filename>`  
**Health Check:** `http://localhost:5001/health`

---

*GNTV Smart Security & Attendance System — Pilot Test Guide v1.0*  
*Prepared for internal testing before production deployment.*
