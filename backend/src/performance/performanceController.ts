import { Response } from 'express';
import pool from '../db';
import { logAudit } from '../audit/auditService';
import { AuthenticatedRequest } from '../auth/authMiddleware';

// Fetch performance stats
export async function getPerformance(req: AuthenticatedRequest, res: Response) {
  try {
    const { id } = req.params;
    const targetEmployeeId = id || req.user!.employeeId;

    // 1. Fetch attendance records to calculate stats
    const attendanceRes = await pool.query(`
      SELECT status FROM attendance_logs WHERE employee_id = $1;
    `, [targetEmployeeId]);

    const logs = attendanceRes.rows;
    const totalLogs = logs.length;
    const presentCount = logs.filter(l => l.status === 'CHECKED_IN' || l.status === 'LATE').length;
    const lateCount = logs.filter(l => l.status === 'LATE').length;

    const attendanceScore = totalLogs > 0 ? Math.round((presentCount / totalLogs) * 100) : 100;
    const punctualityScore = presentCount > 0 ? Math.max(0, 100 - Math.round((lateCount / presentCount) * 100)) : 100;

    // 2. Fetch tasks progress
    const tasksRes = await pool.query('SELECT * FROM tasks WHERE employee_id = $1 ORDER BY created_at DESC;', [targetEmployeeId]);
    const tasks = tasksRes.rows;
    const completedTasksCount = tasks.filter(t => t.status === 'COMPLETED').length;

    // 3. Fetch training completion
    const trainingRes = await pool.query('SELECT * FROM training_records WHERE employee_id = $1 ORDER BY created_at DESC;', [targetEmployeeId]);
    const training = trainingRes.rows;

    // 4. Fetch manager feedbacks
    const feedbackRes = await pool.query(`
      SELECT manager_feedback, period_start, period_end, created_at 
      FROM performance_records 
      WHERE employee_id = $1 
      ORDER BY created_at DESC;
    `, [targetEmployeeId]);

    return res.status(200).json({
      employee_id: targetEmployeeId,
      scores: {
        attendanceScore,
        punctualityScore,
        totalTasks: tasks.length,
        completedTasks: completedTasksCount,
        completedTrainings: training.filter(tr => tr.status === 'COMPLETED').length
      },
      tasks,
      training,
      feedback: feedbackRes.rows
    });
  } catch (error) {
    console.error('[Performance Controller] Get stats error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// Post feedback (For manager / HR)
export async function postFeedback(req: AuthenticatedRequest, res: Response) {
  try {
    const { employee_id, feedback, period_start, period_end } = req.body;
    const { employeeId } = req.user!;

    if (!employee_id || !feedback || !period_start || !period_end) {
      return res.status(400).json({ error: 'Employee ID, Feedback text, Period Start, and Period End are required' });
    }

    // Insert feedback record
    await pool.query(`
      INSERT INTO performance_records (employee_id, manager_feedback, period_start, period_end)
      VALUES ($1, $2, $3, $4);
    `, [employee_id, feedback, period_start, period_end]);

    await logAudit('PERFORMANCE_FEEDBACK', employeeId, `Posted feedback for employee: ${employee_id}`);

    return res.status(201).json({ message: 'Performance feedback successfully registered' });
  } catch (error) {
    console.error('[Performance Controller] Post feedback error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// Create Task
export async function createTask(req: AuthenticatedRequest, res: Response) {
  try {
    const { title, description, employee_id, due_date } = req.body;
    const { employeeId } = req.user!;

    if (!title || !employee_id) {
      return res.status(400).json({ error: 'Task Title and Employee ID are required' });
    }

    const newTask = await pool.query(`
      INSERT INTO tasks (title, description, employee_id, status, due_date)
      VALUES ($1, $2, $3, 'PENDING', $4)
      RETURNING *;
    `, [title, description || '', employee_id, due_date || null]);

    await logAudit('TASK_CREATED', employeeId, `Assigned task "${title}" to employee: ${employee_id}`);

    return res.status(201).json({ message: 'Task assigned successfully', task: newTask.rows[0] });
  } catch (error) {
    console.error('[Performance Controller] Create task error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// Update Task status
export async function updateTaskStatus(req: AuthenticatedRequest, res: Response) {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const { employeeId } = req.user!;

    if (!status || !['PENDING', 'IN_PROGRESS', 'COMPLETED'].includes(status)) {
      return res.status(400).json({ error: 'Valid status is required (PENDING, IN_PROGRESS, COMPLETED)' });
    }

    const taskUpdate = await pool.query(`
      UPDATE tasks SET status = $1 WHERE id = $2 RETURNING *;
    `, [status, id]);

    if (taskUpdate.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }

    await logAudit('TASK_STATUS_UPDATED', employeeId, `Updated task ID: ${id} status to: ${status}`);

    return res.status(200).json({ message: 'Task status updated successfully', task: taskUpdate.rows[0] });
  } catch (error) {
    console.error('[Performance Controller] Update task status error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// Create Training course enrollment
export async function enrollTraining(req: AuthenticatedRequest, res: Response) {
  try {
    const { course_name, employee_id } = req.body;
    const { employeeId } = req.user!;

    if (!course_name || !employee_id) {
      return res.status(400).json({ error: 'Course name and Employee ID are required' });
    }

    const newRecord = await pool.query(`
      INSERT INTO training_records (employee_id, course_name, status)
      VALUES ($1, $2, 'PENDING')
      RETURNING *;
    `, [employee_id, course_name]);

    await logAudit('TRAINING_ENROLLED', employeeId, `Enrolled employee ${employee_id} in course: ${course_name}`);

    return res.status(201).json({ message: 'Employee enrolled in training successfully', training: newRecord.rows[0] });
  } catch (error) {
    console.error('[Performance Controller] Enroll training error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

// Update Training status
export async function updateTrainingStatus(req: AuthenticatedRequest, res: Response) {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const { employeeId } = req.user!;

    if (!status || !['PENDING', 'IN_PROGRESS', 'COMPLETED'].includes(status)) {
      return res.status(400).json({ error: 'Valid status is required' });
    }

    const completedAt = status === 'COMPLETED' ? new Date() : null;

    const recordUpdate = await pool.query(`
      UPDATE training_records 
      SET status = $1, completed_at = $2 
      WHERE id = $3 
      RETURNING *;
    `, [status, completedAt, id]);

    if (recordUpdate.rows.length === 0) {
      return res.status(404).json({ error: 'Training record not found' });
    }

    await logAudit('TRAINING_STATUS_UPDATED', employeeId, `Updated training record ID: ${id} status to: ${status}`);

    return res.status(200).json({ message: 'Training status updated successfully', training: recordUpdate.rows[0] });
  } catch (error) {
    console.error('[Performance Controller] Update training status error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
