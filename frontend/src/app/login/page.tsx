'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Tv, KeyRound, Mail, AlertTriangle } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
    } catch (err: any) {
      setError(err.message || 'Invalid email or password');
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-red-950 px-4">
      <div className="w-full max-w-md glass rounded-2xl p-8 shadow-2xl relative overflow-hidden border border-slate-800">
        
        {/* Decorative ambient lights */}
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-red-500 rounded-full blur-[80px] opacity-20"></div>
        <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-blue-500 rounded-full blur-[80px] opacity-20"></div>

        {/* Branding header */}
        <div className="flex flex-col items-center mb-8 relative z-10 text-center">
          <div className="w-12 h-12 bg-red-600 rounded-xl flex items-center justify-center shadow-lg shadow-red-900/50 mb-3 animate-pulse">
            <Tv className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">GNTV Smart QR Portal</h1>
          <p className="text-sm text-slate-400 mt-1">Workforce Access & Attendance System</p>
        </div>

        {error && (
          <div className="flex items-center gap-2 bg-red-950/50 border border-red-800/80 text-red-200 text-sm rounded-lg p-3.5 mb-6 relative z-10">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5 relative z-10">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Email Address
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                <Mail className="w-4 h-4" />
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@gntv.com"
                className="w-full bg-slate-950/60 border border-slate-800 rounded-lg py-2.5 pl-10 pr-4 text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                <KeyRound className="w-4 h-4" />
              </span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-950/60 border border-slate-800 rounded-lg py-2.5 pl-10 pr-4 text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500 transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white rounded-lg py-2.5 font-semibold text-sm shadow-lg shadow-red-950/50 focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              'Authenticate Session'
            )}
          </button>
        </form>

        <div className="mt-8 border-t border-slate-900 pt-6 text-center relative z-10">
          <p className="text-xs text-slate-500">
            Internal network access authorization required.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            © 2026 Global Network TV. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
