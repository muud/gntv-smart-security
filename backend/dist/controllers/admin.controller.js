"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDashboardStats = getDashboardStats;
exports.getEmployees = getEmployees;
exports.getAuditLogs = getAuditLogs;
exports.getSecurityAlerts = getSecurityAlerts;
exports.resolveSecurityAlert = resolveSecurityAlert;
exports.exportReport = exportReport;
const db_1 = __importDefault(require("../config/db"));
const exceljs_1 = __importDefault(require("exceljs"));
const pdfkit_1 = __importDefault(require("pdfkit"));
const audit_1 = require("../utils/audit");
async function getDashboardStats(req, res) {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        // 1. Total Employees
        const totalEmployees = await db_1.default.employee.count();
        // 2. Present Today (Checked in today)
        const presentTodayLogs = await db_1.default.attendanceLog.findMany({
            where: { date: today },
            include: {
                employee: {
                    include: { department: true }
                }
            }
        });
        const presentCount = presentTodayLogs.filter(l => l.status === 'PRESENT' || l.status === 'LATE').length;
        const lateCount = presentTodayLogs.filter(l => l.status === 'LATE').length;
        // 3. Leaves Today
        const leavesCount = presentTodayLogs.filter(l => l.status === 'ON_LEAVE').length;
        // 4. Absentees (Total - Present - Leave)
        const absentCount = Math.max(0, totalEmployees - presentCount - leavesCount);
        // 5. Occupancy Tracker (Checked in and not checked out yet)
        const currentOccupants = presentTodayLogs.filter(l => (l.status === 'PRESENT' || l.status === 'LATE') && l.checkOut === null).length;
        // 6. CCTV Cameras Status
        const totalCameras = await db_1.default.cCTVCamera.count();
        const onlineCameras = await db_1.default.cCTVCamera.count({ where: { isOnline: true } });
        // 7. Unresolved Security Alerts
        const pendingAlertsCount = await db_1.default.securityAlert.count({ where: { isResolved: false } });
        // 8. Department breakdown
        const departments = await db_1.default.department.findMany({
            include: {
                employees: {
                    include: {
                        attendanceLogs: {
                            where: { date: today }
                        }
                    }
                }
            }
        });
        const departmentBreakdown = departments.map(d => {
            const presentInDept = d.employees.filter(emp => emp.attendanceLogs.some(l => l.status === 'PRESENT' || l.status === 'LATE')).length;
            return {
                id: d.id,
                name: d.name,
                total: d.employees.length,
                present: presentInDept
            };
        });
        // 9. Recent check-ins list (last 10) with snapshot image urls
        const recentLogs = await db_1.default.attendanceLog.findMany({
            orderBy: { checkIn: 'desc' },
            take: 10,
            include: {
                employee: {
                    include: { department: true }
                },
                snapshot: true
            }
        });
        return res.status(200).json({
            metrics: {
                totalEmployees,
                presentCount,
                absentCount,
                lateCount,
                leavesCount,
                currentOccupants,
                totalCameras,
                onlineCameras,
                pendingAlertsCount
            },
            departmentBreakdown,
            recentLogs: recentLogs.map(l => ({
                id: l.id,
                name: `${l.employee.firstName} ${l.employee.lastName}`,
                code: l.employee.employeeCode,
                department: l.employee.department.name,
                checkIn: l.checkIn,
                checkOut: l.checkOut,
                status: l.status,
                snapshotUrl: l.snapshot?.imagePath || null
            }))
        });
    }
    catch (error) {
        console.error('Fetch dashboard stats error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function getEmployees(req, res) {
    try {
        const employees = await db_1.default.employee.findMany({
            include: {
                department: true,
                shift: true,
                user: { select: { email: true, role: true } }
            },
            orderBy: { lastName: 'asc' }
        });
        return res.status(200).json({ employees });
    }
    catch (error) {
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function getAuditLogs(req, res) {
    try {
        const logs = await db_1.default.auditLog.findMany({
            include: {
                user: { select: { email: true, role: true } }
            },
            orderBy: { createdAt: 'desc' },
            take: 100
        });
        return res.status(200).json({ logs });
    }
    catch (error) {
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function getSecurityAlerts(req, res) {
    try {
        const alerts = await db_1.default.securityAlert.findMany({
            orderBy: { createdAt: 'desc' },
            take: 50
        });
        return res.status(200).json({ alerts });
    }
    catch (error) {
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function resolveSecurityAlert(req, res) {
    try {
        const { id } = req.params;
        const alert = await db_1.default.securityAlert.update({
            where: { id },
            data: { isResolved: true }
        });
        await (0, audit_1.logAudit)(req.user?.id || null, 'RESOLVE_ALERT', { alertId: id }, req.ip);
        return res.status(200).json({ message: 'Security alert resolved successfully', alert });
    }
    catch (error) {
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function exportReport(req, res) {
    try {
        const { startDate, endDate, departmentId, format } = queryParams(req);
        const whereClause = {};
        if (startDate && endDate) {
            whereClause.date = {
                gte: new Date(startDate),
                lte: new Date(endDate)
            };
        }
        if (departmentId) {
            whereClause.employee = { departmentId };
        }
        const logs = await db_1.default.attendanceLog.findMany({
            where: whereClause,
            include: {
                employee: {
                    include: { department: true }
                }
            },
            orderBy: { date: 'desc' }
        });
        if (format === 'csv') {
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', 'attachment; filename="gntv_attendance_report.csv"');
            let csvContent = 'Date,Employee Code,Employee Name,Department,Check-In,Check-Out,Status,Late Minutes,Overtime Minutes\n';
            logs.forEach(l => {
                csvContent += `"${l.date.toISOString().split('T')[0]}","${l.employee.employeeCode}","${l.employee.firstName} ${l.employee.lastName}","${l.employee.department.name}","${l.checkIn.toISOString()}","${l.checkOut ? l.checkOut.toISOString() : ''}","${l.status}",${l.lateMinutes},${l.overtimeMin}\n`;
            });
            return res.status(200).send(csvContent);
        }
        else if (format === 'xlsx') {
            const workbook = new exceljs_1.default.Workbook();
            const worksheet = workbook.addWorksheet('Attendance');
            worksheet.columns = [
                { header: 'Date', key: 'date', width: 15 },
                { header: 'Employee Code', key: 'code', width: 15 },
                { header: 'Employee Name', key: 'name', width: 25 },
                { header: 'Department', key: 'department', width: 20 },
                { header: 'Check-In Time', key: 'checkin', width: 25 },
                { header: 'Check-Out Time', key: 'checkout', width: 25 },
                { header: 'Status', key: 'status', width: 12 },
                { header: 'Late Minutes', key: 'late', width: 15 },
                { header: 'Overtime Minutes', key: 'overtime', width: 18 }
            ];
            logs.forEach(l => {
                worksheet.addRow({
                    date: l.date.toISOString().split('T')[0],
                    code: l.employee.employeeCode,
                    name: `${l.employee.firstName} ${l.employee.lastName}`,
                    department: l.employee.department.name,
                    checkin: l.checkIn.toISOString(),
                    checkout: l.checkOut ? l.checkOut.toISOString() : '-',
                    status: l.status,
                    late: l.lateMinutes,
                    overtime: l.overtimeMin
                });
            });
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', 'attachment; filename="gntv_attendance_report.xlsx"');
            await workbook.xlsx.write(res);
            return res.end();
        }
        else if (format === 'pdf') {
            const doc = new pdfkit_1.default({ margin: 30 });
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', 'attachment; filename="gntv_attendance_report.pdf"');
            doc.pipe(res);
            doc.fontSize(18).text('GNTV Attendance Report', { align: 'center' });
            doc.fontSize(10).text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
            doc.moveDown(2);
            doc.fontSize(10).font('Helvetica-Bold');
            let y = doc.y;
            doc.text('Date', 30, y);
            doc.text('Code', 110, y);
            doc.text('Name', 180, y);
            doc.text('Check-In', 300, y);
            doc.text('Status', 450, y);
            doc.moveDown(0.5);
            doc.font('Helvetica');
            logs.slice(0, 35).forEach(l => {
                y = doc.y;
                if (y > 700) {
                    doc.addPage();
                    y = 30;
                }
                doc.text(l.date.toISOString().split('T')[0], 30, y);
                doc.text(l.employee.employeeCode, 110, y);
                doc.text(`${l.employee.firstName} ${l.employee.lastName}`, 180, y, { width: 110, height: 15, ellipsis: true });
                doc.text(new Date(l.checkIn).toLocaleTimeString(), 300, y);
                doc.text(l.status, 450, y);
                doc.moveDown(0.5);
            });
            doc.end();
            return;
        }
        return res.status(400).json({ error: 'Unsupported export format (use csv, xlsx, or pdf)' });
    }
    catch (error) {
        console.error('Report export error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
function queryParams(req) {
    return {
        startDate: req.query.startDate,
        endDate: req.query.endDate,
        departmentId: req.query.departmentId,
        format: (req.query.format || 'csv').toLowerCase()
    };
}
