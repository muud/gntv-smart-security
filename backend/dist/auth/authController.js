"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.login = login;
exports.verify = verify;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = __importDefault(require("../db"));
const auditService_1 = require("../audit/auditService");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const JWT_SECRET = process.env.JWT_SECRET || 'gntv_super_secret_jwt_key_987654321';
async function login(req, res) {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }
        // Query employee and user information using pg pool
        const userQuery = `
      SELECT u.id, u.employee_id, u.password_hash, u.role, e.full_name, e.status, e.email
      FROM users u
      JOIN employees e ON u.employee_id = e.employee_id
      WHERE e.email = $1;
    `;
        const userResult = await db_1.default.query(userQuery, [email]);
        if (userResult.rows.length === 0) {
            await (0, auditService_1.logAudit)('LOGIN_FAILED', null, `Login attempt failed for unregistered email: ${email}`);
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        const dbUser = userResult.rows[0];
        // Check employee active status
        if (dbUser.status !== 'active') {
            await (0, auditService_1.logAudit)('LOGIN_FAILED', dbUser.employee_id, `Login blocked for inactive employee: ${email}`);
            return res.status(403).json({ error: 'Employee account is inactive. Please contact HR' });
        }
        // Verify Password
        const passwordMatch = await bcryptjs_1.default.compare(password, dbUser.password_hash);
        if (!passwordMatch) {
            await (0, auditService_1.logAudit)('LOGIN_FAILED', dbUser.employee_id, `Password validation failed for employee: ${email}`);
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        // Update last login timestamp
        await db_1.default.query('UPDATE users SET last_login = NOW() WHERE id = $1;', [dbUser.id]);
        // Issue JWT Token
        const token = jsonwebtoken_1.default.sign({
            id: dbUser.id,
            employeeId: dbUser.employee_id,
            email: dbUser.email,
            role: dbUser.role
        }, JWT_SECRET, { expiresIn: '8h' });
        await (0, auditService_1.logAudit)('LOGIN_SUCCESS', dbUser.employee_id, `Employee logged in successfully: ${email}`);
        return res.status(200).json({
            token,
            user: {
                userId: dbUser.id,
                employeeId: dbUser.employee_id,
                fullName: dbUser.full_name,
                email: dbUser.email,
                role: dbUser.role
            }
        });
    }
    catch (error) {
        console.error('[Auth Controller] Login error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function verify(req, res) {
    try {
        if (!req.user) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const employeeQuery = `
      SELECT employee_id, full_name, email, phone, department, role, status
      FROM employees
      WHERE employee_id = $1;
    `;
        const result = await db_1.default.query(employeeQuery, [req.user.employeeId]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Employee details not found' });
        }
        return res.status(200).json({
            authenticated: true,
            user: {
                ...req.user,
                fullName: result.rows[0].full_name,
                department: result.rows[0].department,
                status: result.rows[0].status
            }
        });
    }
    catch (error) {
        return res.status(500).json({ error: 'Internal server error' });
    }
}
