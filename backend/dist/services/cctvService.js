"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.captureCameraSnapshot = captureCameraSnapshot;
const db_1 = __importDefault(require("../config/db"));
/**
 * Capture a frame from the RTSP camera stream
 * For simulation, we generate a structured SVG overlay of the CCTV recording
 */
async function captureCameraSnapshot(cameraName, employeeName) {
    try {
        // 1. Locate the camera in the DB or default to entrance
        let camera = await db_1.default.cCTVCamera.findUnique({
            where: { name: cameraName }
        });
        if (!camera) {
            camera = await db_1.default.cCTVCamera.create({
                data: {
                    name: cameraName,
                    rtspUrl: `rtsp://192.168.1.100/stream/${cameraName.toLowerCase().replace(/ /g, '_')}`,
                    location: cameraName.includes('entrance') ? 'Lobby Entrance' : 'Studio Room A'
                }
            });
        }
        // 2. Generate dynamic SVG overlay representing the security feed frame
        const timestamp = new Date().toLocaleString();
        const mockFeedId = Math.random().toString(36).substring(2, 9).toUpperCase();
        const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480">
        <rect width="640" height="480" fill="#0b0f19" />
        <defs>
          <radialGradient id="grad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ef4444" stop-opacity="0.15" />
            <stop offset="100%" stop-color="#0b0f19" stop-opacity="0" />
          </radialGradient>
        </defs>
        <rect width="640" height="480" fill="url(#grad)" />
        
        <!-- Camera Lens grid line overlay -->
        <stroke stroke="#1e293b" stroke-width="0.5" stroke-dasharray="5,5">
          <line x1="0" y1="240" x2="640" y2="240" />
          <line x1="320" y1="0" x2="320" y2="480" />
        </stroke>

        <!-- Lens corners -->
        <path d="M 20 50 L 20 20 L 50 20" fill="none" stroke="#dc2626" stroke-width="2" />
        <path d="M 590 20 L 620 20 L 620 50" fill="none" stroke="#dc2626" stroke-width="2" />
        <path d="M 20 430 L 20 460 L 50 460" fill="none" stroke="#dc2626" stroke-width="2" />
        <path d="M 590 460 L 620 460 L 620 430" fill="none" stroke="#dc2626" stroke-width="2" />

        <!-- Recording red dot -->
        <circle cx="45" cy="45" r="8" fill="#ef4444" />
        <text x="65" y="50" fill="#ef4444" font-family="monospace" font-size="14" font-weight="bold">REC</text>

        <!-- Camera Header Info -->
        <text x="320" y="45" fill="#94a3b8" font-family="sans-serif" font-size="12" text-anchor="middle" letter-spacing="1">GNTV SECURE VERIFICATION</text>
        <text x="590" y="50" fill="#94a3b8" font-family="monospace" font-size="12" text-anchor="end">ID: ${mockFeedId}</text>

        <!-- Employee Info Overlay -->
        <rect x="30" y="340" width="320" height="110" rx="10" fill="rgba(15, 23, 42, 0.85)" stroke="rgba(239, 68, 68, 0.4)" stroke-width="1" />
        <text x="50" y="370" fill="#ffffff" font-family="sans-serif" font-size="14" font-weight="bold">Verified Employee</text>
        <text x="50" y="395" fill="#f1f5f9" font-family="sans-serif" font-size="12">Name: ${employeeName}</text>
        <text x="50" y="415" fill="#94a3b8" font-family="monospace" font-size="11">CCTV: ${camera.name}</text>
        <text x="50" y="435" fill="#94a3b8" font-family="monospace" font-size="11">Location: ${camera.location}</text>

        <!-- Date Timestamp -->
        <text x="590" y="440" fill="#f1f5f9" font-family="monospace" font-size="12" text-anchor="end">${timestamp}</text>
      </svg>
    `.trim();
        const base64Url = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
        // 3. Save snapshot to DB
        const snapshot = await db_1.default.cCTVSnapshot.create({
            data: {
                cameraId: camera.id,
                imagePath: base64Url
            }
        });
        return {
            snapshotId: snapshot.id,
            imagePath: base64Url
        };
    }
    catch (error) {
        console.error('Failed to capture CCTV Snapshot:', error);
        return null;
    }
}
