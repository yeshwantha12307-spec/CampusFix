// ==============================================================================
// CAMPUSFIX AI — PROBLEM DETAIL, EVIDENCE & REPORTER CONFIRMATION INTERFACE
// Non-Negotiable Rule: ONLY the original reporter can mark CONFIRMED or REOPENED.
// ==============================================================================

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import {
  isAdminRole,
  isAwaitingReporterConfirmation,
  normalizeRole,
  normalizeTicketStatus,
  setStoredUser,
} from '@/lib/auth';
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
  Camera,
  CheckCircle2,
  Clock,
  Cpu,
  FileCheck,
  MapPin,
  MessageSquare,
  Monitor,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Wrench,
  X,
} from 'lucide-react';
import {
  StatusBadge,
  DualStatusIndicator,
  RoleBadge,
} from '@/components/ui/StatusBadge';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import { PulseBeacon } from '@/components/ui/PulseBeacon';
import { TicketLifecycleStepper } from '@/components/tickets/TicketStageTimeline';
import { TicketDetailSkeleton } from '@/components/ui/PageSkeleton';

export default function TicketDetailPage() {
  const params = useParams();
  const router = useRouter();
  const idOrTicketId = params?.id as string;

  const [ticket, setTicket] = useState<ProblemTicket | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [history, setHistory] = useState<StatusHistoryItem[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<{ url: string; caption: string } | null>(
    null
  );

  // Reporter verification form state
  const [confirmationFeedback, setConfirmationFeedback] = useState('');
  const [submittingConfirm, setSubmittingConfirm] = useState(false);

  // Admin resolution form state
  const [adminResolutionNotes, setAdminResolutionNotes] = useState('');
  const [adminProofStorageUri, setAdminProofStorageUri] = useState('');
  const [adminProofPreviewUrl, setAdminProofPreviewUrl] = useState('');
  const [isUploadingProof, setIsUploadingProof] = useState(false);
  const [submittingTransition, setSubmittingTransition] = useState(false);

  // Comment state
  const [commentText, setCommentText] = useState('');
  const [isInternalComment, setIsInternalComment] = useState(false);

  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadData = useCallback(
    async (silent = false) => {
      if (!idOrTicketId) return;
      if (silent) {
        setIsRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const [meRes, res] = await Promise.all([
          fetch('/api/auth/me', { cache: 'no-store' }),
          fetch(`/api/tickets/${idOrTicketId}`, { cache: 'no-store' }),
        ]);

        if (meRes.ok) {
          const meData = await meRes.json();
          if (meData.success && meData.user) {
            const normalizedUser: User = {
              ...meData.user,
              role: normalizeRole(meData.user.role),
            };
            setCurrentUser(normalizedUser);
            setStoredUser(normalizedUser);
          }
        }

        if (res.status === 401 || res.status === 403) {
          setAccessDenied(true);
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.ticket) {
            setTicket(data.ticket);
            setHistory(data.history || []);
            setComments(data.comments || []);
            setAccessDenied(false);
          }
        }
      } catch {
        if (!silent) {
          setNotification({
            type: 'error',
            message: 'Failed to load ticket record from server.',
          });
        }
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [idOrTicketId]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void loadData(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [loadData]);

  useEffect(() => {
    if (!lightboxPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxPhoto(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxPhoto]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
        <Header />
        <TicketDetailSkeleton />
        <Footer />
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
        <Header />
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
          <ShieldAlert className="w-12 h-12 text-[#A6192E] mx-auto mb-3" />
          <h2 className="text-xl font-bold text-[#0B1B3D]">Access Restricted</h2>
          <p className="text-xs text-slate-500 mt-1 mb-6">
            Please sign in with the @mamcet.com reporter account that logged this complaint or an Administrator account.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link href="/login" className="btn-primary text-xs">
              Sign In
            </Link>
            <Link href="/dashboard" className="btn-secondary text-xs">
              Return to Portal
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
        <Header />
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
          <AlertCircle className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-[#0B1B3D]">Ticket Not Found</h2>
          <p className="text-xs text-slate-500 mt-1 mb-6 break-words">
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

  const normStatus = normalizeTicketStatus(ticket.status, ticket.resolutionStatus);
  const isAwaitingConfirm =
    normStatus !== 'CONFIRMED' &&
    ticket.reporterConfirmation !== 'CONFIRMED' &&
    isAwaitingReporterConfirmation(ticket.status);
  const isReporter = Boolean(
    currentUser &&
      (currentUser.id === ticket.reporterId ||
        currentUser.email.toLowerCase() === ticket.reporterEmail.toLowerCase())
  );
  const isAdmin = Boolean(currentUser && isAdminRole(currentUser.role));

  // 1. REPORTER VERIFICATION (CONFIRMED or REOPENED)
  const handleReporterConfirmation = async (isSatisfied: boolean) => {
    if (!currentUser) return;

    if (!isSatisfied && confirmationFeedback.trim().length < 3) {
      setNotification({
        type: 'error',
        message: 'Please provide remarks (minimum 3 characters) when reopening a ticket.',
      });
      return;
    }

    setSubmittingConfirm(true);
    setNotification(null);
    const prevTicket = ticket;
    setTicket({
      ...ticket,
      status: isSatisfied ? 'CONFIRMED' : 'REOPENED',
      resolutionStatus: isSatisfied ? 'CONFIRMED_RESOLVED' : 'UNRESOLVED',
      reporterConfirmation: isSatisfied ? 'CONFIRMED' : 'REOPENED',
      confirmationFeedback: confirmationFeedback || ticket.confirmationFeedback,
      confirmedAt: isSatisfied ? new Date().toISOString() : ticket.confirmedAt,
    });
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
      if (!res.ok || !data.success) {
        setTicket(prevTicket);
        setNotification({
          type: 'error',
          message: data.error || 'Failed to submit confirmation.',
        });
        return;
      }

      if (data.ticket) {
        setTicket((curr) => (curr ? { ...curr, ...data.ticket } : data.ticket));
      }
      setConfirmationFeedback('');
      setNotification({
        type: 'success',
        message: isSatisfied
          ? 'Resolution verified! Ticket is now CONFIRMED.'
          : 'Ticket marked REOPENED for administrative review.',
      });
      router.refresh();
      void loadData(true);
    } catch {
      setTicket(prevTicket);
      setNotification({
        type: 'error',
        message: 'Network error submitting confirmation.',
      });
    } finally {
      setSubmittingConfirm(false);
    }
  };

  // 2. ADMIN WORKFLOW: START WORK
  const handleStartWork = async () => {
    if (!currentUser) return;
    setSubmittingTransition(true);
    setNotification(null);
    const prevTicket = ticket;
    setTicket({
      ...ticket,
      status: 'IN_PROGRESS',
      resolutionStatus: 'IN_PROGRESS',
    });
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
        setTicket(prevTicket);
        setNotification({
          type: 'error',
          message: data.error || 'Failed to mark IN_PROGRESS.',
        });
        return;
      }
      if (data.ticket) {
        setTicket((curr) => (curr ? { ...curr, ...data.ticket } : data.ticket));
      }
      setNotification({
        type: 'success',
        message: 'Ticket status transitioned to IN_PROGRESS.',
      });
      router.refresh();
      void loadData(true);
    } catch {
      setTicket(prevTicket);
      setNotification({
        type: 'error',
        message: 'Network error updating ticket.',
      });
    } finally {
      setSubmittingTransition(false);
    }
  };

  // 3. ADMIN PROOF FILE UPLOAD
  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setNotification(null);
    if (file.size > 5 * 1024 * 1024) {
      setNotification({
        type: 'error',
        message: 'Proof image exceeds 5MB maximum file size.',
      });
      return;
    }

    setIsUploadingProof(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (ticket?.id) {
        formData.append('problemId', ticket.id);
      }
      formData.append('evidenceType', 'after');
      const res = await fetch('/api/storage/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setNotification({
          type: 'error',
          message: data.error || 'Failed to upload evidence image.',
        });
        return;
      }
      setAdminProofStorageUri(data.storageUri || data.path || data.url);
      setAdminProofPreviewUrl(data.previewUrl || data.url);
    } catch {
      setNotification({
        type: 'error',
        message: 'Upload failed. Please retry.',
      });
    } finally {
      setIsUploadingProof(false);
    }
  };

  // 4. ADMIN WORKFLOW: RESOLVE & UPLOAD PROOF -> AWAITING_CONFIRMATION
  const handleAdminMarkResolved = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || adminResolutionNotes.trim().length < 5) {
      setNotification({
        type: 'error',
        message: 'Please provide detailed resolution notes (minimum 5 characters).',
      });
      return;
    }
    if (!adminProofStorageUri) {
      setNotification({
        type: 'error',
        message: 'Mandatory after-work evidence photo is required.',
      });
      return;
    }

    setSubmittingTransition(true);
    setNotification(null);
    const prevTicket = ticket;
    const trimmedNotes = adminResolutionNotes.trim();
    const submittedProofUrl = adminProofPreviewUrl || adminProofStorageUri;
    setTicket({
      ...ticket,
      status: 'RESOLVED_BY_STAFF',
      resolutionStatus: 'RESOLVED_PENDING_CONFIRMATION',
      reporterConfirmation: 'PENDING',
      resolutionNotes: trimmedNotes,
      resolutionProofUrl: submittedProofUrl,
    });
    try {
      const res = await fetch(`/api/tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'MARK_RESOLVED',
          status: 'RESOLVED_BY_STAFF',
          resolutionNotes: trimmedNotes,
          resolutionProofUrl: adminProofStorageUri,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setTicket(prevTicket);
        setNotification({
          type: 'error',
          message: data.error || 'Failed to upload proof and resolve.',
        });
        return;
      }

      if (data.ticket) {
        setTicket((curr) => (curr ? { ...curr, ...data.ticket } : data.ticket));
      }
      setAdminResolutionNotes('');
      setAdminProofStorageUri('');
      setAdminProofPreviewUrl('');
      setNotification({
        type: 'success',
        message: 'Resolution proof uploaded! Ticket is now awaiting reporter confirmation.',
      });
      router.refresh();
      void loadData(true);
    } catch {
      setTicket(prevTicket);
      setNotification({
        type: 'error',
        message: 'Network error submitting resolution proof.',
      });
    } finally {
      setSubmittingTransition(false);
    }
  };

  // 5. ADD COMMENT
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !commentText.trim()) return;

    const trimmedComment = commentText.trim();
    const tempId = `optimistic-${Date.now()}`;
    const optimisticItem: CommentItem = {
      id: tempId,
      problemId: ticket.id,
      userId: currentUser.id,
      userName: currentUser.fullName,
      userRole: currentUser.role,
      comment: trimmedComment,
      isInternalOnly: isInternalComment,
      createdAt: new Date().toISOString(),
    };
    const prevComments = comments;
    setComments((prev) => [...prev, optimisticItem]);
    setCommentText('');

    try {
      const res = await fetch(`/api/tickets/${ticket.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          comment: trimmedComment,
          isInternalOnly: isInternalComment,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setComments(prevComments);
        setCommentText(trimmedComment);
        setNotification({
          type: 'error',
          message: data.error || 'Failed to add note.',
        });
        return;
      }
      setComments((prev) =>
        prev.map((item) => (item.id === tempId ? data.comment : item))
      );
      setNotification({ type: 'success', message: 'Note added to ticket log.' });
      router.refresh();
    } catch {
      setComments(prevComments);
      setCommentText(trimmedComment);
      setNotification({ type: 'error', message: 'Failed to post comment.' });
    }
  };

  const portalHref = isAdmin ? '/admin' : '/dashboard';
  const portalLabel = isAdmin ? 'Admin Portal' : 'My Dashboard';

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Link href={portalHref} className="hover:text-[#0B1B3D]">
              {portalLabel}
            </Link>
            <span>/</span>
            <span className="font-mono font-bold text-slate-800 truncate">{ticket.ticketId}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void loadData(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0B1B3D] font-medium cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Syncing...' : 'Sync'}</span>
            </button>
            <Link
              href="/track"
              className="inline-flex items-center text-slate-600 hover:text-[#0B1B3D] font-medium"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1" />
              Track Another Ticket
            </Link>
          </div>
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
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-base sm:text-lg font-black text-[#0B1B3D]">
                  {ticket.ticketId}
                </span>
                <StatusBadge status={ticket.status} size="md" />
                <SeverityBadge severity={ticket.severity} size="sm" />
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-1 break-words">
                {ticket.title}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 mt-2">
                <div className="flex items-start text-slate-700 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-[#A6192E] mr-1 shrink-0 mt-0.5" />
                  <span className="font-semibold break-words">
                    {ticket.buildingName} → {ticket.floorName} → {ticket.locationName}
                  </span>
                </div>
                {ticket.assetName && (
                  <div className="inline-flex flex-wrap items-center text-[#0B1B3D] bg-red-50 px-2 py-0.5 rounded border border-red-200 max-w-full">
                    <Monitor className="w-3.5 h-3.5 text-[#A6192E] mr-1 shrink-0" />
                    <span className="font-bold break-words">Affected Asset: {ticket.assetName}</span>
                    {ticket.assetCode && (
                      <span className="font-mono text-[10px] text-slate-500 ml-1">
                        ({ticket.assetCode})
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="text-left sm:text-right text-xs text-slate-500">
              <div>Reported on {new Date(ticket.createdAt).toLocaleDateString()}</div>
              <div className="text-[11px] font-mono text-slate-400">
                {new Date(ticket.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </div>
            </div>
          </div>

          {/* Dual-Status Model Callout */}
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                Verification Governance Model:
              </span>
              <DualStatusIndicator
                resolutionStatus={ticket.resolutionStatus}
                reporterConfirmation={ticket.reporterConfirmation}
              />
            </div>

            {normStatus === 'CONFIRMED' ? (
              <span className="inline-flex items-center text-xs font-bold text-emerald-700 bg-emerald-100/70 border border-emerald-300 px-2.5 py-1 rounded">
                <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                Verified Closed (CONFIRMED)
              </span>
            ) : isAwaitingConfirm ? (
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

          <TicketLifecycleStepper status={ticket.status} />
        </div>

        {/* REPORTER VERIFICATION CARD (Only when RESOLVED_BY_STAFF / AWAITING_CONFIRMATION) */}
        {isAwaitingConfirm && (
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
                  IT Administration marked this complaint resolved. Please inspect and confirm.
                </h3>
                <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                  No ticket closes without original reporter verification. Administrators cannot force-confirm closure on your behalf.
                </p>
              </div>
            </div>

            <div className="bg-white p-4 rounded-lg border border-amber-200 text-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                <span className="font-bold text-[#0B1B3D]">Admin Resolution Report:</span>
                <span className="font-mono text-[11px]">
                  Updated by: {ticket.resolvedByStaffName || 'MAMCET Admin'}
                </span>
              </div>
              <p className="text-slate-800 italic bg-slate-50 p-2.5 rounded border border-slate-200">
                &ldquo;{ticket.resolutionNotes || 'Repairs completed and verified.'}&rdquo;
              </p>
              {ticket.resolutionProofUrl && (
                <div>
                  <span className="text-[11px] font-bold text-slate-500 block mb-1">
                    After-Work Resolution Proof Photo (Click to Enlarge):
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxPhoto({
                        url: ticket.resolutionProofUrl as string,
                        caption: `${ticket.ticketId} — After-Work Resolution Proof`,
                      })
                    }
                    className="block max-w-full cursor-zoom-in rounded-lg overflow-hidden border border-slate-200"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ticket.resolutionProofUrl}
                      alt="After-work resolution proof"
                      className="max-h-56 w-auto object-cover"
                    />
                  </button>
                </div>
              )}
            </div>

            {isReporter ? (
              <div className="space-y-3 pt-2">
                <label className="block text-xs font-bold text-amber-950 uppercase tracking-wider">
                  Your Verification Remarks (Required if reopening)
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional if satisfied; required remarks if still unresolved..."
                  value={confirmationFeedback}
                  onChange={(e) => setConfirmationFeedback(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-amber-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    disabled={submittingConfirm}
                    onClick={() => handleReporterConfirmation(true)}
                    className="flex-1 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold text-xs py-3 px-4 rounded-lg shadow transition-colors flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    <ThumbsUp className="w-4 h-4" />
                    <span>CONFIRM RESOLVED (CONFIRMED)</span>
                  </button>

                  <button
                    type="button"
                    disabled={submittingConfirm}
                    onClick={() => handleReporterConfirmation(false)}
                    className="flex-1 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white font-bold text-xs py-3 px-4 rounded-lg shadow transition-colors flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    <ThumbsDown className="w-4 h-4" />
                    <span>STILL NOT RESOLVED (REOPEN)</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-white/80 rounded-lg border border-amber-300 text-xs text-amber-900 break-words">
                <span className="font-bold">Reporter Exclusive: </span>
                Only the original reporter (<span className="font-mono font-semibold break-all">{ticket.reporterEmail}</span>) has authority to confirm closure or reopen this complaint.
              </div>
            )}
          </div>
        )}

        {/* Reopened Alert */}
        {normStatus === 'REOPENED' && (
          <div className="p-4 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 space-y-2">
            <div className="flex items-center space-x-2 font-bold text-rose-950">
              <RefreshCw className="w-4 h-4 text-rose-700" />
              <span>Ticket Reopened by Reporter (Reopen Count: {ticket.reopenedCount})</span>
            </div>
            <p className="text-rose-800">
              Reporter remarks: &ldquo;{ticket.confirmationFeedback}&rdquo;. Returned to Admin queue for follow-up.
            </p>
          </div>
        )}

        {/* Verified Closed Banner */}
        {normStatus === 'CONFIRMED' && (
          <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-950 flex items-start space-x-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-emerald-900">
                Verified Closed (CONFIRMED)
              </div>
              <p className="text-emerald-800 mt-0.5">
                Original reporter verified completion on{' '}
                {ticket.confirmedAt
                  ? new Date(ticket.confirmedAt).toLocaleDateString()
                  : 'record'}
                . Feedback: &ldquo;
                {ticket.confirmationFeedback || 'Verified satisfied.'}&rdquo;
              </p>
            </div>
          </div>
        )}

        {/* Two-Column Details & Management Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6 min-w-0">
            {/* Description & Before / After Evidence Comparison */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <h2 className="text-sm font-bold text-[#0B1B3D] uppercase tracking-wider border-b border-slate-100 pb-2">
                Problem Description &amp; Before / After Evidence
              </h2>

              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">
                {ticket.description}
              </p>

              {(ticket.photoUrl || ticket.resolutionProofUrl) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {ticket.photoUrl && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-slate-700">
                        Before Photo (Reported Issue):
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxPhoto({
                            url: ticket.photoUrl as string,
                            caption: `${ticket.ticketId} — Before Photo (Reported Issue)`,
                          })
                        }
                        className="block w-full relative rounded-lg overflow-hidden border border-slate-200 aspect-video bg-slate-100 cursor-zoom-in group"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={ticket.photoUrl}
                          alt="Complaint before repair"
                          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                        />
                      </button>
                    </div>
                  )}
                  {ticket.resolutionProofUrl && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-emerald-800">
                        After Photo (Resolution Proof):
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxPhoto({
                            url: ticket.resolutionProofUrl as string,
                            caption: `${ticket.ticketId} — After Photo (Resolution Proof)`,
                          })
                        }
                        className="block w-full relative rounded-lg overflow-hidden border border-emerald-200 aspect-video bg-slate-100 cursor-zoom-in group"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={ticket.resolutionProofUrl}
                          alt="Resolution proof photo"
                          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                        />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* AI Analysis Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h2 className="text-sm font-bold text-[#0B1B3D] uppercase tracking-wider flex items-center">
                  <Cpu className="w-4 h-4 text-[#A6192E] mr-1.5" />
                  CampusFix AI Triage Record
                </h2>
                {ticket.aiConfidence && (
                  <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Confidence:{' '}
                    {Math.round(
                      ticket.aiConfidence <= 1
                        ? ticket.aiConfidence * 100
                        : ticket.aiConfidence
                    )}
                    %
                  </span>
                )}
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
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
                    Routed Maintenance Unit
                  </span>
                  <span className="font-bold text-[#A6192E] truncate block">
                    {ticket.responsibleTeamName}
                  </span>
                </div>
              </div>
            </div>

            {/* Admin Operations Box (Only ADMIN when open) */}
            {isAdmin &&
              normStatus !== 'CONFIRMED' &&
              !isAwaitingConfirm && (
                <div className="bg-slate-50 rounded-xl border border-slate-300 p-6 space-y-4">
                  <div className="flex items-center space-x-2 text-sm font-bold text-[#0B1B3D]">
                    <Wrench className="w-4 h-4 text-[#A6192E]" />
                    <span>Admin Operations &amp; Proof Upload</span>
                  </div>

                  {(normStatus === 'SUBMITTED' || normStatus === 'REOPENED') && (
                    <div className="pb-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-slate-600">
                        Begin active maintenance on this complaint:
                      </span>
                      <button
                        type="button"
                        disabled={submittingTransition}
                        onClick={handleStartWork}
                        className="bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        <span>Mark IN_PROGRESS</span>
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleAdminMarkResolved} className="space-y-3 text-xs">
                    <div className="font-bold text-slate-800">
                      Complete Repair &amp; Request Reporter Verification
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Mandatory Resolution Notes <span className="text-red-600">*</span>
                      </label>
                      <textarea
                        rows={3}
                        required
                        minLength={5}
                        placeholder="Describe repair steps completed..."
                        value={adminResolutionNotes}
                        onChange={(e) => setAdminResolutionNotes(e.target.value)}
                        className="w-full p-2.5 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Mandatory After-Work Evidence Photo <span className="text-red-600">*</span>
                      </label>
                      <div className="flex flex-col sm:flex-row items-center gap-3">
                        <label className="flex-1 w-full border-2 border-dashed border-slate-300 hover:border-[#0B1B3D] rounded-lg p-3 text-center cursor-pointer bg-white">
                          <Camera className="w-5 h-5 text-slate-400 mx-auto mb-1" />
                          <span className="font-bold text-[#0B1B3D] block">
                            {isUploadingProof
                              ? 'Uploading photo...'
                              : 'Upload After-Repair Proof Photo (JPG/PNG/WebP)'}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleProofUpload}
                            className="hidden"
                          />
                        </label>
                        {adminProofPreviewUrl && (
                          <div className="relative w-24 h-24 rounded-lg overflow-hidden border border-slate-300 shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={adminProofPreviewUrl}
                              alt="Proof preview"
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setAdminProofPreviewUrl('');
                                setAdminProofStorageUri('');
                              }}
                              className="absolute top-1 right-1 bg-rose-600 text-white rounded-full w-4 h-4 text-[10px] font-bold flex items-center justify-center"
                            >
                              ×
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={
                        submittingTransition ||
                        isUploadingProof ||
                        adminResolutionNotes.trim().length < 5 ||
                        !adminProofStorageUri
                      }
                      className="w-full sm:w-auto justify-center bg-[#A6192E] hover:bg-[#831222] disabled:opacity-45 text-white font-bold text-xs px-5 py-2.5 rounded-lg shadow-sm inline-flex items-center gap-1.5 cursor-pointer text-center"
                    >
                      <FileCheck className="w-4 h-4" />
                      <span>MARK RESOLVED (AWAIT REPORTER CONFIRMATION)</span>
                    </button>
                  </form>
                </div>
              )}

            {/* Comments & Activity Log */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-sm font-bold text-[#0B1B3D] uppercase tracking-wider flex items-center">
                <MessageSquare className="w-4 h-4 text-[#A6192E] mr-1.5" />
                Notes &amp; Communication ({comments.length})
              </h2>

              <div className="space-y-3">
                {comments.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No notes recorded yet.</p>
                ) : (
                  comments.map((c) => (
                    <div
                      key={c.id}
                      className={`p-3 rounded-lg border text-xs space-y-1 ${
                        c.isInternalOnly
                          ? 'bg-amber-50/50 border-amber-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between text-slate-600">
                        <span className="font-bold text-[#0B1B3D] inline-flex items-center gap-1.5">
                          {c.userName}
                          <RoleBadge role={c.userRole} />
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(c.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-slate-800">{c.comment}</p>
                      {c.isInternalOnly && (
                        <span className="text-[10px] text-amber-800 font-bold uppercase tracking-wider">
                          Internal Admin Note
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>

              {currentUser && (
                <form
                  onSubmit={handleAddComment}
                  className="pt-3 border-t border-slate-100 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      placeholder="Add an update note or comment..."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      className="flex-1 min-w-0 text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                    />
                    <button
                      type="submit"
                      disabled={!commentText.trim()}
                      className="bg-[#0B1B3D] hover:bg-[#162B57] disabled:opacity-40 text-white text-xs px-4 py-2 rounded-lg font-semibold transition-colors flex items-center justify-center space-x-1 cursor-pointer shrink-0"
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
                      <span>Mark as internal note (Admin only)</span>
                    </label>
                  )}
                </form>
              )}
            </div>
          </div>

          {/* Right Column: Metadata & Audit Timeline */}
          <div className="space-y-6 min-w-0">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
              <h3 className="font-bold text-[#0B1B3D] uppercase tracking-wider text-xs border-b border-slate-100 pb-2">
                Ticket Metadata
              </h3>

              <div className="space-y-2.5">
                <div className="min-w-0">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    Reporter
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span className="font-bold text-slate-800 break-words">{ticket.reporterName}</span>
                    <RoleBadge role={ticket.reporterRole} />
                  </div>
                  <span className="text-[11px] text-slate-500 font-mono block break-all">
                    {ticket.reporterEmail}
                  </span>
                </div>

                <div className="min-w-0">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    Location
                  </span>
                  <span className="font-bold text-slate-800 break-words">{ticket.locationName}</span>
                  <span className="text-[11px] text-slate-500 block break-words">
                    {ticket.floorName}, {ticket.buildingName}
                  </span>
                </div>

                {ticket.assetName && (
                  <div className="min-w-0">
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">
                      Affected Asset
                    </span>
                    <span className="font-bold text-[#0B1B3D] flex items-center gap-1.5 mt-0.5 break-words">
                      <Monitor className="w-3.5 h-3.5 text-[#A6192E] shrink-0" />
                      {ticket.assetName}
                    </span>
                    {ticket.assetCode && (
                      <span className="text-[10px] text-slate-500 font-mono block mt-0.5 break-all">
                        Asset ID: {ticket.assetCode}
                      </span>
                    )}
                  </div>
                )}

                <div className="min-w-0">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    Category
                  </span>
                  <span className="font-bold text-slate-800 break-words">{ticket.categoryName}</span>
                </div>

                <div className="min-w-0">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    Routed Maintenance Unit
                  </span>
                  <span className="font-bold text-[#A6192E] break-words">
                    {ticket.responsibleTeamName}
                  </span>
                </div>
              </div>
            </div>

            {/* Status Audit Timeline */}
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
                            tone={normStatus === 'CONFIRMED' ? 'emerald' : 'crimson'}
                            size="sm"
                          />
                        </span>
                      ) : (
                        <span className="absolute -left-4 top-1 w-2.5 h-2.5 rounded-full bg-[#0B1B3D] ring-4 ring-white transition-transform duration-300" />
                      )}
                      <div className="font-bold text-slate-800 flex items-center justify-between gap-2">
                        <span className={isLatest ? 'text-[#0B1B3D]' : ''}>
                          {normalizeTicketStatus(h.newStatus)}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono shrink-0">
                          {new Date(h.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        By {h.changedByName} ({normalizeRole(h.changedByRole)})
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
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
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
