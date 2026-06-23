"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.register = register;
exports.login = login;
exports.getMe = getMe;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const dotenv_1 = __importDefault(require("dotenv"));
const db_1 = __importDefault(require("../config/db"));
const audit_1 = require("../utils/audit");
dotenv_1.default.config();
const JWT_SECRET = process.env.JWT_SECRET || 'gntv_super_secret_jwt_key_987654321';
async function register(req, res) {
    try {
        const { email, password, role, firstName, lastName, employeeCode, departmentId, shiftId } = req.body;
        if (!email || !password || !firstName || !lastName || !employeeCode || !departmentId) {
            return res.status(400).json({ error: 'Missing required registration fields' });
        }
        const existingUser = await db_1.default.user.findUnique({ where: { email } });
        if (existingUser) {
            return res.status(400).json({ error: 'User with this email already exists' });
        }
        const existingCode = await db_1.default.employee.findUnique({ where: { employeeCode } });
        if (existingCode) {
            return res.status(400).json({ error: 'Employee code is already assigned' });
        }
        const passwordHash = await bcryptjs_1.default.hash(password, 10);
        const newUser = await db_1.default.user.create({
            data: {
                email,
                passwordHash,
                role: role || 'EMPLOYEE',
                employee: {
                    create: {
                        firstName,
                        lastName,
                        employeeCode,
                        departmentId,
                        shiftId
                    }
                }
            },
            include: {
                employee: true
            }
        });
        await (0, audit_1.logAudit)(newUser.id, 'REGISTER', { email, role, employeeCode }, req.ip);
        return res.status(201).json({
            message: 'Employee registered successfully',
            user: {
                id: newUser.id,
                email: newUser.email,
                role: newUser.role,
                employee: newUser.employee
            }
        });
    }
    catch (error) {
        console.error('Registration error:', error);
        return res.status(500).json({ error: error.message || 'Internal server error' });
    }
}
async function login(req, res) {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }
        const user = await db_1.default.user.findUnique({
            where: { email },
            include: { employee: true }
        });
        if (!user || !(await bcryptjs_1.default.compare(password, user.passwordHash))) {
            await (0, audit_1.logAudit)(null, 'LOGIN_FAILED', { email }, req.ip);
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        const token = jsonwebtoken_1.default.sign({
            id: user.id,
            email: user.email,
            role: user.role,
            employeeId: user.employee?.id
        }, JWT_SECRET, { expiresIn: '8h' });
        await (0, audit_1.logAudit)(user.id, 'LOGIN_SUCCESS', { email }, req.ip);
        return res.status(200).json({
            token,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                employee: user.employee
            }
        });
    }
    catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ error: error.message || 'Internal server error' });
    }
}
async function getMe(req, res) {
    try {
        if (!req.user) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const user = await db_1.default.user.findUnique({
            where: { id: req.user.id },
            include: {
                employee: {
                    include: {
                        department: true,
                        shift: true
                    }
                }
            }
        });
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        return res.status(200).json({ user });
    }
    catch (error) {
        console.error('GetMe error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
