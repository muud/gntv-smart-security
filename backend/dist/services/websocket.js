"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.initWebSocketServer = initWebSocketServer;
exports.broadcast = broadcast;
exports.broadcastCheckIn = broadcastCheckIn;
const ws_1 = require("ws");
const crypto_1 = __importDefault(require("crypto"));
const db_1 = __importDefault(require("../db"));
const crypto_2 = require("../utils/crypto");
let wss = null;
const clients = new Set();
// Store the current active QR token
let currentQRToken = '';
let currentQRDataUrl = '';
function initWebSocketServer(server) {
    wss = new ws_1.WebSocketServer({ server });
    console.log('[GNTV WebSocket] Server initialized.');
    wss.on('connection', (ws) => {
        clients.add(ws);
        console.log('[GNTV WebSocket] Client connected.');
        // Immediately send the current active QR to new display clients
        if (currentQRToken) {
            ws.send(JSON.stringify({
                type: 'QR_ROTATE',
                token: currentQRToken,
                qrCodeUrl: currentQRDataUrl,
                expiresIn: 15
            }));
        }
        else {
            ws.send(JSON.stringify({ type: 'INFO', message: 'Connected to GNTV Live Security Stream' }));
        }
        ws.on('close', () => {
            clients.delete(ws);
            console.log('[GNTV WebSocket] Client disconnected.');
        });
    });
    // Start QR rotation cycle (every 15 seconds)
    startQRRotation();
}
async function startQRRotation() {
    const rotate = async () => {
        try {
            const sessionId = crypto_1.default.randomUUID ? crypto_1.default.randomUUID() : crypto_1.default.randomBytes(16).toString('hex');
            const locationId = 'GNTV-MAIN-HQ';
            const expiresAt = new Date(Date.now() + 20 * 1000); // Valid for 20 seconds (5s buffer overlap)
            const payload = {
                sessionId,
                locationId,
                timestamp: Date.now()
            };
            const encrypted = (0, crypto_2.encryptToken)(payload);
            // Save to database
            await db_1.default.query('INSERT INTO qr_sessions (session_token, location_id, expires_at, is_active) VALUES ($1, $2, $3, true);', [encrypted, locationId, expiresAt]);
            // Generate QR Code image url using the free public QR Code API
            const dataUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(encrypted)}`;
            currentQRToken = encrypted;
            currentQRDataUrl = dataUrl;
            // Broadcast rotation to all clients
            broadcast({
                type: 'QR_ROTATE',
                token: encrypted,
                qrCodeUrl: dataUrl,
                expiresIn: 15
            });
        }
        catch (error) {
            console.error('[WebSocket] Failed to rotate QR Code:', error);
        }
    };
    // Run initial rotation
    await rotate();
    setInterval(rotate, 15000);
}
function broadcast(data) {
    if (!wss) {
        return;
    }
    const payload = JSON.stringify(data);
    for (const client of clients) {
        if (client.readyState === ws_1.WebSocket.OPEN) {
            client.send(payload);
        }
    }
}
function broadcastCheckIn(employeeName, department, status) {
    broadcast({
        type: 'LIVE_CHECKIN',
        employeeName,
        department,
        status,
        timestamp: new Date().toISOString()
    });
}
