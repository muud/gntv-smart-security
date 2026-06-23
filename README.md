# GNTV Smart Dynamic QR Attendance & Access Control System

An enterprise-grade workforce management system for Global Network TV (GNTV) to handle physical access logs, shift timings, geofencing coordinates, and attendance metrics using rotating dynamic QR codes.

## Tech Stack

- **Frontend**: Next.js 15 (App Router), Tailwind CSS v4, SWR, Lucide Icons, Recharts.
- **Backend**: Node.js, Express, TypeScript, Prisma (PostgreSQL), `ws` (WebSockets), `crypto` (AES-256-CBC).
- **Database**: PostgreSQL.
- **Containers**: Docker & Docker Compose.

---

## Quick Start (with Docker)

Prerequisites: Make sure you have Docker & Docker Compose installed.

1. Clone or navigate to the workspace.
2. Build and launch all services:
   ```bash
   docker-compose up --build
   ```
3. The database migrations and seed data will run automatically on start.
4. Open the services:
   - **Frontend App**: [http://localhost:3000](http://localhost:3000)
   - **Backend API**: [http://localhost:5000/health](http://localhost:5000/health)

---

## Local Development Setup

If you prefer to run services manually:

### 1. PostgreSQL DB
Ensure you have a running PostgreSQL database and set the `DATABASE_URL` connection string in `backend/.env`.

### 2. Backend Service
```bash
cd backend
npm install
npx prisma db push
npm run db:seed
npm run dev
```

### 3. Frontend Service
```bash
cd frontend
npm install
npm run dev
```

---

## Seed Credentials & Demo Testing

We have initialized the system with several test credentials (password is `password123` for all):

| Email | Role | Purpose |
| :--- | :--- | :--- |
| `admin@gntv.com` | `SUPER_ADMIN` | Full control: HR dashboard, reports export, security audit trail |
| `hr@gntv.com` | `HR_MANAGER` | Employee roster, leave approval approvals |
| `security@gntv.com` | `SECURITY_OFFICER` | Access security incident logs & building occupancies |
| `john@gntv.com` | `EMPLOYEE` | IT employee dashboard, request leaves |
| `emma@gntv.com` | `EMPLOYEE` | Production employee dashboard, request leaves |

### Verification Walkthrough

1. **Login**: Open [http://localhost:3000/login](http://localhost:3000/login) and authenticate as `admin@gntv.com` (pass: `password123`).
2. **Launch QR Terminal**: Click "Launch QR Display" or go to [http://localhost:3000/qr-display](http://localhost:3000/qr-display). You will see the lobby screen rotate a new QR code every 15 seconds. Copy the encrypted token hex shown under the count down.
3. **Simulate Scan**: Open another tab and go to [http://localhost:3000/scan](http://localhost:3000/scan).
   - Paste the copied token.
   - Choose the location area (e.g., "Main office" for check-in, or "Server Room" to test gate access control).
   - Click "Submit and Verify".
4. **Observe Real-time Feed**: Watch the live dashboard in your admin tab update instantly via WebSockets upon verification.
5. **Role-Based Check**: Login as `emma@gntv.com` and scan into the "Server Room" area. You will receive an "Access Denied" error because only IT/Engineering/Admins can access the Server Room. The incident will be instantly recorded in the Admin Security Audit logs.
