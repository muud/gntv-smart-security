"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logAudit = logAudit;
const db_1 = __importDefault(require("../db"));
async function logAudit(actionType, employeeId, description) {
    try {
        const insertQuery = `
      INSERT INTO audit_logs (action_type, employee_id, description, created_at)
      VALUES ($1, $2, $3, NOW())
      RETURNING id;
    `;
        const res = await db_1.default.query(insertQuery, [actionType, employeeId, description]);
        console.log(`[Audit Service] Security event logged (ID: ${res.rows[0].id}) - Action: ${actionType}`);
    }
    catch (error) {
        console.error('[Audit Service] Failed to save security audit log:', error);
    }
}
