"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getHistory = getHistory;
const db_1 = __importDefault(require("../config/db"));
async function getHistory(req, res) {
    try {
        if (!req.user || !req.user.employeeId) {
            return res.status(401).json({ error: 'Unauthorized: employee details missing' });
        }
        const employeeId = req.user.employeeId;
        // Fetch employee attendance logs
        const logs = await db_1.default.attendanceLog.findMany({
            where: { employeeId },
            orderBy: { date: 'desc' },
            take: 30
        });
        // Compute basic statistics
        const presentDays = logs.filter(l => l.status === 'PRESENT' || l.status === 'LATE').length;
        const lateDays = logs.filter(l => l.status === 'LATE').length;
        let totalWorkingHours = 0;
        let totalOvertimeMinutes = 0;
        logs.forEach(log => {
            if (log.checkIn && log.checkOut) {
                const diffMs = log.checkOut.getTime() - log.checkIn.getTime();
                totalWorkingHours += diffMs / 3600000;
            }
            totalOvertimeMinutes += log.overtimeMin;
        });
        // Fetch leave requests for leave balance details
        const employee = await db_1.default.employee.findUnique({
            where: { id: employeeId },
            select: { leaveBalance: true }
        });
        // Compute simple punctuality score (starts at 100%, drops by 5% per late arrival)
        const totalDays = logs.length;
        const punctualityScore = totalDays > 0 ? Math.max(0, 100 - Math.round((lateDays / totalDays) * 100)) : 100;
        return res.status(200).json({
            logs,
            summary: {
                presentCount: presentDays,
                lateCount: lateDays,
                totalWorkingHours: Math.round(totalWorkingHours * 10) / 10,
                totalOvertimeHours: Math.round((totalOvertimeMinutes / 60) * 10) / 10,
                leaveBalance: employee?.leaveBalance || 0,
                punctualityScore
            }
        });
    }
    catch (error) {
        console.error('Fetch attendance history error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
