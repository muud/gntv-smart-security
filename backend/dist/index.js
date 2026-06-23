"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const http_1 = __importDefault(require("http"));
const dotenv_1 = __importDefault(require("dotenv"));
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const qr_routes_1 = __importDefault(require("./routes/qr.routes"));
const attendance_routes_1 = __importDefault(require("./routes/attendance.routes"));
const leave_routes_1 = __importDefault(require("./routes/leave.routes"));
const admin_routes_1 = __importDefault(require("./routes/admin.routes"));
const cctv_routes_1 = __importDefault(require("./routes/cctv.routes"));
const websocket_1 = require("./services/websocket");
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 5000;
// Enable CORS for frontend clients
app.use((0, cors_1.default)({
    origin: '*', // In production, replace with specific origins
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express_1.default.json());
// Routes
app.use('/api/auth', auth_routes_1.default);
app.use('/api/qr', qr_routes_1.default);
app.use('/api/attendance', attendance_routes_1.default);
app.use('/api/leaves', leave_routes_1.default);
app.use('/api/admin', admin_routes_1.default);
app.use('/api/cctv', cctv_routes_1.default);
// Health Check
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'OK', service: 'GNTV Attendance API' });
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
// Create HTTP Server
const server = http_1.default.createServer(app);
// Attach WebSocket Server
(0, websocket_1.initWebSocketServer)(server);
// Start server
server.listen(PORT, () => {
    console.log(`[GNTV Server] Running on http://localhost:${PORT}`);
});
