// ==============================================================================
// CAMPUSFIX AI — TRACK REPORT LOOKUP PORTAL
// Authenticated queries against real backend/Supabase tickets (strict isolation)
// ==============================================================================

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import { ProblemTicket } from '@/types';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { TicketCompactProgressBar } from '@/components/tickets/TicketStageTimeline';
import { CardListSkeleton } from '@/components/ui/PageSkeleton';
import { ArrowRight, LogIn, RefreshCw, Search } from 'lucide-react';

export default function TrackReportPage() {
  const [query, setQuery] = useState('');
  const [allProblems, setAllProblems] = useState<ProblemTicket[]>([]);
  const [filteredProblems, setFilteredProblems] = useState<ProblemTicket[]>([]);
  const [searched, setSearched] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const loadTickets = useCallback(async (silent = false) => {
    if (silent) {
      setIsRefreshing(true);
    }
    try {
      const res = await fetch('/api/tickets', { cache: 'no-store' });
      if (res.status === 401 || res.status === 403) {
        setIsAuthenticated(false);
        setAllProblems([]);
        setFilteredProblems([]);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        const list: ProblemTicket[] = data.tickets || [];
        setIsAuthenticated(true);
        setAllProblems(list);
        setFilteredProblems((prev) => {
          if (!query.trim()) {
            return list.slice(0, 8);
          }
          const q = query.trim().toUpperCase();
          return list.filter(
            (p) =>
              p.ticketId.toUpperCase().includes(q) ||
              p.locationName.toUpperCase().includes(q) ||
              p.title.toUpperCase().includes(q) ||
              p.categoryName.toUpperCase().includes(q)
          );
        });
      }
    } catch {
      if (!silent) {
        setAllProblems([]);
        setFilteredProblems([]);
      }
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [query]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void loadTickets(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [loadTickets]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearched(true);
    const q = query.trim().toUpperCase();
    if (!q) {
      setFilteredProblems(allProblems.slice(0, 8));
      return;
    }

    const res = allProblems.filter(
      (p) =>
        p.ticketId.toUpperCase().includes(q) ||
        p.locationName.toUpperCase().includes(q) ||
        p.title.toUpperCase().includes(q) ||
        p.categoryName.toUpperCase().includes(q)
    );
    setFilteredProblems(res);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <div className="inline-block text-xs font-bold text-[#A6192E] tracking-widest uppercase">
            MAMCET IT Department Service
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#0B1B3D] uppercase font-serif tracking-tight">
            Track Problem Resolution
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Enter your Ticket ID, location, or issue keyword to check live resolution progress and verify completed repairs.
          </p>
        </div>

        <div className="max-w-xl mx-auto">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5 sm:gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by Ticket ID (CF-MAM-2026-...) or location..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-3 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D] bg-white shadow-2xs"
              />
            </div>
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[42px] bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs px-5 py-3 rounded-lg shadow-sm transition-colors shrink-0 cursor-pointer"
            >
              Search
            </button>
          </form>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 border-b border-slate-200 pb-2">
            <span>
              {searched
                ? `Found ${filteredProblems.length} matching tickets`
                : 'Your Tracked Reports'}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void loadTickets(true)}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-[#0B1B3D] font-medium cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isRefreshing ? 'Syncing...' : 'Refresh'}</span>
              </button>
              <Link href="/report" className="text-[#A6192E] font-bold hover:underline">
                + Report New Problem
              </Link>
            </div>
          </div>

          {loading ? (
            <CardListSkeleton count={4} />
          ) : !isAuthenticated ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-4">
              <Search className="w-10 h-10 mx-auto text-slate-300" />
              <div className="space-y-1">
                <div className="font-bold text-slate-800 text-sm">
                  Sign in with your @mamcet.com account to track reports
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  CampusFix isolates complaint records to authenticated reporters and administrators.
                </p>
              </div>
              <Link
                href="/login?redirect=/track"
                className="inline-flex items-center gap-1.5 bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-xs px-5 py-2.5 rounded-lg"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In to Track</span>
              </Link>
            </div>
          ) : filteredProblems.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 space-y-3">
              <Search className="w-10 h-10 mx-auto text-slate-300" />
              <div className="font-bold text-slate-700">
                {allProblems.length === 0
                  ? 'No problems have been reported yet.'
                  : 'No records found matching your query'}
              </div>
              <p className="text-xs text-slate-400">
                {allProblems.length === 0
                  ? 'Submit a facility problem report to track resolution stages here.'
                  : 'Please verify the Ticket ID format or clear your search filter.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredProblems.map((ticket, idx) => (
                <Link
                  key={ticket.id}
                  href={`/tickets/${ticket.ticketId}`}
                  style={{ animationDelay: `${idx * 55}ms` }}
                  className="relative overflow-hidden bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-lg hover:-translate-y-0.5 hover:border-[#0B1B3D]/25 transition-all duration-300 flex flex-col justify-between group animate-fade-in-up"
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-0 h-[2.5px] bg-[#A6192E] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out"
                  />
                  <div className="space-y-2.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#0B1B3D] bg-slate-100 px-2 py-0.5 rounded truncate">
                        {ticket.ticketId}
                      </span>
                      <StatusBadge status={ticket.status} size="sm" />
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#A6192E] transition-colors line-clamp-1 break-words">
                      {ticket.title}
                    </h3>

                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed break-words">
                      {ticket.description}
                    </p>

                    <TicketCompactProgressBar status={ticket.status} />
                  </div>

                  <div className="pt-3 mt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 min-w-0">
                    <span className="font-medium text-slate-700 truncate min-w-0">
                      {ticket.floorName} • {ticket.locationName}
                    </span>
                    <span className="flex items-center text-[#0B1B3D] font-bold group-hover:translate-x-0.5 transition-transform shrink-0">
                      <span>View Timeline</span>
                      <ArrowRight className="w-3 h-3 ml-1" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
