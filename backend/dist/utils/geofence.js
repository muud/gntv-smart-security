"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateDistance = calculateDistance;
exports.isWithinGeofence = isWithinGeofence;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const GNTV_LAT = parseFloat(process.env.GNTV_LATITUDE || '41.0082');
const GNTV_LNG = parseFloat(process.env.GNTV_LONGITUDE || '28.9784');
const ALLOWED_RADIUS = parseFloat(process.env.GNTV_RADIUS || '50.0'); // in meters
/**
 * Calculates the distance between two coordinates in meters using the Haversine formula
 */
function calculateDistance(lat1, lon1, lat2 = GNTV_LAT, lon2 = GNTV_LNG) {
    const R = 6371e3; // Earth's radius in meters
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;
    const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
        Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // Distance in meters
}
function isWithinGeofence(lat, lon) {
    const distance = calculateDistance(lat, lon);
    return {
        within: distance <= ALLOWED_RADIUS,
        distance,
    };
}
