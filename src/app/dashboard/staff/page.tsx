// ==============================================================================
// CAMPUSFIX AI — STAFF & TECHNICIAN OPERATIONAL WORKSPACE
// ==============================================================================

'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import { db } from '@/lib/db';
import { getStoredUser } from '@/lib/auth';
import { ProblemTicket, User } from '@/types';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { PulseBeacon } from '@/components/ui/PulseBeacon';
import { TicketCompactProgressBar } from '@/components/tickets/TicketStageTimeline';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck,
  LayoutDashboard,
  ShieldCheck,
  UserCheck,
  Wrench,
} from 'lucide-react';

export default function StaffWorkspacePage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [tickets, setTickets] = useState<ProblemTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<ProblemTicket | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [resolutionProofUrl, setResolutionProofUrl] = useState('');
  const [notification, setNotification] = useState<string | null>(null);

  const loadData = () => {
    db.init();
    const user = getStoredUser();
    if (!user) {
      router.push('/login');
      return;
    }
    setCurrentUser(user);

    const fetchTickets = async () => {
      try {
        const res = await fetch('/api/tickets');
        if (res.ok) {
          const data = await res.json();
          if (data.tickets) {
            setTickets(data.tickets);
            return;
          }
        }
      } catch {
        // Fallback
      }

      const all = db.getProblems();
      const relevant = all.filter(
        (t) =>
          t.assignedStaffId === user.id ||
          (user.responsibleTeamId && t.responsibleTeamId === user.responsibleTeamId) ||
          user.role === 'IT_ADMIN' ||
          user.role === 'SUPER_ADMIN'
      );
      setTickets(relevant);
    };

    fetchTickets();
  };

  useEffect(() => {
    loadData();
  }, [router]);

  const handleStartWork = async (ticketId: string) => {
    if (!currentUser) return;

    try {
      const res = await fetch(`/api/tickets/${ticketId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'START_WORK', status: 'IN_PROGRESS' }),
      });
      if (res.ok) {
        loadData();
        setNotification('Work started! Ticket updated to In Progress.');
        db.updateProblem(ticketId, { status: 'IN_PROGRESS' }, currentUser);
        return;
      }
    } catch {
      // Fallback
    }

    db.updateProblem(
      ticketId,
      {
        status: 'IN_PROGRESS',
        resolutionStatus: 'IN_PROGRESS',
        assignedStaffId: currentUser.id,
        assignedStaffName: currentUser.fullName,
      },
      currentUser
    );
    loadData();
    setNotification('Work started! Ticket updated to In Progress.');
  };

  const handleMarkResolved = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !currentUser || !resolutionNotes.trim()) return;

    try {
      const res = await fetch(`/api/tickets/${selectedTicket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'MARK_RESOLVED',
          resolutionNotes: resolutionNotes.trim(),
          resolutionProofUrl: resolutionProofUrl.trim() || undefined,
        }),
      });
      if (res.ok) {
        db.markResolvedByStaff(
          selectedTicket.id,
          resolutionNotes.trim(),
          resolutionProofUrl.trim() || undefined,
          currentUser
        );
        setSelectedTicket(null);
        setResolutionNotes('');
        setResolutionProofUrl('');
        loadData();
        setNotification(
          'Work marked as resolved! Ticket is now AWAITING REPORTER CONFIRMATION (Not closed).'
        );
        return;
      }
    } catch {
      // Fallback
    }

    db.markResolvedByStaff(
      selectedTicket.id,
      resolutionNotes.trim(),
      resolutionProofUrl.trim() || undefined,
      currentUser
    );

    setSelectedTicket(null);
    setResolutionNotes('');
    setResolutionProofUrl('');
    loadData();
    setNotification(
      'Work marked as resolved! Ticket is now AWAITING REPORTER CONFIRMATION (Not closed).'
    );
  };

  if (!currentUser) return null;

  const pendingStartCount = tickets.filter(
    (t) => t.status === 'REPORTED' || t.status === 'ASSIGNED' || t.status === 'UNDER_REVIEW'
  ).length;
  const activeRepairCount = tickets.filter(
    (t) => t.status === 'IN_PROGRESS' || t.status === 'REOPENED'
  ).length;
  const awaitingVerificationCount = tickets.filter(
    (t) => t.status === 'AWAITING_CONFIRMATION'
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-6 sm:py-8 space-y-6">
        
        {/* Header */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <Wrench className="w-5 h-5 text-[#A6192E]" />
              <h1 className="text-xl font-bold text-[#0B1B3D]">
                Maintenance Staff & Technician Workspace
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Logged in as <span className="font-semibold text-slate-800">{currentUser.fullName}</span> (
              {currentUser.role.replace('_', ' ')}) • Assigned Team Queue
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <Link href="/dashboard" className="btn-outline text-xs">
              Personal View
            </Link>
            {(currentUser.role === 'IT_ADMIN' || currentUser.role === 'SUPER_ADMIN') && (
              <Link href="/dashboard/admin" className="btn-secondary text-xs">
                Admin Center
              </Link>
            )}
          </div>
        </div>

        {/* Staff Operational KPI Strip with Count-Up */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              label: 'Assigned Queue',
              value: tickets.length,
              sub: 'Total work orders',
              tone: 'text-[#0B1B3D]',
              cardTone: 'bg-white border-slate-200 hover:border-[#0B1B3D]/25',
              barTone: 'bg-[#0B1B3D]',
            },
            {
              label: 'Pending Start',
              value: pendingStartCount,
              sub: 'Awaiting inspection',
              tone: 'text-blue-700',
              cardTone: 'bg-white border-slate-200 hover:border-blue-300',
              barTone: 'bg-blue-600',
            },
            {
              label: 'Active Repairs',
              value: activeRepairCount,
              sub: 'In progress / reopened',
              tone: 'text-[#A6192E]',
              cardTone: 'bg-white border-slate-200 hover:border-[#A6192E]/35',
              barTone: 'bg-[#A6192E]',
              pulse: activeRepairCount > 0,
            },
            {
              label: 'Awaiting Confirm',
              value: awaitingVerificationCount,
              sub: 'Sent for reporter check',
              tone: 'text-amber-900',
              cardTone: 'bg-amber-50/40 border-amber-200 hover:border-amber-300',
              barTone: 'bg-amber-600',
            },
          ].map((kpi, idx) => (
            <div
              key={kpi.label}
              style={{ animationDelay: `${idx * 55}ms` }}
              className={`relative overflow-hidden group p-4 rounded-xl border shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md animate-fade-in-up ${kpi.cardTone}`}
            >
              <span
                aria-hidden="true"
                className={`absolute top-0 inset-x-0 h-[2.5px] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out ${kpi.barTone}`}
              />
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  {kpi.label}
                </span>
                {kpi.pulse && <PulseBeacon tone="crimson" size="xs" />}
              </div>
              <div className={`text-2xl font-black mt-1 font-mono ${kpi.tone}`}>
                <AnimatedNumber value={kpi.value} />
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">{kpi.sub}</div>
            </div>
          ))}
        </div>

        {/* Global Notice */}
        {notification && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{notification}</span>
            </div>
            <button onClick={() => setNotification(null)} className="font-bold text-slate-400">
              ×
            </button>
          </div>
        )}

        {/* Operational Workflow Card Modal/Box */}
        {selectedTicket && (
          <div className="p-6 bg-slate-50 border-2 border-[#0B1B3D] rounded-xl space-y-4 animate-fade-in shadow-md">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Complete Repair & Upload Proof
                </span>
                <h3 className="text-sm font-bold text-[#0B1B3D]">
                  {selectedTicket.ticketId} — {selectedTicket.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedTicket(null)}
                className="text-xs text-slate-400 hover:text-slate-700"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleMarkResolved} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Resolution Notes <span className="text-red-600">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Detail the work completed, components serviced, or tests executed..."
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  className="w-full text-xs p-3 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1B3D]"
                ></textarea>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Resolution Proof Photo URL (Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={resolutionProofUrl}
                  onChange={(e) => setResolutionProofUrl(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-300 bg-white"
                />
              </div>

              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900">
                <span className="font-bold">Important Institutional Governance: </span>
                Clicking Mark Resolved will update the ticket to{' '}
                <span className="font-bold text-amber-950">Awaiting Reporter Confirmation</span>. 
                The ticket will only officially close when the reporter verifies the work.
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="btn-outline text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs px-6 py-2.5 rounded-lg transition-colors flex items-center space-x-1.5"
                >
                  <FileCheck className="w-4 h-4" />
                  <span>Submit Work & Await Reporter Verification</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Assigned Problems List */}
        <div className="space-y-4">
          <div className="text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-2">
            Active Maintenance & Support Queue ({tickets.length})
          </div>

          {tickets.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 space-y-2">
              <CheckCircle2 className="w-10 h-10 mx-auto text-slate-300" />
              <div className="font-bold text-slate-700">No active work items assigned</div>
              <p className="text-xs text-slate-400">
                You have no pending maintenance or repair tickets assigned to your queue at this time.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-xs font-bold text-[#0B1B3D]">{t.ticketId}</span>
                      <StatusBadge status={t.status} size="sm" />
                      <SeverityBadge severity={t.severity} size="sm" />
                    </div>
                    <h4 className="text-sm font-bold text-slate-900">{t.title}</h4>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-3">
                      <span>Location: <strong className="text-slate-700">{t.locationName}</strong></span>
                      <span>•</span>
                      <span>Category: <strong className="text-slate-700">{t.categoryName}</strong></span>
                      <span>•</span>
                      <span>Reporter: <strong className="text-slate-700">{t.reporterName}</strong></span>
                    </div>
                    <div className="max-w-md pt-1">
                      <TicketCompactProgressBar status={t.status} />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {t.status === 'REPORTED' || t.status === 'ASSIGNED' ? (
                      <button
                        onClick={() => handleStartWork(t.id)}
                        className="bg-[#0B1B3D] hover:bg-[#162B57] text-white text-xs font-bold px-3 py-2 rounded-lg transition-all duration-150 active:scale-[0.98] cursor-pointer"
                      >
                        Start Work
                      </button>
                    ) : t.status === 'IN_PROGRESS' || t.status === 'REOPENED' ? (
                      <button
                        onClick={() => setSelectedTicket(t)}
                        className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-3 py-2 rounded-lg transition-all duration-150 active:scale-[0.98] flex items-center space-x-1 cursor-pointer"
                      >
                        <FileCheck className="w-3.5 h-3.5" />
                        <span>Complete & Resolve</span>
                      </button>
                    ) : null}

                    <Link
                      href={`/tickets/${t.ticketId}`}
                      className="btn-outline text-xs px-3 py-2"
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </main>

      <Footer />
    </div>
  );
}
