import React, { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  User,
  Shield,
  MessageSquare,
  Wrench,
  CheckCircle,
  AlertCircle,
  Send,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Clock,
  Camera,
  Maximize2,
  X,
  AlertTriangle,
  RotateCcw,
  Users,
  Flame,
  Star,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PriorityBadge, StatusBadge } from '../components/complaints/StatusBadge';
import { AIAnalysisCard } from '../components/complaints/AIAnalysisCard';
import { TimelineView } from '../components/complaints/TimelineView';
import { EvidenceComparison } from '../components/complaints/EvidenceComparison';
import { VerificationModal } from '../components/complaints/VerificationModal';
import { formatDate, timeAgo, getCategoryBadge } from '../utils/formatters';
import { Department, Priority, Status } from '../types';
import { DEPARTMENTS_LIST } from '../data/mockData';

interface ComplaintDetailsPageProps {
  complaintId: string;
  onNavigate: (view: string, complaintId?: string) => void;
}

export const ComplaintDetailsPage: React.FC<ComplaintDetailsPageProps> = ({
  complaintId,
  onNavigate,
}) => {
  const {
    getComplaintById,
    updateComplaintStatus,
    assignComplaint,
    overridePriority,
    addStaffNote,
    activeRole,
    currentUser,
  } = useApp();

  const complaint = getComplaintById(complaintId);

  const [staffNoteInput, setStaffNoteInput] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<Status>('In Progress');
  const [statusNote, setStatusNote] = useState('');
  const [showStatusModal, setShowStatusModal] = useState(false);

  // Reassignment Modal
  const [reassignDept, setReassignDept] = useState<Department>('IT Support');
  const [reassignStaffName, setReassignStaffName] = useState<string>('');
  const [showReassignModal, setShowReassignModal] = useState(false);

  // Priority Override Modal
  const [showPriorityModal, setShowPriorityModal] = useState(false);
  const [newPriority, setNewPriority] = useState<Priority>('High');
  const [priorityOverrideReason, setPriorityOverrideReason] = useState('');

  // Student Verification Modal
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [verificationInitialMode, setVerificationInitialMode] = useState<'confirm' | 'reopen'>('confirm');

  if (!complaint) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">Complaint Not Found</h2>
        <p className="text-xs text-slate-500">
          The requested ticket #{complaintId} could not be located in current records.
        </p>
        <button
          onClick={() => onNavigate('dashboard')}
          className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffNoteInput.trim()) return;
    addStaffNote(complaint.id, staffNoteInput, isInternalNote);
    setStaffNoteInput('');
  };

  const handleUpdateStatusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateComplaintStatus(complaint.id, selectedStatus, statusNote);
    setShowStatusModal(false);
    setStatusNote('');
  };

  const handleReassignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    assignComplaint(complaint.id, reassignDept, reassignStaffName || undefined);
    setShowReassignModal(false);
  };

  const handlePriorityOverrideSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!priorityOverrideReason.trim()) return;
    overridePriority(complaint.id, newPriority, priorityOverrideReason.trim());
    setShowPriorityModal(false);
    setPriorityOverrideReason('');
  };

  const canManageStatus =
    activeRole === 'admin' ||
    activeRole === 'superadmin' ||
    activeRole === 'staff' ||
    activeRole === 'coordinator';

  const canOverridePriority =
    activeRole === 'admin' || activeRole === 'superadmin' || activeRole === 'coordinator';

  const isReporter =
    currentUser?.id === complaint.reportedBy.id ||
    currentUser?.email === complaint.reportedBy.email ||
    activeRole === 'student';

  const canSeeInternalNotes =
    activeRole === 'staff' ||
    activeRole === 'coordinator' ||
    activeRole === 'admin' ||
    activeRole === 'superadmin';

  // Filter internal notes if user is student
  const visibleStaffNotes = (complaint.staffNotes || []).filter(
    (n) => !n.isInternal || canSeeInternalNotes
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Breadcrumb & Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          onClick={() =>
            onNavigate(
              activeRole === 'admin' || activeRole === 'superadmin'
                ? 'admin-dashboard'
                : activeRole === 'staff' || activeRole === 'coordinator'
                ? 'staff-dashboard'
                : 'dashboard'
            )
          }
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Overview</span>
        </button>

        {/* Administrative Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {canOverridePriority && (
            <button
              onClick={() => {
                setNewPriority(complaint.priority);
                setShowPriorityModal(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              <span>Change Priority</span>
            </button>
          )}

          {canManageStatus && (
            <button
              onClick={() => {
                setReassignDept(complaint.department);
                setShowReassignModal(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              Reassign Staff/Dept
            </button>
          )}

          {canManageStatus && (
            <button
              onClick={() => {
                setSelectedStatus(complaint.status);
                setShowStatusModal(true);
              }}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm shadow-blue-500/20 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Update Status</span>
            </button>
          )}
        </div>
      </div>

      {/* STUDENT VERIFICATION CALLOUT (Section 14 & 25) */}
      {complaint.status === 'Work Completed' && isReporter && (
        <div className="p-6 rounded-3xl bg-gradient-to-r from-purple-50 via-indigo-50 to-white border-2 border-purple-300 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-purple-600/30">
              <CheckCircle className="w-6 h-6" />
            </div>
            <div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-purple-100 text-purple-800">
                Action Required
              </span>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">
                Has this problem been fixed?
              </h3>
              <p className="text-xs text-slate-600">
                Technician marked work completed and uploaded after-photo proof. Please confirm whether the issue is fixed.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                setVerificationInitialMode('confirm');
                setShowVerificationModal(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm shadow-emerald-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Yes, Problem Fixed</span>
            </button>

            <button
              onClick={() => {
                setVerificationInitialMode('reopen');
                setShowVerificationModal(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>No, Still Not Fixed</span>
            </button>
          </div>
        </div>
      )}

      {/* REOPENED BANNER IF TICKET WAS REOPENED */}
      {complaint.status === 'Reopened' && (
        <div className="p-5 rounded-2xl bg-orange-50 border border-orange-200 text-xs text-orange-950 flex items-start gap-3">
          <RotateCcw className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-bold text-orange-900 uppercase tracking-wider text-[11px]">
              Complaint Reopened by Student
            </h4>
            <p className="leading-relaxed">
              &ldquo;{complaint.reopenReason || 'Issue still persists despite repair notice'}&rdquo;
            </p>
            {complaint.reopenPhotoUrl && (
              <a
                href={complaint.reopenPhotoUrl}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 underline font-semibold text-[11px] block mt-1"
              >
                View Reopen Proof Photo →
              </a>
            )}
          </div>
        </div>
      )}

      {/* Main Ticket Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-base font-extrabold text-blue-600 bg-blue-50 px-3 py-1 rounded-xl border border-blue-100">
                #{complaint.id}
              </span>
              <StatusBadge status={complaint.status} size="md" />
              <PriorityBadge priority={complaint.priority} size="md" />

              {complaint.parentIncidentId && (
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-200 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5" />
                  <span>Linked to Incident #{complaint.parentIncidentId}</span>
                </span>
              )}

              {(complaint.affectedStudentsCount || 1) > 1 && (
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  <span>{complaint.affectedStudentsCount} Affected Students</span>
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-snug">
              {complaint.title}
            </h1>
          </div>

          <div className="text-right text-xs text-slate-400 font-mono">
            <span>Logged {formatDate(complaint.createdAt)}</span>
            <span className="block text-[11px]">{timeAgo(complaint.createdAt)}</span>
          </div>
        </div>

        {/* Priority Override Reason Banner if present */}
        {complaint.priorityOverride && (
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900">
            <strong>Manual Priority Override:</strong> Changed from{' '}
            <span className="font-semibold">{complaint.priorityOverride.previousPriority}</span> to{' '}
            <span className="font-semibold">{complaint.priorityOverride.newPriority}</span> by{' '}
            {complaint.priorityOverride.updatedBy}. Reason: &ldquo;{complaint.priorityOverride.reason}&rdquo;
          </div>
        )}

        {/* Grid Metadata Snapshot */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs">
          <div>
            <span className="text-slate-400 block mb-0.5">Location</span>
            <span className="font-bold text-slate-800 block">
              {complaint.location.building}
            </span>
            <span className="text-[11px] text-slate-500 font-medium">
              {complaint.location.floor} • {complaint.location.room}
            </span>
          </div>

          <div>
            <span className="text-slate-400 block mb-0.5">Assigned Department</span>
            <span className="font-bold text-slate-800 block">
              {complaint.department}
            </span>
            <span className="text-[11px] text-slate-500 font-medium">
              Staff: {complaint.assignedTo?.staffName || 'Automated Queue'}
            </span>
          </div>

          <div>
            <span className="text-slate-400 block mb-0.5">Reported By</span>
            <span className="font-bold text-slate-800 block">
              {complaint.reportedBy.name}
            </span>
            <span className="text-[11px] text-slate-500 capitalize">
              {complaint.reportedBy.role || 'Student'} • {complaint.reportedBy.registerNumber || 'Student ID'}
            </span>
          </div>

          <div>
            <span className="text-slate-400 block mb-0.5">SLA Target</span>
            <span className="font-bold text-slate-800 block">
              {complaint.sla?.totalHours || 24}h Window
            </span>
            <span className="text-[11px] text-blue-600 font-mono font-medium">
              {complaint.resolvedAt ? 'Met SLA' : 'Monitoring Active'}
            </span>
          </div>
        </div>

        {/* Problem Description */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
            Full Description
          </h3>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-sm text-slate-800 leading-relaxed">
            {complaint.description}
          </div>
        </div>
      </div>

      {/* SIDE-BY-SIDE BEFORE & AFTER EVIDENCE PHOTOS (Section 15) */}
      <EvidenceComparison
        ticketId={complaint.id}
        beforePhoto={complaint.beforePhoto}
        afterPhoto={complaint.afterPhoto}
        initialPhoto={complaint.imageUrl}
      />

      {/* AI Analysis Result Panel */}
      <AIAnalysisCard
        analysis={{
          category: complaint.category,
          subCategory: complaint.subCategory,
          department: complaint.department,
          priority: complaint.priority,
          severity: complaint.severity,
          confidence: complaint.confidence,
          sentiment: complaint.sentiment,
          summary: complaint.aiSummary,
          recommendation: complaint.aiRecommendation,
          detectedProblem: complaint.title,
          hasVisualEvidence: Boolean(complaint.imageUrl || complaint.beforePhoto),
          visualEvidenceSummary: complaint.imageUrl
            ? 'Photographic evidence verified: Physical defect detected in frame.'
            : undefined,
          extractedKeywords: ['campus problem', complaint.category.toLowerCase(), complaint.location.building.toLowerCase()],
          suggestedSlaHours: complaint.sla?.totalHours || 24,
        }}
        ticketId={complaint.id}
      />

      {/* Resolution Progress Timeline */}
      <TimelineView
        complaint={complaint}
        canConfirm={isReporter}
        onStudentConfirm={() => {
          setVerificationInitialMode('confirm');
          setShowVerificationModal(true);
        }}
      />

      {/* Internal Staff Notes & Operational Log */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-blue-600" />
            <h3 className="text-base font-bold text-slate-900">
              Staff Notes &amp; Operational Log
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              ({visibleStaffNotes.length})
            </span>
          </div>

          {!canSeeInternalNotes && (
            <span className="text-[11px] text-slate-400 italic">
              Public student notes only
            </span>
          )}
        </div>

        {/* Existing Notes */}
        <div className="space-y-3 mb-6">
          {visibleStaffNotes.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-3">
              No staff notes recorded yet for this work order.
            </p>
          ) : (
            visibleStaffNotes.map((note) => (
              <div
                key={note.id}
                className={`p-3.5 rounded-xl border text-xs ${
                  note.isInternal
                    ? 'bg-amber-50/50 border-amber-200/80 text-amber-950'
                    : 'bg-slate-50 border-slate-200/80 text-slate-800'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-800">
                    {note.authorName} <span className="text-slate-400 font-normal">({note.authorRole})</span>
                    {note.isInternal && (
                      <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] bg-amber-100 text-amber-800 font-mono">
                        Internal Staff Only
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {formatDate(note.createdAt)}
                  </span>
                </div>
                <p className="text-slate-700 leading-relaxed">{note.text}</p>
              </div>
            ))
          )}
        </div>

        {/* Add Note Form */}
        <form onSubmit={handleAddNote} className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={staffNoteInput}
              onChange={(e) => setStaffNoteInput(e.target.value)}
              placeholder="Add an internal work order log or diagnostic note..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Add Note</span>
            </button>
          </div>

          {canSeeInternalNotes && (
            <label className="flex items-center gap-2 text-xs text-slate-500 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={isInternalNote}
                onChange={(e) => setIsInternalNote(e.target.checked)}
                className="rounded text-blue-600 focus:ring-blue-500"
              />
              <span>Mark as Internal Staff Note (Hidden from student view)</span>
            </label>
          )}
        </form>
      </div>

      {/* MODAL 1: Update Status */}
      {showStatusModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-900 mb-1">
              Update Ticket Status
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Updating ticket #{complaint.id} will update timeline and notify the student.
            </p>

            <form onSubmit={handleUpdateStatusSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Select New Status
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    ['Submitted', 'Assigned', 'Accepted', 'In Progress', 'Work Completed', 'Resolved', 'Rejected'] as Status[]
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setSelectedStatus(st)}
                      className={`p-2 rounded-xl text-xs font-semibold border text-center transition-all cursor-pointer ${
                        selectedStatus === st
                          ? 'bg-blue-50 border-blue-500 text-blue-800 ring-2 ring-blue-100'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Status Transition Note
                </label>
                <textarea
                  rows={2}
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Reason or operational context for this status change..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowStatusModal(false)}
                  className="px-3 py-2 text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  Apply Status Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Reassign Department / Staff */}
      {showReassignModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-900 mb-1">
              Reassign Complaint #{complaint.id}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Route work order to a different operational department or staff technician.
            </p>

            <form onSubmit={handleReassignSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Department
                </label>
                <select
                  value={reassignDept}
                  onChange={(e) => setReassignDept(e.target.value as Department)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white outline-none focus:border-blue-500"
                >
                  {DEPARTMENTS_LIST.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Technician Staff Name (Optional)
                </label>
                <input
                  type="text"
                  value={reassignStaffName}
                  onChange={(e) => setReassignStaffName(e.target.value)}
                  placeholder="e.g. David Miller or Jonathan Cole"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReassignModal(false)}
                  className="px-3 py-2 text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  Confirm Reassignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Override Priority with Mandatory Reason (Section 11) */}
      {showPriorityModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-900 mb-1">
              Override Priority for #{complaint.id}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Changing priority adjusts SLA deadline and logs an accountability audit event.
            </p>

            <form onSubmit={handlePriorityOverrideSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Select New Priority Level
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Critical', 'High', 'Medium', 'Low'] as Priority[]).map((pr) => (
                    <button
                      key={pr}
                      type="button"
                      onClick={() => setNewPriority(pr)}
                      className={`p-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        newPriority === pr
                          ? 'bg-blue-50 border-blue-500 text-blue-900 ring-2 ring-blue-100'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {pr}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Override Justification / Reason <span className="text-red-500">* Required</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={priorityOverrideReason}
                  onChange={(e) => setPriorityOverrideReason(e.target.value)}
                  placeholder="State the institutional reason for adjusting AI calculated priority (e.g. Scheduled examination hall, ongoing safety risk)..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPriorityModal(false)}
                  className="px-3 py-2 text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!priorityOverrideReason.trim()}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  Confirm Priority Override
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STUDENT VERIFICATION MODAL */}
      <VerificationModal
        isOpen={showVerificationModal}
        onClose={() => setShowVerificationModal(false)}
        complaintId={complaint.id}
        initialMode={verificationInitialMode}
      />
    </div>
  );
};
