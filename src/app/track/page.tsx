// ==============================================================================
// CAMPUSFIX AI — TRACK REPORT LOOKUP PORTAL
// ==============================================================================

'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Header } from '@/components/common/Header';
import { Footer } from '@/components/common/Footer';
import { db } from '@/lib/db';
import { ProblemTicket } from '@/types';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SeverityBadge } from '@/components/ui/SeverityBadge';
import { ArrowRight, CheckCircle2, Clock, Search, ShieldCheck, Wrench } from 'lucide-react';

export default function TrackReportPage() {
  const [query, setQuery] = useState('');
  const [allProblems, setAllProblems] = useState<ProblemTicket[]>([]);
  const [filteredProblems, setFilteredProblems] = useState<ProblemTicket[]>([]);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    db.init();
    const list = db.getProblems();
    setAllProblems(list);
    setFilteredProblems(list.slice(0, 6)); // initial preview
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearched(true);
    const q = query.trim().toLowerCase();
    if (!q) {
      setFilteredProblems(allProblems.slice(0, 6));
      return;
    }

    const res = allProblems.filter(
      (p) =>
        p.ticketId.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.locationName.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.reporterEmail.toLowerCase().includes(q)
    );
    setFilteredProblems(res);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Header />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-10 space-y-8">
        
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <div className="inline-block text-xs font-bold text-[#A6192E] tracking-widest uppercase">
            MAMCET IT Department Service
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#0B1B3D] uppercase font-serif tracking-tight">
            Track Problem Resolution
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Enter your unique Ticket ID (e.g. CF-2026-000001) or location keywords to check live resolution status and verify completed repairs.
          </p>
        </div>

        {/* Search Bar */}
        <div className="max-w-xl mx-auto">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by Ticket ID (CF-2026-000001) or location..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-3 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1B3D] bg-white shadow-2xs"
              />
            </div>
            <button
              type="submit"
              className="bg-[#0B1B3D] hover:bg-[#162B57] text-white font-bold text-xs px-5 py-3 rounded-lg shadow-sm transition-colors"
            >
              Search
            </button>
          </form>

          {/* Quick Demo Pill Chips */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-3 text-xs text-slate-500">
            <span className="text-[11px]">Quick Samples:</span>
            {['CF-2026-000001', 'CF-2026-000002', 'CF-2026-000004'].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setQuery(sample);
                  setSearched(true);
                  setFilteredProblems(allProblems.filter((p) => p.ticketId === sample));
                }}
                className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700 hover:border-[#0B1B3D] text-[11px] font-mono font-semibold"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        {/* Results List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-200 pb-2">
            <span>
              {searched ? `Found ${filteredProblems.length} matching tickets` : 'Recent Department Reports'}
            </span>
            <Link href="/report" className="text-[#A6192E] font-bold hover:underline">
              + Report New Problem
            </Link>
          </div>

          {filteredProblems.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 space-y-3">
              <Search className="w-10 h-10 mx-auto text-slate-300" />
              <div className="font-bold text-slate-700">No records found matching your query</div>
              <p className="text-xs text-slate-400">
                Please verify the Ticket ID format or check with the IT Department Helpdesk.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredProblems.map((ticket) => (
                <Link
                  key={ticket.id}
                  href={`/tickets/${ticket.ticketId}`}
                  className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-md hover:border-slate-300 transition-all flex flex-col justify-between group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[#0B1B3D] bg-slate-100 px-2 py-0.5 rounded">
                        {ticket.ticketId}
                      </span>
                      <StatusBadge status={ticket.status} size="sm" />
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#A6192E] transition-colors line-clamp-1">
                      {ticket.title}
                    </h3>

                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {ticket.description}
                    </p>
                  </div>

                  <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-medium text-slate-700">{ticket.locationName}</span>
                    <span className="flex items-center text-[#0B1B3D] font-bold group-hover:translate-x-0.5 transition-transform">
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
