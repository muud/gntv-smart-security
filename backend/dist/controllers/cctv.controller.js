"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCameras = getCameras;
exports.getSnapshots = getSnapshots;
exports.triggerManualSnapshot = triggerManualSnapshot;
const db_1 = __importDefault(require("../config/db"));
const cctvService_1 = require("../services/cctvService");
async function getCameras(req, res) {
    try {
        const cameras = await db_1.default.cCTVCamera.findMany({
            orderBy: { name: 'asc' }
        });
        return res.status(200).json({ cameras });
    }
    catch (error) {
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function getSnapshots(req, res) {
    try {
        const snapshots = await db_1.default.cCTVSnapshot.findMany({
            include: {
                camera: true
            },
            orderBy: { createdAt: 'desc' },
            take: 20
        });
        return res.status(200).json({ snapshots });
    }
    catch (error) {
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function triggerManualSnapshot(req, res) {
    try {
        const { cameraName, employeeName } = req.body;
        if (!cameraName || !employeeName) {
            return res.status(400).json({ error: 'Camera name and Employee name are required' });
        }
        const snapshot = await (0, cctvService_1.captureCameraSnapshot)(cameraName, employeeName);
        if (!snapshot) {
            return res.status(500).json({ error: 'Failed to capture frame snapshot' });
        }
        return res.status(200).json({ message: 'Frame captured successfully', snapshot });
    }
    catch (error) {
        return res.status(500).json({ error: 'Internal server error' });
    }
}
