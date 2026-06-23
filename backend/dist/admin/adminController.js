"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDashboardStats = getDashboardStats;
exports.getEmployees = getEmployees;
exports.getSecurityAlerts = getSecurityAlerts;
exports.resolveSecurityAlert = resolveSecurityAlert;
exports.exportReport = exportReport;
const db_1 = __importDefault(require("../db"));
const exceljs_1 = __importDefault(require("exceljs"));
const pdfkit_1 = __importDefault(require("pdfkit"));
const auditService_1 = require("../audit/auditService");
async function getDashboardStats(req, res) {
    try {
        // 1. Total Employees
        const empRes = await db_1.default.query('SELECT COUNT(*) FROM employees;');
        const totalEmployees = parseInt(empRes.rows[0].count, 10);
        // 2. Present Today (Checked in today)
        const presentRes = await db_1.default.query(`
      SELECT COUNT(DISTINCT employee_id) 
      FROM attendance_logs 
      WHERE check_in_time >= CURRENT_DATE;
    `);
        const presentCount = parseInt(presentRes.rows[0].count, 10);
        // 3. Late Today
        const lateRes = await db_1.default.query(`
      SELECT COUNT(DISTINCT employee_id) 
      FROM attendance_logs 
      WHERE check_in_time >= CURRENT_DATE AND status = 'LATE';
    `);
        const lateCount = parseInt(lateRes.rows[0].count, 10);
        // 4. Occupancy (Checked in today and not checked out yet)
        const occRes = await db_1.default.query(`
      SELECT COUNT(DISTINCT employee_id) 
      FROM attendance_logs 
      WHERE check_in_time >= CURRENT_DATE AND check_out_time IS NULL;
    `);
        const currentOccupants = parseInt(occRes.rows[0].count, 10);
        // 5. CCTV Camera Status
        const totalCamRes = await db_1.default.query('SELECT COUNT(*) FROM cctv_cameras;');
        const totalCameras = parseInt(totalCamRes.rows[0].count, 10);
        const onlineCamRes = await db_1.default.query("SELECT COUNT(*) FROM cctv_cameras WHERE status = 'active';");
        const onlineCameras = parseInt(onlineCamRes.rows[0].count, 10);
        // 6. Pending Alerts
        const pendingRes = await db_1.default.query('SELECT COUNT(*) FROM security_alerts WHERE is_resolved = false;');
        const pendingAlertsCount = parseInt(pendingRes.rows[0].count, 10);
        // 7. Department Present Breakdown
        const deptRes = await db_1.default.query(`
      SELECT 
        d.name,
        COUNT(DISTINCT e.employee_id)::int as total,
        COUNT(DISTINCT a.employee_id)::int as present
      FROM departments d
      LEFT JOIN employees e ON d.name = e.department
      LEFT JOIN attendance_logs a ON e.employee_id = a.employee_id AND a.check_in_time >= CURRENT_DATE
      GROUP BY d.name;
    `);
        const departmentBreakdown = deptRes.rows.map((row, idx) => ({
            id: idx + 1,
            name: row.name,
            total: row.total || 0,
            present: row.present || 0
        }));
        // 8. Recent Logs
        const recentLogsRes = await db_1.default.query(`
      SELECT 
        a.id,
        e.full_name as name,
        e.employee_id as code,
        e.department,
        a.check_in_time as "checkIn",
        a.check_out_time as "checkOut",
        a.status,
        s.image_url as "snapshotUrl"
      FROM attendance_logs a
      JOIN employees e ON a.employee_id = e.employee_id
      LEFT JOIN cctv_snapshots s ON a.id = s.attendance_id
      ORDER BY a.check_in_time DESC
      LIMIT 10;
    `);
        return res.status(200).json({
            metrics: {
                totalEmployees,
                presentCount,
                absentCount: Math.max(0, totalEmployees - presentCount),
                lateCount,
                currentOccupants,
                totalCameras,
                onlineCameras,
                pendingAlertsCount
            },
            departmentBreakdown,
            recentLogs: recentLogsRes.rows
        });
    }
    catch (error) {
        console.error('[Admin Controller] Dashboard stats error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function getEmployees(req, res) {
    try {
        const empListRes = await db_1.default.query(`
      SELECT employee_id, full_name, email, phone, department, role, status, created_at
      FROM employees
      ORDER BY full_name ASC;
    `);
        return res.status(200).json({ employees: empListRes.rows });
    }
    catch (error) {
        console.error('[Admin Controller] Get employees error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function getSecurityAlerts(req, res) {
    try {
        const alertsRes = await db_1.default.query(`
      SELECT id, type, severity, details, is_resolved as "isResolved", created_at as "createdAt"
      FROM security_alerts
      ORDER BY created_at DESC
      LIMIT 50;
    `);
        return res.status(200).json({ alerts: alertsRes.rows });
    }
    catch (error) {
        console.error('[Admin Controller] Get alerts error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function resolveSecurityAlert(req, res) {
    try {
        const { id } = req.params;
        const updateRes = await db_1.default.query(`
      UPDATE security_alerts
      SET is_resolved = true
      WHERE id = $1
      RETURNING id, type, severity, details, is_resolved as "isResolved", created_at as "createdAt";
    `, [id]);
        if (updateRes.rows.length === 0) {
            return res.status(404).json({ error: 'Security alert not found' });
        }
        await (0, auditService_1.logAudit)('RESOLVE_ALERT', req.user?.employeeId || null, `Resolved security alert ID: ${id}`);
        return res.status(200).json({
            message: 'Security alert resolved successfully',
            alert: updateRes.rows[0]
        });
    }
    catch (error) {
        console.error('[Admin Controller] Resolve alert error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
async function exportReport(req, res) {
    try {
        const { startDate, endDate, departmentId, format } = req.query;
        let query = `
      SELECT 
        a.id,
        a.check_in_time as "checkIn",
        a.check_out_time as "checkOut",
        a.status,
        a.gps_lat,
        a.gps_lng,
        e.employee_id as code,
        e.full_name as name,
        e.department
      FROM attendance_logs a
      JOIN employees e ON a.employee_id = e.employee_id
      WHERE 1=1
    `;
        const params = [];
        if (startDate) {
            params.push(new Date(startDate));
            query += ` AND a.check_in_time >= $${params.length}`;
        }
        if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            params.push(end);
            query += ` AND a.check_in_time <= $${params.length}`;
        }
        if (departmentId) {
            params.push(departmentId);
            query += ` AND e.department = $${params.length}`;
        }
        query += ` ORDER BY a.check_in_time DESC`;
        const logsRes = await db_1.default.query(query, params);
        const logs = logsRes.rows;
        const exportFormat = (format || 'csv').toLowerCase();
        if (exportFormat === 'csv') {
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', 'attachment; filename="gntv_attendance_report.csv"');
            let csvContent = 'Date,Employee Code,Employee Name,Department,Check-In,Check-Out,Status,Latitude,Longitude\n';
            logs.forEach(l => {
                const dateStr = l.checkIn ? new Date(l.checkIn).toISOString().split('T')[0] : '';
                const checkInStr = l.checkIn ? new Date(l.checkIn).toISOString() : '';
                const checkOutStr = l.checkOut ? new Date(l.checkOut).toISOString() : '';
                csvContent += `"${dateStr}","${l.code}","${l.name}","${l.department}","${checkInStr}","${checkOutStr}","${l.status}",${l.gps_lat || ''},${l.gps_lng || ''}\n`;
            });
            return res.status(200).send(csvContent);
        }
        if (exportFormat === 'xlsx') {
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
                { header: 'Latitude', key: 'latitude', width: 15 },
                { header: 'Longitude', key: 'longitude', width: 15 }
            ];
            logs.forEach(l => {
                worksheet.addRow({
                    date: l.checkIn ? new Date(l.checkIn).toISOString().split('T')[0] : '',
                    code: l.code,
                    name: l.name,
                    department: l.department,
                    checkin: l.checkIn ? new Date(l.checkIn).toISOString() : '-',
                    checkout: l.checkOut ? new Date(l.checkOut).toISOString() : '-',
                    status: l.status,
                    latitude: l.gps_lat || '-',
                    longitude: l.gps_lng || '-'
                });
            });
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', 'attachment; filename="gntv_attendance_report.xlsx"');
            await workbook.xlsx.write(res);
            return res.end();
        }
        if (exportFormat === 'pdf') {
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
                const dateStr = l.checkIn ? new Date(l.checkIn).toISOString().split('T')[0] : '';
                const timeStr = l.checkIn ? new Date(l.checkIn).toLocaleTimeString() : '';
                doc.text(dateStr, 30, y);
                doc.text(l.code, 110, y);
                doc.text(l.name, 180, y, { width: 110, height: 15, ellipsis: true });
                doc.text(timeStr, 300, y);
                doc.text(l.status, 450, y);
                doc.moveDown(0.5);
            });
            doc.end();
            return;
        }
        return res.status(400).json({ error: 'Unsupported export format (use csv, xlsx, or pdf)' });
    }
    catch (error) {
        console.error('[Admin Controller] Export report error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
