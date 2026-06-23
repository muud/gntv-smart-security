"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyGateAccess = verifyGateAccess;
const db_1 = __importDefault(require("../db"));
const auditService_1 = require("../audit/auditService");
const securityAlertService_1 = require("../alert/securityAlertService");
// Department-based access policies
const AREA_POLICIES = {
    'SERVER_ROOM': ['IT', 'Engineering', 'Admin'],
    'STUDIO': ['Production', 'Creative', 'Anchor', 'Editorial', 'IT'],
    'EDITING_ROOM': ['Production', 'Creative', 'IT']
};
async function verifyGateAccess(req, res) {
    try {
        const { access_area, employee_id } = req.body;
        if (!access_area || !employee_id) {
            return res.status(400).json({ error: 'Access area and Employee ID are required' });
        }
        // 1. Fetch employee details
        const empQuery = 'SELECT employee_id, full_name, department, role, status FROM employees WHERE employee_id = $1;';
        const empRes = await db_1.default.query(empQuery, [employee_id]);
        if (empRes.rows.length === 0) {
            return res.status(404).json({ error: 'Employee identity not found in database' });
        }
        const employee = empRes.rows[0];
        // Check account status
        if (employee.status !== 'active') {
            await recordAccessLog(employee_id, access_area, 'DENIED', 'Employee account status is inactive');
            await (0, auditService_1.logAudit)('ACCESS_DENIED', employee_id, `Access to ${access_area} denied: employee is inactive`);
            return res.status(403).json({ error: 'Employee account status is inactive', access: 'DENIED' });
        }
        // 2. Validate permissions
        const allowedDepartments = AREA_POLICIES[access_area.toUpperCase()];
        let isAllowed = false;
        let reason = null;
        if (!allowedDepartments) {
            // Area is public inside the facility
            isAllowed = true;
        }
        else {
            isAllowed = allowedDepartments.includes(employee.department) || employee.role === 'SUPER_ADMIN';
            if (!isAllowed) {
                reason = `Access restricted: Employee department (${employee.department}) does not match policy limits`;
            }
        }
        const accessStatus = isAllowed ? 'GRANTED' : 'DENIED';
        // 3. Record physical gate access log
        await recordAccessLog(employee_id, access_area, accessStatus, reason);
        // 4. Log Audit Trail
        await (0, auditService_1.logAudit)(isAllowed ? 'ACCESS_GRANTED' : 'ACCESS_DENIED', employee_id, `Physical security gate check at ${access_area}: Status: ${accessStatus} (Reason: ${reason || 'Success'})`);
        if (!isAllowed) {
            await (0, securityAlertService_1.createSecurityAlert)('ACCESS_DENIED', 'HIGH', `Employee ${employee_id} (${employee.full_name}) access DENIED to area ${access_area}. Reason: ${reason}`);
            return res.status(403).json({
                message: `Access denied to ${access_area}. Permission restricted`,
                access: 'DENIED',
                reason
            });
        }
        return res.status(200).json({
            message: `Access to ${access_area} granted successfully. Gate unlocked`,
            access: 'GRANTED'
        });
    }
    catch (error) {
        console.error('[Access Controller] Gate verification error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function recordAccessLog(employeeId, area, status, reason) {
    const query = `
    INSERT INTO access_logs (employee_id, access_area, access_status, reason, access_time)
    VALUES ($1, $2, $3, $4, NOW());
  `;
    await db_1.default.query(query, [employeeId, area, status, reason]);
}
