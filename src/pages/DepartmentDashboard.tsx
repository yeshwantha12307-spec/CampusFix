import React, { useState, useMemo } from 'react';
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
  ArrowRightLeft,
  SendHorizontal,
  ExternalLink,
  ShieldCheck,
  UserCheck,
  Wifi,
  Users,
  Briefcase,
  GraduationCap,
  ShieldAlert,
  BarChart3,
  Crown,
  Activity,
  Filter,
  Eye,
  CheckCircle,
  HelpCircle,
  FileCheck2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { PriorityBadge, StatusBadge, DemoDataBadge } from '../components/complaints/StatusBadge';
import { timeAgo, getCategoryBadge, compressImageFile, formatDate } from '../utils/formatters';
import { Department, Status, Complaint, ITStaffName } from '../types';
import { IT_STAFF_RECORDS } from '../data/mamcetItDepartment';
import { CameraCapture } from '../components/CameraCapture';
import { ReassignmentModal } from '../components/admin/ReassignmentModal';
import { CrossDepartmentTag } from '../components/complaints/CrossDepartmentBadge';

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
    currentTenant,
    switchStaffUser,
    isDataLoading,
    dataError,
  } = useApp();
  const { isSupabaseMode, canonicalRole, responsibleTeamId } = useAuth();
  const [actionError, setActionError] = useState<string | null>(null);

  // Active staff selection or currently authenticated staff
  // Default to currentUser's staff identity or Mathumitha Mam (HOD)
  const [selectedStaffFilter, setSelectedStaffFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<
    'my-assigned' | 'urgent' | 'in-progress' | 'due-soon' | 'sla-breached' | 'completed' | 'all'
  >('all');

  const [reassignModalTicket, setReassignModalTicket] = useState<Complaint | null>(null);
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
  const [modalError, setModalError] = useState<string | null>(null);
  const [isModalSubmitting, setIsModalSubmitting] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  // In Supabase mode, RLS already scopes visible complaints to the authenticated user's college/role;
  // staff/technicians additionally default to their own / team queue while HOD/Coordinator/Admin see all.
  const itComplaints = useMemo(() => {
    if (isSupabaseMode) {
      if (canonicalRole === 'RESPONSIBLE_STAFF' || canonicalRole === 'TECHNICIAN') {
        return complaints.filter(
          (c) =>
            c.assigned_staff_id === currentUser?.id ||
            c.assignedTo?.staffId === currentUser?.id ||
            (Boolean(responsibleTeamId) && c.responsible_team_id === responsibleTeamId)
        );
      }
      return complaints;
    }

    return complaints.filter(
      (c) =>
        c.reported_department === 'IT' ||
        c.reportedDepartment === 'IT' ||
        c.responsibleDepartment === 'IT' ||
        c.department === 'IT' ||
        c.department === 'IT Support' ||
        c.department === 'IT Infrastructure' ||
        (c.responsibleStaffName && ['Analraj Sir', 'Mathumitha Mam', 'Lillypet Mam', 'Revathy Mam', 'Priyanka Mam'].includes(c.responsibleStaffName))
    );
  }, [isSupabaseMode, canonicalRole, complaints, currentUser?.id, responsibleTeamId]);

  const currentStaffRole = currentUser?.itStaffRole || currentUser?.designation;
  const isHod = isSupabaseMode
    ? canonicalRole === 'HOD' ||
      canonicalRole === 'COORDINATOR' ||
      canonicalRole === 'IT_ADMIN' ||
      canonicalRole === 'SUPER_ADMIN'
    : currentUser?.itStaffName === 'Mathumitha Mam' ||
      currentUser?.role === 'coordinator' ||
      currentUser?.role === 'admin';

  // Section 6: Comprehensive Real-Time IT Metrics
  const metrics = useMemo(() => {
    const total = itComplaints.length;
    const newComplaints = itComplaints.filter((c) => c.status === 'Submitted' || (c.status as any) === 'New').length;
    const assigned = itComplaints.filter((c) => c.status === 'Assigned' || c.status === 'Accepted').length;
    const inProgress = itComplaints.filter((c) => c.status === 'In Progress').length;
    const resolved = itComplaints.filter((c) => c.status === 'Resolved' || c.status === 'Work Completed').length;
    const pending = itComplaints.filter((c) => c.status !== 'Resolved' && c.status !== 'Work Completed').length;
    const highPriority = itComplaints.filter((c) => (c.priority === 'High' || c.priority === 'Critical') && c.status !== 'Resolved').length;

    // Staff Workload breakdown
    const staffWorkload = {
      analraj: itComplaints.filter((c) => c.responsibleStaffName === 'Analraj Sir'),
      mathumitha: itComplaints.filter((c) => c.responsibleStaffName === 'Mathumitha Mam'),
      lillypet: itComplaints.filter((c) => c.responsibleStaffName === 'Lillypet Mam'),
      revathy: itComplaints.filter((c) => c.responsibleStaffName === 'Revathy Mam'),
      priyanka: itComplaints.filter((c) => c.responsibleStaffName === 'Priyanka Mam'),
    };

    // Category-wise count
    const categoryCounts: Record<string, number> = {};
    itComplaints.forEach((c) => {
      const cat = c.issueCategory || c.category || 'General IT';
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    });

    // Year-wise count
    const yearCounts = {
      '2nd Year': itComplaints.filter((c) => c.reporterYear === '2nd Year').length,
      '3rd Year': itComplaints.filter((c) => c.reporterYear === '3rd Year').length,
      'Final Year': itComplaints.filter((c) => c.reporterYear === 'Final Year').length,
    };

    // Calculate dynamic average resolution time from actual resolved complaints
    const resolvedComplaints = itComplaints.filter(
      (c) => (c.status === 'Resolved' || c.status === 'Work Completed') && (c.resolvedAt || c.resolved_at || c.completedAt)
    );
    let avgResolutionTime = '0h';
    if (resolvedComplaints.length > 0) {
      const totalHours = resolvedComplaints.reduce((acc, c) => {
        const created = new Date(c.createdAt || c.created_at || Date.now()).getTime();
        const resolved = new Date(c.resolvedAt || c.resolved_at || c.completedAt || c.updatedAt || Date.now()).getTime();
        return acc + Math.max(0, (resolved - created) / (1000 * 60 * 60));
      }, 0);
      const avg = totalHours / resolvedComplaints.length;
      avgResolutionTime = avg < 1 ? `${Math.round(avg * 60)} mins` : `${avg.toFixed(1)} hours`;
    }

    return {
      total,
      newComplaints,
      assigned,
      inProgress,
      resolved,
      pending,
      highPriority,
      avgResolutionTime,
      staffWorkload,
      categoryCounts,
      yearCounts,
    };
  }, [itComplaints]);

  // Section 6: LIVE IT ISSUES Stream
  const liveIssues = useMemo(() => {
    return [...itComplaints]
      .filter((c) => c.status !== 'Resolved')
      .slice(0, 4);
  }, [itComplaints]);

  // SLA Calculation helper
  const isSlaBreached = (c: Complaint): boolean => {
    if (c.status === 'Resolved' || c.status === 'Work Completed') return false;
    if (c.sla?.isBreached) return true;
    if (!c.sla?.deadline) return false;
    return new Date().getTime() > new Date(c.sla.deadline).getTime();
  };

  // Staff and Role Filtered List
  const displayedComplaints = useMemo(() => {
    let list = itComplaints;

    // Filter by staff persona if not 'all'
    if (selectedStaffFilter !== 'all') {
      list = list.filter((c) => c.responsibleStaffName === selectedStaffFilter);
    } else if (!isHod && currentUser?.itStaffName) {
      // If regular staff is logged in without explicit "all" override, show only their responsibility
      list = list.filter((c) => c.responsibleStaffName === currentUser.itStaffName);
    }

    // Filter by active tab
    if (activeTab === 'urgent') {
      list = list.filter((c) => (c.priority === 'Critical' || c.priority === 'High') && c.status !== 'Resolved');
    } else if (activeTab === 'in-progress') {
      list = list.filter((c) => c.status === 'In Progress');
    } else if (activeTab === 'due-soon') {
      list = list.filter((c) => {
        if (c.status === 'Resolved') return false;
        if (!c.sla?.deadline) return false;
        const diffMs = new Date(c.sla.deadline).getTime() - Date.now();
        return diffMs > 0 && diffMs <= 4 * 60 * 60 * 1000;
      });
    } else if (activeTab === 'sla-breached') {
      list = list.filter(isSlaBreached);
    } else if (activeTab === 'completed') {
      list = list.filter((c) => c.status === 'Work Completed' || c.status === 'Resolved');
    } else if (activeTab === 'my-assigned') {
      if (isSupabaseMode) {
        list = list.filter(
          (c) =>
            (c.assigned_staff_id === currentUser?.id || c.assignedTo?.staffId === currentUser?.id) &&
            c.status !== 'Resolved'
        );
      } else if (currentUser?.itStaffName) {
        list = list.filter((c) => c.responsibleStaffName === currentUser.itStaffName && c.status !== 'Resolved');
      }
    }

    return list;
  }, [itComplaints, selectedStaffFilter, isHod, currentUser, activeTab, isSupabaseMode]);

  const handleAcceptWorkClick = async (complaintId: string) => {
    if (acceptingId) return;
    setActionError(null);
    setAcceptingId(complaintId);
    try {
      await acceptWork(complaintId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to accept work order.');
    } finally {
      setAcceptingId(null);
    }
  };

  const handleStartWorkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startWorkModalTicket || isModalSubmitting) return;
    setActionError(null);
    setModalError(null);
    setIsModalSubmitting(true);
    try {
      await startWork(startWorkModalTicket.id, beforePhoto || undefined, startWorkNote.trim() || undefined);
      setStartWorkModalTicket(null);
      setBeforePhoto('');
      setStartWorkNote('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to start work on ticket.';
      setModalError(msg);
      setActionError(msg);
    } finally {
      setIsModalSubmitting(false);
    }
  };

  const handleCompleteWorkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeWorkModalTicket || isModalSubmitting) return;
    if (!afterPhoto.trim()) {
      setModalError('A post-repair verification photo proof is required.');
      return;
    }
    setActionError(null);
    setModalError(null);
    setIsModalSubmitting(true);
    try {
      await completeWork(
        completeWorkModalTicket.id,
        afterPhoto.trim(),
        completeSummary.trim() || 'Work completed and verified on-site'
      );
      setCompleteWorkModalTicket(null);
      setAfterPhoto('');
      setCompleteSummary('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to mark work completed.';
      setModalError(msg);
      setActionError(msg);
    } finally {
      setIsModalSubmitting(false);
    }
  };

  const handleSendQuickNote = async (e: React.FormEvent, complaintId: string) => {
    e.preventDefault();
    const note = quickNoteMap[complaintId];
    if (!note || !note.trim()) return;
    setActionError(null);
    try {
      await addStaffNote(complaintId, note.trim(), true);
      setQuickNoteMap((prev) => ({ ...prev, [complaintId]: '' }));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to post note.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {(dataError || actionError) && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center justify-between gap-3">
          <span>{dataError || actionError}</span>
          {actionError && (
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-red-600 underline font-bold cursor-pointer"
            >
              Dismiss
            </button>
          )}
        </div>
      )}
      {isSupabaseMode && isDataLoading && (
        <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-blue-700 font-semibold">
          Syncing assigned complaints from Supabase...
        </div>
      )}
      {/* Top Header with Institutional Brand */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-blue-900/50">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-blue-300 mb-2">
              <Building2 className="w-4 h-4 text-blue-400" />
              <span>M.A.M. College of Engineering and Technology (MAMCET)</span>
              <span>•</span>
              <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30 font-mono">
                dept-it
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Information Technology (IT) Department
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
              Tracks assigned IT department complaints, work order acceptance, repair proof uploads, and escalations.
            </p>
          </div>

          {/* Quick Staff Persona Switcher (Local Demo Mode Only) */}
          {!isSupabaseMode && (
          <div className="bg-white/10 backdrop-blur-md p-3 rounded-2xl border border-white/15">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-300 block mb-2">
              Switch IT Staff Persona:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'mathumitha', name: 'Mathumitha Mam', role: 'IT HOD', icon: Crown },
                { key: 'analraj', name: 'Analraj Sir', role: 'Network/Infra', icon: Wifi },
                { key: 'lillypet', name: 'Lillypet Mam', role: '2nd Yr Coord', icon: GraduationCap },
                { key: 'revathy', name: 'Revathy Mam', role: '3rd Yr Coord', icon: Users },
                { key: 'priyanka', name: 'Priyanka Mam', role: 'Final Yr / Placement', icon: Briefcase },
              ].map((staff) => {
                const isActive = currentUser?.itStaffName === staff.name;
                const IconComponent = staff.icon;
                return (
                  <button
                    key={staff.key}
                    type="button"
                    onClick={() => {
                      switchStaffUser(staff.key);
                      setSelectedStaffFilter('all');
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-md ring-2 ring-white/50'
                        : 'bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white'
                    }`}
                  >
                    <IconComponent className="w-3.5 h-3.5" />
                    <span>{staff.name}</span>
                    <span className="text-[9px] opacity-75 hidden sm:inline">({staff.role})</span>
                  </button>
                );
              })}
            </div>
          </div>
          )}
        </div>
      </div>

      {/* Section 6: Real-Time Department KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-slate-500 block mb-0.5">Total</span>
          <span className="text-xl sm:text-2xl font-black text-slate-900 font-mono">{metrics.total}</span>
          <span className="text-[9px] text-slate-400 block mt-0.5">IT Tickets</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-blue-600 block mb-0.5">New</span>
          <span className="text-xl sm:text-2xl font-black text-blue-600 font-mono">{metrics.newComplaints}</span>
          <span className="text-[9px] text-slate-400 block mt-0.5">Awaiting Triage</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-indigo-600 block mb-0.5">Assigned</span>
          <span className="text-xl sm:text-2xl font-black text-indigo-600 font-mono">{metrics.assigned}</span>
          <span className="text-[9px] text-slate-400 block mt-0.5">Staff Dispatched</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-amber-600 block mb-0.5">In Progress</span>
          <span className="text-xl sm:text-2xl font-black text-amber-600 font-mono">{metrics.inProgress}</span>
          <span className="text-[9px] text-slate-400 block mt-0.5">Actively Working</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-emerald-600 block mb-0.5">Resolved</span>
          <span className="text-xl sm:text-2xl font-black text-emerald-600 font-mono">{metrics.resolved}</span>
          <span className="text-[9px] text-slate-400 block mt-0.5">Verified Closed</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-purple-600 block mb-0.5">Pending</span>
          <span className="text-xl sm:text-2xl font-black text-purple-600 font-mono">{metrics.pending}</span>
          <span className="text-[9px] text-slate-400 block mt-0.5">Open Queue</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-rose-600 block mb-0.5">High Priority</span>
          <span className="text-xl sm:text-2xl font-black text-rose-600 font-mono">{metrics.highPriority}</span>
          <span className="text-[9px] text-slate-400 block mt-0.5">Critical SLA</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-teal-600 block mb-0.5">Avg Time</span>
          <span className="text-xl sm:text-2xl font-black text-teal-700 font-mono">{metrics.avgResolutionTime}</span>
          <span className="text-[9px] text-slate-400 block mt-0.5">Resolution</span>
        </div>
      </div>

      {/* Section 6: LIVE IT ISSUES Stream */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500" />
            </span>
            <h2 className="text-sm font-black tracking-wider uppercase text-slate-900">
              LIVE IT ISSUES
            </h2>
          </div>
          <span className="text-xs text-slate-400 font-medium">Real-time cross-staff stream</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {liveIssues.length === 0 ? (
            <div className="col-span-full p-8 text-center bg-slate-50/60 rounded-2xl border border-dashed border-slate-200">
              <p className="text-xs font-semibold text-slate-500">No active complaints.</p>
              <p className="text-[11px] text-slate-400 mt-1">Live issues will stream here in real-time when submitted.</p>
            </div>
          ) : (
            liveIssues.map((issue) => {
            const isHigh = issue.priority === 'Critical' || issue.priority === 'High';
            const pulseColor = isHigh ? '🔴' : issue.status === 'In Progress' ? '🟡' : '🔵';

            return (
              <div
                key={issue.id}
                onClick={() => onNavigate('complaint-detail', issue.id)}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-blue-50/30 hover:border-blue-300 transition-all cursor-pointer space-y-2 group"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-slate-900 flex items-center gap-1.5 truncate">
                    <span>{pulseColor}</span>
                    <span className="truncate">{issue.issueCategory || issue.category}</span>
                  </span>
                  <span className="text-[10px] text-slate-400 shrink-0">{timeAgo(issue.createdAt)}</span>
                </div>

                <p className="text-xs font-bold text-slate-700 line-clamp-1 group-hover:text-blue-600 transition-colors">
                  {issue.title}
                </p>

                <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                  <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">{issue.location.building} – {issue.location.floor}</span>
                </div>

                <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                  <span className="text-slate-600">
                    Assigned to: <strong className="text-slate-900 font-bold">{issue.responsibleStaffName || 'Analraj Sir'}</strong>
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-blue-100 text-blue-800">
                    {issue.status}
                  </span>
                </div>
              </div>
            );
          }))}
        </div>
      </div>

      {/* Staff Workload and Responsibility Breakdown (Section 2, 6, 7) */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">IT Staff Workload & Responsibility Matrix</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Strict responsibility mappings: Every complaint is matched according to defined roles
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedStaffFilter('all')}
            className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-colors cursor-pointer ${
              selectedStaffFilter === 'all'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Show All Staff ({itComplaints.length})
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {[
            {
              key: 'analraj',
              name: 'Analraj Sir',
              role: 'Network issues in the IT Department',
              desc: 'Network issues in the IT Department',
              designation: 'Not configured',
              tickets: metrics.staffWorkload.analraj,
              color: 'border-blue-200 bg-blue-50/40 text-blue-800',
            },
            {
              key: 'mathumitha',
              name: 'Mathumitha Mam',
              role: 'IT Department HOD',
              desc: 'IT Department HOD',
              designation: 'IT Department HOD',
              tickets: metrics.staffWorkload.mathumitha,
              color: 'border-purple-200 bg-purple-50/40 text-purple-800',
            },
            {
              key: 'lillypet',
              name: 'Lillypet Mam',
              role: '2nd Year Class Coordinator',
              desc: '2nd Year Class Coordinator',
              designation: 'Not configured',
              tickets: metrics.staffWorkload.lillypet,
              color: 'border-emerald-200 bg-emerald-50/40 text-emerald-800',
            },
            {
              key: 'revathy',
              name: 'Revathy Mam',
              role: '3rd Year Class Coordinator',
              desc: '3rd Year Class Coordinator',
              designation: 'Not configured',
              tickets: metrics.staffWorkload.revathy,
              color: 'border-amber-200 bg-amber-50/40 text-amber-800',
            },
            {
              key: 'priyanka',
              name: 'Priyanka Mam',
              role: 'Final Year Class Coordinator',
              desc: 'Final Year Class Coordinator • Placement coordination • Coordination of participation in activities/events outside the college',
              designation: 'Not configured',
              tickets: metrics.staffWorkload.priyanka,
              color: 'border-rose-200 bg-rose-50/40 text-rose-800',
            },
          ].map((staff) => {
            const isSelected = selectedStaffFilter === staff.name;
            const openCount = staff.tickets.filter((t) => t.status !== 'Resolved').length;

            return (
              <div
                key={staff.key}
                onClick={() => setSelectedStaffFilter(isSelected ? 'all' : staff.name)}
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/60 shadow-md ring-2 ring-blue-600/20'
                    : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 font-extrabold text-xs flex items-center justify-center border border-blue-200 shrink-0">
                      {staff.name.slice(0, 2)}
                    </div>
                    <div>
                      <h3 className="text-xs font-black text-slate-900">{staff.name}</h3>
                      <span className="text-[10px] font-bold text-blue-700 block">{staff.role}</span>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-snug line-clamp-2">{staff.desc}</p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <div className="text-[10px] text-slate-500">
                    Active: <strong className="text-slate-900 font-mono font-bold text-xs">{openCount}</strong>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {isSelected ? 'Filtering' : 'Filter →'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Year-Wise and Category-Wise Distribution Breakdown (Section 6) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Year-Wise Distribution */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-blue-600" />
              Year-Wise Issue Distribution
            </h3>
            <span className="text-[11px] text-slate-400 font-medium">Class coordinator routing</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
              <span className="text-[10px] font-bold text-emerald-800 uppercase block">2nd Year</span>
              <span className="text-lg font-black text-emerald-900 font-mono">{metrics.yearCounts['2nd Year']} issues</span>
              <span className="text-[9px] text-emerald-700 block mt-0.5">Lillypet Mam</span>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
              <span className="text-[10px] font-bold text-amber-800 uppercase block">3rd Year</span>
              <span className="text-lg font-black text-amber-900 font-mono">{metrics.yearCounts['3rd Year']} issues</span>
              <span className="text-[9px] text-amber-700 block mt-0.5">Revathy Mam</span>
            </div>

            <div className="p-3 rounded-xl bg-rose-50 border border-rose-100">
              <span className="text-[10px] font-bold text-rose-800 uppercase block">Final Year</span>
              <span className="text-lg font-black text-rose-900 font-mono">{metrics.yearCounts['Final Year']} issues</span>
              <span className="text-[9px] text-rose-700 block mt-0.5">Priyanka Mam</span>
            </div>
          </div>
        </div>

        {/* Category-Wise Distribution */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-indigo-600" />
              Category-Wise Issues
            </h3>
            <span className="text-[11px] text-slate-400 font-medium">Domain categorization</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {Object.entries(metrics.categoryCounts).map(([cat, count]) => (
              <div
                key={cat}
                className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center gap-2"
              >
                <span className="font-bold text-slate-700">{cat}</span>
                <span className="px-1.5 py-0.2 rounded-md bg-blue-100 text-blue-800 font-mono font-bold text-[10px]">
                  {count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filter Tabs & Complaint Feed (Section 6 & 7) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {[
              { id: 'all', label: 'All IT Tickets' },
              { id: 'my-assigned', label: 'My Assigned' },
              { id: 'urgent', label: 'Urgent (High/Critical)' },
              { id: 'in-progress', label: 'In Progress' },
              { id: 'due-soon', label: 'Due Soon (<4h)' },
              { id: 'sla-breached', label: 'SLA Breached' },
              { id: 'completed', label: 'Completed & Verified' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3 py-1.5 text-xs font-extrabold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-xs text-slate-500 font-medium">
            Showing <strong className="text-slate-900 font-bold">{displayedComplaints.length}</strong> complaints
            {selectedStaffFilter !== 'all' && ` (Assigned to: ${selectedStaffFilter})`}
          </div>
        </div>

        {/* Complaints List with Comprehensive Responsibility Trail (Section 3 & 12) */}
        <div className="space-y-4">
          {displayedComplaints.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-3xl border border-slate-200 p-8 space-y-3">
              <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto" />
              <h3 className="text-base font-bold text-slate-900">No active complaints.</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                There are currently no active complaints matching this view.
              </p>
            </div>
          ) : (
            displayedComplaints.map((c) => {
              const isBreached = isSlaBreached(c);
              const isAssignedToCurrent = currentUser?.itStaffName && c.responsibleStaffName === currentUser.itStaffName;

              return (
                <div
                  key={c.id}
                  className={`bg-white rounded-2xl border p-5 transition-all shadow-xs hover:shadow-md space-y-4 ${
                    isBreached ? 'border-red-300 ring-1 ring-red-300/50' : 'border-slate-200'
                  }`}
                >
                  {/* Top Bar: Ticket Number, Badges, SLA */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black text-slate-800">{c.id}</span>
                      <PriorityBadge priority={c.priority} />
                      <StatusBadge status={c.status} />
                      {c.isEscalatedToHod && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-red-100 text-red-800 border border-red-200 flex items-center gap-1">
                          <Flame className="w-3 h-3 text-red-600 animate-pulse" />
                          Escalated to HOD
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>Assigned {timeAgo(c.assignedTime || c.createdAt)}</span>
                      </div>
                      {c.sla?.deadline && (
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                            isBreached ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {isBreached ? 'SLA OVERDUE' : `SLA Target: ${formatDate(c.sla.deadline)}`}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Section 3 & 12: Clear Responsibility Audit Trail */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Left: Problem Details & Location */}
                    <div className="space-y-2">
                      <h3
                        onClick={() => onNavigate('complaint-detail', c.id)}
                        className="text-base font-extrabold text-slate-900 hover:text-blue-600 cursor-pointer transition-colors"
                      >
                        {c.title}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{c.description}</p>

                      <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <div className="flex items-center gap-1 font-medium">
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {c.location.building}, {c.location.floor} ({c.location.room})
                          </span>
                        </div>
                        <div className="flex items-center gap-1 font-medium">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            Reported by <strong>{c.reportedBy?.name || 'Student'}</strong> (
                            {c.reporterYear || 'IT Student'})
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Responsibility Assignment Box */}
                    <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[10px] font-bold uppercase text-slate-500">Responsible Personnel</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                          {c.responsibleStaffRole || 'IT Staff'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                          {(c.responsibleStaffName || 'Analraj Sir')[0]}
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-slate-900">
                            {c.responsibleStaffName || 'Analraj Sir'}
                          </h4>
                          <p className="text-[10px] text-slate-500 font-medium">
                            Role: {c.responsibleStaffRole || 'Network / IT Infrastructure'}
                          </p>
                        </div>
                      </div>

                      {c.aiReasoningSummary && (
                        <div className="text-[11px] text-slate-600 bg-white p-2 rounded-lg border border-slate-100 flex items-start gap-1.5">
                          <Sparkles className="w-3 h-3 text-blue-600 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">
                            <strong>Routing Rationale:</strong> {c.aiReasoningSummary}
                          </span>
                        </div>
                      )}

                      {c.escalationReason && (
                        <div className="text-[11px] text-red-700 bg-red-50 p-2 rounded-lg border border-red-200 flex items-start gap-1.5">
                          <AlertTriangle className="w-3 h-3 text-red-600 shrink-0 mt-0.5" />
                          <span>{c.escalationReason}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Resolution Proof & Verification Status */}
                  {(c.resolutionProof || c.afterPhoto?.url) && (
                    <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <img
                          src={c.resolutionProof || c.afterPhoto?.url}
                          alt="Resolution Proof"
                          onClick={() => setSelectedPhotoModal(c.resolutionProof || c.afterPhoto?.url || '')}
                          className="w-12 h-12 rounded-lg object-cover cursor-pointer border border-emerald-300"
                        />
                        <div>
                          <span className="text-xs font-bold text-emerald-900 block">Resolution Proof Attached</span>
                          <span className="text-[10px] text-emerald-700">
                            Verification: <strong>{c.verificationStatus || 'Pending Verification'}</strong>
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedPhotoModal(c.resolutionProof || c.afterPhoto?.url || '')}
                        className="text-xs font-bold text-emerald-700 hover:text-emerald-900 flex items-center gap-1 cursor-pointer"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        Inspect Proof
                      </button>
                    </div>
                  )}

                  {/* Workflow Actions */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {(c.status === 'Submitted' || c.status === 'Assigned' || c.status === 'Reopened') && (
                        <button
                          type="button"
                          disabled={acceptingId === c.id}
                          onClick={() => handleAcceptWorkClick(c.id)}
                          className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {acceptingId === c.id ? 'Accepting...' : 'Accept Work Order'}
                        </button>
                      )}

                      {c.status === 'Accepted' && (
                        <button
                          type="button"
                          onClick={() => {
                            setModalError(null);
                            setBeforePhoto('');
                            setStartWorkNote('');
                            setStartWorkModalTicket(c);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          Start Work (Photo)
                        </button>
                      )}

                      {c.status === 'In Progress' && (
                        <button
                          type="button"
                          onClick={() => {
                            setModalError(null);
                            setAfterPhoto('');
                            setCompleteSummary('');
                            setCompleteWorkModalTicket(c);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Complete Work &amp; Upload Evidence
                        </button>
                      )}

                      {c.status !== 'Resolved' &&
                        c.status !== 'Rejected' &&
                        c.status !== 'Work Completed' &&
                        c.status !== 'Student Verification' && (
                          <button
                            type="button"
                            onClick={() => setReassignModalTicket(c)}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            Reassign
                          </button>
                        )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate('complaint-detail', c.id)}
                      className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                    >
                      <span>Full Audit Trail</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Start Work Modal */}
      {startWorkModalTicket && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Play className="w-4 h-4 text-amber-600" />
                Commence Work: {startWorkModalTicket.id}
              </h3>
              <button onClick={() => setStartWorkModalTicket(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleStartWorkSubmit} className="space-y-4">
              {modalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{modalError}</span>
                </div>
              )}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Pre-Repair Notes</label>
                <textarea
                  value={startWorkNote}
                  onChange={(e) => setStartWorkNote(e.target.value)}
                  placeholder="Note initial inspection findings or equipment needed..."
                  className="w-full text-xs p-3 rounded-xl border border-slate-200 outline-none focus:border-blue-500 h-20"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Before-Condition Photo (Optional)</label>
                {beforePhoto ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 mb-2">
                    <img src={beforePhoto} alt="Before inspection" className="w-full h-36 object-cover" />
                    <button
                      type="button"
                      onClick={() => setBeforePhoto('')}
                      className="absolute top-2 right-2 p-1 bg-rose-600 text-white rounded-md text-xs font-bold"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsCameraActive('before')}
                    className="w-full py-2.5 rounded-xl border-2 border-dashed border-slate-300 text-xs font-bold text-slate-600 hover:border-blue-500 flex items-center justify-center gap-1.5"
                  >
                    <Camera className="w-4 h-4 text-blue-600" />
                    Capture Device Camera Photo
                  </button>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isModalSubmitting}
                  onClick={() => {
                    setModalError(null);
                    setStartWorkModalTicket(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isModalSubmitting}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white cursor-pointer"
                >
                  {isModalSubmitting ? 'Starting Work...' : 'Commence Work'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complete Work Modal */}
      {completeWorkModalTicket && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Complete Work: {completeWorkModalTicket.id}
              </h3>
              <button onClick={() => setCompleteWorkModalTicket(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCompleteWorkSubmit} className="space-y-4">
              {modalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{modalError}</span>
                </div>
              )}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Resolution Summary</label>
                <textarea
                  value={completeSummary}
                  onChange={(e) => setCompleteSummary(e.target.value)}
                  placeholder="Describe repair actions taken (e.g. replaced router switch port, adjusted schedule)..."
                  className="w-full text-xs p-3 rounded-xl border border-slate-200 outline-none focus:border-blue-500 h-20"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Post-Repair Verification Proof Photo (Required)
                </label>
                {afterPhoto ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 mb-2">
                    <img src={afterPhoto} alt="After repair" className="w-full h-36 object-cover" />
                    <button
                      type="button"
                      onClick={() => setAfterPhoto('')}
                      className="absolute top-2 right-2 p-1 bg-rose-600 text-white rounded-md text-xs font-bold"
                    >
                      Retake
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setIsCameraActive('after')}
                      className="w-full py-2.5 rounded-xl border-2 border-dashed border-slate-300 text-xs font-bold text-slate-600 hover:border-emerald-500 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-4 h-4 text-emerald-600" />
                      Capture Post-Repair Evidence Photo
                    </button>
                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        placeholder="Or enter resolution image URL..."
                        value={afterPhoto}
                        onChange={(e) => setAfterPhoto(e.target.value)}
                        className="w-full text-xs p-2.5 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                      />
                      {!isSupabaseMode && (
                        <button
                          type="button"
                          onClick={() => setAfterPhoto('https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=800&auto=format&fit=crop&q=80')}
                          className="shrink-0 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                        >
                          Sample Proof
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isModalSubmitting}
                  onClick={() => {
                    setModalError(null);
                    setCompleteWorkModalTicket(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isModalSubmitting || !afterPhoto.trim()}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white cursor-pointer"
                >
                  {isModalSubmitting ? 'Submitting Proof...' : 'Submit For Verification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Camera Capture Modal */}
      {isCameraActive && (
        <CameraCapture
          onCapture={(dataUrl) => {
            if (isCameraActive === 'before') {
              setBeforePhoto(dataUrl);
            } else {
              setAfterPhoto(dataUrl);
            }
            setIsCameraActive(null);
          }}
          onClose={() => setIsCameraActive(null)}
        />
      )}

      {/* Photo Preview Modal */}
      {selectedPhotoModal && (
        <div
          onClick={() => setSelectedPhotoModal(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="max-w-2xl w-full bg-slate-900 rounded-3xl overflow-hidden p-2 shadow-2xl">
            <img src={selectedPhotoModal} alt="Preview" className="w-full max-h-[80vh] object-contain rounded-2xl" />
          </div>
        </div>
      )}

      {/* Reassignment Modal */}
      {reassignModalTicket && (
        <ReassignmentModal
          complaint={reassignModalTicket}
          isOpen={true}
          onClose={() => setReassignModalTicket(null)}
        />
      )}
    </div>
  );
};
