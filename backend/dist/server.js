"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
const http_1 = __importDefault(require("http"));
const authRoutes_1 = __importDefault(require("./auth/authRoutes"));
const attendanceRoutes_1 = __importDefault(require("./attendance/attendanceRoutes"));
const cctvRoutes_1 = __importDefault(require("./cctv/cctvRoutes"));
const accessRoutes_1 = __importDefault(require("./access/accessRoutes"));
const adminRoutes_1 = __importDefault(require("./admin/adminRoutes"));
const websocket_1 = require("./services/websocket");
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 5001;
// Middleware
app.use((0, cors_1.default)({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express_1.default.json());
// Static folder hosting for CCTV snapshots
app.use('/snapshots', express_1.default.static(path_1.default.join(__dirname, '../../public/snapshots')));
// API Routes
app.use('/api/auth', authRoutes_1.default);
app.use('/api/attendance', attendanceRoutes_1.default);
app.use('/api/cctv', cctvRoutes_1.default);
app.use('/api/access', accessRoutes_1.default);
app.use('/api/admin', adminRoutes_1.default);
// Health Check
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'OK', service: 'GNTV Security & Attendance API' });
});
// 404 Route handler
app.use((req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
});
// Global Error Handler
app.use((err, req, res, next) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
});
// Wrap express app in http.Server to attach WebSocket
const server = http_1.default.createServer(app);
(0, websocket_1.initWebSocketServer)(server);
// Listen
server.listen(PORT, () => {
    console.log(`[GNTV Server] Running on http://localhost:${PORT}`);
});
