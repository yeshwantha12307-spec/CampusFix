// ==============================================================================
// CAMPUSFIX AI — REPORTER PORTAL DASHBOARD (STUDENT & FACULTY)
// Strictly scoped to current user's submitted complaints; ADMIN redirects to /admin
// ==============================================================================

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import {
  getRoleDashboardPath,
  isAdminRole,
  isAwaitingReporterConfirmation,
  isVerifiedClosedStatus,
  normalizeRole,
  normalizeTicketStatus,
  setStoredUser,
} from '@/lib/auth';
import { ProblemTicket, User } from '@/types';
import { RoleBadge, StatusBadge } from '@/components/ui/StatusBadge';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { PulseBeacon } from '@/components/ui/PulseBeacon';
import { TicketCompactProgressBar } from '@/components/tickets/TicketStageTimeline';
import { PortalDashboardSkeleton } from '@/components/ui/PageSkeleton';
import { EvidenceImage } from '@/components/ui/EvidenceImage';
import {
  ArrowRight,
  CheckCircle2,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';

export default function UserDashboardPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [tickets, setTickets] = useState<ProblemTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [confirmBusyId, setConfirmBusyId] = useState<string | null>(null);
  const [reopenTicket, setReopenTicket] = useState<ProblemTicket | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (silent) {
        setIsRefreshing(true);
      }
      try {
        const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
        if (!meRes.ok) {
          setStoredUser(null);
          router.replace('/login?redirect=/dashboard');
          return;
        }

        const meData = await meRes.json();
        if (!meData.success || !meData.user) {
          router.replace('/login?redirect=/dashboard');
          return;
        }

        const normalizedUser: User = {
          ...meData.user,
          role: normalizeRole(meData.user.role),
        };

        if (isAdminRole(normalizedUser.role)) {
          router.replace(getRoleDashboardPath(normalizedUser.role));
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
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void loadDashboard(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [loadDashboard]);

  const handleConfirmResolution = async (
    ticket: ProblemTicket,
    isSatisfied: boolean,
    feedback: string
  ) => {
    setConfirmBusyId(ticket.id);
    setNotice(null);
    const previousTickets = tickets;
    setTickets((prev) =>
      prev.map((item) =>
        item.id === ticket.id
          ? {
              ...item,
              status: isSatisfied ? 'CONFIRMED' : 'REOPENED',
              resolutionStatus: isSatisfied ? 'CONFIRMED_RESOLVED' : 'UNRESOLVED',
              reporterConfirmation: isSatisfied ? 'CONFIRMED' : 'REOPENED',
            }
          : item
      )
    );
    try {
      const res = await fetch('/api/tickets/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: ticket.id,
          isSatisfied,
          feedback,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setTickets(previousTickets);
        setNotice({
          type: 'error',
          message: data.error || 'Could not update verification status.',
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
        message: isSatisfied
          ? `Ticket ${ticket.ticketId} verified and marked CONFIRMED.`
          : `Ticket ${ticket.ticketId} reopened for admin follow-up.`,
      });
      setReopenTicket(null);
      setReopenReason('');
      router.refresh();
      void loadDashboard(true);
    } catch {
      setTickets(previousTickets);
      setNotice({
        type: 'error',
        message: 'Network error while submitting confirmation.',
      });
    } finally {
      setConfirmBusyId(null);
    }
  };

  if (loading || !currentUser) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
        <Header />
        <PortalDashboardSkeleton />
        <Footer />
      </div>
    );
  }

  const awaitingConfirmationTickets = tickets.filter(
    (t) =>
      !isVerifiedClosedStatus(t.status, t.resolutionStatus, t.reporterConfirmation) &&
      isAwaitingReporterConfirmation(t.status)
  );
  const activeTickets = tickets.filter((t) => {
    return (
      !isVerifiedClosedStatus(t.status, t.resolutionStatus, t.reporterConfirmation) &&
      !isAwaitingReporterConfirmation(t.status)
    );
  });
  const closedTickets = tickets.filter((t) =>
    isVerifiedClosedStatus(t.status, t.resolutionStatus, t.reporterConfirmation)
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        {/* Profile & Action Header */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3 sm:space-x-4 min-w-0">
            <div className="w-12 h-12 rounded-full bg-[#0B1B3D] text-white flex items-center justify-center font-bold text-lg shrink-0">
              {currentUser.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-[#0B1B3D] truncate max-w-full">
                  {currentUser.fullName}
                </h1>
                <RoleBadge role={currentUser.role} />
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5 break-all sm:truncate">
                {currentUser.email} • Reporter Portal
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void loadDashboard(true)}
              disabled={isRefreshing}
              className="btn-outline text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>
            <Link
              href="/report"
              className="bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-xs px-4 py-2.5 rounded-lg shadow-sm hover:shadow-md transition-all duration-150 active:scale-[0.98] inline-flex items-center space-x-1.5"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Report a Problem</span>
            </Link>
          </div>
        </div>

        {notice && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-medium break-words ${
              notice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {notice.message}
          </div>
        )}

        {/* Reporter KPI Summary Cards with Count-Up */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Total Submitted',
              value: tickets.length,
              sub: 'Your facility reports',
              tone: 'text-[#0B1B3D]',
              cardTone: 'bg-white border-slate-200 hover:border-[#0B1B3D]/25',
              barTone: 'bg-[#0B1B3D]',
            },
            {
              label: 'Active Pipeline',
              value: activeTickets.length,
              sub: 'Submitted or in progress',
              tone: 'text-indigo-700',
              cardTone: 'bg-white border-slate-200 hover:border-indigo-300',
              barTone: 'bg-indigo-600',
            },
            {
              label: 'Awaiting Confirmation',
              value: awaitingConfirmationTickets.length,
              sub: 'Action required by you',
              tone: 'text-amber-900',
              cardTone:
                awaitingConfirmationTickets.length > 0
                  ? 'border-amber-300 bg-amber-50/50 hover:border-amber-400'
                  : 'bg-white border-slate-200 hover:border-amber-300',
              barTone: 'bg-amber-600',
              pulse: awaitingConfirmationTickets.length > 0,
            },
            {
              label: 'Verified Closed',
              value: closedTickets.length,
              sub: 'Confirmed satisfied',
              tone: 'text-emerald-800',
              cardTone: 'border-emerald-200 bg-emerald-50/40 hover:border-emerald-300',
              barTone: 'bg-emerald-600',
            },
          ].map((kpi, idx) => (
            <div
              key={kpi.label}
              style={{ animationDelay: `${idx * 55}ms` }}
              className={`relative overflow-hidden group p-4 rounded-xl border shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md animate-fade-in-up h-full flex flex-col justify-between ${kpi.cardTone}`}
            >
              <span
                aria-hidden="true"
                className={`absolute top-0 inset-x-0 h-[2.5px] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out ${kpi.barTone}`}
              />
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  {kpi.label}
                </span>
                {kpi.pulse && <PulseBeacon tone="amber" size="xs" />}
              </div>
              <div className={`text-2xl font-black mt-1 font-mono ${kpi.tone}`}>
                <AnimatedNumber value={kpi.value} />
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">{kpi.sub}</div>
            </div>
          ))}
        </div>

        {/* ACTION REQUIRED: TICKETS AWAITING REPORTER CONFIRMATION */}
        {awaitingConfirmationTickets.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center space-x-2 text-xs font-bold text-amber-900 uppercase tracking-wider">
              <PulseBeacon tone="amber" size="xs" />
              <ShieldAlert className="w-4 h-4 text-amber-700" />
              <span>
                Action Required: Verify Completed Repairs ({awaitingConfirmationTickets.length})
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {awaitingConfirmationTickets.map((t) => (
                <div
                  key={t.id}
                  className="bg-amber-50 rounded-xl border-2 border-amber-300 p-5 shadow-sm space-y-3 animate-fade-in"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200 pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#0B1B3D] bg-white px-2 py-0.5 rounded border border-amber-200">
                        {t.ticketId}
                      </span>
                      <StatusBadge status={t.status} size="sm" />
                      <span className="text-xs font-semibold text-slate-700">
                        {t.floorName} • {t.locationName}
                      </span>
                    </div>

                    <span className="text-[11px] text-amber-900 font-bold">
                      Admin uploaded resolution proof • Awaiting your decision
                    </span>
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#0B1B3D] break-words">{t.title}</h3>
                    <p className="text-xs text-slate-600 mt-1 break-words">{t.description}</p>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-amber-200 text-xs text-slate-700 space-y-2">
                    <div>
                      <span className="font-bold text-[#0B1B3D]">
                        Resolution Notes:{' '}
                      </span>
                      <span className="italic">&ldquo;{t.resolutionNotes}&rdquo;</span>
                    </div>
                    {t.resolutionProofUrl && (
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                          After-Work Proof Photo:
                        </span>
                        <EvidenceImage
                          src={t.resolutionProofUrl}
                          alt="After repair resolution proof"
                          className="max-h-40 rounded-lg border border-slate-200 object-cover"
                          fallbackClassName="max-w-sm"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Link
                      href={`/tickets/${t.ticketId}`}
                      className="text-xs font-semibold text-[#0B1B3D] hover:underline inline-flex items-center gap-1"
                    >
                      <span>View Full Photos &amp; Timeline</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={confirmBusyId === t.id}
                        onClick={() => setReopenTicket(t)}
                        className="bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs px-4 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <ThumbsDown className="w-3.5 h-3.5" />
                        <span>Not Resolved (Reopen)</span>
                      </button>

                      <button
                        type="button"
                        disabled={confirmBusyId === t.id}
                        onClick={() =>
                          handleConfirmResolution(t, true, 'Verified fixed by reporter.')
                        }
                        className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs px-4 py-2 rounded-lg shadow-sm transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>
                          {confirmBusyId === t.id
                            ? 'Confirming...'
                            : 'Verify & Close (CONFIRMED)'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Reports List */}
        {tickets.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3 shadow-2xs">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h3 className="text-base font-bold text-[#0B1B3D]">
              No problems have been reported yet.
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Submit an IT Block or campus facility issue to track resolution progress from intake to verified closure.
            </p>
            <Link
              href="/report"
              className="inline-flex items-center text-xs font-bold text-white bg-[#A6192E] hover:bg-[#831222] px-4 py-2.5 rounded-lg shadow-sm"
            >
              <PlusCircle className="w-4 h-4 mr-1.5" />
              Report a Problem
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-2">
                <span>Active Submitted Reports ({activeTickets.length})</span>
                <Link href="/track" className="text-slate-500 font-normal hover:underline">
                  Search all my tickets
                </Link>
              </div>

              {activeTickets.length === 0 ? (
                <div className="p-6 bg-white rounded-xl border border-slate-200 text-center text-xs text-slate-400">
                  No open active reports.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeTickets.map((t) => (
                    <Link
                      key={t.id}
                      href={`/tickets/${t.ticketId}`}
                      className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-[#0B1B3D]/25 flex flex-col justify-between group"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-[#0B1B3D] truncate">
                            {t.ticketId}
                          </span>
                          <StatusBadge status={t.status} size="sm" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#A6192E] transition-colors line-clamp-1 break-words">
                          {t.title}
                        </h3>
                        <p className="text-xs text-slate-500 line-clamp-2 break-words">{t.description}</p>
                        <TicketCompactProgressBar status={t.status} />
                      </div>

                      <div className="pt-3 mt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 min-w-0">
                        <span className="truncate min-w-0">
                          {t.floorName} • {t.locationName}
                          {t.assetName && (
                            <span className="font-bold text-[#A6192E] ml-1.5">
                              • {t.assetName}
                            </span>
                          )}
                        </span>
                        <span className="font-semibold text-[#0B1B3D] shrink-0">
                          {t.categoryName}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-2">
                Verified Closed Reports ({closedTickets.length})
              </div>

              {closedTickets.length === 0 ? (
                <div className="p-6 bg-white rounded-xl border border-slate-200 text-center text-xs text-slate-400">
                  No verified closed reports yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {closedTickets.map((t) => (
                    <Link
                      key={t.id}
                      href={`/tickets/${t.ticketId}`}
                      className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-800 truncate">
                            {t.ticketId}
                          </span>
                          <StatusBadge status={t.status} size="sm" />
                        </div>
                        <div className="text-xs font-semibold text-slate-800 mt-1 line-clamp-1 break-words">
                          {t.title}
                        </div>
                        <div className="text-[10px] text-emerald-700 mt-0.5">
                          ✓ Verified satisfied (CONFIRMED)
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* Reopen Feedback Modal */}
      {reopenTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#0B1B3D] break-words">
              Reopen Ticket {reopenTicket.ticketId}
            </h3>
            <p className="text-xs text-slate-600">
              Explain what remains unresolved so the IT Administration team can reopen and address the issue.
            </p>
            <textarea
              rows={3}
              required
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="e.g. Display still flickers after replacement..."
              className="w-full text-xs p-3 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#A6192E]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setReopenTicket(null);
                  setReopenReason('');
                }}
                className="btn-outline text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reopenReason.trim().length < 3 || confirmBusyId === reopenTicket.id}
                onClick={() =>
                  handleConfirmResolution(reopenTicket, false, reopenReason.trim())
                }
                className="bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs px-4 py-2 rounded-lg disabled:opacity-50"
              >
                Confirm Reopen
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
