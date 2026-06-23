'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import AuthGuard from '@/components/AuthGuard';
import { Tv, ArrowLeft, Scan, MapPin, Key, ShieldCheck, CheckCircle2, AlertTriangle, Video, RotateCcw } from 'lucide-react';

export default function QRScannerScreen() {
  const { user, token } = useAuth();
  const router = useRouter();

  // Video capture states
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  // jsQR state
  const [jsQRLoaded, setJsQRLoaded] = useState(false);
  const [scanTriggerCounter, setScanTriggerCounter] = useState(0);

  // Scan input states
  const [scannedToken, setScannedToken] = useState('');
  const [deviceFingerprint, setDeviceFingerprint] = useState('browser-default-fingerprint');

  // Location Simulation states
  const [simulateLocation, setSimulateLocation] = useState(true);
  const [customLat, setCustomLat] = useState('41.0082'); // GNTV HQ Latitude
  const [customLng, setCustomLng] = useState('28.9784'); // GNTV HQ Longitude

  // Feedback states
  const [loading, setLoading] = useState(false);
  const [scanResult, setScanResult] = useState<any>(null);
  const [scanError, setScanError] = useState('');

  const API_URL = typeof window !== 'undefined' && (!process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_URL.includes('localhost')) ? `http://${window.location.hostname}:5001/api` : (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api');
  const GNTV_LAT = 41.0082;
  const GNTV_LNG = 28.9784;

  // Generate simple device fingerprint on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const fp = `${navigator.userAgent.replace(/[^a-zA-Z0-9]/g, '')}-${window.screen.width}x${window.screen.height}`;
      setDeviceFingerprint(fp.slice(0, 32));
    }
  }, []);

  // Dynamically load jsQR library from CDN
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ((window as any).jsQR) {
      setJsQRLoaded(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
    script.async = true;
    script.onload = () => setJsQRLoaded(true);
    document.body.appendChild(script);
    return () => {
      try {
        document.body.removeChild(script);
      } catch (e) {
        // Ignored
      }
    };
  }, []);

  // Safe camera stream fetcher
  const startCamera = async (isCancelled: () => boolean) => {
    try {
      setCameraError('');
      setCameraActive(false);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Camera API is not supported by your browser or is blocked due to an insecure context (HTTP). Please access the site via HTTPS or localhost.');
        return;
      }

      // Stop any existing stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      setStream(null);

      // Add a small delay to let devices release and avoid rapid sequential locks
      await new Promise(resolve => setTimeout(resolve, 250));

      if (isCancelled()) return;

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' } // Prefer back camera on mobile
      });

      if (isCancelled()) {
        mediaStream.getTracks().forEach(track => track.stop());
        return;
      }

      streamRef.current = mediaStream;
      setStream(mediaStream);
      setCameraActive(true);
    } catch (err: any) {
      console.warn('Camera access denied or not found:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError('Camera access denied. Please grant camera permissions in your browser and reload.');
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setCameraError('Camera is already in use by another application or tab. Please close other apps and try again.');
      } else {
        setCameraError('Camera access blocked or unavailable. Paste the session token below to simulate scanning');
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    startCamera(() => cancelled);

    // Cleanup stream on unmount
    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Audio feedback beep using Web Audio API
  const playBeep = (success: boolean) => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      if (success) {
        osc.frequency.setValueAtTime(880, ctx.currentTime); // High pitch beep
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.12);
      } else {
        osc.frequency.setValueAtTime(180, ctx.currentTime); // Low buzz
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      }
    } catch (err) {
      console.warn('Audio context warning:', err);
    }
  };

  // Automated/Decoded QR scanner callback
  const triggerAutoScan = async (tokenData: string) => {
    if (loading || scanResult || scanError) return;
    
    // Play positive sound immediately for scan success
    playBeep(true);
    setLoading(true);
    setScannedToken(tokenData);

    let lat = parseFloat(customLat);
    let lng = parseFloat(customLng);

    if (!simulateLocation && navigator.geolocation) {
      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 });
        });
        lat = position.coords.latitude;
        lng = position.coords.longitude;
      } catch (err: any) {
        setScanError('Failed to capture device GPS location. Please toggle "Simulate Location" to test');
        setLoading(false);
        return;
      }
    }

    try {
      const res = await fetch(`${API_URL}/attendance/scan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          qr_session_id: tokenData,
          qr_token: tokenData,
          employee_id: user?.employeeId,
          gps_lat: lat,
          gps_lng: lng,
          device_id: deviceFingerprint
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Scan validation failed');
      }

      setScanResult(data);
    } catch (err: any) {
      setScanError(err.message || 'Verification connection failed');
      playBeep(false);
    } finally {
      setLoading(false);
    }
  };

  // Re-starts the frame capture scanner loop
  const restartScanLoop = () => {
    setScanResult(null);
    setScanError('');
    setScannedToken('');
    setScanTriggerCounter(prev => prev + 1);
    
    // Automatically try starting camera again if it failed
    if (!cameraActive) {
      let cancelled = false;
      startCamera(() => cancelled);
    }
  };

  // Frame processing loop using jsQR
  const scanIntervalRef = useRef<number | null>(null);
  useEffect(() => {
    if (cameraActive && stream && jsQRLoaded && !scanResult && !scanError) {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      
      const scanFrame = () => {
        if (!videoRef.current || videoRef.current.readyState !== videoRef.current.HAVE_ENOUGH_DATA) {
          scanIntervalRef.current = requestAnimationFrame(scanFrame);
          return;
        }

        const width = videoRef.current.videoWidth;
        const height = videoRef.current.videoHeight;
        canvas.width = width;
        canvas.height = height;

        if (context) {
          context.drawImage(videoRef.current, 0, 0, width, height);
          const imageData = context.getImageData(0, 0, width, height);
          const jsQR = (window as any).jsQR;
          
          if (jsQR) {
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'dontInvert',
            });

            if (code && code.data) {
              triggerAutoScan(code.data);
              return;
            }
          }
        }
        scanIntervalRef.current = requestAnimationFrame(scanFrame);
      };

      scanIntervalRef.current = requestAnimationFrame(scanFrame);
    }

    return () => {
      if (scanIntervalRef.current) {
        cancelAnimationFrame(scanIntervalRef.current);
      }
    };
  }, [cameraActive, stream, jsQRLoaded, scanResult, scanError, scanTriggerCounter]);

  // Form manually-pasted submission callback
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scannedToken) return;
    
    setLoading(true);
    setScanResult(null);
    setScanError('');

    let lat = parseFloat(customLat);
    let lng = parseFloat(customLng);

    if (!simulateLocation && navigator.geolocation) {
      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 });
        });
        lat = position.coords.latitude;
        lng = position.coords.longitude;
      } catch (err: any) {
        setScanError('Failed to capture device GPS location. Please toggle "Simulate Location" to test');
        setLoading(false);
        return;
      }
    }

    try {
      const res = await fetch(`${API_URL}/attendance/scan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          qr_session_id: scannedToken,
          qr_token: scannedToken,
          employee_id: user?.employeeId,
          gps_lat: lat,
          gps_lng: lng,
          device_id: deviceFingerprint
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Scan validation failed');
      }

      setScanResult(data);
      playBeep(true);
    } catch (err: any) {
      setScanError(err.message || 'Verification connection failed');
      playBeep(false);
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return <AuthGuard allowedRoles={['EMPLOYEE', 'SUPER_ADMIN']}>{null}</AuthGuard>;
  }

  return (
    <AuthGuard allowedRoles={['EMPLOYEE', 'SUPER_ADMIN']}>
      <div className="min-h-screen bg-slate-950 text-white flex flex-col font-sans">
        
        {/* Header bar */}
        <header className="px-4 py-4 border-b border-slate-900 bg-slate-950/60 flex items-center gap-4">
          <button 
            onClick={() => router.push(user.role === 'EMPLOYEE' ? '/employee/dashboard' : '/admin/dashboard')}
            className="p-1.5 rounded-lg hover:bg-slate-900 text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <Tv className="w-5 h-5 text-red-500" />
            <h1 className="text-base font-bold">Lobby Attendance Scanner</h1>
          </div>
        </header>

        {/* Scanner Body */}
        <main className="flex-1 p-6 max-w-md w-full mx-auto flex flex-col justify-center space-y-6">
          
          {/* Feedbacks banner */}
          {scanResult && (
            <div className="glass bg-emerald-950/40 border border-emerald-800 p-6 rounded-2xl text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
              <h3 className="text-lg font-bold text-white">Verification Successful</h3>
              <p className="text-sm text-slate-300">
                {scanResult.message}
              </p>
              {scanResult.attendance && (
                <div className="text-xs text-slate-400 space-y-1.5 bg-slate-950/80 p-3 rounded-lg mt-2 text-left">
                  <p><strong>Check-In Time:</strong> {new Date(scanResult.attendance.checkInTime).toLocaleTimeString()}</p>
                  <p><strong>Status:</strong> <span className="text-emerald-500 font-bold">{scanResult.attendance.status}</span></p>
                </div>
              )}
              {scanResult.attendance?.snapshotPath && (
                <div className="mt-4 border border-emerald-900/40 rounded-lg overflow-hidden bg-slate-950/80 p-2">
                  <p className="text-[10px] text-slate-500 uppercase font-semibold mb-1 text-left">Security Camera Proof</p>
                  <img 
                    src={`${API_URL.replace('/api', '')}${scanResult.attendance.snapshotPath}`} 
                    alt="CCTV Capture Proof" 
                    className="w-full h-auto rounded border border-slate-950 shadow"
                  />
                </div>
              )}
              <button
                onClick={restartScanLoop}
                className="mt-4 w-full bg-emerald-700 hover:bg-emerald-650 text-white rounded-lg py-2.5 font-bold text-xs transition flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                Scan Another Code
              </button>
            </div>
          )}

          {scanError && (
            <div className="glass bg-red-950/40 border border-red-800 p-6 rounded-2xl text-center space-y-3">
              <AlertTriangle className="w-12 h-12 text-red-500 mx-auto" />
              <h3 className="text-lg font-bold text-white">Verification Failed</h3>
              <p className="text-sm text-red-200">
                {scanError}
              </p>
              <button
                onClick={restartScanLoop}
                className="mt-4 w-full bg-red-800 hover:bg-red-750 text-white rounded-lg py-2.5 font-bold text-xs transition flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                Restart Camera Scanner
              </button>
            </div>
          )}

          {/* Camera View box with laser overlay */}
          {!scanResult && !scanError && (
            <div className="relative border-2 border-red-650/40 rounded-3xl overflow-hidden aspect-video bg-slate-900/60 shadow-2xl flex items-center justify-center">
              {cameraActive ? (
                <>
                  <video 
                    ref={(el) => {
                      // @ts-ignore
                      videoRef.current = el;
                      if (el && stream && el.srcObject !== stream) {
                        el.srcObject = stream;
                      }
                    }}
                    autoPlay
                    playsInline
                    muted
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  {/* Bouncing laser overlay */}
                  <div className="absolute inset-x-0 h-0.5 bg-red-500 top-1/2 shadow-[0_0_8px_#ef4444] animate-bounce z-10"></div>
                  <div className="absolute top-2 left-2 bg-slate-950/85 px-2 py-0.5 rounded text-[10px] flex items-center gap-1">
                    <Video className="w-3 h-3 text-red-500 animate-pulse" />
                    <span>Lobby Camera Active</span>
                  </div>
                  {jsQRLoaded && (
                    <div className="absolute bottom-2 inset-x-2 bg-slate-950/85 py-1 px-2 rounded text-[10px] text-center text-slate-350">
                      Align QR Code within the camera frame
                    </div>
                  )}
                </>
              ) : (
                <div className="p-6 text-center space-y-2">
                  <Scan className="w-10 h-10 text-red-500/50 mx-auto mb-2 animate-pulse" />
                  <p className="text-xs text-slate-400 font-medium">
                    {cameraError || 'Activating camera stream...'}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Manual inputs & coordinates */}
          {!scanResult && !scanError && (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5" />
                  Manual Session Token Entry
                </label>
                <input
                  type="text"
                  required
                  value={scannedToken}
                  onChange={(e) => setScannedToken(e.target.value)}
                  placeholder="Paste active code from terminal"
                  className="w-full bg-slate-900 border border-slate-850 rounded-lg p-3 text-sm text-white placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-red-500 font-mono"
                />
              </div>

              {/* GPS Geofence Configuration */}
              <div className="border border-slate-900 bg-slate-900/30 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-red-500" />
                    Simulate Coordinates
                  </label>
                  <input 
                    type="checkbox"
                    checked={simulateLocation}
                    onChange={(e) => setSimulateLocation(e.target.checked)}
                    className="w-4 h-4 rounded accent-red-500 bg-slate-950"
                  />
                </div>
                
                {simulateLocation && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">Latitude</label>
                      <input
                        type="number"
                        step="0.0001"
                        value={customLat}
                        onChange={(e) => setCustomLat(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-850 rounded p-1.5 text-[11px] font-mono text-slate-350"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">Longitude</label>
                      <input
                        type="number"
                        step="0.0001"
                        value={customLng}
                        onChange={(e) => setCustomLng(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-850 rounded p-1.5 text-[11px] font-mono text-slate-350"
                      />
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || !scannedToken}
                className="w-full bg-red-650 hover:bg-red-600 text-white rounded-lg py-2.5 font-bold text-sm shadow-lg shadow-red-950/20 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>
                    <ShieldCheck className="w-4.5 h-4.5" />
                    Verify and Submit Check-In
                  </>
                )}
              </button>
            </form>
          )}

        </main>
      </div>
    </AuthGuard>
  );
}
