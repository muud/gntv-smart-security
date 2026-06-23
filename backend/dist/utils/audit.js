"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logAudit = logAudit;
const db_1 = __importDefault(require("../config/db"));
async function logAudit(userId, action, details, ipAddress) {
    try {
        const detailsStr = typeof details === 'string' ? details : JSON.stringify(details);
        await db_1.default.auditLog.create({
            data: {
                userId,
                action,
                details: detailsStr,
                ipAddress: ipAddress || 'unknown',
            },
        });
    }
    catch (error) {
        console.error('Failed to log audit event:', error);
    }
}
