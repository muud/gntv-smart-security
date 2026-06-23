'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import AuthGuard from '@/components/AuthGuard';
import { 
  Tv, LogOut, Camera, ShieldAlert,
  Moon, Sun, RefreshCw, FileText, Monitor, Plus, Send, Play, CheckCircle, User, Clock, ShieldCheck
} from 'lucide-react';

export default function CCTVSurveillance() {
  const { user, token, logout } = useAuth();
  const router = useRouter();

  const [darkMode, setDarkMode] = useState(true);

  // New Camera Form states
  const [camName, setCamName] = useState('');
  const [camLoc, setCamLoc] = useState('');
  const [camRtsp, setCamRtsp] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  // Selected camera for live monitoring stream view
  const [selectedCameraId, setSelectedCameraId] = useState<number | string | null>(null);

  const API_URL = typeof window !== 'undefined' && (!process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_URL.includes('localhost')) ? `http://${window.location.hostname}:5001/api` : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api');

  const fetcher = (url: string) => fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(res => res.json());

  // CCTV Cameras List
  const { data: camerasData, mutate: mutateCameras } = useSWR(
    token ? `${API_URL}/cctv/cameras` : null,
    fetcher,
    { refreshInterval: 4000 } // Auto refresh camera list and statuses
  );

  // CCTV Snapshot logs
  const { data: snapshotsData, mutate: mutateSnapshots } = useSWR(
    token ? `${API_URL}/cctv/snapshots` : null,
    // Note: since snapshots endpoint is GET /snapshots on cctv router, we check it
    (url) => fetch(url, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
    { refreshInterval: 4000 }
  );

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const handleAddCamera = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFormError('');
    setFormSuccess('');

    try {
      const res = await fetch(`${API_URL}/cctv/add`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          camera_name: camName,
          location: camLoc,
          rtsp_url: camRtsp
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to register camera');

      setFormSuccess(data.message || 'Camera feed registered successfully');
      setCamName('');
      setCamLoc('');
      setCamRtsp('');
      mutateCameras();
    } catch (err: any) {
      setFormError(err.message || 'Failed to add camera feed');
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerSnapshot = async (camId: string | number) => {
    try {
      const res = await fetch(`${API_URL}/cctv/snapshot/trigger`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          camera_id: camId,
          employee_id: user?.employeeId || 'GNTV-001'
        })
      });
      if (!res.ok) throw new Error('Failed to trigger manual snapshot');
      mutateSnapshots();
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
    return <AuthGuard allowedRoles={['SUPER_ADMIN', 'SECURITY_OFFICER', 'HR_MANAGER']}>{null}</AuthGuard>;
  }

  const cameras = camerasData?.cameras || [];
  const snapshots = snapshotsData?.snapshots || [];

  return (
    <AuthGuard allowedRoles={['SUPER_ADMIN', 'SECURITY_OFFICER', 'HR_MANAGER']}>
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
                onClick={() => router.push('/admin/employees')}
                className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2"
              >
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
                className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold bg-red-600 text-white flex items-center gap-2"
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

          {/* CCTV Content */}
          <main className="flex-1 p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-y-auto">
            
            {/* Left Column: Camera grid and manual controls */}
            <div className="lg:col-span-2 space-y-6">
              
              <div className="glass rounded-2xl p-6">
                <h2 className="text-base font-bold mb-4 flex items-center gap-2">
                  <Play className="w-5 h-5 text-red-500 animate-pulse" />
                  Live CCTV Monitoring Grid
                </h2>
                
                {/* 2x2 Camera stream grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {cameras.length > 0 ? (
                    cameras.map((cam: any) => {
                      // Find the latest snapshot image URL for this specific camera
                      const camSnaps = snapshots.filter((s: any) => s.camera_id === cam.id);
                      const latestSnapUrl = camSnaps.length > 0 
                        ? `${API_URL.replace('/api', '')}${camSnaps[0].image_url}`
                        : null;

                      return (
                        <div key={cam.id} className="relative rounded-xl overflow-hidden aspect-video border border-slate-300 dark:border-slate-850 bg-slate-950 flex flex-col justify-between p-4 group">
                          {/* Live stream preview background snapshot */}
                          {latestSnapUrl ? (
                            <img src={latestSnapUrl} alt={cam.camera_name} className="absolute inset-0 w-full h-full object-cover opacity-75" />
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-650">
                              No active feed frames captured
                            </div>
                          )}

                          {/* Blinking red dot live label */}
                          <div className="relative z-10 flex justify-between items-start w-full">
                            <span className="bg-slate-950/80 backdrop-blur px-2.5 py-0.5 rounded text-[10px] flex items-center gap-1 font-semibold border border-slate-850">
                              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>
                              LIVE
                            </span>
                            
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              cam.status === 'active' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'
                            }`}>
                              {cam.status}
                            </span>
                          </div>

                          <div className="relative z-10 w-full flex justify-between items-end bg-gradient-to-t from-slate-950/90 to-transparent p-2 -mx-2 -mb-2 rounded-b-xl">
                            <div>
                              <p className="text-xs font-bold text-white">{cam.camera_name}</p>
                              <p className="text-[9px] text-slate-400 mt-0.5">Loc: {cam.location}</p>
                            </div>
                            <button
                              onClick={() => handleTriggerSnapshot(cam.id)}
                              className="bg-red-600 hover:bg-red-500 text-white rounded px-2.5 py-1 text-[10px] font-bold shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              Snap Frame
                            </button>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    // Initial fallback dummy grids before seeds run
                    <div className="col-span-2 py-24 text-center text-slate-550 border border-dashed border-slate-800 rounded-xl">
                      No security IP cameras registered in database. Use the register form to add streams.
                    </div>
                  )}
                </div>
              </div>

              {/* Snapshots Log List */}
              <div className="glass rounded-xl p-6">
                <h3 className="text-base font-bold mb-4 flex items-center gap-2">
                  <Camera className="w-5 h-5 text-red-500" />
                  CCTV Snapshot Logs
                </h3>
                
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-h-[200px] overflow-y-auto pr-1">
                  {snapshots.length > 0 ? (
                    snapshots.map((snap: any) => (
                      <div key={snap.id} className="border border-slate-300 dark:border-slate-850 rounded-lg overflow-hidden bg-slate-950/30 p-1.5 space-y-1">
                        <img 
                          src={`${API_URL.replace('/api', '')}${snap.image_url}`} 
                          alt="CCTV Snap" 
                          className="w-full h-auto object-cover rounded aspect-square"
                        />
                        <p className="text-[9px] text-slate-500 truncate text-center font-semibold uppercase">{snap.event_type}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-500 text-xs text-center col-span-4 py-8">No security frames logged</p>
                  )}
                </div>
              </div>

            </div>

            {/* Right Column: Register Camera form */}
            <div className="space-y-6">
              
              <div className="glass rounded-xl p-6">
                <h3 className="text-base font-bold mb-4 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-red-500" />
                  Register New CCTV Camera
                </h3>

                {formSuccess && (
                  <div className="flex items-center gap-2 bg-emerald-950/40 border border-emerald-800 text-emerald-350 text-xs rounded-lg p-3 mb-4">
                    <CheckCircle className="w-4.5 h-4.5 shrink-0 text-emerald-400" />
                    <span>{formSuccess}</span>
                  </div>
                )}
                {formError && (
                  <div className="flex items-center gap-2 bg-red-950/40 border border-red-850 text-red-350 text-xs rounded-lg p-3 mb-4">
                    <ShieldAlert className="w-4.5 h-4.5 shrink-0 text-red-400" />
                    <span>{formError}</span>
                  </div>
                )}

                <form onSubmit={handleAddCamera} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      Camera Identifier Name
                    </label>
                    <input
                      type="text"
                      required
                      value={camName}
                      onChange={(e) => setCamName(e.target.value)}
                      placeholder="e.g. Camera 3: Server Room"
                      className="w-full bg-slate-950/40 border border-slate-300 dark:border-slate-800 rounded-lg p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-red-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      Physical Area Location
                    </label>
                    <input
                      type="text"
                      required
                      value={camLoc}
                      onChange={(e) => setCamLoc(e.target.value)}
                      placeholder="e.g. SERVER_ROOM"
                      className="w-full bg-slate-950/40 border border-slate-300 dark:border-slate-800 rounded-lg p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-red-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      RTSP Stream Connection URL
                    </label>
                    <input
                      type="text"
                      required
                      value={camRtsp}
                      onChange={(e) => setCamRtsp(e.target.value)}
                      placeholder="rtsp://username:password@camera-ip:554/stream"
                      className="w-full bg-slate-950/40 border border-slate-300 dark:border-slate-800 rounded-lg p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-red-500 font-mono"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-red-605 hover:bg-red-500 text-white rounded-lg py-2.5 text-xs font-bold shadow-md transition flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        Register Camera Feed
                      </>
                    )}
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
