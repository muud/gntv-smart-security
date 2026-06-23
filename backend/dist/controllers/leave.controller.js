"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createRequest = createRequest;
exports.getRequests = getRequests;
exports.updateRequest = updateRequest;
const db_1 = __importDefault(require("../config/db"));
const audit_1 = require("../utils/audit");
async function createRequest(req, res) {
    try {
        const { startDate, endDate, reason } = req.body;
        if (!startDate || !endDate || !reason) {
            return res.status(400).json({ error: 'Start date, end date, and reason are required' });
        }
        if (!req.user || !req.user.employeeId) {
            return res.status(401).json({ error: 'Unauthorized employee account context' });
        }
        const employeeId = req.user.employeeId;
        const start = new Date(startDate);
        const end = new Date(endDate);
        const dayDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 3600 * 24)) + 1;
        if (dayDiff <= 0) {
            return res.status(400).json({ error: 'End date must be after start date' });
        }
        const employee = await db_1.default.employee.findUnique({
            where: { id: employeeId }
        });
        if (!employee || employee.leaveBalance < dayDiff) {
            return res.status(400).json({ error: `Insufficient leave balance. Remaining: ${employee?.leaveBalance || 0} days` });
        }
        const request = await db_1.default.leaveRequest.create({
            data: {
                employeeId,
                startDate: start,
                endDate: end,
                reason,
                status: 'PENDING'
            }
        });
        await (0, audit_1.logAudit)(req.user.id, 'LEAVE_SUBMITTED', { requestId: request.id, days: dayDiff }, req.ip);
        return res.status(201).json({
            message: 'Leave request submitted successfully',
            request
        });
    }
    catch (error) {
        console.error('Create leave request error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function getRequests(req, res) {
    try {
        if (!req.user) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        // Employees only see their own requests. Admins, HR, and Managers see all
        if (req.user.role === 'EMPLOYEE') {
            const requests = await db_1.default.leaveRequest.findMany({
                where: { employeeId: req.user.employeeId },
                orderBy: { createdAt: 'desc' }
            });
            return res.status(200).json({ requests });
        }
        const requests = await db_1.default.leaveRequest.findMany({
            include: {
                employee: {
                    include: { department: true }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
        return res.status(200).json({ requests });
    }
    catch (error) {
        console.error('Get leave requests error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function updateRequest(req, res) {
    try {
        const { id } = req.params;
        const { status } = req.body; // APPROVED or REJECTED
        if (!['APPROVED', 'REJECTED'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status update option' });
        }
        if (!req.user) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const request = await db_1.default.leaveRequest.findUnique({
            where: { id },
            include: { employee: true }
        });
        if (!request) {
            return res.status(404).json({ error: 'Leave request not found' });
        }
        if (request.status !== 'PENDING') {
            return res.status(400).json({ error: 'This leave request has already been processed' });
        }
        if (status === 'APPROVED') {
            const start = new Date(request.startDate);
            const end = new Date(request.endDate);
            const dayDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 3600 * 24)) + 1;
            if (request.employee.leaveBalance < dayDiff) {
                return res.status(400).json({ error: 'Employee has insufficient leave balance remaining' });
            }
            // Start transaction to update leave balance and request status
            await db_1.default.$transaction([
                db_1.default.employee.update({
                    where: { id: request.employeeId },
                    data: { leaveBalance: { decrement: dayDiff } }
                }),
                db_1.default.leaveRequest.update({
                    where: { id },
                    data: {
                        status: 'APPROVED',
                        approvedBy: req.user.id
                    }
                }),
                // Register an automatic ON_LEAVE attendance status for the date range
                // We'll log it in daily attendance for the start date as representation
                db_1.default.attendanceLog.upsert({
                    where: {
                        employeeId_date: {
                            employeeId: request.employeeId,
                            date: request.startDate
                        }
                    },
                    update: { status: 'ON_LEAVE' },
                    create: {
                        employeeId: request.employeeId,
                        date: request.startDate,
                        checkIn: request.startDate,
                        status: 'ON_LEAVE'
                    }
                })
            ]);
        }
        else {
            await db_1.default.leaveRequest.update({
                where: { id },
                data: {
                    status: 'REJECTED',
                    approvedBy: req.user.id
                }
            });
        }
        await (0, audit_1.logAudit)(req.user.id, `LEAVE_${status}`, { requestId: id }, req.ip);
        return res.status(200).json({ message: `Leave request has been ${status.toLowerCase()} successfully` });
    }
    catch (error) {
        console.error('Update leave request error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
