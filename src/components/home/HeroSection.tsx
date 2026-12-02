// ==============================================================================
// CAMPUSFIX AI — HERO SECTION
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { INSTITUTION } from '@/lib/constants';
import { AlertTriangle, ArrowRight, CheckCircle2, ShieldCheck, Sparkles, Wrench } from 'lucide-react';

export const HeroSection: React.FC = () => {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white via-slate-50 to-slate-100 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          
          {/* Left Column: Institutional Dominance (85%) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Department Badge */}
            <div className="inline-flex items-center space-x-2 bg-slate-100 border border-slate-300/80 px-3 py-1 rounded-full text-xs font-semibold text-[#0B1B3D]">
              <span className="w-2 h-2 rounded-full bg-[#A6192E]"></span>
              <span>Official Department of Information Technology Portal</span>
            </div>

            {/* Official Titles & Motto */}
            <div className="space-y-3">
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-[#0B1B3D] font-serif leading-[1.15]">
                M.A.M. College of Engineering & Technology
              </h1>
              <p className="text-lg sm:text-xl font-extrabold text-[#A6192E] tracking-tight uppercase">
                Department of Information Technology
              </p>
              <div className="p-3 bg-white/80 rounded-lg border-l-4 border-[#A6192E] shadow-2xs">
                <p className="text-sm sm:text-base italic font-serif text-slate-700">
                  “{INSTITUTION.tagline}”
                </p>
              </div>
            </div>

            {/* Purpose & Scope Statement */}
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              Welcome to the official institutional service portal for the MAMCET IT Department. 
              Designed for structured reporting, automated department routing, and verified resolution of classroom, 
              computing laboratory, and campus infrastructure maintenance issues.
            </p>

            {/* Dual CTAs & Subtle CampusFix AI tag */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
              <Link
                href="/report"
                className="inline-flex items-center justify-center bg-[#A6192E] hover:bg-[#831222] text-white font-bold text-sm sm:text-base px-6 py-3.5 rounded-lg shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5"
              >
                <span>REPORT A PROBLEM</span>
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>

              <Link
                href="/login"
                className="inline-flex items-center justify-center bg-[#0B1B3D] hover:bg-[#162B57] text-white font-semibold text-sm sm:text-base px-6 py-3.5 rounded-lg transition-colors"
              >
                <span>LOGIN / MY REPORTS</span>
              </Link>

              <Link
                href="/track"
                className="inline-flex items-center justify-center bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-semibold text-sm sm:text-base px-5 py-3.5 rounded-lg transition-colors"
              >
                <span>Track Ticket</span>
              </Link>
            </div>

            {/* Subtle Service Layer Identification (15% CampusFix AI) */}
            <div className="flex items-center gap-2 pt-3 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">Service Engine:</span>
              <span className="inline-flex items-center bg-slate-200/80 text-[#0B1B3D] px-2 py-0.5 rounded font-mono text-[11px] font-bold">
                <Sparkles className="w-3 h-3 mr-1 text-[#A6192E]" />
                Powered by CampusFix AI
              </span>
              <span className="text-slate-400">•</span>
              <span>Direct routing to responsible campus teams</span>
            </div>
          </div>

          {/* Right Column: Major Visual (Authentic Provided MAMCET Photograph) */}
          <div className="lg:col-span-5 relative">
            <div className="relative rounded-2xl overflow-hidden shadow-2xl border-4 border-white bg-slate-200 aspect-[4/3] group">
              <Image
                src={INSTITUTION.heroImageReflection}
                alt="M.A.M. College of Engineering & Technology Campus Building and Front Reflection Pool"
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-103"
                priority
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1B3D]/80 via-transparent to-transparent"></div>
              
              {/* Overlay Institutional Badge */}
              <div className="absolute bottom-4 left-4 right-4 text-white p-3 rounded-lg bg-black/40 backdrop-blur-xs border border-white/20">
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold uppercase tracking-wider text-[11px] text-red-300">
                      MAMCET Academic Campus
                    </div>
                    <div className="font-semibold text-white">
                      Information Technology Department Block
                    </div>
                  </div>
                  <span className="bg-[#A6192E] text-white text-[10px] px-2 py-0.5 rounded font-mono uppercase font-bold">
                    Phase 1 Pilot
                  </span>
                </div>
              </div>
            </div>

            {/* Supporting Micro-Feature Box */}
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs flex items-center space-x-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <div className="font-bold text-slate-800">Reporter Verified</div>
                  <div className="text-[11px] text-slate-500">No ticket closes without student confirmation</div>
                </div>
              </div>

              <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs flex items-center space-x-2.5">
                <Wrench className="w-5 h-5 text-[#A6192E] shrink-0" />
                <div>
                  <div className="font-bold text-slate-800">Automated Triage</div>
                  <div className="text-[11px] text-slate-500">Problem Dept ≠ Responsible Team rules</div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};
