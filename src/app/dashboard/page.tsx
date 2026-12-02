// ==============================================================================
// CAMPUSFIX AI — STUDENT / FACULTY PERSONAL DASHBOARD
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
  Layers,
  LayoutDashboard,
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';

export default function UserDashboardPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [tickets, setTickets] = useState<ProblemTicket[]>([]);

  useEffect(() => {
    db.init();
    const user = getStoredUser();
    if (!user) {
      router.push('/login');
      return;
    }
    setCurrentUser(user);

    const loadTickets = async () => {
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
      if (user.role === 'IT_ADMIN' || user.role === 'SUPER_ADMIN') {
        setTickets(all);
      } else {
        const myTickets = all.filter(
          (t) =>
            t.reporterEmail.toLowerCase() === user.email.toLowerCase() ||
            t.reporterId === user.id
        );
        setTickets(myTickets);
      }
    };

    loadTickets();
  }, [router]);

  if (!currentUser) return null;

  const awaitingConfirmationTickets = tickets.filter(
    (t) => t.status === 'AWAITING_CONFIRMATION'
  );
  const activeTickets = tickets.filter(
    (t) => t.status !== 'CLOSED' && t.status !== 'AWAITING_CONFIRMATION'
  );
  const closedTickets = tickets.filter((t) => t.status === 'CLOSED');

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-6 sm:py-8 space-y-8">
        
        {/* Profile & Action Header */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 rounded-full bg-[#0B1B3D] text-white flex items-center justify-center font-bold text-lg">
              {currentUser.fullName.charAt(0)}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg font-bold text-[#0B1B3D]">
                  {currentUser.fullName}
                </h1>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 uppercase">
                  {currentUser.role.replace('_', ' ')}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                {currentUser.email} • {currentUser.departmentName || 'IT Department'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {(currentUser.role === 'IT_ADMIN' || currentUser.role === 'SUPER_ADMIN') && (
              <Link
                href="/dashboard/admin"
                className="btn-secondary text-xs inline-flex items-center space-x-1.5"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Admin Control Center</span>
              </Link>
            )}

            {(currentUser.role === 'RESPONSIBLE_STAFF' || currentUser.role === 'TECHNICIAN') && (
              <Link
                href="/dashboard/staff"
                className="btn-secondary text-xs inline-flex items-center space-x-1.5"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Staff Workspace</span>
              </Link>
            )}

            <Link
              href="/report"
              className="bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-xs px-4 py-2.5 rounded-lg shadow-sm hover:shadow-md transition-all duration-150 active:scale-[0.98] inline-flex items-center space-x-1.5"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Report a Problem</span>
            </Link>
          </div>
        </div>

        {/* Personal KPI Summary Cards with Count-Up */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              label: 'Total Reports',
              value: tickets.length,
              sub: 'Logged under your profile',
              tone: 'text-[#0B1B3D]',
              cardTone: 'bg-white border-slate-200 hover:border-[#0B1B3D]/25',
              barTone: 'bg-[#0B1B3D]',
            },
            {
              label: 'Active Pipeline',
              value: activeTickets.length,
              sub: 'Assigned or in progress',
              tone: 'text-indigo-700',
              cardTone: 'bg-white border-slate-200 hover:border-indigo-300',
              barTone: 'bg-indigo-600',
            },
            {
              label: 'Awaiting Verify',
              value: awaitingConfirmationTickets.length,
              sub: 'Pending your confirmation',
              tone: 'text-amber-900',
              cardTone:
                awaitingConfirmationTickets.length > 0
                  ? 'border-amber-300 bg-amber-50/50 hover:border-amber-400'
                  : 'bg-white border-slate-200 hover:border-amber-300',
              barTone: 'bg-amber-600',
              pulse: awaitingConfirmationTickets.length > 0,
            },
            {
              label: 'Verified & Closed',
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
                {kpi.pulse && <PulseBeacon tone="amber" size="xs" />}
              </div>
              <div className={`text-2xl font-black mt-1 font-mono ${kpi.tone}`}>
                <AnimatedNumber value={kpi.value} />
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">{kpi.sub}</div>
            </div>
          ))}
        </div>

        {/* ======================================================================= */}
        {/* ACTION REQUIRED: TICKETS AWAITING REPORTER CONFIRMATION                  */}
        {/* ======================================================================= */}
        {awaitingConfirmationTickets.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center space-x-2 text-xs font-bold text-amber-900 uppercase tracking-wider">
              <PulseBeacon tone="amber" size="xs" />
              <ShieldAlert className="w-4 h-4 text-amber-700" />
              <span>Action Required: Resolution Verification ({awaitingConfirmationTickets.length})</span>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {awaitingConfirmationTickets.map((t) => (
                <div
                  key={t.id}
                  className="bg-amber-50 rounded-xl border-2 border-amber-300 p-5 shadow-sm space-y-3 animate-fade-in"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200 pb-3">
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-xs font-bold text-[#0B1B3D] bg-white px-2 py-0.5 rounded border border-amber-200">
                        {t.ticketId}
                      </span>
                      <StatusBadge status={t.status} size="sm" />
                      <span className="text-xs font-semibold text-slate-700">{t.locationName}</span>
                    </div>

                    <span className="text-[11px] text-amber-900 font-bold">
                      Staff marked as resolved • Awaiting your confirmation
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-[#0B1B3D]">{t.title}</h3>
                    <p className="text-xs text-slate-600 mt-1">{t.description}</p>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-amber-200 text-xs text-slate-700">
                    <span className="font-bold text-[#0B1B3D]">Staff Resolution Notes: </span>
                    <span className="italic">&ldquo;{t.resolutionNotes}&rdquo;</span>
                  </div>

                  <div className="flex justify-end pt-1">
                    <Link
                      href={`/tickets/${t.ticketId}`}
                      className="bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs px-5 py-2.5 rounded-lg shadow-sm transition-colors inline-flex items-center space-x-1.5"
                    >
                      <span>Verify & Confirm Resolution</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Reports Content or Exact Empty State */}
        {tickets.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3 shadow-2xs">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h3 className="text-base font-bold text-[#0B1B3D]">No problems have been reported yet.</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              The IT Department infrastructure is fully operational with zero active issues logged.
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
            {/* Active In-Progress Reports */}
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-2">
                <span>In-Progress Department Reports ({activeTickets.length})</span>
                <Link href="/track" className="text-slate-500 font-normal hover:underline">
                  Search all tickets
                </Link>
              </div>

              {activeTickets.length === 0 ? (
                <div className="p-6 bg-white rounded-xl border border-slate-200 text-center text-xs text-slate-400">
                  No active open reports.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeTickets.map((t) => (
                    <Link
                      key={t.id}
                      href={`/tickets/${t.ticketId}`}
                      className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-[#0B1B3D]/25 flex flex-col justify-between group"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-[#0B1B3D]">
                            {t.ticketId}
                          </span>
                          <StatusBadge status={t.status} size="sm" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#A6192E] transition-colors line-clamp-1">
                          {t.title}
                        </h3>
                        <p className="text-xs text-slate-500 line-clamp-2">{t.description}</p>
                        <TicketCompactProgressBar status={t.status} />
                      </div>

                      <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          {t.locationName}
                          {t.assetName && (
                            <span className="font-bold text-[#A6192E] ml-1.5">• {t.assetName}</span>
                          )}
                        </span>
                        <span className="font-semibold text-[#0B1B3D]">{t.responsibleTeamName}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Successfully Closed Reports */}
            <div className="space-y-4">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-2">
                Successfully Closed Reports ({closedTickets.length})
              </div>

              {closedTickets.length === 0 ? (
                <div className="p-6 bg-white rounded-xl border border-slate-200 text-center text-xs text-slate-400">
                  No closed reports yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {closedTickets.map((t) => (
                    <Link
                      key={t.id}
                      href={`/tickets/${t.ticketId}`}
                      className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-mono text-xs font-bold text-slate-800">{t.ticketId}</span>
                          <StatusBadge status={t.status} size="sm" />
                        </div>
                        <div className="text-xs font-semibold text-slate-800 mt-1 line-clamp-1">
                          {t.title}
                        </div>
                        <div className="text-[10px] text-emerald-700 mt-0.5">
                          ✓ Reporter confirmed satisfied
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

      </main>

      <Footer />
    </div>
  );
}
