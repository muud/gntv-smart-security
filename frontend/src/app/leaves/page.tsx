'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import AuthGuard from '@/components/AuthGuard';
import { 
  Tv, LogOut, FileText, Send, Calendar, CheckCircle, XCircle, Clock, 
  User, ShieldCheck, Sun, Moon, Monitor, Camera, Plus, Check, X
} from 'lucide-react';

export default function LeaveManagement() {
  const { user, token, logout } = useAuth();
  const router = useRouter();

  const [darkMode, setDarkMode] = useState(true);
  
  // Leave form state
  const [leaveType, setLeaveType] = useState('Annual');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [formError, setFormError] = useState('');

  const API_URL = typeof window !== 'undefined' && (!process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_URL.includes('localhost')) ? `http://${window.location.hostname}:5001/api` : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api');

  const fetcher = (url: string) => fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(res => res.json());

  // Fetch Leave requests
  const { data: leavesData, mutate: mutateLeaves } = useSWR(
    token ? `${API_URL}/leaves` : null,
    fetcher
  );

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    try {
      const res = await fetch(`${API_URL}/leaves`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          leave_type: leaveType,
          start_date: startDate,
          end_date: endDate,
          reason
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit leave request');

      setFormSuccess('Leave request submitted successfully. Awaiting approvals.');
      setStartDate('');
      setEndDate('');
      setReason('');
      mutateLeaves();
    } catch (err: any) {
      setFormError(err.message || 'Submission failed');
    }
  };

  const handleApprove = async (id: number, approve: boolean) => {
    try {
      const res = await fetch(`${API_URL}/leaves/${id}/approve`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ approve })
      });
      if (res.ok) {
        mutateLeaves();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleConfirm = async (id: number, confirm: boolean) => {
    try {
      const res = await fetch(`${API_URL}/leaves/${id}/confirm`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ confirm })
      });
      if (res.ok) {
        mutateLeaves();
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

  const leaves = leavesData?.leaves || [];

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
                  <button onClick={() => router.push('/leaves')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold bg-red-600 text-white flex items-center gap-2">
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
                  <button onClick={() => router.push('/leaves')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold bg-red-600 text-white flex items-center gap-2">
                    <FileText className="w-4 h-4" /> Leave Requests
                  </button>
                  <button onClick={() => router.push('/timesheets')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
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
            <h2 className="text-base font-bold dark:text-white">Leave Management Portal</h2>
            <div className="flex items-center gap-4">
              <button onClick={toggleTheme} className="p-2 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:opacity-80 transition">
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <span className="text-xs text-red-500 font-bold">{user.fullName}</span>
            </div>
          </header>

          <main className="flex-1 p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-y-auto">
            {/* Left Column: List leave requests */}
            <div className="lg:col-span-2 space-y-6">
              <div className="glass rounded-xl p-6">
                <h3 className="text-base font-bold mb-4 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-red-500" />
                  Leave Request Status & Approvals
                </h3>

                <div className="space-y-4">
                  {leaves.length > 0 ? (
                    leaves.map((leave: any) => (
                      <div key={leave.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-850 bg-slate-50 dark:bg-slate-950/20 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm dark:text-white">{leave.employee_name || user.fullName}</span>
                            <span className="text-[10px] text-slate-400">({leave.leave_type} Leave)</span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            {new Date(leave.start_date).toLocaleDateString()} to {new Date(leave.end_date).toLocaleDateString()}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 italic">
                            "{leave.reason}"
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold ${
                            leave.status === 'APPROVED' ? 'bg-emerald-500/10 text-emerald-500' :
                            leave.status === 'REJECTED' ? 'bg-red-500/10 text-red-500' :
                            'bg-amber-500/10 text-amber-500'
                          }`}>
                            {leave.status}
                          </span>

                          {/* HR & Manager action buttons */}
                          {user.role !== 'EMPLOYEE' && leave.status === 'PENDING' && (
                            <div className="flex gap-1">
                              {user.role === 'HR_MANAGER' || user.role === 'SUPER_ADMIN' ? (
                                <>
                                  <button
                                    onClick={() => handleConfirm(leave.id, true)}
                                    className="bg-emerald-650 hover:bg-emerald-600 text-white rounded p-1.5 shadow"
                                    title="HR Approve"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleConfirm(leave.id, false)}
                                    className="bg-red-650 hover:bg-red-600 text-white rounded p-1.5 shadow"
                                    title="HR Reject"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    onClick={() => handleApprove(leave.id, true)}
                                    className="bg-emerald-650 hover:bg-emerald-600 text-white rounded p-1.5 shadow"
                                    title="Approve Request"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleApprove(leave.id, false)}
                                    className="bg-red-650 hover:bg-red-600 text-white rounded p-1.5 shadow"
                                    title="Reject Request"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 text-center py-12">No leave requests logged in system.</p>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Submit leave request */}
            <div className="space-y-6">
              <div className="glass rounded-xl p-6">
                <h3 className="text-base font-bold mb-4 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-red-500" />
                  Submit Leave Request
                </h3>

                {formSuccess && (
                  <div className="bg-emerald-950/20 border border-emerald-800 text-emerald-400 text-xs p-3 rounded-lg mb-4">
                    {formSuccess}
                  </div>
                )}
                {formError && (
                  <div className="bg-red-950/20 border border-red-800 text-red-400 text-xs p-3 rounded-lg mb-4">
                    {formError}
                  </div>
                )}

                <form onSubmit={handleRequestSubmit} className="space-y-4 text-xs">
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">Leave Type</label>
                    <select
                      value={leaveType}
                      onChange={(e) => setLeaveType(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2.5 text-slate-900 dark:text-white"
                    >
                      <option value="Annual">Annual Leave</option>
                      <option value="Sick">Sick Leave</option>
                      <option value="Emergency">Emergency Leave</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-400 font-bold mb-1">Start Date</label>
                      <input
                        type="date"
                        required
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 font-bold mb-1">End Date</label>
                      <input
                        type="date"
                        required
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-400 font-bold mb-1">Reason / Detail</label>
                    <textarea
                      required
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Brief details regarding leave request..."
                      rows={3}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2.5 text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-red-650 hover:bg-red-600 text-white rounded-lg py-2.5 font-bold shadow-md transition flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-4 h-4" /> Submit Request
                  </button>
                </form>
              </div>
            </div>
          </main>
        </div>
      </div>
    </AuthGuard>
  );
}
