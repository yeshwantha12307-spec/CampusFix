// ==============================================================================
// CAMPUSFIX AI — REPORT A PROBLEM CTA BANNER
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import { PlusCircle, Search } from 'lucide-react';
import { ScrollReveal } from '@/components/common/ScrollReveal';

export const ReportCtaBanner: React.FC = () => {
  return (
    <section className="py-14 bg-[#0B1B3D] text-white relative overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-blueprint-grid-light opacity-[0.05] pointer-events-none"
      />
      <ScrollReveal className="w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 text-center relative z-10 space-y-5">
        <div className="inline-block text-xs font-bold text-red-300 tracking-widest uppercase bg-white/10 px-3 py-1 rounded-full">
          MAMCET IT Department • Operational Readiness
        </div>
        
        <h2 className="text-2xl sm:text-3xl font-black uppercase font-serif tracking-tight max-w-2xl mx-auto leading-tight">
          Noticed an Issue in the IT Department Block?
        </h2>

        <p className="text-xs sm:text-sm lg:text-base 2xl:text-lg text-slate-300 max-w-xl mx-auto leading-relaxed">
          Report computer hardware, network, electrical, plumbing, or classroom fixture problems immediately. 
          Your report will be automatically analyzed, routed, and resolved with your personal confirmation.
        </p>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/report"
            className="w-full sm:w-auto inline-flex items-center justify-center bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-sm px-6 py-3.5 rounded-lg shadow-lg transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <PlusCircle className="w-4 h-4 mr-2" />
            <span>REPORT A PROBLEM NOW</span>
          </Link>

          <Link
            href="/track"
            className="w-full sm:w-auto inline-flex items-center justify-center bg-white/10 hover:bg-white/20 text-white font-semibold text-sm px-5 py-3.5 rounded-lg border border-white/20 transition-all duration-200 active:scale-[0.98]"
          >
            <Search className="w-4 h-4 mr-2" />
            <span>Track Existing Ticket</span>
          </Link>
        </div>
      </ScrollReveal>
    </section>
  );
};
