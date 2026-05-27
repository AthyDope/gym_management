import React, { useEffect, useRef, useState } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { Camera, AlertCircle, CheckCircle, Clock, User } from 'lucide-react';
import { scanAttendance } from '../../services/api';
import toast from 'react-hot-toast';

export default function QRScanner({ onScanSuccess }) {
  const scannerRef = useRef(null);
  const [scanState, setScanState] = useState('idle'); // idle, loading, success, error
  const [lastScanned, setLastScanned] = useState(null);
  const [scanLog, setScanLog] = useState([]); // recent scan history

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "reader",
      { fps: 10, qrbox: { width: 240, height: 240 } },
      false
    );

    const onScan = async (decodedText) => {
      if (scanState === 'loading') return;

      scanner.pause(true);
      setScanState('loading');

      try {
        const result = await scanAttendance(decodedText, 'QR');
        const entry = {
          id: Date.now(),
          memberId: decodedText,
          status: 'success',
          message: 'Access Granted',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setScanState('success');
        setLastScanned(entry);
        setScanLog(prev => [entry, ...prev].slice(0, 5));
        toast.success(`✅ Check-in: ${decodedText}`);
        if (onScanSuccess) onScanSuccess(result);
      } catch (err) {
        const entry = {
          id: Date.now(),
          memberId: decodedText,
          status: 'error',
          message: err.response?.data?.detail || 'Scan failed',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setScanState('error');
        setLastScanned(entry);
        setScanLog(prev => [entry, ...prev].slice(0, 5));
        toast.error(err.response?.data?.detail || 'Failed to scan QR code');
      }

      setTimeout(() => {
        setScanState('idle');
        if (scannerRef.current) scannerRef.current.resume();
      }, 2500);
    };

    scanner.render(onScan, () => {});
    scannerRef.current = scanner;

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
      }
    };
  }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 h-full">
      {/* Scanner */}
      <div className="lg:col-span-2 bg-card rounded-xl border border-border shadow-soft overflow-hidden flex flex-col">
        <div className="p-4 border-b border-border flex items-center gap-2">
          <Camera size={18} className="text-primary" />
          <h3 className="font-semibold text-textPrimary">QR Code Scanner</h3>
          <span className={`ml-auto flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
            scanState === 'idle' ? 'bg-green-50 text-green-600 border border-green-200' :
            scanState === 'loading' ? 'bg-blue-50 text-blue-600 border border-blue-200' :
            scanState === 'success' ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' :
            'bg-red-50 text-red-600 border border-red-200'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${
              scanState === 'idle' ? 'bg-green-500 animate-pulse' :
              scanState === 'loading' ? 'bg-blue-500 animate-spin' :
              scanState === 'success' ? 'bg-emerald-500' : 'bg-red-500'
            }`} />
            {scanState === 'idle' ? 'Live' : scanState === 'loading' ? 'Processing' : scanState === 'success' ? 'Granted' : 'Denied'}
          </span>
        </div>
        <div className="flex flex-col md:flex-row flex-1">
          {/* Camera area */}
          <div className="flex-1 p-5 flex items-center justify-center bg-background/40">
            <div className="w-full max-w-sm rounded-xl overflow-hidden border border-border shadow-sm bg-white">
              <div id="reader" className="w-full" />
            </div>
          </div>
          {/* Status panel */}
          <div className="w-full md:w-56 p-5 border-t md:border-t-0 md:border-l border-border flex flex-col justify-center items-center text-center">
            {scanState === 'idle' && (
              <div className="text-textSecondary flex flex-col items-center gap-3">
                <div className="w-16 h-16 rounded-2xl bg-background border border-border flex items-center justify-center">
                  <Camera size={32} className="opacity-40" />
                </div>
                <div>
                  <p className="font-medium text-textPrimary text-sm">Ready to Scan</p>
                  <p className="text-xs mt-1">Point camera at QR code</p>
                </div>
              </div>
            )}
            {scanState === 'loading' && (
              <div className="flex flex-col items-center gap-3">
                <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                <p className="font-medium text-textPrimary text-sm">Verifying...</p>
              </div>
            )}
            {scanState === 'success' && lastScanned && (
              <div className="flex flex-col items-center gap-2 text-emerald-600">
                <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center">
                  <CheckCircle size={36} />
                </div>
                <div>
                  <p className="font-bold text-base">Access Granted</p>
                  <p className="text-xs font-mono bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 mt-1">
                    {lastScanned.memberId}
                  </p>
                  <p className="text-xs text-textSecondary mt-2 flex items-center gap-1 justify-center">
                    <Clock size={10} /> {lastScanned.time}
                  </p>
                </div>
              </div>
            )}
            {scanState === 'error' && lastScanned && (
              <div className="flex flex-col items-center gap-2 text-red-600">
                <div className="w-16 h-16 bg-red-50 border border-red-200 rounded-2xl flex items-center justify-center">
                  <AlertCircle size={36} />
                </div>
                <div>
                  <p className="font-bold text-base">Denied</p>
                  <p className="text-xs text-center font-medium mt-1 text-red-700">{lastScanned.message}</p>
                  <p className="text-xs font-mono text-textSecondary bg-red-50 px-2 py-0.5 rounded border border-red-200 mt-2">
                    {lastScanned.memberId}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Scans Log */}
      <div className="bg-card rounded-xl border border-border shadow-soft flex flex-col">
        <div className="p-4 border-b border-border flex items-center gap-2">
          <Clock size={16} className="text-textSecondary" />
          <h3 className="font-semibold text-textPrimary text-sm">Recent Scans</h3>
        </div>
        <div className="flex-1 p-3 space-y-2 overflow-y-auto">
          {scanLog.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-textSecondary py-8 gap-2">
              <User size={28} className="opacity-30" />
              <p className="text-xs">No scans yet</p>
            </div>
          ) : (
            scanLog.map(entry => (
              <div
                key={entry.id}
                className={`flex items-center gap-3 p-3 rounded-lg border text-sm ${
                  entry.status === 'success'
                    ? 'border-emerald-200 bg-emerald-50'
                    : 'border-red-200 bg-red-50'
                }`}
              >
                <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                  entry.status === 'success' ? 'bg-emerald-100' : 'bg-red-100'
                }`}>
                  {entry.status === 'success'
                    ? <CheckCircle size={14} className="text-emerald-600" />
                    : <AlertCircle size={14} className="text-red-600" />
                  }
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-xs font-medium truncate">{entry.memberId}</p>
                  <p className={`text-xs truncate ${entry.status === 'success' ? 'text-emerald-600' : 'text-red-600'}`}>
                    {entry.message}
                  </p>
                </div>
                <span className="text-xs text-textSecondary flex-shrink-0">{entry.time}</span>
              </div>
            ))
          )}
        </div>
        {scanLog.length > 0 && (
          <div className="p-3 border-t border-border">
            <button
              onClick={() => setScanLog([])}
              className="w-full text-xs text-textSecondary hover:text-textPrimary py-1.5 rounded-lg hover:bg-background transition-colors"
            >
              Clear log
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
