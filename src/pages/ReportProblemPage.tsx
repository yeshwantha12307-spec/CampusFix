import React, { useState, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Upload,
  Building2,
  MapPin,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  Image as ImageIcon,
  Zap,
  Info,
  Layers,
  HelpCircle,
  Camera,
  Trash2,
  RotateCcw,
  QrCode,
  Compass,
  AlertTriangle,
  Users,
  Check,
  Plus,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../context/AppContext';
import { CAMPUS_BUILDINGS } from '../data/mockData';
import { analyzeComplaint } from '../services/aiAnalyzer';
import { AIProcessAnimation } from '../components/complaints/AIProcessAnimation';
import { AIAnalysisCard } from '../components/complaints/AIAnalysisCard';
import { CameraCapture } from '../components/CameraCapture';
import { LocationQRScanner } from '../components/LocationQRScanner';
import { compressImageFile } from '../utils/formatters';
import { AIAnalysisResult, Category, Complaint, ComplaintImage } from '../types';
import { detectDuplicateComplaint } from '../services/ai/duplicateDetector';

interface ReportProblemPageProps {
  onNavigate: (view: string, complaintId?: string) => void;
}

interface AttachedPhoto {
  id: string;
  url: string;
  label: string;
  isLiveCapture?: boolean;
}

const DEMO_PRESETS = [
  {
    title: 'Wi-Fi is not working in IT Block 2nd floor',
    description: 'Wi-Fi is not working in IT Block 2nd floor. Students are unable to access online learning materials and online lab submissions.',
    campus: 'Main Campus',
    building: 'IT Block',
    floor: '2nd Floor',
    room: 'Room 204 Corridor',
    tag: 'Official Demo Scenario',
  },
  {
    title: 'Water leakage near Electrical Lab with puddle',
    description: 'Major water leakage from ceiling pipe directly above the main 415V distribution board in Electrical Engineering Lab. Extreme hazard of short circuit and fire.',
    campus: 'Main Campus',
    building: 'ECE Block',
    floor: '1st Floor',
    room: 'Power Systems Lab B-12',
    tag: 'Critical Hazard',
  },
  {
    title: 'Hostel shower taps not dispensing warm water',
    description: 'Central geyser heating coil has broken on 4th floor Boys Hostel. Over 40 residents have had no hot water for two days during cold weather.',
    campus: 'Main Campus',
    building: 'Boys Hostel Block A',
    floor: '4th Floor',
    room: 'North Wing Bathroom',
    tag: 'Residential Issue',
  },
];

export const ReportProblemPage: React.FC<ReportProblemPageProps> = ({ onNavigate }) => {
  const { submitComplaint, complaints, currentUser, mergeToExistingComplaint } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [campus, setCampus] = useState('Main Campus');
  const [building, setBuilding] = useState('IT Block');
  const [floor, setFloor] = useState('2nd Floor');
  const [room, setRoom] = useState('Room 204');
  const [scannedQrCode, setScannedQrCode] = useState<string | undefined>(undefined);

  // Photos: Support multiple evidence photos
  const [photos, setPhotos] = useState<AttachedPhoto[]>([]);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [categoryChoice, setCategoryChoice] = useState<'auto' | Category>('auto');
  const [dismissDuplicateNotice, setDismissDuplicateNotice] = useState(false);

  // Multi-step submission states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [pendingAnalysis, setPendingAnalysis] = useState<AIAnalysisResult | null>(null);
  const [submittedComplaint, setSubmittedComplaint] = useState<Complaint | null>(null);

  // Real-time Duplicate Detection
  const duplicateMatch = useMemo(() => {
    if (!title.trim() && !description.trim()) return null;
    const res = detectDuplicateComplaint(
      {
        title,
        description,
        category: categoryChoice === 'auto' ? 'Network' : categoryChoice,
        location: { campus, building, floor, room },
      },
      complaints
    );
    return res.hasDuplicate ? res : null;
  }, [title, description, building, floor, room, categoryChoice, complaints]);

  const applyPreset = (preset: (typeof DEMO_PRESETS)[0]) => {
    setTitle(preset.title);
    setDescription(preset.description);
    setCampus(preset.campus);
    setBuilding(preset.building);
    setFloor(preset.floor);
    setRoom(preset.room);
    setDismissDuplicateNotice(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      const compressedDataUrl = await compressImageFile(file, 1024, 0.85);
      const newPhoto: AttachedPhoto = {
        id: `photo-${Date.now()}`,
        url: compressedDataUrl,
        label: photos.length === 0 ? 'Problem Overview' : `Evidence Photo #${photos.length + 1}`,
        isLiveCapture: false,
      };
      setPhotos((prev) => [...prev.slice(0, 3), newPhoto]);
    } catch (err) {
      console.error('Failed to compress uploaded photo:', err);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAddCameraPhoto = (dataUrl: string) => {
    const newPhoto: AttachedPhoto = {
      id: `photo-cam-${Date.now()}`,
      url: dataUrl,
      label: photos.length === 0 ? 'Live Camera Capture' : `Camera Detail #${photos.length + 1}`,
      isLiveCapture: true,
    };
    setPhotos((prev) => [...prev.slice(0, 3), newPhoto]);
    setIsCameraOpen(false);
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  // GPS auto-detection
  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    setIsDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsDetectingGps(false);
        // Map closest block
        setCampus('Main Campus');
        setBuilding('IT Block');
        setFloor('2nd Floor');
        setRoom('Near GPS Node (Lat: ' + pos.coords.latitude.toFixed(4) + ')');
      },
      (err) => {
        setIsDetectingGps(false);
        console.warn('GPS location request failed:', err);
        // Fallback default
        setCampus('Main Campus');
        setBuilding('Main Block');
      }
    );
  };

  const handleStartAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;

    // Start animated AI scanner
    setIsAnalyzing(true);
    setSubmittedComplaint(null);

    const primaryImageUrl = photos[0]?.url;

    // Call AI analyzer combining text, location, and captured image
    const analysis = await analyzeComplaint(
      title,
      description,
      { campus, building, floor, room },
      primaryImageUrl
    );
    setPendingAnalysis(analysis);
  };

  // Called when AI scanning animation completes
  const handleAIAnimationFinished = () => {
    setIsAnalyzing(false);

    if (pendingAnalysis) {
      const formattedImages: ComplaintImage[] = photos.map((p, idx) => ({
        id: p.id,
        url: p.url,
        label: p.label,
        capturedAt: new Date().toISOString(),
        isLiveCapture: p.isLiveCapture,
      }));

      // Actually submit the complaint to store
      const newTicket = submitComplaint({
        title,
        description,
        location: {
          campus,
          building,
          floor,
          room,
          qrCodeScanned: scannedQrCode,
        },
        category: categoryChoice === 'auto' ? pendingAnalysis.category : categoryChoice,
        subCategory: pendingAnalysis.subCategory,
        department: pendingAnalysis.department,
        priority: pendingAnalysis.priority,
        severity: pendingAnalysis.severity,
        confidence: pendingAnalysis.confidence,
        aiSummary: pendingAnalysis.summary,
        aiRecommendation: pendingAnalysis.recommendation,
        sentiment: pendingAnalysis.sentiment,
        imageUrl: photos[0]?.url,
        images: formattedImages,
      });

      setSubmittedComplaint(newTicket);

      // Trigger celebratory confetti
      try {
        confetti({
          particleCount: 70,
          spread: 80,
          origin: { y: 0.6 },
        });
      } catch (err) {
        // Safe fallback
      }
    }
  };

  const handleResetForm = () => {
    setTitle('');
    setDescription('');
    setPhotos([]);
    setIsCameraOpen(false);
    setSubmittedComplaint(null);
    setPendingAnalysis(null);
    setScannedQrCode(undefined);
    setDismissDuplicateNotice(false);
  };

  const handleMergeToDuplicate = () => {
    if (!duplicateMatch?.matchedComplaint) return;
    const matched = duplicateMatch.matchedComplaint;
    mergeToExistingComplaint(
      matched.id,
      currentUser?.id || 'std-sub',
      currentUser?.name || 'Fellow Student'
    );
    onNavigate('complaint-detail', matched.id);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 mb-2">
          <Sparkles className="w-4 h-4" />
          <span>Intelligent Ticket Intake Portal</span>
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          Report a Campus Problem
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-2xl">
          Report infrastructure defects, hazardous conditions, or equipment faults. The CampusFix AI engine performs real-time visual inspection, duplicate clustering, priority assignment, and automated department dispatch.
        </p>
      </div>

      {/* Preset Demo Scenarios */}
      {!isAnalyzing && !submittedComplaint && (
        <div className="mb-8 p-4 rounded-2xl bg-gradient-to-r from-blue-50/70 via-indigo-50/50 to-white border border-blue-100 shadow-2xs">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-blue-600" />
              Quick Demo Presets:
            </span>
            <span className="text-[11px] text-slate-400">Click to autofill sample operational scenario</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {DEMO_PRESETS.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => applyPreset(p)}
                className="text-left p-3 rounded-xl bg-white border border-slate-200 hover:border-blue-300 hover:shadow-xs transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between text-[10px] font-bold uppercase text-blue-600 mb-1">
                  <span>{p.tag}</span>
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity">Insert →</span>
                </div>
                <h5 className="text-xs font-semibold text-slate-800 line-clamp-1 group-hover:text-blue-600">
                  {p.title}
                </h5>
                <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                  {p.building} • {p.room}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Real-time Duplicate Complaint Warning Banner */}
      {!isAnalyzing && !submittedComplaint && duplicateMatch && !dismissDuplicateNotice && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 p-5 rounded-2xl bg-amber-50 border border-amber-300 shadow-sm space-y-3"
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-200 text-amber-900">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-amber-950">
                  Possible Existing Issue Found (#{duplicateMatch.matchedComplaint?.id})
                </h4>
                <p className="text-xs text-amber-800">
                  {duplicateMatch.reason}
                </p>
              </div>
            </div>
            <button
              onClick={() => setDismissDuplicateNotice(true)}
              className="text-amber-700 hover:text-amber-900 text-xs font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>

          <div className="p-3 bg-white/80 rounded-xl border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-bold text-slate-800 block">
                {duplicateMatch.matchedComplaint?.title}
              </span>
              <span className="text-[11px] text-slate-500">
                Location: {duplicateMatch.matchedComplaint?.location.building} (
                {duplicateMatch.matchedComplaint?.location.room}) • Status: {duplicateMatch.matchedComplaint?.status}
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                <Users className="w-3.5 h-3.5 text-blue-600" />
                <span className="text-[11px] font-bold text-blue-700">
                  Affected Students: {duplicateMatch.affectedStudentsCount}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleMergeToDuplicate}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Add Me to Existing Issue</span>
              </button>

              <button
                type="button"
                onClick={() => setDismissDuplicateNotice(true)}
                className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Create New Complaint
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* AI Processing Animation Overlay */}
      <AnimatePresence>
        {isAnalyzing && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
          >
            <AIProcessAnimation
              onComplete={handleAIAnimationFinished}
              hasImage={photos.length > 0}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Post-Submission Success Screen */}
      {submittedComplaint && pendingAnalysis && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Top Success Banner */}
          <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-emerald-600/20">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 font-mono">
                  Ticket Generated #{submittedComplaint.id}
                </span>
                <h3 className="text-lg font-bold text-emerald-950 mt-0.5">
                  Complaint Successfully Analyzed &amp; Dispatched!
                </h3>
                <p className="text-xs text-emerald-800">
                  Auto-routed to {submittedComplaint.department}. Duty staff have been notified.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-stretch sm:self-auto">
              <button
                onClick={() => onNavigate('complaint-detail', submittedComplaint.id)}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Track Progress</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={handleResetForm}
                className="px-3 py-2.5 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold hover:bg-emerald-100/50 transition-colors cursor-pointer"
              >
                Report Another
              </button>
            </div>
          </div>

          {/* AI Analysis Result Card */}
          <AIAnalysisCard analysis={pendingAnalysis} ticketId={submittedComplaint.id} />

          {/* Submitted Information Snapshot */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
            <h4 className="text-sm font-bold text-slate-900 mb-3">Submitted Evidence Details</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">Problem Title</span>
                <span className="font-semibold text-slate-800">{submittedComplaint.title}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Campus Location</span>
                <span className="font-semibold text-slate-800">
                  {submittedComplaint.location.campus} • {submittedComplaint.location.building} • {submittedComplaint.location.floor} ({submittedComplaint.location.room})
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-400 block mb-0.5">Problem Description</span>
                <p className="text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  {submittedComplaint.description}
                </p>
              </div>

              {/* Photos Gallery */}
              {submittedComplaint.images && submittedComplaint.images.length > 0 && (
                <div className="sm:col-span-2">
                  <span className="text-slate-400 block mb-2">Attached Visual Evidence ({submittedComplaint.images.length} photos)</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {submittedComplaint.images.map((img) => (
                      <div key={img.id} className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-950 aspect-video">
                        <img src={img.url} alt={img.label} className="w-full h-full object-cover" />
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-slate-900/80 text-white text-[9px] rounded font-medium">
                          {img.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
              <button
                onClick={() => onNavigate('dashboard')}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                ← Return to Dashboard
              </button>

              <button
                onClick={() => onNavigate('complaint-detail', submittedComplaint.id)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <span>View Full Ticket Details &amp; Timeline</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Main Complaint Input Form */}
      {!isAnalyzing && !submittedComplaint && (
        <form onSubmit={handleStartAnalysis} className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-5">
            {/* Title */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Problem Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Wi-Fi unavailable in IT Block 2nd floor classrooms"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-3 focus:ring-blue-100 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 font-medium"
              />
            </div>

            {/* Description */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Detailed Problem Description <span className="text-red-500">*</span>
                </label>
                <span className="text-[11px] text-blue-600 font-medium">
                  AI reads this to assess severity
                </span>
              </div>
              <textarea
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what is broken, hazards observed, how long it has been occurring, and its impact on academic or residential activities..."
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-3 focus:ring-blue-100 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 leading-relaxed"
              />
            </div>

            {/* Structured Campus Location */}
            <div className="pt-2">
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Structured Campus Location <span className="text-red-500">*</span>
                </label>

                {/* Location Automation Tools */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsQrScannerOpen(true)}
                    className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Scan Room QR</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDetectGPS}
                    disabled={isDetectingGps}
                    className="px-2.5 py-1 rounded-lg bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Compass className={`w-3.5 h-3.5 ${isDetectingGps ? 'animate-spin' : ''}`} />
                    <span>{isDetectingGps ? 'Locating...' : 'GPS Auto'}</span>
                  </button>
                </div>
              </div>

              {scannedQrCode && (
                <div className="mb-2 p-2 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-mono flex items-center justify-between">
                  <span>✓ Location scanned from QR: {scannedQrCode}</span>
                  <button
                    type="button"
                    onClick={() => setScannedQrCode(undefined)}
                    className="text-emerald-700 hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {/* Campus */}
                <div>
                  <span className="text-[11px] font-medium text-slate-500 block mb-1">Campus</span>
                  <select
                    value={campus}
                    onChange={(e) => setCampus(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:border-blue-500 outline-none"
                  >
                    <option value="Main Campus">Main Campus</option>
                    <option value="North Campus">North Campus</option>
                    <option value="South Campus">South Campus</option>
                  </select>
                </div>

                {/* Building */}
                <div>
                  <span className="text-[11px] font-medium text-slate-500 block mb-1">Block / Building</span>
                  <select
                    value={building}
                    onChange={(e) => setBuilding(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:border-blue-500 outline-none"
                  >
                    {CAMPUS_BUILDINGS.map((bld) => (
                      <option key={bld} value={bld}>
                        {bld}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Floor */}
                <div>
                  <span className="text-[11px] font-medium text-slate-500 block mb-1">Floor Level</span>
                  <select
                    value={floor}
                    onChange={(e) => setFloor(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:border-blue-500 outline-none"
                  >
                    <option value="Basement">Basement</option>
                    <option value="Ground Floor">Ground Floor</option>
                    <option value="1st Floor">1st Floor</option>
                    <option value="2nd Floor">2nd Floor</option>
                    <option value="3rd Floor">3rd Floor</option>
                    <option value="4th Floor">4th Floor</option>
                    <option value="Rooftop / Exterior">Rooftop / Exterior</option>
                  </select>
                </div>

                {/* Room / Area */}
                <div>
                  <span className="text-[11px] font-medium text-slate-500 block mb-1">Room or Specific Area</span>
                  <input
                    type="text"
                    required
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="e.g. Room 204 or Washroom"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Multiple Visual Evidence Photos Section */}
            <div className="pt-2">
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Multiple Evidence Photos <span className="text-slate-400 font-normal">({photos.length}/4 attached)</span>
                </label>
                <span className="text-[11px] text-blue-600 font-semibold flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5" /> High AI Confidence Boost
                </span>
              </div>

              {/* Hidden File Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />

              {/* Photo Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {photos.map((photo, index) => (
                  <div
                    key={photo.id}
                    className="relative group rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 aspect-video shadow-xs"
                  >
                    <img
                      src={photo.url}
                      alt={photo.label}
                      className="w-full h-full object-cover group-hover:scale-103 transition-transform"
                    />
                    <div className="absolute inset-0 bg-slate-950/30 flex items-start justify-between p-1.5 opacity-90 group-hover:opacity-100 transition-opacity">
                      <span className="px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[9px] font-mono">
                        #{index + 1} {photo.isLiveCapture ? '📷 Live' : '📁 Upload'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(photo.id)}
                        className="p-1 rounded-md bg-red-600/90 hover:bg-red-600 text-white cursor-pointer"
                        title="Remove photo"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent p-1.5">
                      <input
                        type="text"
                        value={photo.label}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPhotos((prev) =>
                            prev.map((p) => (p.id === photo.id ? { ...p, label: val } : p))
                          );
                        }}
                        className="w-full text-[10px] text-white bg-transparent border-none outline-none truncate font-medium placeholder:text-slate-400"
                        placeholder="Add photo caption..."
                      />
                    </div>
                  </div>
                ))}

                {/* Add Photo Button Tile */}
                {photos.length < 4 && (
                  <div className="border-2 border-dashed border-slate-300 rounded-2xl p-3 flex flex-col items-center justify-center gap-2 aspect-video bg-slate-50/50 hover:bg-slate-50 transition-colors">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Add Evidence
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsCameraOpen(true)}
                        className="p-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                        title="Capture with device camera"
                      >
                        <Camera className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploading}
                        className="p-2 rounded-xl bg-white border border-slate-300 hover:border-slate-400 text-slate-700 text-xs font-bold shadow-2xs cursor-pointer"
                        title="Upload photo from files"
                      >
                        <Upload className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Real-time Camera Modal */}
            {isCameraOpen && (
              <CameraCapture
                onCapture={handleAddCameraPhoto}
                onClose={() => setIsCameraOpen(false)}
              />
            )}

            {/* QR Code Location Scanner Modal */}
            <LocationQRScanner
              isOpen={isQrScannerOpen}
              onClose={() => setIsQrScannerOpen(false)}
              onLocationDetected={(loc) => {
                setCampus(loc.campus);
                setBuilding(loc.building);
                setFloor(loc.floor);
                setRoom(loc.room);
                setScannedQrCode(loc.qrCode);
              }}
            />

            {/* Action Bar */}
            <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Info className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Deterministic AI pipeline evaluates keywords &amp; generates SLA instantly</span>
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-500/25 hover:shadow-lg hover:shadow-blue-500/35 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Analyze &amp; Submit</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};
