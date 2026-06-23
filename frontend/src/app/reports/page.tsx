'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import AuthGuard from '@/components/AuthGuard';
import { 
  Tv, LogOut, Download, FileText, Monitor, Camera, Layers, Calendar, Filter, User, Sun, Moon
} from 'lucide-react';

export default function ReportsDashboard() {
  const { user, token, logout } = useAuth();
  const router = useRouter();

  const [darkMode, setDarkMode] = useState(true);

  // Filter query states
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [deptName, setDeptName] = useState('');
  const [employeeCodeSearch, setEmployeeCodeSearch] = useState('');

  const API_URL = typeof window !== 'undefined' && (!process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_URL.includes('localhost')) ? `http://${window.location.hostname}:5001/api` : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api');

  const fetcher = (url: string) => fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(res => res.json());

  // Fetch all employees to list details
  const { data: employeesData } = useSWR(
    token ? `${API_URL}/admin/employees` : null,
    fetcher
  );

  // Fetch admin dashboard stats to extract log history with filters
  // We can fetch recent check-in list, but here we can query filtered lists
  const { data: statsData } = useSWR(
    token ? `${API_URL}/admin/dashboard` : null,
    fetcher
  );

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const handleExport = (format: 'csv' | 'xlsx' | 'pdf') => {
    if (!token) return;
    
    // Find department ID if selected by name
    let departmentId = '';
    
    const query = new URLSearchParams();
    if (startDate) query.append('startDate', startDate);
    if (endDate) query.append('endDate', endDate);
    if (departmentId) query.append('departmentId', departmentId);
    query.append('format', format);

    const exportUrl = `${API_URL}/admin/reports/export?${query.toString()}`;
    
    fetch(exportUrl, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(async (res) => {
        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || 'Failed to download report');
        }
        return res.blob();
      })
      .then((blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `gntv_attendance_report_${new Date().toISOString().split('T')[0]}.${format}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      })
      .catch((err) => alert(err.message));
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
    return <AuthGuard allowedRoles={['SUPER_ADMIN', 'HR_MANAGER']}>{null}</AuthGuard>;
  }

  // Filter logs locally in table based on inputs
  const rawLogs = statsData?.recentLogs || [];
  const employees = employeesData?.employees || [];

  const filteredLogs = rawLogs.filter((log: any) => {
    // 1. Employee Code filter
    if (employeeCodeSearch && !log.code.toLowerCase().includes(employeeCodeSearch.toLowerCase())) {
      return false;
    }
    // 2. Department filter
    if (deptName && log.department.toLowerCase() !== deptName.toLowerCase()) {
      return false;
    }
    // 3. Date range filter
    if (startDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      if (new Date(log.checkIn) < start) return false;
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      if (new Date(log.checkIn) > end) return false;
    }
    return true;
  });

  return (
    <AuthGuard allowedRoles={['SUPER_ADMIN', 'HR_MANAGER']}>
      <div className={`min-h-screen ${darkMode ? 'dark bg-[#080d16]' : 'bg-slate-50'} flex transition-colors duration-300`}>
        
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
              <button 
                onClick={() => router.push('/admin/dashboard')}
                className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2"
              >
                <Monitor className="w-4 h-4" />
                Dashboard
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
                className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold bg-red-600 text-white flex items-center gap-2"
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
          
          {/* Top Navbar */}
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
              
              <div className="flex items-center gap-3 border-l border-slate-350 dark:border-slate-855 pl-4">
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

          {/* Reports Content */}
          <main className="flex-1 p-6 space-y-6 overflow-y-auto">
            
            {/* Filter Panel */}
            <div className="glass rounded-xl p-6">
              <h3 className="text-sm font-bold mb-4 flex items-center gap-2 text-slate-700 dark:text-white uppercase tracking-wider">
                <Filter className="w-4.5 h-4.5 text-red-500" />
                Filter Attendance Records
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1 flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-red-500" />
                    Search Employee Code
                  </label>
                  <input
                    type="text"
                    value={employeeCodeSearch}
                    onChange={(e) => setEmployeeCodeSearch(e.target.value)}
                    placeholder="e.g. GNTV-101"
                    className="w-full bg-slate-950/40 border border-slate-300 dark:border-slate-850 rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-red-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1 flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-red-500" />
                    Department Group
                  </label>
                  <select
                    value={deptName}
                    onChange={(e) => setDeptName(e.target.value)}
                    className="w-full bg-slate-950/40 border border-slate-300 dark:border-slate-850 rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-red-500"
                  >
                    <option value="">All Departments</option>
                    <option value="IT">IT Infrastructure</option>
                    <option value="Newsroom">Newsroom</option>
                    <option value="Production">Production</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-red-500" />
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-slate-950/40 border border-slate-300 dark:border-slate-850 rounded-lg p-2 text-xs focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-red-500" />
                    End Date
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-slate-950/40 border border-slate-300 dark:border-slate-850 rounded-lg p-2 text-xs focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Attendance Table Panel */}
            <div className="glass rounded-xl p-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <h3 className="text-base font-bold text-slate-800 dark:text-white">HR Staff Check-In Records</h3>
                
                {/* Export actions */}
                <div className="flex gap-2 w-full sm:w-auto">
                  <button
                    onClick={() => handleExport('csv')}
                    className="flex-1 sm:flex-initial bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg px-4 py-2 text-xs font-bold transition flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    CSV
                  </button>
                  <button
                    onClick={() => handleExport('xlsx')}
                    className="flex-1 sm:flex-initial bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg px-4 py-2 text-xs font-bold transition flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    Excel
                  </button>
                  <button
                    onClick={() => handleExport('pdf')}
                    className="flex-1 sm:flex-initial bg-slate-850 hover:bg-slate-750 text-red-550 border border-slate-700 rounded-lg px-4 py-2 text-xs font-bold transition flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    PDF
                  </button>
                </div>
              </div>

              {/* Data Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-850 text-slate-400 font-bold uppercase tracking-wider">
                      <th className="pb-3">Employee Code</th>
                      <th className="pb-3">Full Name</th>
                      <th className="pb-3">Department</th>
                      <th className="pb-3">Timestamp</th>
                      <th className="pb-3">Access status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredLogs.length > 0 ? (
                      filteredLogs.map((log: any) => (
                        <tr key={log.id} className="text-slate-650 dark:text-slate-300">
                          <td className="py-3 font-mono font-bold text-red-500">{log.code}</td>
                          <td className="py-3 font-semibold">{log.name}</td>
                          <td className="py-3">{log.department}</td>
                          <td className="py-3 font-mono">{new Date(log.checkIn).toLocaleString()}</td>
                          <td className="py-3">
                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                              log.status === 'PRESENT' || log.status === 'CHECKED_IN'
                                ? 'bg-emerald-500/10 text-emerald-500'
                                : 'bg-amber-500/10 text-amber-500'
                            }`}>
                              {log.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-slate-500 font-medium">
                          No matching logs found in query range.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </main>
        </div>
      </div>
    </AuthGuard>
  );
}
