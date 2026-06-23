import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import http from 'http';
import authRoutes from './auth/authRoutes';
import attendanceRoutes from './attendance/attendanceRoutes';
import cctvRoutes from './cctv/cctvRoutes';
import accessRoutes from './access/accessRoutes';
import adminRoutes from './admin/adminRoutes';
import shiftRoutes from './shifts/shiftRoutes';
import leaveRoutes from './leaves/leaveRoutes';
import timesheetRoutes from './timesheets/timesheetRoutes';
import performanceRoutes from './performance/performanceRoutes';
import employeeRoutes from './employees/employeeRoutes';
import visitorRoutes from './visitors/visitorRoutes';
import { initWebSocketServer } from './services/websocket';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

// Middleware
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// Static folder hosting for public assets and CCTV snapshots
app.use(express.static(path.join(__dirname, '../../public')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/cctv', cctvRoutes);

app.use('/api/access', accessRoutes);
app.use('/access', accessRoutes);

app.use('/api/admin', adminRoutes);
app.use('/api/shifts', shiftRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/timesheets', timesheetRoutes);
app.use('/api/performance', performanceRoutes);

app.use('/api/employees', employeeRoutes);
app.use('/employees', employeeRoutes);

app.use('/api/visitors', visitorRoutes);
app.use('/visitors', visitorRoutes);

// Health Check
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'OK', service: 'GNTV Security & Attendance API' });
});

// 404 Route handler
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Global Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

import { runMigrations } from './db/migrate';

// Wrap express app in http.Server to attach WebSocket
const server = http.createServer(app);
initWebSocketServer(server);

// Run migrations and listen
runMigrations().then(() => {
  server.listen(PORT, () => {
    console.log(`[GNTV Server] Running on http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('[GNTV Server] Critical startup failure (migrations failed):', err);
  process.exit(1);
});
