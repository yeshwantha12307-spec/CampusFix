import React, { useState } from 'react';
import { QrCode, X, Check, MapPin, Sparkles, Building2, Camera } from 'lucide-react';
import { CAMPUS_QR_CODES } from '../data/mockData';

interface LocationQRScannerProps {
  isOpen: boolean;
  onClose: () => void;
  onLocationDetected: (location: {
    campus: string;
    building: string;
    floor: string;
    room: string;
    qrCode: string;
  }) => void;
}

export const LocationQRScanner: React.FC<LocationQRScannerProps> = ({
  isOpen,
  onClose,
  onLocationDetected,
}) => {
  const [selectedPlaque, setSelectedPlaque] = useState<string>('');
  const [customQrCode, setCustomQrCode] = useState<string>('');
  const [isScanning, setIsScanning] = useState<boolean>(true);

  if (!isOpen) return null;

  const handleSelectPlaque = (item: (typeof CAMPUS_QR_CODES)[0]) => {
    setSelectedPlaque(item.code);
    setTimeout(() => {
      onLocationDetected({
        campus: item.campus,
        building: item.building,
        floor: item.floor,
        room: item.room,
        qrCode: item.code,
      });
      onClose();
    }, 300);
  };

  const handleManualCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQrCode.trim()) return;

    // Parse CAMPUSFIX:CAMPUS:BUILDING:FLOOR:ROOM format
    const parts = customQrCode.split(':');
    if (parts.length >= 4) {
      onLocationDetected({
        campus: parts[1] || 'Main Campus',
        building: parts[2]?.replace(/-/g, ' ') || 'IT Block',
        floor: parts[3]?.replace('FL-', '') + ' Floor' || '1st Floor',
        room: parts[4]?.replace('RM-', 'Room ') || 'Room 101',
        qrCode: customQrCode,
      });
    } else {
      // Fallback
      onLocationDetected({
        campus: 'Main Campus',
        building: 'IT Block',
        floor: '2nd Floor',
        room: customQrCode,
        qrCode: customQrCode,
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 animate-in zoom-in-95">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Scan Classroom / Location QR Plaque
              </h3>
              <p className="text-xs text-slate-500">
                Instantly detects Block, Floor &amp; Room to prevent reporting errors
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Optical Scanner Simulation */}
        <div className="my-5 relative rounded-2xl overflow-hidden bg-slate-950 aspect-video flex flex-col items-center justify-center border border-slate-800 shadow-inner">
          {/* Target Reticle */}
          <div className="w-40 h-40 border-2 border-dashed border-blue-400/80 rounded-2xl relative flex items-center justify-center">
            {/* Animated Laser Scan Bar */}
            <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_12px_#38bdf8] animate-[bounce_2.5s_infinite]" />
            <QrCode className="w-20 h-20 text-white/30" />
          </div>

          <div className="absolute bottom-3 inset-x-0 text-center">
            <span className="px-3 py-1 rounded-full bg-slate-900/90 text-cyan-300 text-[11px] font-mono border border-cyan-500/30">
              Align classroom QR code within guide
            </span>
          </div>
        </div>

        {/* Preset Physical Plaques */}
        <div className="space-y-2 mb-4">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            Or select registered campus wall plaque:
          </label>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {CAMPUS_QR_CODES.map((item) => {
              const isSelected = selectedPlaque === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => handleSelectPlaque(item)}
                  className={`w-full text-left p-3 rounded-xl border text-xs transition-all flex items-center justify-between cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 border-blue-500 text-blue-900 shadow-xs'
                      : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                    <div>
                      <span className="font-bold block">{item.label}</span>
                      <span className="text-[11px] text-slate-500 font-mono">
                        {item.code}
                      </span>
                    </div>
                  </div>
                  {isSelected ? (
                    <Check className="w-4 h-4 text-blue-600" />
                  ) : (
                    <span className="text-[11px] font-semibold text-blue-600">Scan →</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Manual Code Input */}
        <form onSubmit={handleManualCodeSubmit} className="pt-3 border-t border-slate-100 flex gap-2">
          <input
            type="text"
            value={customQrCode}
            onChange={(e) => setCustomQrCode(e.target.value)}
            placeholder="e.g. CAMPUSFIX:MAIN:IT-BLOCK:FL-2:RM-204"
            className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            Apply Code
          </button>
        </form>
      </div>
    </div>
  );
};
