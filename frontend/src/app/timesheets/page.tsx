'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import AuthGuard from '@/components/AuthGuard';
import { 
  Tv, LogOut, Calendar, Clock, Monitor, Camera, FileText, User, 
  ShieldCheck, Sun, Moon, Plus, Send, RefreshCw, Search, CheckCircle
} from 'lucide-react';

export default function TimesheetsAndShifts() {
  const { user, token, logout } = useAuth();
  const router = useRouter();

  const [darkMode, setDarkMode] = useState(true);

  // Filter states
  const [empFilter, setEmpFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Shift form states
  const [shiftName, setShiftName] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [gracePeriod, setGracePeriod] = useState(15);
  const [shiftSuccess, setShiftSuccess] = useState('');
  const [shiftError, setShiftError] = useState('');

  // Shift assignment states
  const [assignShiftId, setAssignShiftId] = useState('');
  const [assignEmpId, setAssignEmpId] = useState('');
  const [assignDept, setAssignDept] = useState('');
  const [assignSuccess, setAssignSuccess] = useState('');
  const [assignError, setAssignError] = useState('');

  const API_URL = typeof window !== 'undefined' && (!process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_URL.includes('localhost')) ? `http://${window.location.hostname}:5001/api` : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api');

  const fetcher = (url: string) => fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(res => res.json());

  // Fetch Timesheets
  const { data: timesheetsData, mutate: mutateTimesheets } = useSWR(
    token ? `${API_URL}/timesheets?employee_id=${empFilter}&startDate=${startDate}&endDate=${endDate}` : null,
    fetcher
  );

  // Fetch Shifts
  const { data: shiftsData, mutate: mutateShifts } = useSWR(
    token ? `${API_URL}/shifts` : null,
    fetcher
  );

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setShiftSuccess('');
    setShiftError('');

    try {
      const res = await fetch(`${API_URL}/shifts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: shiftName,
          start_time: startTime,
          end_time: endTime,
          grace_period: gracePeriod
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create shift');

      setShiftSuccess('Shift pattern successfully created.');
      setShiftName('');
      setStartTime('');
      setEndTime('');
      setGracePeriod(15);
      mutateShifts();
    } catch (err: any) {
      setShiftError(err.message || 'Creation failed');
    }
  };

  const handleAssignShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssignSuccess('');
    setAssignError('');

    try {
      const res = await fetch(`${API_URL}/shifts/assign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          shift_id: parseInt(assignShiftId, 10),
          employee_id: assignEmpId || null,
          department: assignDept || null
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to assign shift');

      setAssignSuccess('Shift pattern successfully assigned.');
      setAssignEmpId('');
      setAssignDept('');
      mutateTimesheets();
    } catch (err: any) {
      setAssignError(err.message || 'Assignment failed');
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

  const timesheets = timesheetsData?.timesheets || [];
  const shifts = shiftsData?.shifts || [];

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
                  <button onClick={() => router.push('/timesheets')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold bg-red-600 text-white flex items-center gap-2">
                    <Clock className="w-4 h-4" /> Timesheets & Shifts
                  </button>
                  <button onClick={() => router.push('/leaves')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                    <FileText className="w-4 h-4" /> Leave Requests
                  </button>
                  <button onClick={() => router.push('/performance')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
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
                  <button onClick={() => router.push('/timesheets')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold bg-red-600 text-white flex items-center gap-2">
                    <Clock className="w-4 h-4" /> Timesheets Log
                  </button>
                  <button onClick={() => router.push('/performance')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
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
            <h2 className="text-base font-bold dark:text-white">Timesheet & Shift Console</h2>
            <div className="flex items-center gap-4">
              <button onClick={toggleTheme} className="p-2 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:opacity-80 transition">
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <span className="text-xs text-red-500 font-bold">{user.fullName}</span>
            </div>
          </header>

          <main className="flex-1 p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-y-auto">
            {/* Left Column: Timesheets log */}
            <div className="lg:col-span-2 space-y-6">
              {/* Filters */}
              <div className="glass rounded-xl p-5 border border-slate-200 dark:border-slate-850 flex flex-wrap gap-4 items-center justify-between">
                <div className="flex flex-wrap gap-3 items-center text-xs">
                  {user.role !== 'EMPLOYEE' && (
                    <input
                      type="text"
                      placeholder="Filter Employee ID..."
                      value={empFilter}
                      onChange={(e) => setEmpFilter(e.target.value)}
                      className="bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                    />
                  )}
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                  />
                  <span className="dark:text-slate-400">to</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                  />
                </div>
                <button
                  onClick={() => mutateTimesheets()}
                  className="bg-red-650 hover:bg-red-600 text-white rounded-lg p-2 text-xs font-bold shadow-md"
                >
                  <RefreshCw className="w-4 h-4 animate-spin-slow" />
                </button>
              </div>

              {/* Timesheets List */}
              <div className="glass rounded-xl p-6 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-medium uppercase tracking-wider">
                      <th className="pb-3">Employee</th>
                      <th className="pb-3">Check-In</th>
                      <th className="pb-3">Check-Out</th>
                      <th className="pb-3">Shift</th>
                      <th className="pb-3">Hours (Net)</th>
                      <th className="pb-3">Late (m)</th>
                      <th className="pb-3">Overtime (m)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    {timesheets.length > 0 ? (
                      timesheets.map((ts: any) => (
                        <tr key={ts.id}>
                          <td className="py-3">
                            <span className="font-bold block">{ts.full_name}</span>
                            <span className="text-[10px] text-slate-500">{ts.employee_id}</span>
                          </td>
                          <td className="py-3 font-mono">{new Date(ts.check_in).toLocaleTimeString()}</td>
                          <td className="py-3 font-mono">{ts.check_out ? new Date(ts.check_out).toLocaleTimeString() : 'Active'}</td>
                          <td className="py-3">{ts.shift_name}</td>
                          <td className="py-3">
                            <span className="font-bold">{ts.working_hours}</span>
                            <span className="text-[10px] text-slate-500 block">Net: {ts.net_working_hours}</span>
                          </td>
                          <td className="py-3 text-red-500 font-bold">{ts.late_minutes}m</td>
                          <td className="py-3 text-emerald-500 font-bold">{ts.overtime_minutes}m</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-500">No timesheet records found for query.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right Column: Shift Management Forms (Admin Only) */}
            <div className="space-y-6">
              {user.role !== 'EMPLOYEE' && (
                <>
                  {/* Create Shift */}
                  <div className="glass rounded-xl p-6">
                    <h3 className="text-base font-bold mb-4 flex items-center gap-2">
                      <Plus className="w-5 h-5 text-red-500" />
                      Create New Shift Pattern
                    </h3>

                    {shiftSuccess && (
                      <div className="bg-emerald-950/20 border border-emerald-800 text-emerald-400 text-xs p-3 rounded-lg mb-4">
                        {shiftSuccess}
                      </div>
                    )}
                    {shiftError && (
                      <div className="bg-red-950/20 border border-red-800 text-red-400 text-xs p-3 rounded-lg mb-4">
                        {shiftError}
                      </div>
                    )}

                    <form onSubmit={handleCreateShift} className="space-y-4 text-xs">
                      <div>
                        <label className="block text-slate-400 font-bold mb-1">Shift Name</label>
                        <input
                          type="text"
                          required
                          value={shiftName}
                          onChange={(e) => setShiftName(e.target.value)}
                          placeholder="e.g. Production Shift"
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2.5 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-slate-400 font-bold mb-1">Start Time</label>
                          <input
                            type="time"
                            required
                            value={startTime}
                            onChange={(e) => setStartTime(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-400 font-bold mb-1">End Time</label>
                          <input
                            type="time"
                            required
                            value={endTime}
                            onChange={(e) => setEndTime(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-slate-400 font-bold mb-1">Grace Period (Minutes)</label>
                        <input
                          type="number"
                          value={gracePeriod}
                          onChange={(e) => setGracePeriod(parseInt(e.target.value, 10))}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2.5 text-slate-900 dark:text-white"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-red-650 hover:bg-red-600 text-white rounded-lg py-2.5 font-bold shadow-md transition"
                      >
                        Create Shift
                      </button>
                    </form>
                  </div>

                  {/* Assign Shift */}
                  <div className="glass rounded-xl p-6">
                    <h3 className="text-base font-bold mb-4 flex items-center gap-2">
                      <Send className="w-5 h-5 text-red-500" />
                      Assign Shift Schedule
                    </h3>

                    {assignSuccess && (
                      <div className="bg-emerald-950/20 border border-emerald-800 text-emerald-400 text-xs p-3 rounded-lg mb-4">
                        {assignSuccess}
                      </div>
                    )}
                    {assignError && (
                      <div className="bg-red-950/20 border border-red-800 text-red-400 text-xs p-3 rounded-lg mb-4">
                        {assignError}
                      </div>
                    )}

                    <form onSubmit={handleAssignShift} className="space-y-4 text-xs">
                      <div>
                        <label className="block text-slate-400 font-bold mb-1">Select Shift Pattern</label>
                        <select
                          required
                          value={assignShiftId}
                          onChange={(e) => setAssignShiftId(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2.5 text-slate-900 dark:text-white"
                        >
                          <option value="">Choose shift...</option>
                          {shifts.map((s: any) => (
                            <option key={s.id} value={s.id}>{s.name} ({s.start_time} - {s.end_time})</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-slate-400 font-bold mb-1">Assign to Employee ID (Optional)</label>
                        <input
                          type="text"
                          value={assignEmpId}
                          onChange={(e) => setAssignEmpId(e.target.value)}
                          placeholder="e.g. GNTV-101"
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2.5 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="text-center text-[10px] text-slate-500 my-1 font-bold">OR</div>

                      <div>
                        <label className="block text-slate-400 font-bold mb-1">Assign to Department (Optional)</label>
                        <select
                          value={assignDept}
                          onChange={(e) => setAssignDept(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2.5 text-slate-900 dark:text-white"
                        >
                          <option value="">Choose department...</option>
                          <option value="IT">IT</option>
                          <option value="Newsroom">Newsroom</option>
                          <option value="Production">Production</option>
                          <option value="Security">Security</option>
                          <option value="Editorial">Editorial</option>
                        </select>
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-red-650 hover:bg-red-600 text-white rounded-lg py-2.5 font-bold shadow-md transition"
                      >
                        Apply Assignment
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
