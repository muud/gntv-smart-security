'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import AuthGuard from '@/components/AuthGuard';
import { 
  Tv, LogOut, Download, Users, UserCheck, ShieldAlert,
  Moon, Sun, Calendar, Clock, RefreshCw, Layers, Bell, Check, X, FileText,
  Camera, ShieldX, KeyRound, Monitor, Eye, User, ShieldCheck
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface LiveCheckIn {
  employeeName: string;
  department: string;
  status: string;
  timestamp: string;
}

export default function AdminDashboard() {
  const { user, token, logout } = useAuth();
  const router = useRouter();

  // Settings / Theme
  const [darkMode, setDarkMode] = useState(true);

  // Live WebSocket state
  const [liveCheckins, setLiveCheckins] = useState<LiveCheckIn[]>([]);
  const [activeSnapshot, setActiveSnapshot] = useState<string | null>(null);

  const API_URL = typeof window !== 'undefined' && (!process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_URL.includes('localhost')) ? `http://${window.location.hostname}:5001/api` : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api');
  const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:5001';

  const fetcher = (url: string) => fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(res => res.json());

  // Dashboard Stats
  const { data: statsData, mutate: mutateStats } = useSWR(
    token ? `${API_URL}/admin/dashboard` : null,
    fetcher
  );

  // Security Incident Alerts
  const { data: alertsData, mutate: mutateAlerts } = useSWR(
    token ? `${API_URL}/admin/alerts` : null,
    fetcher
  );

  // Sync theme
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  // WebSockets live updates connection
  useEffect(() => {
    if (!token) return;

    const ws = new WebSocket(WS_URL);

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'LIVE_CHECKIN') {
          setLiveCheckins(prev => [data, ...prev].slice(0, 10));
          mutateStats();
          mutateAlerts();
        }
      } catch (err) {
        console.error('WS parsing error:', err);
      }
    };

    return () => {
      ws.close();
    };
  }, [token, mutateStats, mutateAlerts, WS_URL]);

  const handleResolveAlert = async (alertId: string) => {
    try {
      const res = await fetch(`${API_URL}/admin/alerts/${alertId}/resolve`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (!res.ok) throw new Error('Failed to resolve alert');
      mutateAlerts();
      mutateStats();
    } catch (err: any) {
      alert(err.message);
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
    return <AuthGuard allowedRoles={['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER']}>{null}</AuthGuard>;
  }

  // Department chart formatting
  const chartData = statsData?.departmentBreakdown?.map((d: any) => ({
    name: d.name,
    present: d.present,
    total: d.total
  })) || [];

  return (
    <AuthGuard allowedRoles={['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER']}>
      <div className={`min-h-screen ${darkMode ? 'dark bg-[#080d16]' : 'bg-slate-50'} flex transition-colors duration-300`}>
        
        {/* CCTV Snapshot Viewer Overlay */}
        {activeSnapshot && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[100] p-4">
            <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl p-6 relative">
              <button 
                onClick={() => setActiveSnapshot(null)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white bg-slate-800 rounded-full p-2"
              >
                <X className="w-5 h-5" />
              </button>
              <h4 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
                <Camera className="w-5 h-5 text-red-500" />
                CCTV Verification Frame Capture
              </h4>
              <img src={activeSnapshot} alt="CCTV Verification" className="w-full h-auto rounded-xl border border-slate-950 shadow-md" />
            </div>
          </div>
        )}

        {/* Sidebar Navigation */}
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
              <button onClick={() => router.push('/admin/dashboard')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold bg-red-600 text-white flex items-center gap-2">
                <Monitor className="w-4 h-4" /> Dashboard
              </button>
              <button onClick={() => window.open('/qr-display', '_blank')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold bg-slate-800 text-white hover:bg-slate-700 flex items-center gap-2 border border-slate-700">
                <Tv className="w-4 h-4" /> Launch QR Kiosk
              </button>
              <button onClick={() => router.push('/admin/employees')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                <User className="w-4 h-4" />
                Employee Directory
              </button>
              <button 
                onClick={() => router.push('/timesheets')}
                className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2"
              >
                <Clock className="w-4 h-4" />
                Timesheets & Shifts
              </button>
              <button 
                onClick={() => router.push('/leaves')}
                className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2"
              >
                <FileText className="w-4 h-4" />
                Leave Requests
              </button>
              <button 
                onClick={() => router.push('/performance')}
                className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                Performance Stats
              </button>
              <button 
                onClick={() => router.push('/cctv')}
                className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2"
              >
                <Camera className="w-4 h-4" />
                CCTV Cameras
              </button>
              <button 
                onClick={() => router.push('/reports')}
                className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2"
              >
                <FileText className="w-4 h-4" />
                Attendance Reports
              </button>
            </nav>
          </div>

          <button 
            onClick={logout}
            className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold text-red-500 hover:bg-red-500/10 flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Logout System
          </button>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          
          {/* Top Header Bar */}
          <header className="glass border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3 md:hidden">
              <div className="w-9 h-9 bg-red-600 rounded-lg flex items-center justify-center">
                <Tv className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-sm font-black dark:text-white">GNTV SECURE</h1>
            </div>

            <div className="flex items-center gap-4 ml-auto">
              <button 
                onClick={toggleTheme} 
                className="p-2 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:opacity-80 transition"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              
              <div className="flex items-center gap-3 border-l border-slate-350 dark:border-slate-850 pl-4">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-semibold dark:text-slate-200">{user.fullName}</p>
                  <span className="text-xs text-red-500 font-medium">{user.role.replace('_', ' ')}</span>
                </div>
                <button 
                  onClick={logout}
                  className="p-2 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-red-500 hover:text-white transition md:hidden"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </header>

          {/* Dash contents */}
          <main className="flex-1 p-6 space-y-6 overflow-y-auto">
            
            {/* KPI Cards Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="glass rounded-xl p-4 flex flex-col justify-between">
                <Users className="w-5 h-5 text-red-500" />
                <div className="mt-4">
                  <p className="text-xs text-slate-500 font-medium uppercase">Total Employees</p>
                  <p className="text-2xl font-bold mt-1">{statsData?.metrics?.totalEmployees ?? 0}</p>
                </div>
              </div>
              <div className="glass rounded-xl p-4 flex flex-col justify-between">
                <UserCheck className="w-5 h-5 text-emerald-500" />
                <div className="mt-4">
                  <p className="text-xs text-slate-500 font-medium uppercase">Present Today</p>
                  <p className="text-2xl font-bold mt-1 text-emerald-500">{statsData?.metrics?.presentCount ?? 0}</p>
                </div>
              </div>
              <div className="glass rounded-xl p-4 flex flex-col justify-between">
                <Clock className="w-5 h-5 text-amber-500" />
                <div className="mt-4">
                  <p className="text-xs text-slate-500 font-medium uppercase">Late Arrivals</p>
                  <p className="text-2xl font-bold mt-1 text-amber-500">{statsData?.metrics?.lateCount ?? 0}</p>
                </div>
              </div>
              <div className="glass rounded-xl p-4 flex flex-col justify-between col-span-2 lg:col-span-1 bg-red-600/5 border-red-500/20">
                <span className="flex h-2.5 w-2.5 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                </span>
                <div className="mt-4">
                  <p className="text-xs text-slate-500 font-medium uppercase">Building Occupancy</p>
                  <p className="text-2xl font-bold mt-1 text-red-500">{statsData?.metrics?.currentOccupants ?? 0} Present</p>
                </div>
              </div>
            </div>

            {/* Middle row: Live alerts & Department stats */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Security Alerts and Alarms List */}
              <div className="glass rounded-xl p-6 lg:col-span-2">
                <h3 className="text-base font-bold mb-4 flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-red-500 animate-pulse" />
                  Security Alarms & Incidents
                </h3>
                <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                  {alertsData?.alerts && alertsData.alerts.length > 0 ? (
                    alertsData.alerts.map((alert: any) => (
                      <div 
                        key={alert.id} 
                        className={`flex justify-between items-center p-3 rounded-lg border transition-all ${
                          alert.isResolved 
                            ? 'border-slate-200 dark:border-slate-850 bg-slate-950/10 opacity-60' 
                            : alert.severity === 'HIGH'
                            ? 'border-red-900/60 bg-red-950/20'
                            : 'border-amber-900/60 bg-amber-950/20'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                              alert.severity === 'HIGH' ? 'bg-red-500/15 text-red-500' : 'bg-amber-500/15 text-amber-500'
                            }`}>
                              {alert.type}
                            </span>
                            <span className="text-[10px] text-slate-500">{new Date(alert.createdAt).toLocaleTimeString()}</span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-350 mt-2 font-medium">
                            {alert.details}
                          </p>
                        </div>
                        
                        {!alert.isResolved && (
                          <button
                            onClick={() => handleResolveAlert(alert.id)}
                            className="bg-emerald-650 hover:bg-emerald-600 text-white rounded p-1.5 shadow"
                            title="Mark as Resolved"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-500 text-xs text-center py-12">No active security incident alerts logged.</p>
                  )}
                </div>
              </div>

              {/* Real-time check-ins stream */}
              <div className="glass rounded-xl p-6">
                <h3 className="text-base font-bold mb-4 flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Bell className="w-5 h-5 text-red-500" />
                    Live Activity Stream
                  </span>
                </h3>
                <div className="space-y-4 max-h-[220px] overflow-y-auto pr-1">
                  {liveCheckins.length > 0 ? (
                    liveCheckins.map((checkin, index) => (
                      <div key={index} className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-2">
                        <div>
                          <p className="text-sm font-semibold">{checkin.employeeName}</p>
                          <p className="text-xs text-slate-500">{checkin.department}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-xxs font-bold uppercase ${
                          checkin.status === 'PRESENT' || checkin.status === 'CHECKED_IN' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'
                        }`}>
                          {checkin.status}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-500 text-xs text-center py-12">
                      Waiting for check-in scans...
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Row 3: Charts & Recent check-in logs */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Department breakdown chart */}
              <div className="glass rounded-xl p-6 lg:col-span-2">
                <h3 className="text-base font-bold mb-4 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-red-500" />
                  Department Present Breakdown
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} />
                      <YAxis stroke="#64748b" fontSize={12} tickLine={false} />
                      <Tooltip 
                        contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '8px' }}
                        labelStyle={{ color: '#fff', fontWeight: 'bold' }}
                      />
                      <Bar dataKey="present" fill="#ef4444" name="Present Today" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="total" fill="#1e293b" name="Total Staff" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Recent check-ins list with snapshot views */}
              <div className="glass rounded-xl p-6">
                <h3 className="text-base font-bold mb-4">
                  Recent Check-In Snapshots
                </h3>
                <div className="space-y-4 max-h-[250px] overflow-y-auto pr-1">
                  {statsData?.recentLogs && statsData.recentLogs.length > 0 ? (
                    statsData.recentLogs.map((log: any) => (
                      <div key={log.id} className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-2">
                        <div>
                          <p className="text-sm font-semibold">{log.name}</p>
                          <p className="text-xs text-slate-500">Dept: {log.department}</p>
                          <p className="text-xxs text-slate-400 mt-0.5">Time: {new Date(log.checkIn).toLocaleTimeString()}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {log.snapshotUrl && (
                            <button
                              onClick={() => {
                                // Resolve local server host prepends if needed
                                const absoluteUrl = log.snapshotUrl.startsWith('http') 
                                  ? log.snapshotUrl 
                                  : `${API_URL.replace('/api', '')}${log.snapshotUrl}`;
                                setActiveSnapshot(absoluteUrl);
                              }}
                              className="bg-slate-800 hover:bg-slate-700 text-slate-300 p-1.5 rounded-md"
                              title="View Verification Frame"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <span className={`px-2 py-0.5 rounded text-xxs font-bold uppercase ${
                            log.status === 'PRESENT' || log.status === 'CHECKED_IN' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'
                          }`}>
                            {log.status}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-500 text-xs text-center py-12">
                      No logs found.
                    </p>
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
