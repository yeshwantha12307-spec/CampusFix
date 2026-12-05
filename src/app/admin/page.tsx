// ==============================================================================
// CAMPUSFIX AI — DEDICATED ADMIN OPERATIONS PORTAL (/admin)
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// Strictly restricted to ADMIN; STUDENT/FACULTY redirect to /dashboard
// ==============================================================================

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import {
  isAdminRole,
  isAwaitingReporterConfirmation,
  isVerifiedClosedStatus,
  normalizeRole,
  normalizeTicketStatus,
  setStoredUser,
} from '@/lib/auth';
import {
  ProblemTicket,
  StatusHistoryItem,
  User,
} from '@/types';
import type { GaScheduleResult } from '@/lib/scheduler/geneticScheduler';
import { RoleBadge, StatusBadge } from '@/components/ui/StatusBadge';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { PulseBeacon } from '@/components/ui/PulseBeacon';
import { TicketLifecycleStepper } from '@/components/tickets/TicketStageTimeline';
import { PortalDashboardSkeleton } from '@/components/ui/PageSkeleton';
import { EvidenceImage } from '@/components/ui/EvidenceImage';
import { CampusRegistryManager } from '@/components/admin/CampusRegistryManager';
import {
  AlertCircle,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  Eye,
  FileCheck,
  Filter,
  MapPin,
  Monitor,
  Play,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';

export default function AdminPortalPage() {
  const router = useRouter();
  const [adminView, setAdminView] = useState<'tickets' | 'registry'>('tickets');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [tickets, setTickets] = useState<ProblemTicket[]>([]);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [floorFilter, setFloorFilter] = useState<string>('ALL');

  // Resolve & Upload Proof Modal state
  const [resolveTarget, setResolveTarget] = useState<ProblemTicket | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [proofStorageUri, setProofStorageUri] = useState<string>('');
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string>('');
  const [isUploadingProof, setIsUploadingProof] = useState(false);
  const [isSubmittingTransition, setIsSubmittingTransition] = useState(false);

  // Evidence Photos & Status Timeline Modal state
  const [inspectTarget, setInspectTarget] = useState<ProblemTicket | null>(null);
  const [inspectHistory, setInspectHistory] = useState<StatusHistoryItem[]>([]);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<{ url: string; caption: string } | null>(
    null
  );

  // Genetic Algorithm Batch Dispatch Optimizer state
  const [gaSchedule, setGaSchedule] = useState<GaScheduleResult | null>(null);
  const [gaDurationMs, setGaDurationMs] = useState<number | null>(null);
  const [isOptimizingGa, setIsOptimizingGa] = useState(false);

  const loadAdminPortal = useCallback(
    async (silent = false) => {
      if (silent) {
        setIsRefreshing(true);
      }
      try {
        const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
        if (!meRes.ok) {
          setStoredUser(null);
          router.replace('/login?redirect=/admin');
          return;
        }

        const meData = await meRes.json();
        if (!meData.success || !meData.user) {
          router.replace('/login?redirect=/admin');
          return;
        }

        const normalizedUser: User = {
          ...meData.user,
          role: normalizeRole(meData.user.role),
        };

        if (!isAdminRole(normalizedUser.role)) {
          router.replace('/dashboard');
          return;
        }

        setCurrentUser(normalizedUser);
        setStoredUser(normalizedUser);

        const ticketRes = await fetch('/api/tickets', { cache: 'no-store' });
        if (ticketRes.ok) {
          const ticketData = await ticketRes.json();
          setTickets(ticketData.tickets || []);
        }
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [router]
  );

  useEffect(() => {
    loadAdminPortal();
  }, [loadAdminPortal]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void loadAdminPortal(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [loadAdminPortal]);

  useEffect(() => {
    if (!resolveTarget && !inspectTarget && !lightboxPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxPhoto) {
          setLightboxPhoto(null);
          return;
        }
        setResolveTarget(null);
        setInspectTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resolveTarget, inspectTarget, lightboxPhoto]);

  const handleMarkInProgress = async (ticket: ProblemTicket) => {
    setNotice(null);
    setIsSubmittingTransition(true);
    const previousTickets = tickets;
    setTickets((prev) =>
      prev.map((item) =>
        item.id === ticket.id
          ? {
              ...item,
              status: 'IN_PROGRESS',
              resolutionStatus: 'IN_PROGRESS',
            }
          : item
      )
    );
    try {
      const res = await fetch(`/api/tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'START_WORK',
          status: 'IN_PROGRESS',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setTickets(previousTickets);
        setNotice({
          type: 'error',
          message: data.error || 'Could not update ticket to IN_PROGRESS.',
        });
        return;
      }
      if (data.ticket) {
        setTickets((prev) =>
          prev.map((item) => (item.id === ticket.id ? { ...item, ...data.ticket } : item))
        );
      }
      setNotice({
        type: 'success',
        message: `Ticket ${ticket.ticketId} marked IN_PROGRESS.`,
      });
      router.refresh();
      void loadAdminPortal(true);
    } catch {
      setTickets(previousTickets);
      setNotice({
        type: 'error',
        message: 'Network error updating ticket status.',
      });
    } finally {
      setIsSubmittingTransition(false);
    }
  };

  const handleProofFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setNotice(null);
    if (file.size > 5 * 1024 * 1024) {
      setNotice({
        type: 'error',
        message: 'Proof photo exceeds the 5 MB limit.',
      });
      return;
    }

    setIsUploadingProof(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (resolveTarget?.id) {
        formData.append('problemId', resolveTarget.id);
      }
      formData.append('evidenceType', 'after');
      const res = await fetch('/api/storage/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setNotice({
          type: 'error',
          message: data.error || 'Failed to upload evidence photo.',
        });
        return;
      }

      setProofStorageUri(data.storageUri || data.path || data.url);
      setProofPreviewUrl(data.previewUrl || data.url);
    } catch {
      setNotice({
        type: 'error',
        message: 'Network error uploading proof image.',
      });
    } finally {
      setIsUploadingProof(false);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveTarget) return;

    if (resolutionNotes.trim().length < 5) {
      setNotice({
        type: 'error',
        message: 'Resolution notes must be at least 5 characters.',
      });
      return;
    }

    if (!proofStorageUri) {
      setNotice({
        type: 'error',
        message: 'After-work evidence photo is mandatory before marking resolved.',
      });
      return;
    }

    const currentTarget = resolveTarget;
    const trimmedNotes = resolutionNotes.trim();
    const submittedProofUrl = proofPreviewUrl || proofStorageUri;
    const previousTickets = tickets;

    setIsSubmittingTransition(true);
    setNotice(null);
    setTickets((prev) =>
      prev.map((item) =>
        item.id === currentTarget.id
          ? {
              ...item,
              status: 'RESOLVED_BY_STAFF',
              resolutionStatus: 'RESOLVED_PENDING_CONFIRMATION',
              reporterConfirmation: 'PENDING',
              resolutionNotes: trimmedNotes,
              resolutionProofUrl: submittedProofUrl,
            }
          : item
      )
    );
    try {
      const res = await fetch(`/api/tickets/${currentTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'MARK_RESOLVED',
          status: 'RESOLVED_BY_STAFF',
          resolutionNotes: trimmedNotes,
          resolutionProofUrl: proofStorageUri,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setTickets(previousTickets);
        setNotice({
          type: 'error',
          message: data.error || 'Failed to submit resolution proof.',
        });
        return;
      }

      if (data.ticket) {
        setTickets((prev) =>
          prev.map((item) =>
            item.id === currentTarget.id ? { ...item, ...data.ticket } : item
          )
        );
      }

      setNotice({
        type: 'success',
        message: `Ticket ${currentTarget.ticketId} marked RESOLVED_BY_STAFF (Awaiting Reporter Confirmation).`,
      });
      setResolveTarget(null);
      setResolutionNotes('');
      setProofStorageUri('');
      setProofPreviewUrl('');
      router.refresh();
      void loadAdminPortal(true);
    } catch {
      setTickets(previousTickets);
      setNotice({
        type: 'error',
        message: 'Network error while submitting resolution proof.',
      });
    } finally {
      setIsSubmittingTransition(false);
    }
  };

  const openInspectModal = async (ticket: ProblemTicket) => {
    setInspectTarget(ticket);
    setInspectHistory([]);
    setInspectLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticket.id}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.ticket) setInspectTarget(data.ticket);
        if (Array.isArray(data.history)) setInspectHistory(data.history);
      }
    } finally {
      setInspectLoading(false);
    }
  };

  const handleRunGaOptimizer = async () => {
    setNotice(null);
    setIsOptimizingGa(true);
    try {
      const res = await fetch('/api/admin/optimize-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ populationSize: 40, generations: 60 }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.schedule) {
        setNotice({
          type: 'error',
          message: data.error || 'Could not compute optimized dispatch schedule.',
        });
        return;
      }

      setGaSchedule(data.schedule);
      setGaDurationMs(typeof data.durationMs === 'number' ? data.durationMs : null);
      if (data.schedule.assignments.length === 0) {
        setNotice({
          type: 'success',
          message: 'No active pending tickets (SUBMITTED, IN_PROGRESS, or REOPENED) need dispatch scheduling right now.',
        });
      }
    } catch {
      setNotice({
        type: 'error',
        message: 'Network error running Genetic Algorithm scheduler.',
      });
    } finally {
      setIsOptimizingGa(false);
    }
  };

  if (loading || !currentUser) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
        <Header />
        <PortalDashboardSkeleton isAdmin />
        <Footer />
      </div>
    );
  }

  // Exact 4 KPI Counts specified
  const totalReports = tickets.length;
  const pendingActionCount = tickets.filter((t) => {
    if (isVerifiedClosedStatus(t.status, t.resolutionStatus, t.reporterConfirmation)) {
      return false;
    }
    const s = normalizeTicketStatus(t.status, t.resolutionStatus);
    return s === 'SUBMITTED' || s === 'IN_PROGRESS' || s === 'REOPENED';
  }).length;
  const awaitingConfirmationCount = tickets.filter(
    (t) =>
      !isVerifiedClosedStatus(t.status, t.resolutionStatus, t.reporterConfirmation) &&
      isAwaitingReporterConfirmation(t.status)
  ).length;
  const verifiedClosedCount = tickets.filter((t) =>
    isVerifiedClosedStatus(t.status, t.resolutionStatus, t.reporterConfirmation)
  ).length;

  const floors = Array.from(new Set(tickets.map((t) => t.floorName).filter(Boolean)));

  const filteredTickets = tickets.filter((t) => {
    const normStatus = isVerifiedClosedStatus(
      t.status,
      t.resolutionStatus,
      t.reporterConfirmation
    )
      ? 'CONFIRMED'
      : normalizeTicketStatus(t.status, t.resolutionStatus);
    if (statusFilter !== 'ALL' && normStatus !== statusFilter) return false;
    if (severityFilter !== 'ALL' && t.severity !== severityFilter) return false;
    if (floorFilter !== 'ALL' && t.floorName !== floorFilter) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        t.ticketId.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.reporterName.toLowerCase().includes(q) ||
        t.reporterEmail.toLowerCase().includes(q) ||
        t.locationName.toLowerCase().includes(q) ||
        t.categoryName.toLowerCase().includes(q) ||
        (t.assetName || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Clean 3-Bucket Operational Separation across all Student & Faculty reports
  const pendingActiveTickets = filteredTickets.filter((t) => {
    if (isVerifiedClosedStatus(t.status, t.resolutionStatus, t.reporterConfirmation)) {
      return false;
    }
    const s = normalizeTicketStatus(t.status, t.resolutionStatus);
    return s === 'SUBMITTED' || s === 'IN_PROGRESS' || s === 'REOPENED';
  });
  const awaitingConfirmationTickets = filteredTickets.filter(
    (t) =>
      !isVerifiedClosedStatus(t.status, t.resolutionStatus, t.reporterConfirmation) &&
      isAwaitingReporterConfirmation(t.status)
  );
  const verifiedClosedTickets = filteredTickets.filter((t) =>
    isVerifiedClosedStatus(t.status, t.resolutionStatus, t.reporterConfirmation)
  );

  const ticketSections = [
    {
      key: 'pending',
      title: 'Pending & Active Action',
      subtitle: 'SUBMITTED, IN_PROGRESS, and REOPENED student & faculty complaints awaiting IT resolution',
      badgeClass: 'bg-rose-50 text-[#A6192E] border-rose-200',
      dotClass: 'bg-[#A6192E]',
      items: pendingActiveTickets,
    },
    {
      key: 'awaiting',
      title: 'Awaiting Reporter Confirmation',
      subtitle: 'Resolution proof uploaded by Admin; awaiting original reporter sign-off',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      dotClass: 'bg-amber-500',
      items: awaitingConfirmationTickets,
    },
    {
      key: 'closed',
      title: 'Verified Closed',
      subtitle: 'Reporter confirmed work is satisfactory (CONFIRMED)',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      dotClass: 'bg-emerald-600',
      items: verifiedClosedTickets,
    },
  ].filter((sec) => statusFilter === 'ALL' || sec.items.length > 0);

  const renderTicketActions = (t: ProblemTicket, compact = false) => {
    const normStatus = normalizeTicketStatus(t.status);
    const canStartWork =
      normStatus === 'SUBMITTED' || normStatus === 'REOPENED';
    const canResolve =
      normStatus === 'SUBMITTED' ||
      normStatus === 'IN_PROGRESS' ||
      normStatus === 'REOPENED';

    return (
      <div
        className={`flex flex-wrap items-center ${
          compact ? 'gap-2 pt-2 border-t border-slate-100' : 'justify-end gap-1.5'
        }`}
      >
        {canStartWork && (
          <button
            type="button"
            disabled={isSubmittingTransition}
            onClick={() => handleMarkInProgress(t)}
            className={`inline-flex items-center justify-center gap-1 bg-[#0B1B3D] hover:bg-[#162B57] text-white font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
              compact ? 'flex-1 text-xs py-2 px-3' : 'text-[11px] px-2.5 py-1.5'
            }`}
          >
            <Play className="w-3 h-3" />
            <span>In Progress</span>
          </button>
        )}

        {canResolve && (
          <button
            type="button"
            onClick={() => {
              setResolveTarget(t);
              setResolutionNotes('');
              setProofStorageUri('');
              setProofPreviewUrl('');
            }}
            className={`inline-flex items-center justify-center gap-1 bg-[#A6192E] hover:bg-[#831222] text-white font-semibold rounded-lg transition-colors cursor-pointer ${
              compact ? 'flex-1 text-xs py-2 px-3' : 'text-[11px] px-2.5 py-1.5'
            }`}
          >
            <FileCheck className="w-3 h-3" />
            <span>{compact ? 'Resolve & Proof' : 'Resolve & Upload Proof'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => openInspectModal(t)}
          className={`inline-flex items-center justify-center gap-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold rounded-lg transition-colors cursor-pointer ${
            compact ? 'w-full text-xs py-2 px-3' : 'text-[11px] px-2.5 py-1.5'
          }`}
        >
          <Eye className="w-3 h-3" />
          <span>Photos &amp; Timeline</span>
        </button>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Institutional Admin Header Card */}
        <div className="bg-[#0B1B3D] text-white rounded-2xl border-b-4 border-[#A6192E] p-5 sm:p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-red-300">
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>MAMCET IT Department • Operations Command</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black uppercase font-serif tracking-tight">
              CampusFix Admin Portal
            </h1>
            <p className="text-xs text-slate-300 break-all sm:truncate">
              Signed in as <span className="font-bold text-white">{currentUser.fullName}</span> (
              <span className="font-mono">{currentUser.email}</span>)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {adminView === 'tickets' && (
              <button
                type="button"
                onClick={() => void loadAdminPortal(true)}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 disabled:opacity-60 text-white border border-white/20 text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isRefreshing ? 'Syncing...' : 'Refresh Tickets'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Top-Level Admin Portal View Switcher */}
        <div className="bg-white rounded-xl border border-slate-200 p-1.5 shadow-2xs inline-flex flex-wrap w-full sm:w-auto gap-1.5">
          <button
            type="button"
            onClick={() => {
              setAdminView('tickets');
              setNotice(null);
            }}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 text-xs font-bold px-4 py-2.5 rounded-lg transition-all cursor-pointer ${
              adminView === 'tickets'
                ? 'bg-[#0B1B3D] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#0B1B3D] hover:bg-slate-50'
            }`}
          >
            <Wrench className="w-3.5 h-3.5 shrink-0" />
            <span>Ticket Operations</span>
            <span
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                adminView === 'tickets'
                  ? 'bg-[#A6192E] text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {pendingActionCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAdminView('registry');
              setNotice(null);
            }}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 text-xs font-bold px-4 py-2.5 rounded-lg transition-all cursor-pointer ${
              adminView === 'registry'
                ? 'bg-[#A6192E] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#0B1B3D] hover:bg-slate-50'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            <span>Campus Rooms &amp; In-Charge Registry</span>
          </button>
        </div>

        {/* Notice Banner */}
        {notice && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
              notice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-start gap-2">
              {notice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span>{notice.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-slate-400 hover:text-slate-600 font-bold"
            >
              ×
            </button>
          </div>
        )}

        {adminView === 'registry' ? (
          <CampusRegistryManager onNotice={setNotice} />
        ) : (
          <>

        {/* 4 Required Operational KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Total Reports',
              value: totalReports,
              sub: 'All submitted facility tickets',
              tone: 'text-[#0B1B3D]',
              cardClass: 'bg-white border-slate-200 hover:border-[#0B1B3D]/25',
              barClass: 'bg-[#0B1B3D]',
            },
            {
              label: 'Pending Action',
              value: pendingActionCount,
              sub: 'SUBMITTED / IN_PROGRESS',
              tone: 'text-[#A6192E]',
              cardClass: 'bg-white border-slate-200 hover:border-[#A6192E]/35',
              barClass: 'bg-[#A6192E]',
              pulse: pendingActionCount > 0,
            },
            {
              label: 'Awaiting Reporter Confirmation',
              value: awaitingConfirmationCount,
              sub: 'AWAITING_CONFIRMATION',
              tone: 'text-amber-900',
              cardClass: 'bg-amber-50/50 border-amber-300 hover:border-amber-400',
              barClass: 'bg-amber-600',
              pulse: awaitingConfirmationCount > 0,
            },
            {
              label: 'Verified Closed',
              value: verifiedClosedCount,
              sub: 'CONFIRMED by reporter',
              tone: 'text-emerald-800',
              cardClass: 'bg-emerald-50/40 border-emerald-200 hover:border-emerald-300',
              barClass: 'bg-emerald-600',
            },
          ].map((kpi, idx) => (
            <div
              key={kpi.label}
              style={{ animationDelay: `${idx * 55}ms` }}
              className={`relative overflow-hidden group p-5 rounded-xl border shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md animate-fade-in-up h-full flex flex-col justify-between ${kpi.cardClass}`}
            >
              <span
                aria-hidden="true"
                className={`absolute top-0 inset-x-0 h-[3px] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out ${kpi.barClass}`}
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  {kpi.label}
                </span>
                {kpi.pulse && <PulseBeacon tone="crimson" size="xs" />}
              </div>
              <div className={`text-3xl font-black mt-1.5 font-mono ${kpi.tone}`}>
                <AnimatedNumber value={kpi.value} />
              </div>
              <div className="text-[11px] text-slate-500 mt-1">{kpi.sub}</div>
            </div>
          ))}
        </div>

        {/* Search & Filter Bar */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by Ticket ID, Reporter, Floor/Zone, Category..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex items-center text-slate-500 font-semibold mr-1">
                <Filter className="w-3.5 h-3.5 mr-1" />
                <span>Filters:</span>
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium max-w-full min-w-0 flex-1 sm:flex-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="AWAITING_CONFIRMATION">Awaiting Confirmation</option>
                <option value="CONFIRMED">Verified Closed (CONFIRMED)</option>
                <option value="REOPENED">Reopened</option>
              </select>

              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium max-w-full min-w-0 flex-1 sm:flex-none"
              >
                <option value="ALL">All Severities</option>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>

              {floors.length > 0 && (
                <select
                  value={floorFilter}
                  onChange={(e) => setFloorFilter(e.target.value)}
                  className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium max-w-full min-w-0 flex-1 sm:flex-none"
                >
                  <option value="ALL">All Floors</option>
                  {floors.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              )}

              {(statusFilter !== 'ALL' ||
                severityFilter !== 'ALL' ||
                floorFilter !== 'ALL' ||
                searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('ALL');
                    setSeverityFilter('ALL');
                    setFloorFilter('ALL');
                    setSearchQuery('');
                  }}
                  className="text-[#A6192E] font-bold hover:underline px-2 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* AI & Genetic Algorithm Dispatch Optimizer Panel */}
        <section className="bg-white rounded-xl border border-[#0B1B3D]/20 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 bg-gradient-to-r from-[#0B1B3D] via-[#132954] to-[#0B1B3D] text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-red-300">
                <Cpu className="w-3.5 h-3.5 shrink-0" />
                <span>Evolutionary Multi-Technician Batch Scheduler</span>
              </div>
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight">
                AI &amp; GA Dispatch Optimizer
              </h2>
              <p className="text-[11px] text-slate-300 max-w-2xl">
                Optimizes dispatch across active complaints ({pendingActionCount} pending) by SLA urgency, technician specialty fit, inter-floor travel, and workload balance.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {gaSchedule && (
                <button
                  type="button"
                  onClick={() => {
                    setGaSchedule(null);
                    setGaDurationMs(null);
                  }}
                  className="text-xs font-semibold text-slate-200 hover:text-white bg-white/10 hover:bg-white/20 px-3 py-2 rounded-lg transition-colors cursor-pointer"
                >
                  Clear Plan
                </button>
              )}
              <button
                type="button"
                disabled={isOptimizingGa}
                onClick={handleRunGaOptimizer}
                className="inline-flex items-center gap-2 bg-[#A6192E] hover:bg-[#851223] disabled:opacity-60 text-white font-bold text-xs px-4 py-2.5 rounded-lg shadow-sm transition-all cursor-pointer"
              >
                <Sparkles className={`w-4 h-4 ${isOptimizingGa ? 'animate-spin' : ''}`} />
                <span>
                  {isOptimizingGa
                    ? 'Running 60 GA Generations...'
                    : 'Optimize Schedule (Genetic Algorithm)'}
                </span>
              </button>
            </div>
          </div>

          {gaSchedule && (
            <div className="p-4 sm:p-5 space-y-4 bg-slate-50/60">
              {/* Evolutionary Metrics Badges */}
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 font-mono font-bold bg-[#0B1B3D] text-white px-2.5 py-1 rounded-full">
                  Generations: {gaSchedule.generationsRun}
                </span>
                <span className="inline-flex items-center gap-1 font-mono font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 px-2.5 py-1 rounded-full">
                  Fitness Score: {gaSchedule.fitnessScore}
                </span>
                <span className="inline-flex items-center gap-1 font-mono font-bold bg-rose-50 text-[#A6192E] border border-rose-200 px-2.5 py-1 rounded-full">
                  Floor Travel: {gaSchedule.totalTravelFloors} floor hops
                </span>
                <span className="inline-flex items-center gap-1 font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full">
                  Workload Balance: {gaSchedule.workloadBalanceScore}%
                </span>
                <span className="inline-flex items-center gap-1 font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-full">
                  SLA Risk Reduction: {gaSchedule.slaRiskReductionPct}%
                </span>
                {gaDurationMs !== null && (
                  <span className="inline-flex items-center gap-1 font-mono text-slate-500 bg-white border border-slate-200 px-2.5 py-1 rounded-full ml-auto">
                    Computed in {gaDurationMs} ms
                  </span>
                )}
              </div>

              {gaSchedule.assignments.length === 0 ? (
                <div className="bg-white rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  All active queues are clear — zero pending tickets to schedule.
                </div>
              ) : (
                <>
                  {/* Desktop Optimized Dispatch Table */}
                  <div className="hidden md:block bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                            <th className="py-2.5 px-3.5">Seq</th>
                            <th className="py-2.5 px-3.5">Ticket &amp; Issue</th>
                            <th className="py-2.5 px-3.5">Recommended Technician</th>
                            <th className="py-2.5 px-3.5">Location / Floor</th>
                            <th className="py-2.5 px-3.5">Severity</th>
                            <th className="py-2.5 px-3.5 text-right">Est. Completion Window</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {gaSchedule.assignments.map((item) => {
                            const matchedTicket = tickets.find(
                              (t) => t.id === item.ticketId
                            );
                            return (
                              <tr
                                key={item.ticketId}
                                className="hover:bg-slate-50/70 transition-colors"
                              >
                                <td className="py-3 px-3.5 whitespace-nowrap">
                                  <span className="inline-flex items-center justify-center font-mono font-black text-xs bg-[#0B1B3D] text-white px-2 py-0.5 rounded">
                                    #{item.sequenceOrder}
                                  </span>
                                </td>
                                <td className="py-3 px-3.5 max-w-[240px]">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        matchedTicket && openInspectModal(matchedTicket)
                                      }
                                      className="font-mono font-bold text-[#0B1B3D] hover:text-[#A6192E] hover:underline cursor-pointer"
                                    >
                                      {item.ticketNumber}
                                    </button>
                                    <span className="text-[10px] font-mono text-slate-400">
                                      P{item.priorityScore}
                                    </span>
                                  </div>
                                  <div className="text-slate-700 font-semibold line-clamp-1">
                                    {item.title}
                                  </div>
                                </td>
                                <td className="py-3 px-3.5">
                                  <div className="font-bold text-slate-900">
                                    {item.technicianName}
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {item.teamName}
                                  </div>
                                </td>
                                <td className="py-3 px-3.5">
                                  <div className="font-medium text-slate-800">
                                    {item.locationName}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-500">
                                    Floor {item.floorNumber}
                                  </div>
                                </td>
                                <td className="py-3 px-3.5 whitespace-nowrap">
                                  <SeverityBadge severity={item.severity} size="sm" />
                                </td>
                                <td className="py-3 px-3.5 text-right whitespace-nowrap font-mono font-bold text-[#0B1B3D]">
                                  +{item.estimatedStartMins} → +{item.estimatedCompletionMins} mins
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Mobile Optimized Dispatch Cards */}
                  <div className="md:hidden space-y-2.5">
                    {gaSchedule.assignments.map((item) => (
                      <div
                        key={item.ticketId}
                        className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2 text-xs shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black bg-[#0B1B3D] text-white px-2 py-0.5 rounded">
                              #{item.sequenceOrder}
                            </span>
                            <span className="font-mono font-bold text-[#0B1B3D]">
                              {item.ticketNumber}
                            </span>
                          </div>
                          <SeverityBadge severity={item.severity} size="sm" />
                        </div>
                        <div className="font-bold text-slate-800">{item.title}</div>
                        <div className="text-[11px] text-slate-600">
                          Tech: <strong className="text-slate-900">{item.technicianName}</strong> ({item.teamName})
                        </div>
                        <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                          <span className="text-slate-500">
                            {item.locationName} (Floor {item.floorNumber})
                          </span>
                          <span className="font-mono font-bold text-[#A6192E]">
                            +{item.estimatedCompletionMins} mins
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* 3-Section Operational Complaint Queue */}
        {filteredTickets.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center space-y-2">
            <Wrench className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-[#0B1B3D]">
              {tickets.length === 0
                ? 'No campus complaints logged yet.'
                : 'No tickets match your active filters.'}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Submitted Student and Faculty complaints appear here automatically for triage, work tracking, and proof upload.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {ticketSections.map((section) => (
              <section key={section.key} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-2.5 h-2.5 rounded-full shrink-0 mt-1.5 sm:mt-0 ${section.dotClass}`}
                    />
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-base font-extrabold text-[#0B1B3D] tracking-tight break-words">
                        {section.title}
                      </h2>
                      <p className="text-[11px] text-slate-500 break-words">{section.subtitle}</p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center font-mono font-bold text-xs px-2.5 py-1 rounded-full border ${section.badgeClass}`}
                  >
                    {section.items.length}
                  </span>
                </div>

                {section.items.length === 0 ? (
                  <div className="bg-white rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-400">
                    No complaints currently in {section.title.toLowerCase()}.
                  </div>
                ) : (
                  <>
                    {/* Desktop Complaints Table */}
                    <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                              <th className="py-3 px-4">Ticket ID</th>
                              <th className="py-3 px-4">Reporter &amp; Role</th>
                              <th className="py-3 px-4">Location (Floor / Zone)</th>
                              <th className="py-3 px-4">Category &amp; Issue</th>
                              <th className="py-3 px-4">Severity</th>
                              <th className="py-3 px-4">Status</th>
                              <th className="py-3 px-4 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {section.items.map((t) => (
                              <tr
                                key={t.id}
                                className="hover:bg-slate-50/70 transition-colors align-top"
                              >
                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <span className="font-mono font-bold text-[#0B1B3D] block">
                                    {t.ticketId}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    {new Date(t.createdAt).toLocaleDateString()}
                                  </span>
                                </td>

                                <td className="py-3.5 px-4 min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-bold text-slate-900 break-words">
                                      {t.reporterName}
                                    </span>
                                    <RoleBadge role={t.reporterRole} />
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-500 mt-0.5 break-all max-w-[200px]">
                                    {t.reporterEmail}
                                  </div>
                                </td>

                                <td className="py-3.5 px-4 min-w-0">
                                  <div className="font-semibold text-slate-800 break-words">
                                    {t.locationName}
                                  </div>
                                  <div className="text-[10px] text-slate-500 break-words">
                                    {t.floorName} • {t.buildingName}
                                  </div>
                                </td>

                                <td className="py-3.5 px-4 max-w-[240px]">
                                  <div className="font-semibold text-[#A6192E] text-[11px]">
                                    {t.categoryName}
                                  </div>
                                  <div className="font-bold text-slate-800 line-clamp-1">
                                    {t.title}
                                  </div>
                                  {t.assetName && (
                                    <div className="text-[10px] text-slate-500 mt-0.5">
                                      Asset: {t.assetName}
                                    </div>
                                  )}
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <SeverityBadge severity={t.severity} size="sm" />
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <StatusBadge status={t.status} size="sm" />
                                </td>

                                <td className="py-3.5 px-4 text-right">
                                  {renderTicketActions(t)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Mobile Card Queue */}
                    <div className="md:hidden space-y-3">
                      {section.items.map((t) => (
                        <div
                          key={t.id}
                          className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3 text-xs min-w-0"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-bold text-[#0B1B3D] truncate">
                              {t.ticketId}
                            </span>
                            <StatusBadge status={t.status} size="sm" />
                          </div>

                          <div className="min-w-0">
                            <h3 className="font-bold text-slate-900 break-words">{t.title}</h3>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-slate-600">
                              <span className="break-words">{t.reporterName}</span>
                              <RoleBadge role={t.reporterRole} />
                              <span>•</span>
                              <span className="break-words">
                                {t.floorName} / {t.locationName}
                              </span>
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 mt-0.5 break-all">
                              {t.reporterEmail}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="text-[11px] font-semibold text-[#A6192E] break-words">
                              {t.categoryName}
                            </span>
                            <SeverityBadge severity={t.severity} size="sm" />
                          </div>

                          {renderTicketActions(t, true)}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
            ))}
          </div>
        )}
          </>
        )}
      </main>

      {/* ========================================================================= */}
      {/* RESOLVE & UPLOAD PROOF MODAL                                              */}
      {/* ========================================================================= */}
      {resolveTarget && (
        <div
          onClick={() => setResolveTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg lg:max-w-2xl mx-4 max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3 gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#A6192E]">
                    {resolveTarget.ticketId}
                  </span>
                  <RoleBadge role={resolveTarget.reporterRole} />
                </div>
                <h3 className="text-base font-bold text-[#0B1B3D] mt-0.5 break-words">
                  Resolve &amp; Upload After-Work Proof
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 break-words">
                  {resolveTarget.title} • {resolveTarget.floorName} / {resolveTarget.locationName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResolveTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {resolveTarget.photoUrl && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Reporter Submitted Before Photo
                </div>
                <EvidenceImage
                  src={resolveTarget.photoUrl}
                  alt="Complaint before repair"
                  className="max-h-40 rounded-lg border border-slate-200 object-cover"
                  fallbackClassName="max-w-sm"
                />
              </div>
            )}

            <form onSubmit={handleResolveSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Mandatory Resolution Notes <span className="text-red-600">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Describe the completed maintenance/repair work and verification tests..."
                  className="w-full p-3 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Mandatory After-Work Evidence Photo <span className="text-red-600">*</span>
                </label>
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <label className="flex-1 w-full border-2 border-dashed border-slate-300 hover:border-[#0B1B3D] rounded-xl p-4 text-center cursor-pointer bg-slate-50 hover:bg-slate-100 transition-colors">
                    <Camera className="w-6 h-6 text-slate-400 mx-auto mb-1" />
                    <span className="font-bold text-[#0B1B3D] block">
                      {isUploadingProof
                        ? 'Uploading evidence securely...'
                        : 'Click to upload after-repair proof photo'}
                    </span>
                    <span className="text-[10px] text-slate-500 block mt-0.5">
                      JPG, PNG, or WEBP (Max 5MB)
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleProofFileUpload}
                      className="hidden"
                    />
                  </label>

                  {proofPreviewUrl && (
                    <div className="relative w-28 h-28 rounded-xl overflow-hidden border border-slate-300 shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={proofPreviewUrl}
                        alt="Resolution proof preview"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setProofPreviewUrl('');
                          setProofStorageUri('');
                        }}
                        className="absolute top-1 right-1 bg-rose-600 text-white rounded-full w-5 h-5 text-[10px] font-bold flex items-center justify-center"
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-900 break-words">
                <strong>Non-Negotiable Governance:</strong> Submitting proof transitions the ticket to{' '}
                <span className="font-mono font-bold">AWAITING_CONFIRMATION</span>. Only the reporter (
                <span className="font-mono break-all">{resolveTarget.reporterEmail}</span>) can confirm final closure.
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResolveTarget(null)}
                  className="btn-outline text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmittingTransition ||
                    isUploadingProof ||
                    resolutionNotes.trim().length < 5 ||
                    !proofStorageUri
                  }
                  className="bg-[#A6192E] hover:bg-[#831222] disabled:opacity-45 text-white font-bold text-xs py-2.5 px-5 rounded-lg shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileCheck className="w-4 h-4" />
                  <span>
                    {isSubmittingTransition
                      ? 'Submitting Proof...'
                      : 'Submit Proof & Await Confirmation'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* INSPECT BEFORE/AFTER PHOTOS & TIMELINE MODAL                              */}
      {/* ========================================================================= */}
      {inspectTarget && (
        <div
          onClick={() => setInspectTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg lg:max-w-3xl mx-4 max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 text-xs"
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3 gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-sm text-[#0B1B3D]">
                    {inspectTarget.ticketId}
                  </span>
                  <StatusBadge status={inspectTarget.status} size="sm" />
                  <SeverityBadge severity={inspectTarget.severity} size="sm" />
                  <RoleBadge role={inspectTarget.reporterRole} />
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-1 break-words">
                  {inspectTarget.title}
                </h3>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-1">
                  <span className="inline-flex items-center gap-1 break-words">
                    <MapPin className="w-3.5 h-3.5 text-[#A6192E] shrink-0" />
                    {inspectTarget.floorName} / {inspectTarget.locationName}
                  </span>
                  {inspectTarget.assetName && (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0B1B3D] break-words">
                      <Monitor className="w-3.5 h-3.5 text-[#A6192E] shrink-0" />
                      {inspectTarget.assetName}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInspectTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1 min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 break-words">
                Complaint Description ({inspectTarget.reporterName} •{' '}
                <span className="font-mono break-all">{inspectTarget.reporterEmail}</span>)
              </div>
              <p className="text-slate-800 leading-relaxed break-words">
                {inspectTarget.description}
              </p>
            </div>

            <TicketLifecycleStepper status={inspectTarget.status} />

            {/* Before & After Photo Evidence Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Before Photo (Reporter Evidence)
                </div>
                {inspectTarget.photoUrl ? (
                  <EvidenceImage
                    src={inspectTarget.photoUrl}
                    alt="Before repair photo"
                    onExpand={() =>
                      setLightboxPhoto({
                        url: inspectTarget.photoUrl as string,
                        caption: `${inspectTarget.ticketId} — Before Photo (Reporter Evidence)`,
                      })
                    }
                    wrapperClassName="block w-full text-left cursor-zoom-in group relative overflow-hidden rounded-lg border border-slate-200"
                    className="w-full max-h-56 object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    fallbackClassName="h-32"
                  />
                ) : (
                  <div className="h-32 rounded-lg bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-slate-400 italic">
                    No initial photo uploaded
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  After Photo (Resolution Proof)
                </div>
                {inspectTarget.resolutionProofUrl ? (
                  <EvidenceImage
                    src={inspectTarget.resolutionProofUrl}
                    alt="After repair proof"
                    onExpand={() =>
                      setLightboxPhoto({
                        url: inspectTarget.resolutionProofUrl as string,
                        caption: `${inspectTarget.ticketId} — After Photo (Resolution Proof)`,
                      })
                    }
                    wrapperClassName="block w-full text-left cursor-zoom-in group relative overflow-hidden rounded-lg border border-slate-200"
                    className="w-full max-h-56 object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    fallbackClassName="h-32"
                  />
                ) : (
                  <div className="h-32 rounded-lg bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-slate-400 italic">
                    Pending resolution proof upload
                  </div>
                )}
              </div>
            </div>

            {inspectTarget.resolutionNotes && (
              <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  Resolution Notes
                </div>
                <p className="text-slate-800 italic">&ldquo;{inspectTarget.resolutionNotes}&rdquo;</p>
              </div>
            )}

            {/* Status History Timeline */}
            <div className="space-y-3">
              <div className="font-bold text-[#0B1B3D] uppercase tracking-wider text-[11px] flex items-center justify-between border-b border-slate-100 pb-1.5">
                <span>Status Audit Timeline</span>
                <Clock className="w-3.5 h-3.5 text-slate-400" />
              </div>

              {inspectLoading ? (
                <div className="py-4 text-center text-slate-400">Loading timeline...</div>
              ) : inspectHistory.length === 0 ? (
                <div className="py-4 text-center text-slate-400 italic">
                  Initial status logged at creation.
                </div>
              ) : (
                <div className="relative pl-5 space-y-3 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                  {inspectHistory.map((h) => (
                    <div key={h.id} className="relative">
                      <span className="absolute -left-4 top-1 w-2.5 h-2.5 rounded-full bg-[#0B1B3D] ring-4 ring-white" />
                      <div className="flex items-center justify-between font-bold text-slate-800">
                        <span>{normalizeTicketStatus(h.newStatus)}</span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {new Date(h.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        By {h.changedByName} ({normalizeRole(h.changedByRole)})
                      </div>
                      {h.note && (
                        <p className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded border border-slate-100 mt-1">
                          {h.note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <Link
                href={`/tickets/${inspectTarget.ticketId}`}
                className="inline-flex items-center gap-1.5 text-[#A6192E] font-bold hover:underline"
              >
                <span>Open Full Ticket Page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setInspectTarget(null)}
                className="btn-outline text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Evidence Photo Lightbox Modal */}
      {lightboxPhoto && (
        <div
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg sm:max-w-3xl mx-4 max-h-[90vh] overflow-y-auto p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
              <span className="text-xs font-bold text-[#0B1B3D] truncate">
                {lightboxPhoto.caption}
              </span>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <EvidenceImage
              src={lightboxPhoto.url}
              alt={lightboxPhoto.caption}
              className="w-full max-h-[75vh] object-contain rounded-lg bg-slate-50"
            />
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
