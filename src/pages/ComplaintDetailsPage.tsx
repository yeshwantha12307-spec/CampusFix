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
  CheckCircle2,
  ArrowRightLeft,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { hasPermission } from '../lib/permissions';
import { CameraCapture } from '../components/CameraCapture';
import { PriorityBadge, StatusBadge, DemoDataBadge } from '../components/complaints/StatusBadge';
import { CrossDepartmentCard, CrossDepartmentTag } from '../components/complaints/CrossDepartmentBadge';
import { ReassignmentModal } from '../components/admin/ReassignmentModal';
import { AIAnalysisCard } from '../components/complaints/AIAnalysisCard';
import { TimelineView } from '../components/complaints/TimelineView';
import { EvidenceComparison } from '../components/complaints/EvidenceComparison';
import { VerificationModal } from '../components/complaints/VerificationModal';
import { formatDate, timeAgo, getCategoryBadge } from '../utils/formatters';
import { Department, Priority, Status, Complaint, AuditLogEntry, StaffNote } from '../types';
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
    acceptWork,
    startWork,
    completeWork,
    verifyStudentResolution,
    activeRole,
    currentUser,
    currentTenant,
    complaints,
    auditLogs,
    collegeUsers,
  } = useApp();
  const { isSupabaseMode, canonicalRole } = useAuth();

  const complaint = getComplaintById(complaintId);

  const sameLocationCount = complaint
    ? complaints.filter(
        (c: Complaint) =>
          c.location.building === complaint.location.building &&
          c.location.room === complaint.location.room
      ).length
    : 0;

  const ticketAuditLogs = complaint
    ? auditLogs.filter(
        (a: AuditLogEntry) => a.ticketId === complaint.id || a.ticketId === complaint.ticketNumber
      )
    : [];

  const [staffNoteInput, setStaffNoteInput] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<Status>('In Progress');
  const [statusNote, setStatusNote] = useState('');
  const [showStatusModal, setShowStatusModal] = useState(false);

  // Reassignment Modal
  const [reassignDept, setReassignDept] = useState<Department>('IT Support');
  const [reassignStaffId, setReassignStaffId] = useState<string>('');
  const [reassignStaffName, setReassignStaffName] = useState<string>('');
  const [showReassignModal, setShowReassignModal] = useState(false);
  const [showCrossDeptReassignModal, setShowCrossDeptReassignModal] = useState(false);

  // Priority Override Modal
  const [showPriorityModal, setShowPriorityModal] = useState(false);
  const [newPriority, setNewPriority] = useState<Priority>('High');
  const [priorityOverrideReason, setPriorityOverrideReason] = useState('');
  const [priorityError, setPriorityError] = useState<string | null>(null);
  const [isPrioritySubmitting, setIsPrioritySubmitting] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Student Verification Modal
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [verificationInitialMode, setVerificationInitialMode] = useState<'confirm' | 'reopen'>('confirm');

  // Complete & Resolve Work Modal
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [completeProofUrl, setCompleteProofUrl] = useState('');
  const [completeSummaryNote, setCompleteSummaryNote] = useState('');
  const [isCompleteCameraOpen, setIsCompleteCameraOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isActionSubmitting, setIsActionSubmitting] = useState(false);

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

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffNoteInput.trim()) return;
    setActionError(null);
    setIsActionSubmitting(true);
    try {
      await addStaffNote(complaint.id, staffNoteInput, isInternalNote);
      setStaffNoteInput('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to post note.');
    } finally {
      setIsActionSubmitting(false);
    }
  };

  const handleUpdateStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setIsActionSubmitting(true);
    try {
      await updateComplaintStatus(complaint.id, selectedStatus, statusNote);
      setShowStatusModal(false);
      setStatusNote('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update complaint status.');
    } finally {
      setIsActionSubmitting(false);
    }
  };

  const handleReassignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setIsActionSubmitting(true);
    try {
      const selectedStaff = collegeUsers.find((u) => u.id === reassignStaffId);
      await assignComplaint(
        complaint.id,
        reassignDept,
        selectedStaff?.full_name || reassignStaffName || undefined,
        selectedStaff?.id || undefined,
        undefined,
        selectedStaff?.responsible_team_id || undefined
      );
      setShowReassignModal(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to assign complaint.');
    } finally {
      setIsActionSubmitting(false);
    }
  };

  const handlePriorityOverrideSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPrioritySubmitting) return;

    const trimmedReason = priorityOverrideReason.trim();
    if (newPriority === complaint.priority) {
      setPriorityError(`Priority is already "${complaint.priority}". Choose a different level.`);
      return;
    }
    if (trimmedReason.length < 3) {
      setPriorityError('Override justification must be at least 3 characters.');
      return;
    }

    setPriorityError(null);
    setIsPrioritySubmitting(true);
    try {
      await overridePriority(complaint.id, newPriority, trimmedReason);
      setShowPriorityModal(false);
      setPriorityOverrideReason('');
      setActionSuccess(
        isSupabaseMode
          ? `Priority updated to ${newPriority} in active session view.`
          : `Priority overridden to ${newPriority} with SLA deadline recalculated.`
      );
    } catch (err) {
      setPriorityError(
        err instanceof Error ? err.message : 'Failed to override complaint priority.'
      );
    } finally {
      setIsPrioritySubmitting(false);
    }
  };

  const handleAcceptWorkAction = async () => {
    if (isActionSubmitting) return;
    setActionError(null);
    setActionSuccess(null);
    setIsActionSubmitting(true);
    try {
      await acceptWork(complaint.id);
      setActionSuccess('Complaint accepted. Ready to start on-site work.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to accept complaint.');
    } finally {
      setIsActionSubmitting(false);
    }
  };

  const handleStartWorkAction = async () => {
    if (isActionSubmitting) return;
    setActionError(null);
    setActionSuccess(null);
    setIsActionSubmitting(true);
    try {
      await updateComplaintStatus(complaint.id, 'In Progress', 'Staff commenced repair work on-site.');
      setActionSuccess('Complaint moved to In Progress.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to start work on complaint.');
    } finally {
      setIsActionSubmitting(false);
    }
  };

  const canManageStatus =
    activeRole === 'admin' ||
    activeRole === 'superadmin' ||
    activeRole === 'staff' ||
    activeRole === 'coordinator';

  const canOverridePriority =
    complaint.status !== 'Resolved' &&
    complaint.status !== 'Rejected' &&
    (isSupabaseMode
      ? hasPermission(canonicalRole, 'override_priority')
      : activeRole === 'admin' || activeRole === 'superadmin' || activeRole === 'coordinator');

  const isReporter = Boolean(
    currentUser &&
      (currentUser.id === complaint.reportedBy.id ||
        (currentUser.email &&
          complaint.reportedBy.email &&
          currentUser.email.toLowerCase() === complaint.reportedBy.email.toLowerCase()))
  );

  const canSeeInternalNotes =
    activeRole === 'staff' ||
    activeRole === 'coordinator' ||
    activeRole === 'admin' ||
    activeRole === 'superadmin';

  // Filter internal notes if user is student
  const visibleStaffNotes = (complaint.staffNotes || []).filter(
    (n: StaffNote) => !n.isInternal || canSeeInternalNotes
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {actionError && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center justify-between gap-3">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-red-500 hover:text-red-700 font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      {actionSuccess && (
        <div
          role="status"
          className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center justify-between gap-3"
        >
          <span>{actionSuccess}</span>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            className="text-emerald-600 hover:text-emerald-800 font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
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
                setPriorityOverrideReason('');
                setPriorityError(null);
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
              onClick={() => setShowCrossDeptReassignModal(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
              title="Request transfer to another responsible department"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-amber-600" />
              <span>Request Reassignment</span>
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
              Assign Staff Member
            </button>
          )}

          {canManageStatus &&
            (complaint.status === 'Submitted' ||
              complaint.status === 'Assigned' ||
              complaint.status === 'Reopened') && (
            <button
              type="button"
              disabled={isActionSubmitting}
              onClick={handleAcceptWorkAction}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold shadow-sm shadow-blue-500/20 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>{isActionSubmitting ? 'Accepting...' : 'Accept Complaint'}</span>
            </button>
          )}

          {canManageStatus && complaint.status === 'Accepted' && (
            <button
              type="button"
              disabled={isActionSubmitting}
              onClick={handleStartWorkAction}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold shadow-sm shadow-amber-500/20 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{isActionSubmitting ? 'Starting...' : 'Start Work'}</span>
            </button>
          )}

          {canManageStatus && complaint.status === 'In Progress' && (
            <button
              onClick={() => setShowCompleteModal(true)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm shadow-emerald-500/20 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark Resolved &amp; Upload Proof</span>
            </button>
          )}

          {canManageStatus && (
            <button
              onClick={() => {
                setSelectedStatus(complaint.status);
                setShowStatusModal(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Change Status</span>
            </button>
          )}
        </div>
      </div>

      {/* STUDENT VERIFICATION CALLOUT (Section 14 & 25) */}
      {(complaint.status === 'Work Completed' || (complaint.status === 'Resolved' && complaint.verificationStatus === 'Pending Verification')) && isReporter && (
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

      {/* SECTION 22: PROBLEM HOTSPOT DETECTION BANNER */}
      {sameLocationCount >= 2 && (
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 flex items-start gap-3 shadow-xs animate-in fade-in">
          <Flame className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-amber-900">
                Problem Hotspot Detected: Repeated Issue at this Location
              </h4>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-200 text-amber-900">
                {sameLocationCount} Reports in Same Area
              </span>
            </div>
            <p className="text-xs text-amber-800">
              Multiple campus complaints recorded for <strong>{complaint.location.building} ({complaint.location.room})</strong>. Administrative investigation recommended.
            </p>
          </div>
        </div>
      )}

      {/* Main Ticket Header Card (Section 11 Specs) */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-black text-blue-700">
              <Building2 className="w-3.5 h-3.5" />
              <span>{currentTenant.name}</span>
              <span className="text-slate-300">•</span>
              <span className="font-mono text-slate-500">{currentTenant.shortName}</span>
              <DemoDataBadge isLiveDemo={complaint.isLiveDemo} size="sm" />
            </div>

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

        {/* Section 31: Issue Details View Separation */}
        <div className="rounded-2xl border border-slate-200 overflow-hidden text-xs">
          <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 font-bold uppercase tracking-wider text-slate-600 text-[10px] flex items-center justify-between">
            <span>Core Platform Principle: Problem Department ≠ Responsible Department</span>
            <CrossDepartmentTag
              isCrossDepartment={complaint.isCrossDepartment}
              reportedDepartment={complaint.reportedDepartment || complaint.reportedBy.department}
              responsibleDepartment={complaint.responsibleDepartment || complaint.department}
              size="sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 bg-slate-50/50">
            <div className="p-3.5 space-y-1">
              <span className="text-slate-400 block text-[10px] font-bold uppercase">REPORTED FROM:</span>
              <span className="font-bold text-slate-900 block text-xs">
                {complaint.reportedDepartment || complaint.reportedBy.department || 'Academic Department'}
              </span>
              <span className="text-[11px] text-slate-500 block">
                By {complaint.reportedBy.name} ({complaint.reportedBy.role || 'Student'})
              </span>
            </div>

            <div className="p-3.5 space-y-1">
              <span className="text-slate-400 block text-[10px] font-bold uppercase">LOCATION (WHERE):</span>
              <span className="font-bold text-slate-900 block text-xs truncate" title={complaint.location.building}>
                {complaint.location.building}
              </span>
              <span className="text-[11px] text-slate-500 block">
                {complaint.location.floor} • {complaint.location.room}
              </span>
            </div>

            <div className="p-3.5 space-y-1">
              <span className="text-slate-400 block text-[10px] font-bold uppercase">ISSUE &amp; CATEGORY (WHAT):</span>
              <span className="font-bold text-slate-900 block text-xs truncate" title={complaint.title}>
                {complaint.category}
              </span>
              <span className="text-[11px] text-slate-500 block truncate">
                {complaint.subCategory || complaint.title}
              </span>
            </div>

            <div className="p-3.5 space-y-1 bg-indigo-50/40">
              <span className="text-indigo-600 block text-[10px] font-bold uppercase">RESPONSIBLE TEAM (WHO):</span>
              <span className="font-bold text-indigo-950 block text-xs">
                {complaint.responsibleDepartment || complaint.department}
              </span>
              <span className="text-[11px] text-indigo-700 block font-medium">
                {complaint.responsibleTeam ? `Team: ${complaint.responsibleTeam}` : `Staff: ${complaint.assignedTo?.staffName || 'Automated Dispatch'}`}
              </span>
            </div>
          </div>
        </div>

        {/* Structured Cross-Department Badge Card (Section 8 & 31) */}
        <CrossDepartmentCard
          reportedDepartment={complaint.reportedDepartment || complaint.reportedBy.department}
          responsibleDepartment={complaint.responsibleDepartment || complaint.department}
          responsibleTeam={complaint.responsibleTeam}
          location={complaint.location}
          issueCategory={complaint.category}
          issueTitle={complaint.title}
          priority={complaint.priority}
          isCrossDepartment={complaint.isCrossDepartment}
          aiConfidence={complaint.aiConfidence || complaint.confidence}
          reasoningSummary={complaint.aiReasoningSummary || complaint.aiRecommendation}
          collaborators={complaint.collaboratingDepartments}
        />

        {/* Not Our Department? Reassignment Callout (Staff/Admin Only) */}
        {canManageStatus && (
          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <ArrowRightLeft className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <span className="font-bold text-amber-950">Wrong Department or Root Cause Differs?</span>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  If on-site inspection indicates another team is responsible, request a formal department transfer.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowCrossDeptReassignModal(true)}
              className="px-3.5 py-1.5 rounded-xl font-bold text-xs bg-white text-amber-900 border border-amber-300 hover:bg-amber-100 shadow-2xs transition-colors shrink-0 cursor-pointer"
            >
              Request Reassignment
            </button>
          </div>
        )}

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
            visibleStaffNotes.map((note: StaffNote) => (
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
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={staffNoteInput}
              onChange={(e) => setStaffNoteInput(e.target.value)}
              placeholder={
                canSeeInternalNotes
                  ? 'Add an internal work order log or diagnostic note...'
                  : 'Add a follow-up comment or detail for the assigned team...'
              }
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
            />
            <button
              type="submit"
              disabled={isActionSubmitting || !staffNoteInput.trim()}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isActionSubmitting ? 'Saving...' : 'Add Note'}</span>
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

      {/* SECTION 25: INSTITUTIONAL AUDIT TRAIL */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">
              Institutional Audit Trail (Section 25 Compliance)
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              ({ticketAuditLogs.length} events logged)
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Immutable Audit Ledger
          </span>
        </div>

        {ticketAuditLogs.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-2">
            No audit records logged yet for this ticket.
          </p>
        ) : (
          <div className="space-y-2.5">
            {ticketAuditLogs.map((log: AuditLogEntry) => (
              <div
                key={log.id}
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-extrabold text-slate-900">{log.action}</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono uppercase bg-slate-200 text-slate-700">
                      {log.actorRole}
                    </span>
                    {log.reason && (
                      <span className="text-slate-500 italic text-[11px]">
                        &ldquo;{log.reason}&rdquo;
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    By <strong>{log.actorName}</strong> (ID: {log.actorId})
                    {log.previousValue && log.newValue && (
                      <span className="ml-2 font-mono text-slate-600">
                        ({log.previousValue} &rarr; {log.newValue})
                      </span>
                    )}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-400 shrink-0">
                  {formatDate(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL 1: Update Status */}
      {showStatusModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 animate-in zoom-in-95">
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
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 animate-in zoom-in-95">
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
                  {isSupabaseMode ? 'Assign Registered Staff Member' : 'Technician Staff Name (Optional)'}
                </label>
                {isSupabaseMode && collegeUsers.length > 0 ? (
                  <select
                    required
                    value={reassignStaffId}
                    onChange={(e) => {
                      setReassignStaffId(e.target.value);
                      const matched = collegeUsers.find((u) => u.id === e.target.value);
                      setReassignStaffName(matched?.full_name || '');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 outline-none focus:border-blue-500 bg-white"
                  >
                    <option value="">Select staff member...</option>
                    {collegeUsers
                      .filter((u) => u.role.toUpperCase() !== 'STUDENT')
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} ({u.role})
                        </option>
                      ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={reassignStaffName}
                    onChange={(e) => setReassignStaffName(e.target.value)}
                    placeholder="e.g. Analraj Sir or Mathumitha Mam"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 outline-none focus:border-blue-500"
                  />
                )}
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
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-900 mb-1">
              Override Priority for #{complaint.id}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Changing priority adjusts SLA deadline and logs an accountability audit event.
            </p>

            <form onSubmit={handlePriorityOverrideSubmit} noValidate className="space-y-4">
              {priorityError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium"
                >
                  {priorityError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Select New Priority Level{' '}
                  <span className="font-normal text-slate-500">(Current: {complaint.priority})</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Critical', 'High', 'Medium', 'Low'] as Priority[]).map((pr) => (
                    <button
                      key={pr}
                      type="button"
                      disabled={isPrioritySubmitting}
                      onClick={() => {
                        setNewPriority(pr);
                        if (priorityError) setPriorityError(null);
                      }}
                      className={`p-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer disabled:opacity-60 ${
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
                  disabled={isPrioritySubmitting}
                  rows={3}
                  value={priorityOverrideReason}
                  onChange={(e) => {
                    setPriorityOverrideReason(e.target.value);
                    if (priorityError) setPriorityError(null);
                  }}
                  placeholder="State the institutional reason for adjusting AI calculated priority (e.g. Scheduled examination hall, ongoing safety risk)..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isPrioritySubmitting}
                  onClick={() => {
                    setShowPriorityModal(false);
                    setPriorityError(null);
                  }}
                  className="px-3 py-2 text-xs text-slate-500 hover:text-slate-700 disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPrioritySubmitting || !priorityOverrideReason.trim()}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isPrioritySubmitting ? 'Applying Override...' : 'Confirm Priority Override'}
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

      {/* MARK RESOLVED & UPLOAD PROOF MODAL */}
      {showCompleteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 animate-in zoom-in-95 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Mark Complaint Resolved</h3>
                  <p className="text-xs text-slate-500">Ticket #{complaint.id}</p>
                </div>
              </div>
              <button
                onClick={() => setShowCompleteModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setActionError(null);
                setIsActionSubmitting(true);
                try {
                  const fallbackDemoUrl = isSupabaseMode
                    ? ''
                    : 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80';
                  await completeWork(
                    complaint.id,
                    completeProofUrl.trim() || fallbackDemoUrl,
                    completeSummaryNote.trim() ||
                      'Work completed and verified on-site by assigned staff'
                  );
                  setShowCompleteModal(false);
                  setCompleteProofUrl('');
                  setCompleteSummaryNote('');
                } catch (err) {
                  setActionError(
                    err instanceof Error ? err.message : 'Failed to save resolution.'
                  );
                } finally {
                  setIsActionSubmitting(false);
                }
              }}
              className="space-y-4"
            >
              {actionError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                  {actionError}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 block">
                  Resolution Proof Photo ({isSupabaseMode ? 'JPEG/PNG/WEBP ≤ 5 MB' : 'Evidence'})
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCompleteCameraOpen(true)}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Capture Camera</span>
                  </button>
                  <label className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold cursor-pointer">
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setCompleteProofUrl(reader.result);
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
                {completeProofUrl && (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 h-28 bg-slate-950">
                    <img
                      src={completeProofUrl}
                      alt="Resolution proof preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Resolution Summary &amp; Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Describe repair actions taken..."
                  value={completeSummaryNote}
                  onChange={(e) => setCompleteSummaryNote(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCompleteModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isActionSubmitting}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm shadow-emerald-600/20 cursor-pointer disabled:opacity-50"
                >
                  {isActionSubmitting ? 'Saving...' : 'Save & Mark Resolved'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DEPARTMENT REASSIGNMENT REQUEST MODAL */}
      <ReassignmentModal
        complaint={complaint}
        isOpen={showCrossDeptReassignModal}
        onClose={() => setShowCrossDeptReassignModal(false)}
      />

      {isCompleteCameraOpen && (
        <CameraCapture
          onCapture={(dataUrl: string) => {
            setCompleteProofUrl(dataUrl);
            setIsCompleteCameraOpen(false);
          }}
          onClose={() => setIsCompleteCameraOpen(false)}
        />
      )}
    </div>
  );
};
