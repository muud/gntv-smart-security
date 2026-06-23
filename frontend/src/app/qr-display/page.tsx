'use client';

import React, { useState, useEffect } from 'react';
import { Tv, RefreshCw, Copy, Check, ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function QRDisplayScreen() {
  const router = useRouter();
  const [qrToken, setQrToken] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState(15);
  const [status, setStatus] = useState('Connecting to security stream...');
  const [connected, setConnected] = useState(false);
  const [notification, setNotification] = useState<{type: 'success' | 'error', title: string, name: string, detail: string} | null>(null);

  const getWsUrl = () => {
    if (process.env.NEXT_PUBLIC_WS_URL && !process.env.NEXT_PUBLIC_WS_URL.includes('localhost')) {
      return process.env.NEXT_PUBLIC_WS_URL;
    }
    if (typeof window !== 'undefined') {
      return `ws://${window.location.hostname}:5001`;
    }
    return 'ws://localhost:5001';
  };
  const WS_URL = getWsUrl();

  useEffect(() => {
    let ws: WebSocket;
    let timer: NodeJS.Timeout;

    function connect() {
      setStatus('Connecting to security stream...');
      ws = new WebSocket(WS_URL);

      ws.onopen = () => {
        setConnected(true);
        setStatus('Secure dynamic channel established');
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'QR_ROTATE') {
            setQrToken(data.token);
            setQrCodeUrl(data.qrCodeUrl);
            setCountdown(data.expiresIn || 15);
          } else if (data.type === 'LIVE_CHECKIN') {
            setNotification({
              type: 'success',
              title: 'Access Granted',
              name: data.employeeName,
              detail: `${data.department} • ${data.status}`
            });
            setTimeout(() => {
              setNotification(null);
            }, 4000);
          } else if (data.type === 'LIVE_FAILURE') {
            setNotification({
              type: 'error',
              title: 'Access Denied',
              name: data.employeeName,
              detail: data.reason
            });
            setTimeout(() => {
              setNotification(null);
            }, 4000);
          }
        } catch (err) {
          console.error('WS parse error:', err);
        }
      };

      ws.onclose = () => {
        setConnected(false);
        setStatus('Connection closed. Retrying...');
        setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    // Countdown interval
    timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) return 15;
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (ws) ws.close();
      clearInterval(timer);
    };
  }, [WS_URL]);

  const handleCopy = () => {
    if (!qrToken) return;
    navigator.clipboard.writeText(qrToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#070b13] text-white flex flex-col justify-between p-6 md:p-12 relative overflow-hidden font-sans">
      {/* Decorative Blur Spheres */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-red-600 rounded-full blur-[150px] opacity-15"></div>
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-blue-600 rounded-full blur-[150px] opacity-15"></div>

      {/* Header */}
      <header className="flex justify-between items-center z-10">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-red-650 rounded-xl flex items-center justify-center shadow-lg shadow-red-950/40">
            <Tv className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black tracking-tight uppercase">Global Network TV</h1>
            <p className="text-xxs text-slate-550 tracking-widest uppercase">Smart Roster Access Node</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${connected ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></span>
          <span className="text-xxs text-slate-400 font-mono tracking-wide uppercase">{status}</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center py-12 z-10 max-w-md w-full mx-auto">
        <div className="w-full bg-[#0b101d]/60 border border-slate-900 rounded-3xl p-8 backdrop-blur-xl text-center space-y-6 shadow-2xl relative">
          
          <div className="space-y-1">
            <h2 className="text-xl font-bold tracking-tight">Main Lobby Terminal</h2>
            <p className="text-xs text-slate-450">Scan this rotating code using your GNTV workspace device</p>
          </div>

          {/* QR Container */}
          <div className="relative aspect-square w-64 mx-auto bg-white rounded-2xl p-4 flex items-center justify-center shadow-xl border border-slate-800">
            {qrCodeUrl ? (
              <img src={qrCodeUrl} alt="GNTV Dynamic Check-In QR" className="w-full h-full object-contain" />
            ) : (
              <div className="text-slate-800 flex flex-col items-center justify-center space-y-2">
                <RefreshCw className="w-8 h-8 animate-spin text-red-550" />
                <span className="text-xxs font-semibold uppercase tracking-wider text-slate-500">Generating dynamic token...</span>
              </div>
            )}

            {/* Countdown overlay */}
            <div className="absolute -bottom-3 right-4 bg-red-650 text-white text-xs font-black font-mono px-3 py-1 rounded-full border border-[#070b13] shadow">
              {countdown}s
            </div>
          </div>

          {/* Copyable Token details */}
          {qrToken && (
            <div className="bg-[#05080e] border border-slate-850 rounded-xl p-3 flex items-center justify-between gap-3 text-left">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mb-0.5">Session Token</p>
                <p className="text-xs font-mono text-slate-300 truncate">{qrToken}</p>
              </div>
              <button 
                onClick={handleCopy}
                className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-350 hover:text-white rounded-lg transition shrink-0"
                title="Copy Token to Clipboard"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          )}

          {/* Direct link helper */}
          <button 
            onClick={() => router.push('/attendance/scan')}
            className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-850 hover:border-slate-800 text-white rounded-xl py-3 text-xs font-bold transition flex items-center justify-center gap-2 group"
          >
            Go to Camera Scanner
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        {/* Live Verification Notification Toast */}
        {notification && (
          <div className={`absolute top-24 left-1/2 -translate-x-1/2 border rounded-2xl p-4 backdrop-blur-xl flex items-center gap-4 animate-in fade-in slide-in-from-top-10 duration-500 z-50 ${
            notification.type === 'success' 
              ? 'bg-emerald-950/90 border-emerald-500 shadow-[0_0_40px_rgba(16,185,129,0.3)]' 
              : 'bg-red-950/90 border-red-500 shadow-[0_0_40px_rgba(239,68,68,0.3)]'
          }`}>
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
              notification.type === 'success' ? 'bg-emerald-500/20' : 'bg-red-500/20'
            }`}>
              {notification.type === 'success' ? (
                <Check className="w-6 h-6 text-emerald-400" />
              ) : (
                <Tv className="w-6 h-6 text-red-500" /> // Using Tv as a fallback icon since AlertTriangle isn't imported
              )}
            </div>
            <div>
              <h3 className={`font-bold text-lg uppercase tracking-wider ${
                notification.type === 'success' ? 'text-emerald-400' : 'text-red-500'
              }`}>
                {notification.title}
              </h3>
              <p className="text-white font-medium">{notification.name}</p>
              <p className="text-xs text-slate-300">{notification.detail}</p>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="text-center text-[10px] text-slate-550 uppercase tracking-widest z-10">
        © 2026 GNTV Broadcasting Group Security Division. Secure Access Protocol.
      </footer>
    </div>
  );
}
