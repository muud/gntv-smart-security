'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import AuthGuard from '@/components/AuthGuard';
import { 
  Tv, LogOut, Award, Calendar, CheckSquare, BookOpen, MessageSquare, 
  Plus, Send, CheckCircle, Clock3, Sun, Moon, Monitor, Camera, FileText, 
  User, Clock, ShieldCheck
} from 'lucide-react';

export default function PerformanceAndTasks() {
  const { user, token, logout } = useAuth();
  const router = useRouter();

  const [darkMode, setDarkMode] = useState(true);

  // Selected employee for manager view
  const [selectedEmpId, setSelectedEmpId] = useState('');

  // Manager Forms states
  const [feedbackText, setFeedbackText] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [feedbackSuccess, setFeedbackSuccess] = useState('');
  const [feedbackError, setFeedbackError] = useState('');

  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskSuccess, setTaskSuccess] = useState('');
  const [taskError, setTaskError] = useState('');

  const [courseName, setCourseName] = useState('');
  const [courseSuccess, setCourseSuccess] = useState('');
  const [courseError, setCourseError] = useState('');

  const API_URL = typeof window !== 'undefined' && (!process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_URL.includes('localhost')) ? `http://${window.location.hostname}:5001/api` : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api');

  const fetcher = (url: string) => fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(res => res.json());

  // Fetch Performance & Tasks Data
  const targetId = selectedEmpId || user?.employeeId || '';
  const { data: perfData, mutate: mutatePerf } = useSWR(
    token && targetId ? `${API_URL}/performance/${targetId}` : null,
    fetcher
  );

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const handlePostFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackSuccess('');
    setFeedbackError('');

    try {
      const res = await fetch(`${API_URL}/performance/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          employee_id: targetId,
          feedback: feedbackText,
          period_start: periodStart,
          period_end: periodEnd
        })
      });

      if (!res.ok) throw new Error('Failed to submit feedback');

      setFeedbackSuccess('Performance review feedback successfully posted.');
      setFeedbackText('');
      setPeriodStart('');
      setPeriodEnd('');
      mutatePerf();
    } catch (err: any) {
      setFeedbackError(err.message || 'Submission failed');
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setTaskSuccess('');
    setTaskError('');

    try {
      const res = await fetch(`${API_URL}/performance/tasks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: taskTitle,
          description: taskDesc,
          employee_id: targetId,
          due_date: taskDueDate || null
        })
      });

      if (!res.ok) throw new Error('Failed to create task');

      setTaskSuccess('Onboarding workflow task successfully assigned.');
      setTaskTitle('');
      setTaskDesc('');
      setTaskDueDate('');
      mutatePerf();
    } catch (err: any) {
      setTaskError(err.message || 'Creation failed');
    }
  };

  const handleEnrollCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setCourseSuccess('');
    setCourseError('');

    try {
      const res = await fetch(`${API_URL}/performance/training`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          course_name: courseName,
          employee_id: targetId
        })
      });

      if (!res.ok) throw new Error('Failed to enroll course');

      setCourseSuccess('Employee successfully enrolled in training.');
      setCourseName('');
      mutatePerf();
    } catch (err: any) {
      setCourseError(err.message || 'Enrollment failed');
    }
  };

  const handleUpdateTaskStatus = async (taskId: number, status: string) => {
    try {
      const res = await fetch(`${API_URL}/performance/tasks/${taskId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        mutatePerf();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateTrainingStatus = async (trainId: number, status: string) => {
    try {
      const res = await fetch(`${API_URL}/performance/training/${trainId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        mutatePerf();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const toggleTheme = () => {
    const nextDark = !darkMode;
    setDarkMode(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  if (!user) {
    return <AuthGuard allowedRoles={['EMPLOYEE', 'SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER']}>{null}</AuthGuard>;
  }

  const scores = perfData?.scores || { attendanceScore: 100, punctualityScore: 100, totalTasks: 0, completedTasks: 0, completedTrainings: 0 };
  const tasks = perfData?.tasks || [];
  const trainings = perfData?.training || [];
  const feedback = perfData?.feedback || [];

  return (
    <AuthGuard allowedRoles={['EMPLOYEE', 'SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER']}>
      <div className={`min-h-screen ${darkMode ? 'dark bg-[#080d16]' : 'bg-slate-50'} flex transition-colors duration-300`}>
        
        {/* Sidebar */}
        <aside className="w-64 border-r border-slate-200 dark:border-slate-850 bg-white/60 dark:bg-[#0b101c]/60 backdrop-blur-xl p-6 flex flex-col justify-between hidden md:flex sticky top-0 h-screen">
          <div className="space-y-8">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-red-600 rounded-lg flex items-center justify-center shadow-lg shadow-red-900/20">
                <Tv className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-sm font-black tracking-tight dark:text-white">GNTV SECURITY</h1>
                <p className="text-[10px] text-slate-400 uppercase tracking-widest">Main Lobby Console</p>
              </div>
            </div>

            <nav className="space-y-2">
              {user.role !== 'EMPLOYEE' ? (
                <>
                  <button onClick={() => router.push('/admin/dashboard')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                    <Monitor className="w-4 h-4" /> Dashboard
                  </button>
                  <button onClick={() => router.push('/admin/employees')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                    <User className="w-4 h-4" /> Employee Directory
                  </button>
                  <button onClick={() => router.push('/timesheets')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                    <Clock className="w-4 h-4" /> Timesheets & Shifts
                  </button>
                  <button onClick={() => router.push('/leaves')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                    <FileText className="w-4 h-4" /> Leave Requests
                  </button>
                  <button onClick={() => router.push('/performance')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold bg-red-600 text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" /> Performance Stats
                  </button>
                  <button onClick={() => router.push('/cctv')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                    <Camera className="w-4 h-4" /> CCTV Cameras
                  </button>
                  <button onClick={() => router.push('/reports')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                    <FileText className="w-4 h-4" /> Attendance Reports
                  </button>
                </>
              ) : (
                <>
                  <button onClick={() => router.push('/employee/dashboard')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                    <User className="w-4 h-4" /> Dashboard
                  </button>
                  <button onClick={() => router.push('/leaves')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                    <FileText className="w-4 h-4" /> Leave Requests
                  </button>
                  <button onClick={() => router.push('/timesheets')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                    <Clock className="w-4 h-4" /> Timesheets Log
                  </button>
                  <button onClick={() => router.push('/performance')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold bg-red-600 text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" /> Performance Stats
                  </button>
                </>
              )}
            </nav>
          </div>

          <button onClick={logout} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold text-red-500 hover:bg-red-500/10 flex items-center gap-2">
            <LogOut className="w-4 h-4" /> Logout System
          </button>
        </aside>

        {/* Content */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="glass border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-bold dark:text-white">Workforce Performance & Operations</h2>
            <div className="flex items-center gap-4">
              {user.role !== 'EMPLOYEE' && (
                <input
                  type="text"
                  placeholder="View Employee ID..."
                  value={selectedEmpId}
                  onChange={(e) => setSelectedEmpId(e.target.value)}
                  className="bg-slate-200 dark:bg-slate-950 border border-slate-350 dark:border-slate-800 rounded p-1.5 text-xs text-slate-900 dark:text-white focus:outline-none"
                />
              )}
              <button onClick={toggleTheme} className="p-2 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:opacity-80 transition">
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </header>

          <main className="flex-1 p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-y-auto">
            {/* Left Columns: Stats & Checklists */}
            <div className="lg:col-span-2 space-y-6">
              {/* Scorecards */}
              <div className="grid grid-cols-2 gap-4">
                <div className="glass rounded-xl p-5 text-center flex flex-col justify-between">
                  <Award className="w-6 h-6 text-red-500 mx-auto mb-2" />
                  <div>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Attendance Score</p>
                    <p className="text-2xl font-bold mt-1">{scores.attendanceScore}%</p>
                  </div>
                </div>
                <div className="glass rounded-xl p-5 text-center flex flex-col justify-between">
                  <Clock className="w-6 h-6 text-amber-500 mx-auto mb-2" />
                  <div>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Punctuality Rate</p>
                    <p className="text-2xl font-bold mt-1 text-amber-500">{scores.punctualityScore}%</p>
                  </div>
                </div>
              </div>

              {/* Tasks Checklist */}
              <div className="glass rounded-xl p-6">
                <h3 className="text-sm font-bold mb-4 flex items-center gap-2">
                  <CheckSquare className="w-5 h-5 text-red-500" />
                  Onboarding & Operational Workflow Checklist
                </h3>
                <div className="space-y-3">
                  {tasks.length > 0 ? (
                    tasks.map((task: any) => (
                      <div key={task.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-850 bg-slate-50 dark:bg-slate-950/20 flex justify-between items-center gap-4">
                        <div>
                          <p className="font-bold text-xs dark:text-white">{task.title}</p>
                          <p className="text-[10px] text-slate-400 mt-1">{task.description}</p>
                          {task.due_date && <p className="text-[9px] text-red-500/80 mt-1">Due: {new Date(task.due_date).toLocaleDateString()}</p>}
                        </div>

                        <select
                          value={task.status}
                          onChange={(e) => handleUpdateTaskStatus(task.id, e.target.value)}
                          className="bg-slate-100 dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded text-[10px] p-1 text-slate-800 dark:text-white focus:outline-none"
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="IN_PROGRESS">IN PROGRESS</option>
                          <option value="COMPLETED">COMPLETED</option>
                        </select>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 text-center py-6">No workflow tasks assigned.</p>
                  )}
                </div>
              </div>

              {/* Training Programs */}
              <div className="glass rounded-xl p-6">
                <h3 className="text-sm font-bold mb-4 flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-red-500" />
                  Professional Development & Security Trainings
                </h3>
                <div className="space-y-3">
                  {trainings.length > 0 ? (
                    trainings.map((tr: any) => (
                      <div key={tr.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-855 bg-slate-50 dark:bg-slate-950/20 flex justify-between items-center gap-4">
                        <div>
                          <p className="font-bold text-xs dark:text-white">{tr.course_name}</p>
                          {tr.completed_at && <p className="text-[9px] text-slate-500 mt-1">Completed: {new Date(tr.completed_at).toLocaleDateString()}</p>}
                        </div>

                        <select
                          value={tr.status}
                          onChange={(e) => handleUpdateTrainingStatus(tr.id, e.target.value)}
                          className="bg-slate-100 dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded text-[10px] p-1 text-slate-800 dark:text-white focus:outline-none"
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="IN_PROGRESS">IN PROGRESS</option>
                          <option value="COMPLETED">COMPLETED</option>
                        </select>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 text-center py-6">No active training courses enrolled.</p>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Manager actions & Feedbacks */}
            <div className="space-y-6">
              {/* Feedback History Log */}
              <div className="glass rounded-xl p-6">
                <h3 className="text-sm font-bold mb-4 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-red-500" />
                  Performance Logs & Feedback
                </h3>
                <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
                  {feedback.length > 0 ? (
                    feedback.map((fb: any, index: number) => (
                      <div key={index} className="p-3 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 text-xs">
                        <p className="text-slate-400 text-[10px]">
                          Period: {new Date(fb.period_start).toLocaleDateString()} - {new Date(fb.period_end).toLocaleDateString()}
                        </p>
                        <p className="mt-2 text-slate-700 dark:text-slate-300 font-medium">
                          "{fb.manager_feedback}"
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 text-center py-12">No performance reviews or comments recorded.</p>
                  )}
                </div>
              </div>

              {/* Manager Actions (Admin/HR Only) */}
              {user.role !== 'EMPLOYEE' && (
                <>
                  {/* Task Assignment */}
                  <div className="glass rounded-xl p-6">
                    <h4 className="text-xs font-black uppercase text-slate-400 mb-3 tracking-wider">Assign Task Checklist</h4>
                    {taskSuccess && <div className="bg-emerald-950/20 border border-emerald-800 text-emerald-400 text-xxs p-2 rounded mb-3">{taskSuccess}</div>}
                    {taskError && <div className="bg-red-950/20 border border-red-800 text-red-400 text-xxs p-2 rounded mb-3">{taskError}</div>}
                    
                    <form onSubmit={handleCreateTask} className="space-y-3 text-xxs">
                      <input
                        type="text"
                        required
                        placeholder="Task Title"
                        value={taskTitle}
                        onChange={(e) => setTaskTitle(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                      />
                      <input
                        type="text"
                        placeholder="Task Description"
                        value={taskDesc}
                        onChange={(e) => setTaskDesc(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                      />
                      <input
                        type="date"
                        value={taskDueDate}
                        onChange={(e) => setTaskDueDate(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                      />
                      <button type="submit" className="w-full bg-red-650 hover:bg-red-600 text-white rounded p-2 font-bold shadow text-xs">
                        Assign Task
                      </button>
                    </form>
                  </div>

                  {/* Enroll Training */}
                  <div className="glass rounded-xl p-6">
                    <h4 className="text-xs font-black uppercase text-slate-400 mb-3 tracking-wider">Enroll in Safety Course</h4>
                    {courseSuccess && <div className="bg-emerald-950/20 border border-emerald-800 text-emerald-400 text-xxs p-2 rounded mb-3">{courseSuccess}</div>}
                    {courseError && <div className="bg-red-950/20 border border-red-800 text-red-400 text-xxs p-2 rounded mb-3">{courseError}</div>}
                    
                    <form onSubmit={handleEnrollCourse} className="space-y-3 text-xxs">
                      <input
                        type="text"
                        required
                        placeholder="Course Name (e.g. Broadcast Security)"
                        value={courseName}
                        onChange={(e) => setCourseName(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                      />
                      <button type="submit" className="w-full bg-red-650 hover:bg-red-600 text-white rounded p-2 font-bold shadow text-xs">
                        Enroll Course
                      </button>
                    </form>
                  </div>

                  {/* Post Feedback */}
                  <div className="glass rounded-xl p-6">
                    <h4 className="text-xs font-black uppercase text-slate-400 mb-3 tracking-wider">Submit Review & Feedback</h4>
                    {feedbackSuccess && <div className="bg-emerald-950/20 border border-emerald-800 text-emerald-400 text-xxs p-2 rounded mb-3">{feedbackSuccess}</div>}
                    {feedbackError && <div className="bg-red-950/20 border border-red-800 text-red-400 text-xxs p-2 rounded mb-3">{feedbackError}</div>}

                    <form onSubmit={handlePostFeedback} className="space-y-3 text-xxs">
                      <textarea
                        required
                        placeholder="Manager review comments..."
                        value={feedbackText}
                        onChange={(e) => setFeedbackText(e.target.value)}
                        rows={3}
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white focus:outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="date"
                          required
                          value={periodStart}
                          onChange={(e) => setPeriodStart(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                        />
                        <input
                          type="date"
                          required
                          value={periodEnd}
                          onChange={(e) => setPeriodEnd(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                        />
                      </div>
                      <button type="submit" className="w-full bg-red-650 hover:bg-red-600 text-white rounded p-2 font-bold shadow text-xs">
                        Submit Review
                      </button>
                    </form>
                  </div>
                </>
              )}
            </div>
          </main>
        </div>
      </div>
    </AuthGuard>
  );
}
