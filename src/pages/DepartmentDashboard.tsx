import React, { useState } from 'react';
import {
  Wrench,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building2,
  Sparkles,
  ArrowRight,
  MessageSquare,
  Play,
  Check,
  Send,
  Layers,
  Camera,
  Maximize2,
  X,
  Upload,
  AlertOctagon,
  Flame,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PriorityBadge, StatusBadge } from '../components/complaints/StatusBadge';
import { timeAgo, getCategoryBadge, compressImageFile, formatDate } from '../utils/formatters';
import { Department, Status, Complaint } from '../types';
import { DEPARTMENTS_LIST } from '../data/mockData';
import { CameraCapture } from '../components/CameraCapture';

interface DepartmentDashboardProps {
  onNavigate: (view: string, complaintId?: string) => void;
}

export const DepartmentDashboard: React.FC<DepartmentDashboardProps> = ({ onNavigate }) => {
  const {
    currentUser,
    complaints,
    acceptWork,
    startWork,
    completeWork,
    addStaffNote,
  } = useApp();

  // Allow switching departments or view all
  const [selectedDept, setSelectedDept] = useState<Department>(
    currentUser?.department || 'Electrical Maintenance'
  );

  const [activeTab, setActiveTab] = useState<
    'my-assigned' | 'urgent' | 'due-soon' | 'sla-breached' | 'completed-today' | 'all'
  >('my-assigned');

  const [quickNoteMap, setQuickNoteMap] = useState<Record<string, string>>({});
  const [selectedPhotoModal, setSelectedPhotoModal] = useState<string | null>(null);

  // Modals for work transitions
  const [startWorkModalTicket, setStartWorkModalTicket] = useState<Complaint | null>(null);
  const [beforePhoto, setBeforePhoto] = useState<string>('');
  const [startWorkNote, setStartWorkNote] = useState<string>('');

  const [completeWorkModalTicket, setCompleteWorkModalTicket] = useState<Complaint | null>(null);
  const [afterPhoto, setAfterPhoto] = useState<string>('');
  const [completeSummary, setCompleteSummary] = useState<string>('');
  const [isCameraActive, setIsCameraActive] = useState<'before' | 'after' | null>(null);

  // Filter complaints assigned to this department
  const deptComplaints = complaints.filter(
    (c) => c.department === selectedDept || c.assignedTo?.department === selectedDept
  );

  // SLA calculation helper
  const isSlaBreached = (c: Complaint): boolean => {
    if (c.status === 'Resolved') return false;
    if (!c.sla?.deadline) return false;
    return new Date().getTime() > new Date(c.sla.deadline).getTime();
  };

  const getSlaTimeRemaining = (c: Complaint): { text: string; isBreached: boolean } => {
    if (!c.sla?.deadline) return { text: '24h standard', isBreached: false };
    const diffMs = new Date(c.sla.deadline).getTime() - Date.now();
    if (diffMs <= 0) return { text: 'SLA BREACHED', isBreached: true };
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return { text: `Due in ${diffHours}h ${diffMins}m`, isBreached: false };
  };

  // Tab Filtering according to Section 23:
  // - My Assigned Issues
  // - Urgent Issues
  // - Due Soon
  // - SLA Breached
  // - Completed Today
  const tabFiltered = deptComplaints.filter((c) => {
    if (activeTab === 'all') return true;

    if (activeTab === 'my-assigned') {
      return (
        c.status !== 'Resolved' &&
        c.status !== 'Rejected' &&
        (c.assignedTo?.staffId === currentUser?.id ||
          c.assignedTo?.staffName === currentUser?.name ||
          !c.assignedTo?.staffName)
      );
    }

    if (activeTab === 'urgent') {
      return (
        (c.priority === 'Critical' || c.priority === 'High') &&
        c.status !== 'Resolved'
      );
    }

    if (activeTab === 'due-soon') {
      if (c.status === 'Resolved') return false;
      if (!c.sla?.deadline) return false;
      const diffMs = new Date(c.sla.deadline).getTime() - Date.now();
      return diffMs > 0 && diffMs <= 4 * 60 * 60 * 1000; // < 4 hours remaining
    }

    if (activeTab === 'sla-breached') {
      return isSlaBreached(c);
    }

    if (activeTab === 'completed-today') {
      return c.status === 'Work Completed' || c.status === 'Resolved';
    }

    return true;
  });

  // KPI counters
  const myAssignedCount = deptComplaints.filter(
    (c) => c.status !== 'Resolved' && c.status !== 'Rejected'
  ).length;
  const urgentCount = deptComplaints.filter(
    (c) => (c.priority === 'Critical' || c.priority === 'High') && c.status !== 'Resolved'
  ).length;
  const slaBreachedCount = deptComplaints.filter(isSlaBreached).length;
  const completedTodayCount = deptComplaints.filter(
    (c) => c.status === 'Work Completed' || c.status === 'Resolved'
  ).length;

  const handleStartWorkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startWorkModalTicket) return;
    startWork(startWorkModalTicket.id, beforePhoto || undefined, startWorkNote.trim() || undefined);
    setStartWorkModalTicket(null);
    setBeforePhoto('');
    setStartWorkNote('');
  };

  const handleCompleteWorkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeWorkModalTicket) return;
    if (!afterPhoto) {
      alert('An after-photo evidence is required to verify work completion.');
      return;
    }
    completeWork(
      completeWorkModalTicket.id,
      afterPhoto,
      completeSummary.trim() || 'Work completed and verified on-site'
    );
    setCompleteWorkModalTicket(null);
    setAfterPhoto('');
    setCompleteSummary('');
  };

  const handleSendQuickNote = (e: React.FormEvent, complaintId: string) => {
    e.preventDefault();
    const note = quickNoteMap[complaintId];
    if (!note || !note.trim()) return;

    addStaffNote(complaintId, note.trim(), true);
    setQuickNoteMap((prev) => ({ ...prev, [complaintId]: '' }));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Maintenance Staff Workspace
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
              Mobile Field Ready
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Accept dispatches, capture before/after evidence photos, and submit for student verification.
          </p>
        </div>

        {/* Department Switcher */}
        <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs">
          <Layers className="w-4 h-4 text-blue-600 ml-1" />
          <span className="text-xs font-semibold text-slate-500">Department:</span>
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value as Department)}
            className="text-xs font-bold text-slate-800 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 outline-none focus:border-blue-500"
          >
            {DEPARTMENTS_LIST.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Cards (Section 23 Requirements) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
            My Assigned Issues
          </span>
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono">
            {myAssignedCount}
          </span>
          <span className="text-[10px] text-slate-400 mt-1 block">Active department queue</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-amber-600 block mb-1">
            Urgent Issues
          </span>
          <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 font-mono">
            {urgentCount}
          </span>
          <span className="text-[10px] text-slate-400 mt-1 block">Critical &amp; High Priority</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-red-600 block mb-1">
            SLA Breached
          </span>
          <span className="text-2xl sm:text-3xl font-extrabold text-red-600 font-mono">
            {slaBreachedCount}
          </span>
          <span className="text-[10px] text-slate-400 mt-1 block">Exceeded resolution targets</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-emerald-600 block mb-1">
            Completed Today
          </span>
          <span className="text-2xl sm:text-3xl font-extrabold text-emerald-600 font-mono">
            {completedTodayCount}
          </span>
          <span className="text-[10px] text-slate-400 mt-1 block">Work orders finished</span>
        </div>
      </div>

      {/* Filter Tabs (Section 23 Specs) */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 pb-3 overflow-x-auto">
        {[
          { id: 'my-assigned', label: 'My Assigned Issues' },
          { id: 'urgent', label: 'Urgent Issues' },
          { id: 'due-soon', label: 'Due Soon (<4h)' },
          { id: 'sla-breached', label: 'SLA Breached' },
          { id: 'completed-today', label: 'Completed' },
          { id: 'all', label: 'All Department Work' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Complaint Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {tabFiltered.length === 0 ? (
          <div className="col-span-full py-16 text-center bg-white rounded-3xl border border-slate-200 p-8 text-slate-400 text-xs">
            No work orders in this view for {selectedDept}.
          </div>
        ) : (
          tabFiltered.map((c) => {
            const slaInfo = getSlaTimeRemaining(c);

            return (
              <div
                key={c.id}
                onClick={() => onNavigate('complaint-detail', c.id)}
                className="bg-white rounded-3xl border border-slate-200/90 shadow-xs hover:border-blue-300 hover:shadow-md transition-all p-5 sm:p-6 flex flex-col justify-between cursor-pointer group space-y-4"
              >
                <div>
                  {/* Top Bar with Ticket ID, Status, SLA Timer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-blue-600 bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-100">
                        #{c.id}
                      </span>
                      <StatusBadge status={c.status} size="sm" />
                      <PriorityBadge priority={c.priority} size="sm" />
                    </div>

                    <div className="flex items-center gap-1 text-[11px] font-mono">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span
                        className={
                          slaInfo.isBreached
                            ? 'text-red-700 font-extrabold animate-pulse'
                            : 'text-slate-500'
                        }
                      >
                        {slaInfo.text}
                      </span>
                    </div>
                  </div>

                  {/* Reopened Banner Alert */}
                  {c.status === 'Reopened' && (
                    <div className="mb-3 p-2.5 rounded-xl bg-orange-50 border border-orange-200 text-xs text-orange-950 font-medium flex items-start gap-2">
                      <RotateCcw className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block text-[11px] uppercase tracking-wider text-orange-800">
                          Reopened by Student:
                        </strong>
                        <span>{c.reopenReason || 'Issue persists upon inspection'}</span>
                      </div>
                    </div>
                  )}

                  {/* Problem Title & Location */}
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors mb-1 leading-snug">
                    {c.title}
                  </h3>

                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-2.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {c.location.building} • {c.location.floor} ({c.location.room})
                    </span>
                  </div>

                  {/* Description */}
                  <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100 line-clamp-2 mb-3">
                    &ldquo;{c.description}&rdquo;
                  </p>

                  {/* Attached Photos (Before & Intake) */}
                  {(c.imageUrl || c.beforePhoto?.url || c.afterPhoto?.url) && (
                    <div className="flex items-center gap-2 mb-3 overflow-x-auto pb-1">
                      {c.imageUrl && (
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPhotoModal(c.imageUrl!);
                          }}
                          className="relative w-16 h-16 rounded-xl overflow-hidden bg-slate-900 border border-slate-200 shrink-0 cursor-pointer"
                        >
                          <img src={c.imageUrl} alt="Intake photo" className="w-full h-full object-cover" />
                          <span className="absolute bottom-0 inset-x-0 bg-slate-950/80 text-white text-[8px] text-center">
                            Intake
                          </span>
                        </div>
                      )}

                      {c.beforePhoto?.url && (
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPhotoModal(c.beforePhoto!.url);
                          }}
                          className="relative w-16 h-16 rounded-xl overflow-hidden bg-slate-900 border border-rose-300 shrink-0 cursor-pointer"
                        >
                          <img src={c.beforePhoto.url} alt="Before photo" className="w-full h-full object-cover" />
                          <span className="absolute bottom-0 inset-x-0 bg-rose-950/80 text-white text-[8px] text-center">
                            Before
                          </span>
                        </div>
                      )}

                      {c.afterPhoto?.url && (
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPhotoModal(c.afterPhoto!.url);
                          }}
                          className="relative w-16 h-16 rounded-xl overflow-hidden bg-slate-900 border border-emerald-300 shrink-0 cursor-pointer"
                        >
                          <img src={c.afterPhoto.url} alt="After photo" className="w-full h-full object-cover" />
                          <span className="absolute bottom-0 inset-x-0 bg-emerald-950/80 text-white text-[8px] text-center">
                            After
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* AI Recommendation Highlight */}
                  <div className="p-3 rounded-xl bg-blue-50/80 border border-blue-100">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-blue-700 mb-0.5">
                      <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                      <span>AI Recommendation</span>
                    </div>
                    <p className="text-xs text-blue-950 leading-relaxed font-medium">
                      {c.aiRecommendation}
                    </p>
                  </div>
                </div>

                {/* Bottom Actions Bar (Section 23 Specs) */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* 1. Accept Work */}
                      {(c.status === 'Submitted' || c.status === 'Assigned') && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            acceptWork(c.id);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Accept Work</span>
                        </button>
                      )}

                      {/* 2. Start Work */}
                      {(c.status === 'Accepted' || c.status === 'Reopened') && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setStartWorkModalTicket(c);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          <span>Start Work (Before Photo)</span>
                        </button>
                      )}

                      {/* 3. Mark Completed (Requires After Photo) */}
                      {c.status === 'In Progress' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCompleteWorkModalTicket(c);
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Upload After Photo &amp; Complete</span>
                        </button>
                      )}

                      {/* 4. Awaiting Verification Banner */}
                      {c.status === 'Work Completed' && (
                        <span className="px-2.5 py-1 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 text-xs font-bold flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Awaiting Student Verification</span>
                        </span>
                      )}

                      {c.status === 'Resolved' && (
                        <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Resolved ({c.feedback?.rating || 5}★)</span>
                        </span>
                      )}
                    </div>

                    <span className="text-xs font-semibold text-blue-600 group-hover:underline flex items-center gap-1">
                      <span>Timeline</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  {/* Inline Quick Staff Note */}
                  <div onClick={(e) => e.stopPropagation()}>
                    <form onSubmit={(e) => handleSendQuickNote(e, c.id)} className="flex gap-2">
                      <input
                        type="text"
                        value={quickNoteMap[c.id] || ''}
                        onChange={(e) =>
                          setQuickNoteMap((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        placeholder="Log internal note or repair step..."
                        className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:border-blue-500 outline-none"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Log
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* MODAL 1: Start Work (Upload Before Photo) */}
      {startWorkModalTicket && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Start Work Order #{startWorkModalTicket.id}
                </h3>
                <p className="text-xs text-slate-500">Commence on-site technician inspection</p>
              </div>
              <button
                onClick={() => setStartWorkModalTicket(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleStartWorkSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Before Photo (Recommended)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCameraActive('before')}
                    className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Take Camera Photo</span>
                  </button>

                  <label className="px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer flex items-center gap-1.5">
                    <Upload className="w-4 h-4" />
                    <span>Upload File</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const compressed = await compressImageFile(file, 1024, 0.85);
                          setBeforePhoto(compressed);
                        }
                      }}
                    />
                  </label>
                </div>

                {beforePhoto && (
                  <div className="mt-2 relative w-32 aspect-video rounded-xl overflow-hidden border border-slate-200">
                    <img src={beforePhoto} alt="Before preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setBeforePhoto('')}
                      className="absolute top-1 right-1 p-1 bg-red-600 text-white rounded-md"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Technician Initial Note
                </label>
                <textarea
                  rows={2}
                  value={startWorkNote}
                  onChange={(e) => setStartWorkNote(e.target.value)}
                  placeholder="e.g. Arrived on-site. Testing electrical isolation at breaker box..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStartWorkModalTicket(null)}
                  className="px-3 py-2 text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Commence Repair Work</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Mark Completed (Requires After Photo) */}
      {completeWorkModalTicket && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Complete Work Order #{completeWorkModalTicket.id}
                </h3>
                <p className="text-xs text-slate-500">
                  Upload &ldquo;After Photo&rdquo; proof to send verification request to student
                </p>
              </div>
              <button
                onClick={() => setCompleteWorkModalTicket(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCompleteWorkSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  After Photo Proof <span className="text-red-500">* Required</span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCameraActive('after')}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Capture Live Camera</span>
                  </button>

                  <label className="px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer flex items-center gap-1.5">
                    <Upload className="w-4 h-4" />
                    <span>Upload File</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const compressed = await compressImageFile(file, 1024, 0.85);
                          setAfterPhoto(compressed);
                        }
                      }}
                    />
                  </label>
                </div>

                {afterPhoto && (
                  <div className="mt-2.5 relative w-40 aspect-video rounded-xl overflow-hidden border border-emerald-300 shadow-xs">
                    <img src={afterPhoto} alt="After preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setAfterPhoto('')}
                      className="absolute top-1 right-1 p-1 bg-red-600 text-white rounded-md"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Completion Summary Note
                </label>
                <textarea
                  rows={2}
                  value={completeSummary}
                  onChange={(e) => setCompleteSummary(e.target.value)}
                  placeholder="Describe parts replaced, operational tests conducted, or cleanup done..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCompleteWorkModalTicket(null)}
                  className="px-3 py-2 text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!afterPhoto}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>Mark Work Completed</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Live Camera Capture Modal for Staff */}
      {isCameraActive && (
        <CameraCapture
          onCapture={(dataUrl) => {
            if (isCameraActive === 'before') {
              setBeforePhoto(dataUrl);
            } else if (isCameraActive === 'after') {
              setAfterPhoto(dataUrl);
            }
            setIsCameraActive(null);
          }}
          onClose={() => setIsCameraActive(null)}
        />
      )}

      {/* Staff Evidence Lightbox */}
      {selectedPhotoModal && (
        <div
          onClick={() => setSelectedPhotoModal(null)}
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl max-h-[92vh] bg-slate-900 rounded-3xl overflow-hidden border border-slate-800 p-2 flex flex-col items-center"
          >
            <button
              onClick={() => setSelectedPhotoModal(null)}
              className="absolute top-4 right-4 z-10 p-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={selectedPhotoModal}
              alt="Evidence Full Resolution"
              className="max-h-[80vh] w-auto max-w-full object-contain rounded-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};
