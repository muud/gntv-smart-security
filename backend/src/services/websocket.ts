import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import crypto from 'crypto';
import pool from '../db';
import { encryptToken } from '../utils/crypto';

let wss: WebSocketServer | null = null;
const clients = new Set<WebSocket>();

// Store the current active QR token
let currentQRToken = '';
let currentQRDataUrl = '';

export function initWebSocketServer(server: Server) {
  wss = new WebSocketServer({ server });
  
  console.log('[GNTV WebSocket] Server initialized.');

  wss.on('connection', (ws: WebSocket) => {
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
    } else {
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
      const sessionId = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
      const locationId = 'GNTV-MAIN-HQ';
      const expiresAt = new Date(Date.now() + 20 * 1000); // Valid for 20 seconds (5s buffer overlap)

      const payload = {
        sessionId,
        locationId,
        timestamp: Date.now()
      };

      const encrypted = encryptToken(payload);

      // Save to database
      await pool.query(
        'INSERT INTO qr_sessions (session_token, location_id, expires_at, is_active) VALUES ($1, $2, $3, true);',
        [encrypted, locationId, expiresAt]
      );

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
    } catch (error) {
      console.error('[WebSocket] Failed to rotate QR Code:', error);
    }
  };

  // Run initial rotation
  await rotate();
  setInterval(rotate, 15000);
}

export function broadcast(data: any) {
  if (!wss) {
    return;
  }

  const payload = JSON.stringify(data);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

export function broadcastCheckIn(employeeName: string, department: string, status: string) {
  broadcast({
    type: 'LIVE_CHECKIN',
    employeeName,
    department,
    status,
    timestamp: new Date().toISOString()
  });
}

export function broadcastFailure(employeeName: string | null, reason: string) {
  broadcast({
    type: 'LIVE_FAILURE',
    employeeName: employeeName || 'Unknown Device',
    reason,
    timestamp: new Date().toISOString()
  });
}
