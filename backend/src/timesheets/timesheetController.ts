import { Response } from 'express';
import pool from '../db';
import { AuthenticatedRequest } from '../auth/authMiddleware';

export async function getTimesheets(req: AuthenticatedRequest, res: Response) {
  try {
    const { employee_id, startDate, endDate } = req.query;
    const { role, employeeId } = req.user!;

    // Build SQL query
    let query = `
      SELECT 
        a.id,
        a.employee_id,
        e.full_name,
        e.department,
        e.job_title,
        a.check_in_time,
        a.check_out_time,
        a.status as attendance_status,
        s.name as shift_name,
        s.start_time as shift_start,
        s.end_time as shift_end,
        s.grace_period
      FROM attendance_logs a
      JOIN employees e ON a.employee_id = e.employee_id
      LEFT JOIN shifts s ON e.shift_id = s.id
      WHERE 1=1
    `;
    const params: any[] = [];

    // Filter by role / ownership
    if (role === 'EMPLOYEE') {
      params.push(employeeId);
      query += ` AND a.employee_id = $${params.length}`;
    } else if (employee_id) {
      params.push(employee_id);
      query += ` AND a.employee_id = $${params.length}`;
    }

    if (startDate) {
      params.push(new Date(startDate as string));
      query += ` AND a.check_in_time >= $${params.length}`;
    }

    if (endDate) {
      const end = new Date(endDate as string);
      end.setHours(23, 59, 59, 999);
      params.push(end);
      query += ` AND a.check_in_time <= $${params.length}`;
    }

    query += ` ORDER BY a.check_in_time DESC;`;

    const logsRes = await pool.query(query, params);
    const timesheets = logsRes.rows.map(log => {
      const checkIn = new Date(log.check_in_time);
      const checkOut = log.check_out_time ? new Date(log.check_out_time) : null;

      // Default shift timings: 09:00 - 18:00
      const shiftStartStr = log.shift_start || '09:00:00';
      const shiftEndStr = log.shift_end || '18:00:00';
      const gracePeriod = log.grace_period || 15;

      // Calculate Total Working time
      let workingMs = 0;
      if (checkOut) {
        workingMs = checkOut.getTime() - checkIn.getTime();
      }

      const totalMinutes = Math.floor(workingMs / 60000);
      const workingHours = Math.floor(totalMinutes / 60);
      const workingMin = totalMinutes % 60;

      // Calculate Break Time (45m break if working > 5 hours)
      const breakMinutes = totalMinutes > 300 ? 45 : 0;
      const netMinutes = Math.max(0, totalMinutes - breakMinutes);
      const netHours = Math.floor(netMinutes / 60);
      const netMin = netMinutes % 60;

      // Calculate Late arrival
      let lateMinutes = 0;
      const [sHour, sMin, sSec] = shiftStartStr.split(':').map(Number);
      const expectedCheckIn = new Date(checkIn);
      expectedCheckIn.setHours(sHour, sMin, sSec || 0, 0);

      const checkInDiffMin = Math.floor((checkIn.getTime() - expectedCheckIn.getTime()) / 60000);
      if (checkInDiffMin > gracePeriod) {
        lateMinutes = checkInDiffMin;
      }

      // Calculate Overtime and Early Departure
      let overtimeMinutes = 0;
      let earlyDepartureMinutes = 0;

      if (checkOut) {
        const [eHour, eMin, eSec] = shiftEndStr.split(':').map(Number);
        const expectedCheckOut = new Date(checkOut);
        expectedCheckOut.setHours(eHour, eMin, eSec || 0, 0);

        const checkOutDiffMin = Math.floor((checkOut.getTime() - expectedCheckOut.getTime()) / 60000);
        if (checkOutDiffMin > 0) {
          overtimeMinutes = checkOutDiffMin;
        } else if (checkOutDiffMin < 0) {
          earlyDepartureMinutes = Math.abs(checkOutDiffMin);
        }
      }

      return {
        id: log.id,
        employee_id: log.employee_id,
        full_name: log.full_name,
        department: log.department,
        job_title: log.job_title,
        check_in: checkIn.toISOString(),
        check_out: checkOut ? checkOut.toISOString() : null,
        attendance_status: log.attendance_status,
        shift_name: log.shift_name || 'Standard Production',
        working_hours: `${workingHours}h ${workingMin}m`,
        net_working_hours: `${netHours}h ${netMin}m`,
        break_time: `${breakMinutes}m`,
        late_minutes: lateMinutes,
        overtime_minutes: overtimeMinutes,
        early_departure_minutes: earlyDepartureMinutes
      };
    });

    return res.status(200).json({ timesheets });
  } catch (error) {
    console.error('[Timesheet Controller] Get timesheets error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
