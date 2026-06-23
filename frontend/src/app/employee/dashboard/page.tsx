'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import AuthGuard from '@/components/AuthGuard';
import { 
  Tv, LogOut, Calendar, Clock, Award, ShieldAlert,
  Send, User, FileText, CheckCircle, Clock3, XCircle, Moon, Sun, ScanLine, ShieldCheck, CheckCircle2, CalendarDays, PlusCircle, ArrowRight
} from 'lucide-react';

export default function EmployeeDashboard() {
  const { user, token, logout } = useAuth();
  const router = useRouter();
  
  // Theme state
  const [darkMode, setDarkMode] = useState(true);

  const API_URL = typeof window !== 'undefined' && (!process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_URL.includes('localhost')) ? `http://${window.location.hostname}:5001/api` : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api');

  const fetcher = (url: string) => fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(res => res.json());

  // Fetch individual attendance history
  const { data: attendanceData } = useSWR(
    token && user?.employeeId ? `${API_URL}/attendance/history/${user.employeeId}` : null,
    fetcher
  );

  // Sync theme
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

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
    return <AuthGuard allowedRoles={['EMPLOYEE', 'SUPER_ADMIN']}>{null}</AuthGuard>;
  }

  // Calculate statistics from raw logs
  const logs = attendanceData?.logs || [];
  const totalLogs = logs.length;
  const presentDays = logs.filter((l: any) => l.status === 'CHECKED_IN' || l.status === 'LATE').length;
  const lateDays = logs.filter((l: any) => l.status === 'LATE').length;
  const punctualityScore = totalLogs > 0 ? Math.max(0, 100 - Math.round((lateDays / totalLogs) * 100)) : 100;

  const todayLog = logs.find((l: any) => new Date(l.check_in_time).toDateString() === new Date().toDateString());
  const isCheckedIn = !!todayLog;

  return (
    <AuthGuard allowedRoles={['EMPLOYEE', 'SUPER_ADMIN']}>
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
              <button onClick={() => router.push('/employee/dashboard')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold bg-red-600 text-white flex items-center gap-2">
                <User className="w-4 h-4" /> Dashboard
              </button>
              <button onClick={() => router.push('/leaves')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4" /> Leave Requests
              </button>
              <button onClick={() => router.push('/timesheets')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4" /> Timesheets Log
              </button>
              <button onClick={() => router.push('/performance')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" /> Performance Stats
              </button>
            </nav>
          </div>

          <button onClick={logout} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold text-red-500 hover:bg-red-500/10 flex items-center gap-2">
            <LogOut className="w-4 h-4" /> Logout System
          </button>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          
          {/* Top Navbar */}
          <header className="glass border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3 md:hidden">
              <div className="w-9 h-9 bg-red-600 rounded-lg flex items-center justify-center">
                <Tv className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-sm font-black dark:text-white">GNTV SECURE</h1>
            </div>

            <div className="flex items-center gap-4 ml-auto">
              <button onClick={toggleTheme} className="p-2 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:opacity-80 transition">
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              
              <div className="flex items-center gap-3 border-l border-slate-350 dark:border-slate-850 pl-4">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-semibold dark:text-slate-200">{user.fullName}</p>
                  <span className="text-xs text-red-500 font-medium">EMPLOYEE</span>
                </div>
              </div>
            </div>
          </header>

          {/* Main grid */}
          <main className="flex-1 p-6 max-w-5xl w-full mx-auto space-y-6 overflow-y-auto">
          
          {/* Welcome profile box */}
          <div className="glass rounded-xl p-6 relative overflow-hidden flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="absolute top-0 right-0 w-32 h-32 bg-red-500 rounded-full blur-[80px] opacity-10"></div>
            <div>
              <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-1">
                Welcome back, {user.fullName}!
              </h2>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 mt-2">
                <p>ID: <span className="font-semibold text-slate-700 dark:text-slate-350">{user.employeeId}</span></p>
                <p>Dept: <span className="font-semibold text-slate-700 dark:text-slate-355">{user.department || 'IT'}</span></p>
                <p>Status: <span className="font-semibold text-emerald-500 font-bold uppercase">{user.status || 'Active'}</span></p>
              </div>
            </div>
            
            <button
              onClick={() => router.push('/attendance/scan')}
              className="bg-red-600 hover:bg-red-500 text-white rounded-xl px-5 py-3 shadow-lg shadow-red-900/30 flex items-center gap-2 font-semibold text-sm transition-all shrink-0 w-full sm:w-auto justify-center"
            >
              <ScanLine className="w-5 h-5 animate-pulse" />
              Open Camera Scanner
            </button>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="glass rounded-xl p-4 text-center">
              <Award className="w-6 h-6 text-red-500 mx-auto mb-2" />
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Punctuality Score</p>
              <p className="text-2xl font-bold text-slate-800 dark:text-white mt-1">
                {punctualityScore}%
              </p>
            </div>
            <div className="glass rounded-xl p-4 text-center">
              <Clock className="w-6 h-6 text-blue-500 mx-auto mb-2" />
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Days Checked In</p>
              <p className="text-2xl font-bold text-slate-800 dark:text-white mt-1">
                {presentDays} / {totalLogs}
              </p>
            </div>
            <div className="glass rounded-xl p-4 text-center">
              <Calendar className="w-6 h-6 text-purple-500 mx-auto mb-2" />
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Shift Timing</p>
              <p className="text-sm font-bold text-slate-800 dark:text-white mt-2">
                09:00 - 18:00
              </p>
            </div>
            <div className="glass rounded-xl p-4 text-center">
              {isCheckedIn ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
              ) : (
                <Clock3 className="w-6 h-6 text-amber-500 mx-auto mb-2" />
              )}
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Today's Status</p>
              <p className={`text-sm font-bold mt-2 ${isCheckedIn ? 'text-emerald-500' : 'text-amber-500'}`}>
                {isCheckedIn ? 'Checked In' : 'Not Checked In'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-6">
              {/* History log */}
              <div className="glass rounded-xl p-6">
                <h3 className="text-base font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-red-500" />
                  Your Recent Scan History
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-medium text-xs uppercase tracking-wider">
                        <th className="pb-3">Timestamp</th>
                        <th className="pb-3">CCTV Proof</th>
                        <th className="pb-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {logs && logs.slice(0, 5).map((log: any) => {
                        const checkInTime = new Date(log.check_in_time).toLocaleString();

                        return (
                          <tr key={log.id} className="text-slate-700 dark:text-slate-300">
                            <td className="py-3.5 font-medium">{checkInTime}</td>
                            <td className="py-3.5">
                              {log.snapshot_path ? (
                                <span className="text-xxs bg-red-500/10 text-red-500 px-2 py-0.5 rounded font-mono">
                                  Linked
                                </span>
                              ) : (
                                <span className="text-xxs text-slate-500 font-mono">No Image</span>
                              )}
                            </td>
                            <td className="py-3.5">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                                log.status === 'CHECKED_IN' 
                                  ? 'bg-emerald-500/10 text-emerald-500' 
                                  : log.status === 'LATE'
                                  ? 'bg-amber-500/10 text-amber-500'
                                  : 'bg-red-500/10 text-red-500'
                              }`}>
                                {log.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      {(!logs || logs.length === 0) && (
                        <tr>
                          <td colSpan={3} className="py-8 text-center text-slate-500">
                            No scan history found. Click "Open Camera Scanner" to log attendance.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              {/* Quick Actions */}
              <div className="glass rounded-xl p-6">
                <h3 className="text-base font-bold text-slate-800 dark:text-white mb-4">Quick Actions</h3>
                <div className="space-y-3">
                  <button 
                    onClick={() => router.push('/leaves')}
                    className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-100 dark:bg-slate-800/50 hover:bg-slate-200 dark:hover:bg-slate-800 transition text-sm font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
                  >
                    <span className="flex items-center gap-2">
                      <PlusCircle className="w-4 h-4 text-blue-500" />
                      Request Leave
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </button>
                  <button 
                    onClick={() => router.push('/timesheets')}
                    className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-100 dark:bg-slate-800/50 hover:bg-slate-200 dark:hover:bg-slate-800 transition text-sm font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
                  >
                    <span className="flex items-center gap-2">
                      <Clock3 className="w-4 h-4 text-purple-500" />
                      View Timesheets
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </button>
                  <button 
                    onClick={() => router.push('/performance')}
                    className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-100 dark:bg-slate-800/50 hover:bg-slate-200 dark:hover:bg-slate-800 transition text-sm font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-500" />
                      Performance
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </button>
                </div>
              </div>

              {/* Today Status Detail */}
              <div className="glass rounded-xl p-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500 rounded-full blur-[60px] opacity-10"></div>
                <h3 className="text-base font-bold text-slate-800 dark:text-white mb-4">Today's Check-in</h3>
                {isCheckedIn ? (
                  <div className="text-center py-4">
                    <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-3">
                      <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                    </div>
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Checked In At</p>
                    <p className="text-xl font-bold text-slate-800 dark:text-white">
                      {new Date(todayLog.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-3">
                      <Clock3 className="w-8 h-8 text-amber-500" />
                    </div>
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-400">You haven't checked in yet.</p>
                  </div>
                )}
              </div>
            </div>
          </div>

        </main>
        </div>
      </div>
    </AuthGuard>
  );
}
