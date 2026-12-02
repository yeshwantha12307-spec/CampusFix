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
  Shield,
  Clock,
  Radio,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { MAM_CAMPUS_BUILDINGS } from '../data/mockData';
import { analyzeComplaint } from '../services/aiAnalyzer';
import { AIProcessAnimation } from '../components/complaints/AIProcessAnimation';
import { AIAnalysisCard } from '../components/complaints/AIAnalysisCard';
import { CrossDepartmentCard } from '../components/complaints/CrossDepartmentBadge';
import { ACADEMIC_DEPARTMENTS } from '../services/routing/departmentResolver';
import { CameraCapture } from '../components/CameraCapture';
import { LocationQRScanner } from '../components/LocationQRScanner';
import { compressImageFile } from '../utils/formatters';
import { AIAnalysisResult, Category, Complaint, ComplaintImage, StudentYear } from '../types';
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

export const ReportProblemPage: React.FC<ReportProblemPageProps> = ({ onNavigate }) => {
  const {
    submitComplaint,
    complaints,
    currentUser,
    routingRules,
    mergeToExistingComplaint,
    currentTenant,
    campusLocations,
    supabaseRefs,
    switchRole,
  } = useApp();
  const { isSupabaseMode } = useAuth();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Form Fields (Section 8: Problem Title, Description, Location, Photo)
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [reportedDept, setReportedDept] = useState<string>('Information Technology (IT)');
  const [reporterYear, setReporterYear] = useState<StudentYear | string>(
    currentUser?.year || '2nd Year'
  );
  const [building, setBuilding] = useState('Information Technology Block');
  const [floor, setFloor] = useState('2nd Floor');
  const [room, setRoom] = useState('IT Lab 3 (Room 204)');
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('');
  const [selectedFloorId, setSelectedFloorId] = useState<string>('');
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [scannedQrCode, setScannedQrCode] = useState<string | undefined>(undefined);

  // Photos: Real-time Camera capture + File Upload
  const [photos, setPhotos] = useState<AttachedPhoto[]>([]);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [categoryChoice, setCategoryChoice] = useState<'auto' | Category>('auto');
  const [dismissDuplicateNotice, setDismissDuplicateNotice] = useState(false);

  // Multi-step submission states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingAnalysis, setPendingAnalysis] = useState<AIAnalysisResult | null>(null);
  const [submittedComplaint, setSubmittedComplaint] = useState<Complaint | null>(null);

  const dbBuildings = useMemo(() => {
    if (!isSupabaseMode || !supabaseRefs) return [];
    return currentTenant.id
      ? supabaseRefs.buildings.filter((b) => b.college_id === currentTenant.id)
      : supabaseRefs.buildings;
  }, [isSupabaseMode, supabaseRefs, currentTenant.id]);

  const dbFloors = useMemo(() => {
    if (!isSupabaseMode || !supabaseRefs || !selectedBuildingId) return [];
    return supabaseRefs.floors.filter((f) => f.building_id === selectedBuildingId);
  }, [isSupabaseMode, supabaseRefs, selectedBuildingId]);

  const dbLocations = useMemo(() => {
    if (!isSupabaseMode || !supabaseRefs || !selectedFloorId) return [];
    return supabaseRefs.locations.filter((l) => l.floor_id === selectedFloorId);
  }, [isSupabaseMode, supabaseRefs, selectedFloorId]);

  React.useEffect(() => {
    if (!isSupabaseMode || !supabaseRefs) return;
    if (dbBuildings.length > 0 && !dbBuildings.some((b) => b.id === selectedBuildingId)) {
      const b = dbBuildings[0];
      setSelectedBuildingId(b.id);
      setBuilding(b.name);
    }
  }, [isSupabaseMode, supabaseRefs, dbBuildings, selectedBuildingId]);

  React.useEffect(() => {
    if (!isSupabaseMode || !supabaseRefs) return;
    if (dbFloors.length > 0 && !dbFloors.some((f) => f.id === selectedFloorId)) {
      const f = dbFloors[0];
      setSelectedFloorId(f.id);
      setFloor(f.name || `Floor ${f.floor_number}`);
    } else if (dbFloors.length === 0) {
      setSelectedFloorId('');
    }
  }, [isSupabaseMode, supabaseRefs, dbFloors, selectedFloorId]);

  React.useEffect(() => {
    if (!isSupabaseMode || !supabaseRefs) return;
    if (dbLocations.length > 0 && !dbLocations.some((l) => l.id === selectedLocationId)) {
      const l = dbLocations[0];
      setSelectedLocationId(l.id);
      setRoom(l.room_number ? `${l.name} (${l.room_number})` : l.name);
    } else if (dbLocations.length === 0) {
      setSelectedLocationId('');
    }
  }, [isSupabaseMode, supabaseRefs, dbLocations, selectedLocationId]);

  React.useEffect(() => {
    if (!isSupabaseMode || !supabaseRefs) return;
    if (supabaseRefs.categories.length > 0 && !selectedCategoryId) {
      setSelectedCategoryId(supabaseRefs.categories[0].id);
    }
  }, [isSupabaseMode, supabaseRefs, selectedCategoryId]);

  // MAMCET IT Department Responsibility Test Case Presets
  const demoPresets = [
    {
      title: 'IT Block 2nd floor Wi-Fi is not working',
      description: 'Network issue in the IT Department: Wi-Fi connection is down.',
      building: 'Information Technology Block',
      floor: '2nd Floor',
      room: 'IT Laboratory',
      originDept: 'Information Technology (IT)',
      tag: 'Network issue → Analraj Sir',
      highlight: 'Analraj Sir',
      year: '2nd Year' as StudentYear,
    },
    {
      title: '2nd Year student coordination matter',
      description: '2nd Year Class Coordinator coordination required for student issue.',
      building: 'Information Technology Block',
      floor: '1st Floor',
      room: 'IT Classroom',
      originDept: 'Information Technology (IT)',
      tag: '2nd Year Class Coordinator → Lillypet Mam',
      highlight: 'Lillypet Mam',
      year: '2nd Year' as StudentYear,
    },
    {
      title: '3rd Year student coordination issue',
      description: '3rd Year Class Coordinator coordination required for timetable issue.',
      building: 'Information Technology Block',
      floor: '2nd Floor',
      room: 'IT Classroom',
      originDept: 'Information Technology (IT)',
      tag: '3rd Year Class Coordinator → Revathy Mam',
      highlight: 'Revathy Mam',
      year: '3rd Year' as StudentYear,
    },
    {
      title: 'Final Year student coordination matter',
      description: 'Final Year Class Coordinator coordination required for project scheduling.',
      building: 'Information Technology Block',
      floor: '2nd Floor',
      room: 'IT Classroom',
      originDept: 'Information Technology (IT)',
      tag: 'Final Year Class Coordinator → Priyanka Mam',
      highlight: 'Priyanka Mam',
      year: 'Final Year' as StudentYear,
    },
    {
      title: 'Placement coordination request',
      description: 'Placement coordination required for campus recruitment test.',
      building: 'Information Technology Block',
      floor: '1st Floor',
      room: 'IT Classroom',
      originDept: 'Information Technology (IT)',
      tag: 'Placement coordination → Priyanka Mam',
      highlight: 'Priyanka Mam',
      year: 'Final Year' as StudentYear,
    },
    {
      title: 'Coordination of participation in activities/events outside the college',
      description: 'Coordination of participation in activities/events outside the college for inter-college event.',
      building: 'Information Technology Block',
      floor: '1st Floor',
      room: 'IT Classroom',
      originDept: 'Information Technology (IT)',
      tag: 'Outside-college activity coordination → Priyanka Mam',
      highlight: 'Priyanka Mam',
      year: '3rd Year' as StudentYear,
    },
    {
      title: 'IT Department general administration oversight',
      description: 'IT Department HOD oversight and general administration issue.',
      building: 'Information Technology Block',
      floor: '2nd Floor',
      room: 'IT Department',
      originDept: 'Information Technology (IT)',
      tag: 'IT Department HOD → Mathumitha Mam',
      highlight: 'Mathumitha Mam (IT Department HOD)',
      year: '3rd Year' as StudentYear,
    },
  ];

  // Real-time Duplicate Detection (Scoped to current tenant)
  const duplicateMatch = useMemo(() => {
    if (!title.trim() && !description.trim()) return null;
    if (dismissDuplicateNotice) return null;

    const res = detectDuplicateComplaint(
      {
        title,
        description,
        category: categoryChoice === 'auto' ? 'Network' : categoryChoice,
        location: { building, floor, room },
      },
      complaints
    );
    return res.hasDuplicate ? res : null;
  }, [title, description, building, floor, room, categoryChoice, complaints, dismissDuplicateNotice]);

  const applyPreset = (preset: (typeof demoPresets)[0]) => {
    setTitle(preset.title);
    setDescription(preset.description);
    setBuilding(preset.building);
    setFloor(preset.floor);
    setRoom(preset.room);
    setReportedDept(preset.originDept);
    setReporterYear(preset.year);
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
        label: photos.length === 0 ? 'Problem Evidence' : `Photo #${photos.length + 1}`,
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

  // Live Camera Photo Attachment (Section 7)
  const handleAddCameraPhoto = (dataUrl: string) => {
    const newPhoto: AttachedPhoto = {
      id: `photo-cam-${Date.now()}`,
      url: dataUrl,
      label: photos.length === 0 ? 'Live Camera Evidence' : `Live Camera Detail #${photos.length + 1}`,
      isLiveCapture: true,
    };
    setPhotos((prev) => [...prev.slice(0, 3), newPhoto]);
    setIsCameraOpen(false);
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  // QR Code Location Detection (Section 9)
  const handleLocationDetectedFromQR = (loc: {
    campus: string;
    building: string;
    floor: string;
    room: string;
    qrCode: string;
  }) => {
    setBuilding(loc.building);
    setFloor(loc.floor);
    setRoom(loc.room);
    setScannedQrCode(loc.qrCode);
    setDismissDuplicateNotice(false);
  };

  // Start AI Analysis (Section 10)
  const handleStartAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setSubmitError('Please provide both a problem title and a detailed description before submitting.');
      return;
    }

    setSubmitError(null);
    setIsAnalyzing(true);
    setSubmittedComplaint(null);

    try {
      const primaryImageUrl = photos[0]?.url;
      const originDept = reportedDept || currentUser?.department || 'Information Technology (IT)';

      // AI Engine analyzes text + location + photo + reporter department + routing rules
      const analysis = await analyzeComplaint(
        title.trim(),
        description.trim(),
        { campus: `${currentTenant.shortName} Campus`, building, floor, room },
        primaryImageUrl,
        originDept,
        routingRules,
        reporterYear
      );
      setPendingAnalysis(analysis);
    } catch (err) {
      setIsAnalyzing(false);
      setSubmitError(err instanceof Error ? err.message : 'Unable to analyze complaint details.');
    }
  };

  // When AI Analysis Animation Finishes -> Registers Real Ticket
  const handleAIAnimationFinished = async () => {
    setIsAnalyzing(false);
    if (!pendingAnalysis) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const formattedImages: ComplaintImage[] = photos.map((p) => ({
        id: p.id,
        url: p.url,
        label: p.label,
        capturedAt: new Date().toISOString(),
        isLiveCapture: p.isLiveCapture,
      }));

      const originDept = 'IT';
      const resolvedCategory = categoryChoice === 'auto' ? pendingAnalysis.category : categoryChoice;
      const matchedDbCatId =
        isSupabaseMode && supabaseRefs
          ? selectedCategoryId ||
            supabaseRefs.categories.find((c) =>
              c.name.toLowerCase().includes(resolvedCategory.toLowerCase())
            )?.id ||
            supabaseRefs.categories[0]?.id
          : undefined;

      const newTicket = await submitComplaint({
        title,
        description,
        location: {
          campus: `${currentTenant.shortName} Campus`,
          building,
          floor,
          room,
          qrCodeScanned: scannedQrCode,
        },
        locationId: isSupabaseMode ? selectedLocationId || undefined : undefined,
        categoryId: isSupabaseMode ? matchedDbCatId : undefined,
        category: resolvedCategory,
        subCategory: pendingAnalysis.subCategory,
        department: 'IT',
        reportedDepartment: originDept,
        responsibleDepartment: 'IT',
        responsibleTeam:
          pendingAnalysis.responsibleStaffRole ||
          pendingAnalysis.responsibleTeam ||
          'Network / IT Infrastructure',
        responsibleStaffName: pendingAnalysis.responsibleStaffName,
        responsibleStaffRole: pendingAnalysis.responsibleStaffRole,
        reporterYear: reporterYear,
        issueCategory: pendingAnalysis.responsibleStaffRole || pendingAnalysis.category,
        priority: pendingAnalysis.priority,
        severity: pendingAnalysis.severity,
        confidence: pendingAnalysis.confidence,
        aiSummary: pendingAnalysis.summary,
        aiRecommendation: pendingAnalysis.recommendation,
        sentiment: pendingAnalysis.sentiment,
        imageUrl: photos[0]?.url,
        images: formattedImages,
        aiReasoningSummary: pendingAnalysis.routingReasoning,
        collaboratingDepartments: pendingAnalysis.collaboratingDepartments,
      });

      setSubmittedComplaint(newTicket);

      try {
        confetti({
          particleCount: 75,
          spread: 80,
          origin: { y: 0.6 },
        });
      } catch {
        // Fallback
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Failed to save your complaint to Supabase. Please check your selection and try again.'
      );
    } finally {
      setIsSubmitting(false);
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

  // Join Existing Duplicate Ticket (Section 23)
  const handleMergeToDuplicate = () => {
    if (!duplicateMatch?.matchedComplaint) return;
    const matched = duplicateMatch.matchedComplaint;
    mergeToExistingComplaint(
      matched.id,
      currentUser?.id || 'std-sub',
      currentUser?.name || 'Student'
    );
    onNavigate('complaint-detail', matched.id);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-10 space-y-6">
      {/* Active College Header (Section 4) */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50/80 via-white to-indigo-50/80 border border-blue-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-black text-sm flex items-center justify-center shrink-0">
            {currentTenant.code}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black text-slate-900">{currentTenant.name}</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-blue-100 text-blue-800">
                {currentTenant.shortName}
              </span>
              {currentTenant.isDemoWorkspace && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                  Demo Workspace
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Tenant ID: <span className="font-mono text-slate-700">{currentTenant.id}</span> • Database-isolated workspace
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <span className="text-xs font-bold text-emerald-800">Live Intake Active</span>
        </div>
      </div>

      {/* Main Title */}
      <div>
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 mb-1">
          <Sparkles className="w-4 h-4" />
          <span>Real-Time Problem Reporting</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Report a Campus Problem
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Capture actual photo evidence and let CampusFix AI automatically classify, route, and dispatch your ticket.
        </p>
      </div>

      {/* Live Demo Presets Drawer (Demo mode only) */}
      {!isSupabaseMode && (
      <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="p-1 rounded-lg bg-amber-50 text-amber-700">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <span className="text-xs font-black uppercase tracking-wider text-slate-900">
              Live Demo Presets — Acceptance Test Scenarios
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            Click any scenario to test cross-department AI dispatch
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {demoPresets.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => applyPreset(preset)}
              className="p-3 rounded-2xl bg-slate-50/80 hover:bg-indigo-50/70 border border-slate-200 hover:border-indigo-300 text-left transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className="text-[10px] font-black text-indigo-700 bg-indigo-100/80 px-2 py-0.5 rounded-md">
                    {preset.tag}
                  </span>
                  <span className="text-[9px] text-slate-400 font-mono truncate">{preset.room.split(' ')[0]}</span>
                </div>
                <div className="text-xs font-bold text-slate-800 group-hover:text-indigo-900 line-clamp-2">
                  {preset.title}
                </div>
              </div>

              <div className="mt-2 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[10px]">
                <span className="text-slate-500 font-medium">Origin: <strong>{preset.originDept.split(' ')[0]}</strong></span>
                <span className="font-bold text-indigo-600 truncate ml-1">{preset.highlight.split('(')[0]}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
      )}

      {/* Originating Student Academic Department & Year Context (Section 2, 3 & 8) */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-50 via-blue-50/40 to-slate-50 border border-blue-200/80 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-600 text-white font-black text-xs shrink-0 shadow-sm">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-slate-900 text-sm">
                Reporter: {currentUser?.name || 'Student'}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 uppercase font-mono">
                IT Student
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              College: <strong>M.A.M. College of Engineering and Technology (MAMCET)</strong> • Department: <strong>Information Technology (IT)</strong>
            </p>
          </div>
        </div>

        {/* Student Year Selector (Section 2 & 3: Match Coordinator) */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
          <span className="text-[11px] font-bold text-slate-600">Student Year:</span>
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
            {[
              { year: '2nd Year', coordinator: 'Lillypet Mam' },
              { year: '3rd Year', coordinator: 'Revathy Mam' },
              { year: 'Final Year', coordinator: 'Priyanka Mam' },
            ].map((item) => {
              const isSelected = reporterYear === item.year;
              return (
                <button
                  key={item.year}
                  type="button"
                  onClick={() => setReporterYear(item.year as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>{item.year}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* DUPLICATE DETECTION BANNER (Section 23) */}
      <AnimatePresence>
        {duplicateMatch && duplicateMatch.matchedComplaint && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 shadow-md"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-200/70 text-amber-900 shrink-0 mt-0.5">
                <Users className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-black text-amber-900">
                    Possible duplicate issue detected!
                  </h4>
                  <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-200 text-amber-900 font-mono">
                    {duplicateMatch.matchedComplaint.id}
                  </span>
                </div>
                <p className="text-xs text-amber-800 mt-1">
                  Another student has already reported: &ldquo;{duplicateMatch.matchedComplaint.title}&rdquo; at{' '}
                  <strong>{duplicateMatch.matchedComplaint.location.room}</strong>.
                </p>
                <div className="text-[11px] text-amber-700 mt-1">
                  Currently affected students:{' '}
                  <strong>{duplicateMatch.matchedComplaint.affectedStudentsCount || 1}</strong>
                </div>

                <div className="mt-3 flex items-center gap-2.5 flex-wrap">
                  <button
                    type="button"
                    onClick={handleMergeToDuplicate}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>Join Existing Issue (Affected Students: +1)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDismissDuplicateNotice(true)}
                    className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 font-semibold text-xs hover:bg-amber-100/50 transition-colors cursor-pointer"
                  >
                    Create Separate Ticket Instead
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Intake Form */}
      {!submittedComplaint ? (
        <form onSubmit={handleStartAnalysis} className="space-y-6">
          {/* Card: Problem Details */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center">
                1
              </span>
              <span>Problem Description</span>
            </h3>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Problem Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Broken ceiling fan making loud scraping noises"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Detailed Observation
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what is broken, visible hazards, noise level, or impact on campus classes..."
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Card: Location Configuration (Section 9) */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center">
                  2
                </span>
                <span>Campus Location</span>
              </h3>

              {/* QR Scanner Trigger */}
              <button
                type="button"
                onClick={() => setIsQrScannerOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-blue-200"
              >
                <QrCode className="w-4 h-4" />
                <span>Scan Door QR Plaque</span>
              </button>
            </div>

            {scannedQrCode && (
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between text-xs text-emerald-800">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Door QR Scanned: <strong className="font-mono">{scannedQrCode}</strong></span>
                </span>
                <button
                  type="button"
                  onClick={() => setScannedQrCode(undefined)}
                  className="text-xs text-emerald-700 underline font-semibold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}

            {isSupabaseMode && supabaseRefs ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Building / Block
                  </label>
                  <select
                    value={selectedBuildingId}
                    onChange={(e) => {
                      const bId = e.target.value;
                      setSelectedBuildingId(bId);
                      const b = dbBuildings.find((x) => x.id === bId);
                      if (b) setBuilding(b.name);
                    }}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none cursor-pointer"
                  >
                    {dbBuildings.length === 0 ? (
                      <option value="">No buildings found</option>
                    ) : (
                      dbBuildings.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Floor</label>
                  <select
                    value={selectedFloorId}
                    onChange={(e) => {
                      const fId = e.target.value;
                      setSelectedFloorId(fId);
                      const f = dbFloors.find((x) => x.id === fId);
                      if (f) setFloor(f.name || `Floor ${f.floor_number}`);
                    }}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none cursor-pointer"
                  >
                    {dbFloors.length === 0 ? (
                      <option value="">No floors configured</option>
                    ) : (
                      dbFloors.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name || `Floor ${f.floor_number}`}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Room / Registered Location
                  </label>
                  <select
                    value={selectedLocationId}
                    onChange={(e) => {
                      const locId = e.target.value;
                      setSelectedLocationId(locId);
                      const l = dbLocations.find((x) => x.id === locId);
                      if (l) setRoom(l.room_number ? `${l.name} (${l.room_number})` : l.name);
                    }}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none cursor-pointer"
                  >
                    {dbLocations.length === 0 ? (
                      <option value="">No active locations on floor</option>
                    ) : (
                      dbLocations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.room_number ? `${l.name} (${l.room_number})` : l.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Building / Block
                </label>
                <select
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none cursor-pointer"
                >
                  {MAM_CAMPUS_BUILDINGS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Floor</label>
                <select
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none cursor-pointer"
                >
                  <option value="Ground Floor">Ground Floor</option>
                  <option value="1st Floor">1st Floor</option>
                  <option value="2nd Floor">2nd Floor</option>
                  <option value="3rd Floor">3rd Floor</option>
                  <option value="Basement">Basement</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Room / Area</label>
                <input
                  type="text"
                  required
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="e.g. Classroom 104"
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
            </div>
            )}
          </div>

          {/* Card: Real-Time Camera Evidence (Section 7) */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center">
                  3
                </span>
                <span>Visual Photo Evidence</span>
              </h3>
              <span className="text-[11px] text-slate-400 font-medium">Device Camera Supported</span>
            </div>

            {/* Photo Preview Grid */}
            {photos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {photos.map((p) => (
                  <div
                    key={p.id}
                    className="relative rounded-2xl overflow-hidden border border-slate-200 group aspect-video bg-slate-950"
                  >
                    <img src={p.url} alt={p.label} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(p.id)}
                      className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-black/60 hover:bg-red-600 text-white transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    {p.isLiveCapture && (
                      <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-blue-600 text-white flex items-center gap-1">
                        <Camera className="w-2.5 h-2.5" /> Live Camera
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Action Buttons for Camera Capture and Upload */}
            <div className="flex items-center gap-3 flex-wrap">
              {/* PRIMARY: Capture Using Camera (Section 7) */}
              <button
                type="button"
                onClick={() => setIsCameraOpen(true)}
                className="px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-2 shadow-md shadow-blue-500/20 transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
              >
                <Camera className="w-4 h-4" />
                <span>Capture Using Camera</span>
              </button>

              {/* Upload fallback */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>{isUploading ? 'Compressing...' : 'Upload Image File'}</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              * The main demonstration captures live campus conditions using your laptop webcam or phone camera.
            </p>
          </div>

          {/* Submission Error Banner */}
          {submitError && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <div>{submitError}</div>
            </div>
          )}

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isAnalyzing || isSubmitting}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-sm flex items-center justify-center gap-2.5 shadow-xl shadow-blue-500/25 transition-all cursor-pointer hover:scale-[1.01] active:scale-95 disabled:opacity-50"
            >
              <Sparkles className="w-5 h-5" />
              <span>
                {isSubmitting
                  ? 'Saving Complaint & Uploading Evidence...'
                  : 'Analyze with CampusFix AI & Generate Ticket'}
              </span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </form>
      ) : (
        /* =======================================================
           SUBMISSION SUCCESS & REAL-TIME DEMO HANDOFF (Section 11)
           ======================================================= */
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-3xl border-2 border-emerald-500/40 p-6 sm:p-8 shadow-2xl space-y-6"
        >
          {/* Top Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-black">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-black text-slate-900">
                    Ticket Successfully Created!
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-blue-100 text-blue-800">
                    Live Demo Issue
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Synchronized across all browser tabs via real-time WebSocket broadcast.
                </p>
              </div>
            </div>

            <div className="text-right">
              <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">Ticket ID</div>
              <div className="text-lg font-black font-mono text-blue-600">
                {submittedComplaint.id}
              </div>
            </div>
          </div>

          {/* Section 4 & 5: Assigned Responsible Person Banner */}
          <div className="p-4 rounded-2xl bg-blue-50/90 border-2 border-blue-200 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                Assigned Responsible IT Personnel (Section 4 Requirement)
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-600 text-white">
                Responsibility Match
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-blue-600 text-white font-black flex items-center justify-center text-base shadow-sm">
                {(submittedComplaint.responsibleStaffName || 'Analraj Sir')[0]}
              </div>
              <div>
                <h4 className="text-base font-extrabold text-slate-900">
                  {submittedComplaint.responsibleStaffName || 'Analraj Sir'}
                </h4>
                <p className="text-xs text-blue-800 font-bold">
                  Responsibility: {submittedComplaint.responsibleStaffRole || 'Network / IT Infrastructure'}
                </p>
              </div>
            </div>
            {submittedComplaint.aiReasoningSummary && (
              <p className="text-xs text-slate-700 bg-white p-2.5 rounded-xl border border-blue-100">
                <strong>Routing Rationale:</strong> {submittedComplaint.aiReasoningSummary}
              </p>
            )}
          </div>

          {/* Structured Cross-Department Badge Card (Section 8 & 31) */}
          <CrossDepartmentCard
            reportedDepartment={submittedComplaint.reportedDepartment || reportedDept}
            responsibleDepartment={submittedComplaint.responsibleDepartment || submittedComplaint.department}
            responsibleTeam={submittedComplaint.responsibleTeam}
            location={submittedComplaint.location}
            issueCategory={submittedComplaint.category}
            issueTitle={submittedComplaint.title}
            priority={submittedComplaint.priority}
            isCrossDepartment={submittedComplaint.isCrossDepartment}
            aiConfidence={submittedComplaint.aiConfidence || submittedComplaint.confidence}
            reasoningSummary={submittedComplaint.aiReasoningSummary || submittedComplaint.aiRecommendation}
            collaborators={submittedComplaint.collaboratingDepartments}
          />

          {/* Real-time Demo Flow Progression Steps */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50/80 via-indigo-50/60 to-purple-50/60 border border-blue-200/80 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-600" />
              <h4 className="text-xs font-black text-blue-900 uppercase tracking-wider">
                Live Cross-Department Presentation Next Steps:
              </h4>
            </div>
            <p className="text-xs text-blue-800">
              Switch roles to verify how the ticket appears in each portal in real time:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('complaint-detail', submittedComplaint.id)}
                className="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-50 border border-blue-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <span>View Full Ticket</span>
                <ArrowRight className="w-3.5 h-3.5 text-blue-600" />
              </button>

              {!isSupabaseMode ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      switchRole('admin');
                      onNavigate('staff-dashboard');
                    }}
                    className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Responsible Dept Admin</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      switchRole('admin');
                      onNavigate('admin-dashboard');
                    }}
                    className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>College Admin</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      switchRole('staff');
                      onNavigate('staff-dashboard');
                    }}
                    className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Technician Staff</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <span>Back to Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={handleResetForm}
              className="text-xs text-slate-500 hover:text-slate-800 font-bold underline cursor-pointer"
            >
              Report Another Problem
            </button>
          </div>
        </motion.div>
      )}

      {/* AI Animated Scanner Modal */}
      <AIProcessAnimation
        isOpen={isAnalyzing}
        onComplete={handleAIAnimationFinished}
        complaintData={{
          title,
          description,
          location: { building, floor, room },
          category: categoryChoice,
        }}
      />

      {/* Device Camera Capture Modal (Section 7) */}
      {isCameraOpen && (
        <CameraCapture
          onCapture={handleAddCameraPhoto}
          onClose={() => setIsCameraOpen(false)}
        />
      )}

      {/* Door QR Scanner Modal (Section 9) */}
      <LocationQRScanner
        isOpen={isQrScannerOpen}
        onClose={() => setIsQrScannerOpen(false)}
        onLocationDetected={handleLocationDetectedFromQR}
      />
    </div>
  );
};
