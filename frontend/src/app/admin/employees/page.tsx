'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import AuthGuard from '@/components/AuthGuard';
import { 
  Tv, LogOut, Search, Plus, UserPlus, Eye, Edit3, Trash2, 
  FileText, ShieldCheck, User, X, Check, Calendar, Phone, Mail, 
  MapPin, Clock, Upload, Monitor, Camera, Sun, Moon
} from 'lucide-react';

export default function EmployeeDirectory() {
  const { user, token, logout } = useAuth();
  const router = useRouter();

  // Theme
  const [darkMode, setDarkMode] = useState(true);

  // States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('All');
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [selectedEmpProfile, setSelectedEmpProfile] = useState<any>(null);
  
  // Onboarding Form state
  const [empId, setEmpId] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('IT');
  const [role, setRole] = useState('EMPLOYEE');
  const [jobTitle, setJobTitle] = useState('Staff');
  const [employmentType, setEmploymentType] = useState('Full-Time');
  const [joiningDate, setJoiningDate] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [shiftId, setShiftId] = useState('');
  const [onboardError, setOnboardError] = useState('');
  const [onboardSuccess, setOnboardSuccess] = useState('');

  // Document upload state
  const [docName, setDocName] = useState('');
  const [docUrl, setDocUrl] = useState('');

  const API_URL = typeof window !== 'undefined' && (!process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_URL.includes('localhost')) ? `http://${window.location.hostname}:5001/api` : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api');

  const fetcher = (url: string) => fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(res => res.json());

  // 1. Fetch Employees
  const { data: employeesData, mutate: mutateEmployees } = useSWR(
    token ? `${API_URL}/admin/employees` : null,
    fetcher
  );

  // 2. Fetch Shifts (for drop-down)
  const { data: shiftsData } = useSWR(
    token ? `${API_URL}/shifts` : null,
    fetcher
  );

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const handleOnboardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOnboardError('');
    setOnboardSuccess('');

    try {
      const res = await fetch(`${API_URL}/admin/employees`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          employee_id: empId,
          full_name: fullName,
          email,
          phone,
          department,
          role,
          job_title: jobTitle,
          employment_type: employmentType,
          joining_date: joiningDate || null,
          emergency_contact: emergencyContact,
          shift_id: shiftId ? parseInt(shiftId, 10) : null
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to onboard employee');

      setOnboardSuccess('Employee successfully onboarded! Account created with default password.');
      setEmpId('');
      setFullName('');
      setEmail('');
      setPhone('');
      setJobTitle('Staff');
      setEmergencyContact('');
      setShiftId('');
      mutateEmployees();
      setTimeout(() => setIsOnboardingOpen(false), 2000);
    } catch (err: any) {
      setOnboardError(err.message || 'Onboarding failed');
    }
  };

  const handleFetchProfileDetails = async (empId: string) => {
    try {
      const res = await fetch(`${API_URL}/admin/employees/${empId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setSelectedEmpProfile(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName || !docUrl || !selectedEmpProfile) return;

    try {
      const res = await fetch(`${API_URL}/admin/employees/documents`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          employee_id: selectedEmpProfile.employee.employee_id,
          document_name: docName,
          document_url: docUrl
        })
      });
      if (res.ok) {
        setDocName('');
        setDocUrl('');
        handleFetchProfileDetails(selectedEmpProfile.employee.employee_id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteEmployee = async (id: string) => {
    if (!confirm(`Are you sure you want to delete employee ${id}? This deletes their credentials and all logs.`)) return;

    try {
      const res = await fetch(`${API_URL}/admin/employees/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        mutateEmployees();
        setSelectedEmpProfile(null);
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
    return <AuthGuard allowedRoles={['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER']}>{null}</AuthGuard>;
  }

  const employees = employeesData?.employees || [];
  const shifts = shiftsData?.shifts || [];

  // Filtering
  const filteredEmployees = employees.filter((emp: any) => {
    const matchSearch = emp.full_name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                        emp.employee_id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchDept = selectedDept === 'All' || emp.department === selectedDept;
    return matchSearch && matchDept;
  });

  return (
    <AuthGuard allowedRoles={['SUPER_ADMIN', 'HR_MANAGER', 'SECURITY_OFFICER']}>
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
              <button onClick={() => router.push('/admin/dashboard')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
                <Monitor className="w-4 h-4" /> Dashboard
              </button>
              <button onClick={() => router.push('/admin/employees')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold bg-red-600 text-white flex items-center gap-2">
                <User className="w-4 h-4" /> Employee Directory
              </button>
              <button onClick={() => router.push('/timesheets')} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 flex items-center gap-2">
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
            </nav>
          </div>

          <button onClick={logout} className="w-full text-left px-4 py-2.5 rounded-lg text-sm font-bold text-red-500 hover:bg-red-500/10 flex items-center gap-2">
            <LogOut className="w-4 h-4" /> Logout System
          </button>
        </aside>

        {/* Content */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="glass border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
            <h2 className="text-base font-bold dark:text-white">Employee Profile Management</h2>
            <div className="flex items-center gap-4">
              <button onClick={toggleTheme} className="p-2 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:opacity-80 transition">
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <span className="text-xs text-red-500 font-bold hidden sm:inline">{user.fullName} ({user.role.replace('_', ' ')})</span>
            </div>
          </header>

          <main className="flex-1 p-6 space-y-6 overflow-y-auto">
            {/* Search and Action Bar */}
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
              <div className="flex gap-2 w-full sm:w-auto">
                <div className="relative w-full sm:w-80">
                  <Search className="absolute left-3 top-2.5 text-slate-400 w-4 h-4" />
                  <input
                    type="text"
                    placeholder="Search by name or GNTV code..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-white/60 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-red-500 text-slate-900 dark:text-white"
                  />
                </div>
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="bg-white/60 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-sm px-3 focus:outline-none focus:ring-1 focus:ring-red-500 text-slate-900 dark:text-white"
                >
                  <option value="All">All Departments</option>
                  <option value="IT">IT</option>
                  <option value="Newsroom">Newsroom</option>
                  <option value="Production">Production</option>
                  <option value="Security">Security</option>
                  <option value="Editorial">Editorial</option>
                </select>
              </div>

              {user.role !== 'SECURITY_OFFICER' && (
                <button
                  onClick={() => setIsOnboardingOpen(true)}
                  className="w-full sm:w-auto bg-red-650 hover:bg-red-600 text-white rounded-lg px-4 py-2 text-sm font-bold shadow-md flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4" />
                  Onboard Employee
                </button>
              )}
            </div>

            {/* Employee List Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredEmployees.map((emp: any) => (
                <div key={emp.employee_id} className="glass rounded-xl p-5 border border-slate-200 dark:border-slate-850 flex flex-col justify-between hover:border-red-600/30 transition-all duration-300">
                  <div>
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-sm font-bold dark:text-white">{emp.full_name}</h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">{emp.job_title || 'Staff'} — {emp.department}</p>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                        emp.status === 'active' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'
                      }`}>
                        {emp.status}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2 text-xs text-slate-500">
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5" />
                        <span>{emp.email}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5" />
                        <span>{emp.phone || 'N/A'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Joined: {new Date(emp.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-850 flex justify-end gap-2">
                    <button
                      onClick={() => handleFetchProfileDetails(emp.employee_id)}
                      className="p-1.5 rounded bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-red-500 transition"
                      title="View Details"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    {user.role !== 'SECURITY_OFFICER' && (
                      <button
                        onClick={() => handleDeleteEmployee(emp.employee_id)}
                        className="p-1.5 rounded bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition"
                        title="Delete Profile"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Profile Details Modal */}
            {selectedEmpProfile && (
              <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded-2xl p-6 shadow-2xl relative overflow-y-auto max-h-[90vh]">
                  <button onClick={() => setSelectedEmpProfile(null)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-650 bg-slate-100 dark:bg-slate-800 rounded-full p-2">
                    <X className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div className="w-14 h-14 bg-red-600/10 rounded-full flex items-center justify-center text-red-500 font-bold text-lg">
                      {selectedEmpProfile.employee.full_name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold dark:text-white">{selectedEmpProfile.employee.full_name}</h3>
                      <p className="text-xs text-slate-400">GNTV Code: <span className="font-semibold">{selectedEmpProfile.employee.employee_id}</span></p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 text-xs text-slate-700 dark:text-slate-350">
                    <p><strong>Job Title:</strong> {selectedEmpProfile.employee.job_title}</p>
                    <p><strong>Department:</strong> {selectedEmpProfile.employee.department}</p>
                    <p><strong>Employment Type:</strong> {selectedEmpProfile.employee.employment_type}</p>
                    <p><strong>Shift timing:</strong> {selectedEmpProfile.employee.shift_name ? `${selectedEmpProfile.employee.shift_name} (${selectedEmpProfile.employee.start_time} - ${selectedEmpProfile.employee.end_time})` : 'N/A'}</p>
                    <p><strong>Emergency Contact:</strong> {selectedEmpProfile.employee.emergency_contact || 'N/A'}</p>
                    <p><strong>Joined Date:</strong> {new Date(selectedEmpProfile.employee.joining_date).toLocaleDateString()}</p>
                  </div>

                  {/* Documents Section */}
                  <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-4">
                    <h4 className="text-sm font-bold mb-3">Employee Documents & Contracts</h4>
                    <div className="space-y-2">
                      {selectedEmpProfile.documents.length > 0 ? (
                        selectedEmpProfile.documents.map((doc: any) => (
                          <div key={doc.id} className="flex justify-between items-center p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850">
                            <span className="text-xs">{doc.document_name}</span>
                            <a href={doc.document_url} target="_blank" rel="noopener noreferrer" className="text-xxs text-red-500 font-semibold hover:underline">
                              Download URL
                            </a>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-slate-500">No documents uploaded.</p>
                      )}
                    </div>

                    {user.role !== 'SECURITY_OFFICER' && (
                      <form onSubmit={handleUploadDocument} className="flex gap-2 mt-3 items-center">
                        <input
                          type="text"
                          placeholder="Document Name (e.g. ID Scan)"
                          required
                          value={docName}
                          onChange={(e) => setDocName(e.target.value)}
                          className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          placeholder="Mock document URL"
                          required
                          value={docUrl}
                          onChange={(e) => setDocUrl(e.target.value)}
                          className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-white font-mono"
                        />
                        <button type="submit" className="bg-red-650 text-white rounded px-3 py-1.5 text-xs font-bold hover:bg-red-600 flex items-center gap-1">
                          <Upload className="w-3.5 h-3.5" /> Upload
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Onboarding Form Modal */}
            {isOnboardingOpen && (
              <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-800 rounded-2xl p-6 shadow-2xl relative overflow-y-auto max-h-[90vh]">
                  <button onClick={() => setIsOnboardingOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-650 bg-slate-100 dark:bg-slate-800 rounded-full p-2">
                    <X className="w-4 h-4" />
                  </button>

                  <h3 className="text-base font-bold mb-4 flex items-center gap-2">
                    <UserPlus className="w-5 h-5 text-red-500" />
                    Onboard GNTV Employee
                  </h3>

                  {onboardSuccess && (
                    <div className="bg-emerald-950/20 border border-emerald-800 text-emerald-400 text-xs p-3 rounded-lg mb-4">
                      {onboardSuccess}
                    </div>
                  )}
                  {onboardError && (
                    <div className="bg-red-950/20 border border-red-800 text-red-400 text-xs p-3 rounded-lg mb-4">
                      {onboardError}
                    </div>
                  )}

                  <form onSubmit={handleOnboardSubmit} className="space-y-4 text-xs">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-slate-400 font-bold mb-1">GNTV Code (ID)</label>
                        <input
                          type="text"
                          required
                          value={empId}
                          onChange={(e) => setEmpId(e.target.value)}
                          placeholder="e.g. GNTV-105"
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 font-bold mb-1">Full Name</label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Employee Name"
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-slate-400 font-bold mb-1">Email</label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="email@gntv.com"
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 font-bold mb-1">Phone</label>
                        <input
                          type="text"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="555-xxxx"
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-slate-400 font-bold mb-1">Department</label>
                        <select
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                        >
                          <option value="IT">IT</option>
                          <option value="Newsroom">Newsroom</option>
                          <option value="Production">Production</option>
                          <option value="Security">Security</option>
                          <option value="Editorial">Editorial</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-400 font-bold mb-1">System Role (RBAC)</label>
                        <select
                          value={role}
                          onChange={(e) => setRole(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                        >
                          <option value="EMPLOYEE">EMPLOYEE</option>
                          <option value="HR_MANAGER">HR_MANAGER</option>
                          <option value="SECURITY_OFFICER">SECURITY_OFFICER</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-slate-400 font-bold mb-1">Job Title</label>
                        <input
                          type="text"
                          value={jobTitle}
                          onChange={(e) => setJobTitle(e.target.value)}
                          placeholder="e.g. Editor / Operator"
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 font-bold mb-1">Employment Type</label>
                        <select
                          value={employmentType}
                          onChange={(e) => setEmploymentType(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                        >
                          <option value="Full-Time">Full-Time</option>
                          <option value="Part-Time">Part-Time</option>
                          <option value="Contract">Contract</option>
                          <option value="Intern">Intern</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-slate-400 font-bold mb-1">Assign Shift</label>
                        <select
                          value={shiftId}
                          onChange={(e) => setShiftId(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                        >
                          <option value="">No Shift Assigned</option>
                          {shifts.map((s: any) => (
                            <option key={s.id} value={s.id}>{s.name} ({s.start_time} - {s.end_time})</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-400 font-bold mb-1">Joining Date</label>
                        <input
                          type="date"
                          value={joiningDate}
                          onChange={(e) => setJoiningDate(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-slate-400 font-bold mb-1">Emergency Contact Info</label>
                      <textarea
                        value={emergencyContact}
                        onChange={(e) => setEmergencyContact(e.target.value)}
                        placeholder="Name, Phone, Relation"
                        rows={2}
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded p-2 text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-red-650 hover:bg-red-600 text-white rounded-lg py-2.5 font-bold shadow-md transition"
                    >
                      Complete Onboarding
                    </button>
                  </form>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </AuthGuard>
  );
}
