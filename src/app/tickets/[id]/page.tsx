// ==============================================================================
// CAMPUSFIX AI — PROBLEM DETAIL & REPORTER CONFIRMATION INTERFACE
// Non-Negotiable Business Rule: Mandatory Reporter Confirmation for Closure
// ==============================================================================

'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import { db } from '@/lib/db';
import { getStoredUser } from '@/lib/auth';
import { INSTITUTION } from '@/lib/constants';
import {
  CommentItem,
  ProblemTicket,
  StatusHistoryItem,
  User,
} from '@/types';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cpu,
  FileCheck,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  User as UserIcon,
  Wrench,
  MapPin,
  Monitor,
} from 'lucide-react';
import { StatusBadge, DualStatusIndicator } from '@/components/ui/StatusBadge';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import { PulseBeacon } from '@/components/ui/PulseBeacon';
import { TicketLifecycleStepper } from '@/components/tickets/TicketStageTimeline';

export default function TicketDetailPage() {
  const params = useParams();
  const router = useRouter();
  const idOrTicketId = params?.id as string;

  const [ticket, setTicket] = useState<ProblemTicket | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [history, setHistory] = useState<StatusHistoryItem[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);

  // Feedback & Resolution Form States
  const [confirmationFeedback, setConfirmationFeedback] = useState('');
  const [staffResolutionNotes, setStaffResolutionNotes] = useState('');
  const [staffProofUrl, setStaffProofUrl] = useState('');
  const [commentText, setCommentText] = useState('');
  const [isInternalComment, setIsInternalComment] = useState(false);

  const [accessDenied, setAccessDenied] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const loadData = async () => {
    db.init();
    const user = getStoredUser();
    setCurrentUser(user);

    if (!idOrTicketId) return;

    try {
      const res = await fetch(`/api/tickets/${idOrTicketId}`);
      if (res.status === 403) {
        setAccessDenied(true);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        if (data.ticket) {
          setTicket(data.ticket);
          setHistory(data.history || []);
          setComments(data.comments || []);
          return;
        }
      }
    } catch {
      // Fallback to local DB with strict permission check
    }

    const found = db.getProblemById(idOrTicketId);
    if (found) {
      if (user) {
        const isReporter =
          found.reporterId === user.id ||
          found.reporterEmail.toLowerCase() === user.email.toLowerCase();
        const isAdmin = user.role === 'IT_ADMIN' || user.role === 'SUPER_ADMIN';
        const isAssignedStaff =
          found.assignedStaffId === user.id ||
          (user.responsibleTeamId && found.responsibleTeamId === user.responsibleTeamId);

        if (!isReporter && !isAdmin && !isAssignedStaff) {
          setAccessDenied(true);
          return;
        }
      } else {
        setAccessDenied(true);
        return;
      }
      setTicket(found);
      setHistory(db.getStatusHistory(found.id));
      setComments(db.getComments(found.id));
    }
  };

  useEffect(() => {
    loadData();
  }, [idOrTicketId]);

  if (accessDenied) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
        <Header />
        <main className="flex-1 w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-16 text-center">
          <ShieldAlert className="w-12 h-12 text-[#A6192E] mx-auto mb-3" />
          <h2 className="text-xl font-bold text-[#0B1B3D]">Access Restricted</h2>
          <p className="text-xs text-slate-500 mt-1 mb-6">
            Institutional Data Isolation: You do not have permission to access another user&apos;s problem report.
          </p>
          <Link href="/dashboard" className="btn-secondary text-xs">
            Return to Dashboard
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
        <Header />
        <main className="flex-1 w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-16 text-center">
          <AlertCircle className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-[#0B1B3D]">Ticket Not Found</h2>
          <p className="text-xs text-slate-500 mt-1 mb-6">
            No record found matching &quot;{idOrTicketId}&quot;.
          </p>
          <Link href="/track" className="btn-secondary text-xs">
            Return to Track Reports
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  // Permission evaluations
  const isReporter =
    currentUser &&
    (currentUser.id === ticket.reporterId ||
      currentUser.email.toLowerCase() === ticket.reporterEmail.toLowerCase());

  const isAdmin =
    currentUser && (currentUser.role === 'IT_ADMIN' || currentUser.role === 'SUPER_ADMIN');

  const isStaffOrTech =
    currentUser &&
    (currentUser.role === 'RESPONSIBLE_STAFF' ||
      currentUser.role === 'TECHNICIAN' ||
      currentUser.id === ticket.assignedStaffId);

  // 1. REPORTER CONFIRMATION ACTIONS (MANDATORY RULE)
  const handleReporterConfirmation = async (isSatisfied: boolean) => {
    if (!currentUser) return;

    try {
      const res = await fetch('/api/tickets/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: ticket.id,
          isSatisfied,
          feedback: confirmationFeedback,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.ticket) {
        setTicket(data.ticket);
        setHistory(db.getStatusHistory(data.ticket.id));
        setConfirmationFeedback('');
        setNotification({
          type: 'success',
          message: isSatisfied
            ? 'Thank you! You confirmed the resolution. Ticket has been officially closed.'
            : 'Ticket marked as Still Not Resolved. It has been reopened for administrative review.',
        });
        db.submitReporterConfirmation(ticket.id, isSatisfied, confirmationFeedback, currentUser);
        return;
      } else if (!res.ok) {
        setNotification({
          type: 'error',
          message: data.error || 'Failed to submit confirmation.',
        });
        return;
      }
    } catch {
      // Fallback to local
    }

    const result = db.submitReporterConfirmation(
      ticket.id,
      isSatisfied,
      confirmationFeedback,
      currentUser
    );

    if (result.success && result.ticket) {
      setTicket(result.ticket);
      setHistory(db.getStatusHistory(result.ticket.id));
      setConfirmationFeedback('');
      setNotification({
        type: 'success',
        message: isSatisfied
          ? "Thank you! You confirmed the resolution. Ticket has been officially closed."
          : 'Ticket marked as Still Not Resolved. It has been reopened for administrative review.',
      });
    } else {
      setNotification({
        type: 'error',
        message: result.error || 'Failed to submit confirmation.',
      });
    }
  };

  // 2. STAFF WORKFLOW: MARK RESOLVED (DOES NOT CLOSE TICKET)
  const handleStaffMarkResolved = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !staffResolutionNotes.trim()) {
      setNotification({ type: 'error', message: 'Please provide resolution notes describing repairs.' });
      return;
    }

    try {
      const res = await fetch(`/api/tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'MARK_RESOLVED',
          resolutionNotes: staffResolutionNotes.trim(),
          resolutionProofUrl: staffProofUrl.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.ticket) {
        setTicket(data.ticket);
        setHistory(db.getStatusHistory(data.ticket.id));
        setStaffResolutionNotes('');
        setStaffProofUrl('');
        setNotification({
          type: 'success',
          message: 'Marked as resolved by staff! Ticket status is now AWAITING REPORTER CONFIRMATION.',
        });
        db.markResolvedByStaff(ticket.id, staffResolutionNotes.trim(), staffProofUrl.trim() || undefined, currentUser);
        return;
      }
    } catch {
      // Fallback
    }

    const updated = db.markResolvedByStaff(
      ticket.id,
      staffResolutionNotes.trim(),
      staffProofUrl.trim() || undefined,
      currentUser
    );

    if (updated) {
      setTicket(updated);
      setHistory(db.getStatusHistory(updated.id));
      setStaffResolutionNotes('');
      setStaffProofUrl('');
      setNotification({
        type: 'success',
        message: 'Marked as resolved by staff! Ticket status is now AWAITING REPORTER CONFIRMATION.',
      });
    }
  };

  // 3. STAFF WORKFLOW: START WORK
  const handleStartWork = async () => {
    if (!currentUser) return;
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
      if (res.ok && data.success && data.ticket) {
        setTicket(data.ticket);
        setHistory(db.getStatusHistory(data.ticket.id));
        setNotification({ type: 'success', message: 'Work started! Status updated to In Progress.' });
        db.updateProblem(ticket.id, { status: 'IN_PROGRESS' }, currentUser);
        return;
      }
    } catch {
      // Fallback
    }

    const updated = db.updateProblem(
      ticket.id,
      {
        status: 'IN_PROGRESS',
        resolutionStatus: 'IN_PROGRESS',
        assignedStaffId: currentUser.id,
        assignedStaffName: currentUser.fullName,
      },
      currentUser
    );
    if (updated) {
      setTicket(updated);
      setHistory(db.getStatusHistory(updated.id));
      setNotification({ type: 'success', message: 'Work started! Status updated to In Progress.' });
    }
  };

  // 4. ADD COMMENT
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !commentText.trim()) return;

    try {
      const res = await fetch(`/api/tickets/${ticket.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          comment: commentText.trim(),
          isInternalOnly: isInternalComment,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.comment) {
        setComments((prev) => [...prev, data.comment]);
        setCommentText('');
        setNotification({ type: 'success', message: 'Note added to ticket history.' });
        db.addComment(ticket.id, commentText.trim(), isInternalComment, currentUser);
        return;
      }
    } catch {
      // Fallback
    }

    db.addComment(ticket.id, commentText.trim(), isInternalComment, currentUser);
    setComments(db.getComments(ticket.id));
    setCommentText('');
    setNotification({ type: 'success', message: 'Note added to ticket history.' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-6 sm:py-8 space-y-6">
        
        {/* Navigation Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center space-x-2">
            <Link href="/dashboard" className="hover:text-[#0B1B3D]">
              Dashboard
            </Link>
            <span>/</span>
            <span className="font-mono font-bold text-slate-800">{ticket.ticketId}</span>
          </div>

          <Link
            href="/track"
            className="inline-flex items-center text-slate-600 hover:text-[#0B1B3D] font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1" />
            Track Another Ticket
          </Link>
        </div>

        {/* Global Notification */}
        {notification && (
          <div
            className={`p-3 rounded-lg border text-xs flex items-start space-x-2 animate-fade-in ${
              notification.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">{notification.message}</div>
            <button
              onClick={() => setNotification(null)}
              className="text-slate-400 hover:text-slate-700 text-sm font-bold"
            >
              ×
            </button>
          </div>
        )}

        {/* Ticket Header Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-mono text-base sm:text-lg font-black text-[#0B1B3D]">
                  {ticket.ticketId}
                </span>
                <StatusBadge status={ticket.status} size="md" />
                <SeverityBadge severity={ticket.severity} size="sm" />
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-1">
                {ticket.title}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 mt-2">
                <div className="flex items-center text-slate-700">
                  <MapPin className="w-3.5 h-3.5 text-[#A6192E] mr-1 shrink-0" />
                  <span className="font-semibold">
                    {ticket.buildingName} → {ticket.floorName} → {ticket.locationName}
                  </span>
                </div>
                {ticket.assetName && (
                  <div className="inline-flex items-center text-[#0B1B3D] bg-red-50 px-2 py-0.5 rounded border border-red-200">
                    <Monitor className="w-3.5 h-3.5 text-[#A6192E] mr-1 shrink-0" />
                    <span className="font-bold">Affected Asset: {ticket.assetName}</span>
                    {ticket.assetCode && (
                      <span className="font-mono text-[10px] text-slate-500 ml-1">
                        ({ticket.assetCode})
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="text-right text-xs text-slate-500">
              <div>Reported on {new Date(ticket.createdAt).toLocaleDateString()}</div>
              <div className="text-[11px] font-mono text-slate-400">
                {new Date(ticket.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>

          {/* Dual-Status Model Callout */}
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                Current Dual-Status Model:
              </span>
              <DualStatusIndicator
                resolutionStatus={ticket.resolutionStatus}
                reporterConfirmation={ticket.reporterConfirmation}
              />
            </div>

            {ticket.status === 'CLOSED' ? (
              <span className="inline-flex items-center text-xs font-bold text-emerald-700 bg-emerald-100/70 border border-emerald-300 px-2.5 py-1 rounded">
                <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                Officially Closed
              </span>
            ) : ticket.status === 'AWAITING_CONFIRMATION' ? (
              <span className="inline-flex items-center text-xs font-bold text-amber-900 bg-amber-100 border border-amber-300 px-2.5 py-1 rounded animate-pulse-subtle">
                <AlertTriangle className="w-3.5 h-3.5 mr-1 text-amber-700" />
                Awaiting Verification
              </span>
            ) : (
              <span className="text-xs text-slate-500 font-medium">
                Active in Resolution Pipeline
              </span>
            )}
          </div>

          {/* 5-Stage Institutional Resolution Stepper */}
          <TicketLifecycleStepper status={ticket.status} />
        </div>

        {/* ======================================================================= */}
        {/* NON-NEGOTIABLE REPORTER CONFIRMATION CARD                              */}
        {/* Only shown when ticket status is AWAITING_CONFIRMATION                 */}
        {/* ======================================================================= */}
        {ticket.status === 'AWAITING_CONFIRMATION' && (
          <div className="bg-amber-50 rounded-xl border-2 border-amber-400 shadow-md p-6 space-y-4 animate-fade-in">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-full bg-amber-200 text-amber-900 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6 text-amber-800" />
              </div>
              <div className="flex-1">
                <div className="text-xs font-black uppercase tracking-wider text-amber-900">
                  Crucial Institutional Verification
                </div>
                <h3 className="text-base font-bold text-amber-950 mt-0.5">
                  Your reported problem has been marked as resolved. Please verify the solution.
                </h3>
                <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                  Per MAMCET IT Department governance, no ticket is officially closed without physical 
                  verification by the original reporter. Staff and Admins cannot close this report on your behalf.
                </p>
              </div>
            </div>

            {/* Resolution Details Provided by Staff */}
            <div className="bg-white p-4 rounded-lg border border-amber-200 text-xs space-y-2">
              <div className="flex items-center justify-between text-slate-600">
                <span className="font-bold text-[#0B1B3D]">Staff Resolution Report:</span>
                <span className="font-mono text-[11px]">
                  Resolved by: {ticket.resolvedByStaffName || 'Assigned Staff'}
                </span>
              </div>
              <p className="text-slate-800 italic bg-slate-50 p-2.5 rounded border border-slate-200">
                &ldquo;{ticket.resolutionNotes || 'Repairs completed and tested.'}&rdquo;
              </p>
              {ticket.resolutionProofUrl && (
                <div className="pt-1">
                  <span className="text-[11px] font-bold text-slate-500 block mb-1">
                    Staff Resolution Proof:
                  </span>
                  <a
                    href={ticket.resolutionProofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center text-xs text-blue-700 hover:underline"
                  >
                    View resolution proof / inspection photo
                  </a>
                </div>
              )}
            </div>

            {/* Verification Controls: Restricted to Reporter */}
            {isReporter ? (
              <div className="space-y-3 pt-2">
                <label className="block text-xs font-bold text-amber-950 uppercase tracking-wider">
                  Your Physical Verification & Feedback
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional verification remarks (e.g. 'Inspected workstation 12, screen functioning properly')"
                  value={confirmationFeedback}
                  onChange={(e) => setConfirmationFeedback(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-amber-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                ></textarea>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => handleReporterConfirmation(true)}
                    className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs py-3 px-4 rounded-lg shadow transition-colors flex items-center justify-center space-x-2"
                  >
                    <ThumbsUp className="w-4 h-4" />
                    <span>I&apos;M SATISFIED (CLOSE TICKET)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleReporterConfirmation(false)}
                    className="flex-1 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs py-3 px-4 rounded-lg shadow transition-colors flex items-center justify-center space-x-2"
                  >
                    <ThumbsDown className="w-4 h-4" />
                    <span>STILL NOT RESOLVED (REOPEN TICKET)</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-white/80 rounded-lg border border-amber-300 text-xs text-amber-900">
                <span className="font-bold">Reporter Exclusive: </span>
                Currently logged in as <span className="font-semibold">{currentUser?.fullName}</span>. 
                Only the original reporter (<span className="font-mono font-semibold">{ticket.reporterEmail}</span>) has authority to confirm or reopen.
              </div>
            )}
          </div>
        )}

        {/* Reopened Alert */}
        {ticket.status === 'REOPENED' && (
          <div className="p-4 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 space-y-2">
            <div className="flex items-center space-x-2 font-bold text-rose-950">
              <RefreshCw className="w-4 h-4 text-rose-700" />
              <span>Ticket Reopened by Reporter (Reopen Count: {ticket.reopenedCount})</span>
            </div>
            <p className="text-rose-800">
              Feedback from reporter: &ldquo;{ticket.confirmationFeedback}&rdquo;. 
              The problem requires administrative re-evaluation or follow-up maintenance dispatch.
            </p>
          </div>
        )}

        {/* Successfully Closed Confirmation Banner */}
        {ticket.status === 'CLOSED' && (
          <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-950 flex items-start space-x-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-emerald-900">
                Ticket Successfully Resolved & Confirmed
              </div>
              <p className="text-emerald-800 mt-0.5">
                The original reporter verified the fix on{' '}
                {ticket.confirmedAt ? new Date(ticket.confirmedAt).toLocaleDateString() : 'recent date'}. 
                Feedback: &ldquo;{ticket.confirmationFeedback || "Reporter verified: I'm satisfied."}&rdquo;
              </p>
            </div>
          </div>
        )}

        {/* Two-Column Details & Management Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left Column: Problem Details & AI Triage */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Description & Photo */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-sm font-bold text-[#0B1B3D] uppercase tracking-wider border-b border-slate-100 pb-2">
                Problem Description & Evidence
              </h2>

              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {ticket.description}
              </p>

              {ticket.photoUrl && (
                <div className="pt-2">
                  <div className="text-xs font-bold text-slate-700 mb-2">Attached Photo Evidence:</div>
                  <div className="relative rounded-lg overflow-hidden border border-slate-200 max-w-md aspect-video bg-slate-100">
                    <img
                      src={ticket.photoUrl}
                      alt="Problem Photo"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* AI Analysis & Classification Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h2 className="text-sm font-bold text-[#0B1B3D] uppercase tracking-wider flex items-center">
                  <Cpu className="w-4 h-4 text-[#A6192E] mr-1.5" />
                  CampusFix AI Triage Record
                </h2>
                {ticket.aiConfidence && (
                  <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Confidence: {Math.round(ticket.aiConfidence * 100)}%
                  </span>
                )}
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-2">
                <div className="text-slate-700 leading-relaxed">
                  {ticket.aiAnalysisNotes || 'Automated triage applied.'}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">
                    AI Suggested Urgency
                  </span>
                  <span className="font-bold text-[#0B1B3D]">
                    {ticket.aiSuggestedSeverity || ticket.severity}
                  </span>
                </div>
                <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">
                    Resolved Responsible Team
                  </span>
                  <span className="font-bold text-[#A6192E] truncate block">
                    {ticket.responsibleTeamName}
                  </span>
                </div>
              </div>
            </div>

            {/* Staff Resolution Action Box (Visible to staff/tech/admin when ticket is open) */}
            {isStaffOrTech && ticket.status !== 'CLOSED' && ticket.status !== 'AWAITING_CONFIRMATION' && (
              <div className="bg-slate-50 rounded-xl border border-slate-300 p-6 space-y-4">
                <div className="flex items-center space-x-2 text-sm font-bold text-[#0B1B3D]">
                  <Wrench className="w-4 h-4 text-[#A6192E]" />
                  <span>Maintenance Staff / Technician Workspace</span>
                </div>

                {ticket.status === 'REPORTED' || ticket.status === 'ASSIGNED' ? (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-600">
                      You are authorized to handle this ticket for the {ticket.responsibleTeamName}.
                    </p>
                    <button
                      type="button"
                      onClick={handleStartWork}
                      className="bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs px-4 py-2.5 rounded-lg transition-colors flex items-center space-x-1.5"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      <span>Accept Assignment & Start Work</span>
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleStaffMarkResolved} className="space-y-3">
                    <div className="text-xs font-bold text-slate-800">
                      Complete Work & Mark Resolved
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Resolution Notes <span className="text-red-600">*</span>
                      </label>
                      <textarea
                        rows={3}
                        required
                        placeholder="Detail what was repaired, parts replaced, or tests executed..."
                        value={staffResolutionNotes}
                        onChange={(e) => setStaffResolutionNotes(e.target.value)}
                        className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                      ></textarea>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Resolution Proof Photo URL (Optional)
                      </label>
                      <input
                        type="url"
                        placeholder="https://..."
                        value={staffProofUrl}
                        onChange={(e) => setStaffProofUrl(e.target.value)}
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>

                    <div className="pt-1">
                      <button
                        type="submit"
                        className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs px-5 py-2.5 rounded-lg shadow-sm transition-colors flex items-center space-x-1.5"
                      >
                        <FileCheck className="w-4 h-4" />
                        <span>MARK RESOLVED (AWAIT REPORTER VERIFICATION)</span>
                      </button>
                      <p className="text-[10px] text-slate-500 mt-1">
                        *Note: Submitting this sends a verification prompt to the reporter. It does NOT close the ticket.
                      </p>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Comments & Activity Log */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-sm font-bold text-[#0B1B3D] uppercase tracking-wider flex items-center">
                <MessageSquare className="w-4 h-4 text-[#A6192E] mr-1.5" />
                Notes & Communication ({comments.length})
              </h2>

              <div className="space-y-3">
                {comments.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No notes recorded yet.</p>
                ) : (
                  comments.map((c) => (
                    <div
                      key={c.id}
                      className={`p-3 rounded-lg border text-xs space-y-1 ${
                        c.isInternalOnly ? 'bg-amber-50/50 border-amber-200' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between text-slate-600">
                        <span className="font-bold text-[#0B1B3D]">
                          {c.userName} ({c.userRole})
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-slate-800">{c.comment}</p>
                      {c.isInternalOnly && (
                        <span className="text-[10px] text-amber-800 font-bold uppercase tracking-wider">
                          Internal Staff Note
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Add Comment Form */}
              {currentUser && (
                <form onSubmit={handleAddComment} className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add an update note or comment..."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      className="flex-1 text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                    />
                    <button
                      type="submit"
                      disabled={!commentText.trim()}
                      className="bg-[#0B1B3D] hover:bg-[#162B57] disabled:opacity-40 text-white text-xs px-4 py-2 rounded-lg font-semibold transition-colors flex items-center space-x-1"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Post</span>
                    </button>
                  </div>
                  {isAdmin && (
                    <label className="flex items-center space-x-1.5 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isInternalComment}
                        onChange={(e) => setIsInternalComment(e.target.checked)}
                        className="rounded"
                      />
                      <span>Mark as internal note (Staff only)</span>
                    </label>
                  )}
                </form>
              )}
            </div>

          </div>

          {/* Right Column: Metadata, Routing Team & Audit Timeline */}
          <div className="space-y-6">
            
            {/* Metadata Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
              <h3 className="font-bold text-[#0B1B3D] uppercase tracking-wider text-xs border-b border-slate-100 pb-2">
                Ticket Metadata
              </h3>

              <div className="space-y-2.5">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Reporter</span>
                  <span className="font-bold text-slate-800">{ticket.reporterName}</span>
                  <span className="text-[11px] text-slate-500 font-mono block">{ticket.reporterEmail}</span>
                </div>

                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Location</span>
                  <span className="font-bold text-slate-800">{ticket.locationName}</span>
                  <span className="text-[11px] text-slate-500 block">
                    {ticket.floorName}, {ticket.buildingName}
                  </span>
                </div>

                {ticket.assetName && (
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">Affected Asset</span>
                    <span className="font-bold text-[#0B1B3D] flex items-center gap-1.5 mt-0.5">
                      <Monitor className="w-3.5 h-3.5 text-[#A6192E]" />
                      {ticket.assetName}
                    </span>
                    {ticket.assetCode && (
                      <span className="text-[10px] text-slate-500 font-mono block mt-0.5">
                        Asset ID: {ticket.assetCode}
                      </span>
                    )}
                  </div>
                )}

                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Category</span>
                  <span className="font-bold text-slate-800">{ticket.categoryName}</span>
                </div>

                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Responsible Team</span>
                  <span className="font-bold text-[#A6192E]">{ticket.responsibleTeamName}</span>
                </div>

                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Assigned Staff</span>
                  <span className="font-semibold text-slate-800">
                    {ticket.assignedStaffName || 'Pending Staff Dispatch'}
                  </span>
                </div>
              </div>
            </div>

            {/* Audit Status History Timeline */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h3 className="font-bold text-[#0B1B3D] uppercase tracking-wider text-xs border-b border-slate-100 pb-2 flex items-center justify-between">
                <span>Status Audit Trail</span>
                <Clock className="w-3.5 h-3.5 text-slate-400" />
              </h3>

              <div className="relative pl-5 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-gradient-to-b before:from-[#0B1B3D]/40 before:via-[#A6192E]/40 before:to-slate-200 before:transition-all before:duration-500">
                {history.map((h, idx) => {
                  const isLatest = idx === history.length - 1;
                  return (
                    <div
                      key={h.id}
                      style={{ animationDelay: `${idx * 65}ms` }}
                      className="relative text-xs animate-fade-in-up"
                    >
                      {isLatest ? (
                        <span className="absolute -left-[15px] top-1.5 ring-4 ring-white rounded-full flex items-center justify-center">
                          <PulseBeacon
                            tone={ticket.status === 'CLOSED' ? 'emerald' : 'crimson'}
                            size="sm"
                          />
                        </span>
                      ) : (
                        <span className="absolute -left-4 top-1 w-2.5 h-2.5 rounded-full bg-[#0B1B3D] ring-4 ring-white transition-transform duration-300" />
                      )}
                      <div className="font-bold text-slate-800 flex items-center justify-between gap-2">
                        <span className={isLatest ? 'text-[#0B1B3D]' : ''}>
                          {h.newStatus.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono shrink-0">
                          {new Date(h.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        By {h.changedByName} ({h.changedByRole})
                      </div>
                      {h.note && (
                        <p className="text-[11px] text-slate-600 bg-slate-50 p-1.5 rounded mt-1 border border-slate-100">
                          {h.note}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

        </div>

      </main>

      <Footer />
    </div>
  );
}
