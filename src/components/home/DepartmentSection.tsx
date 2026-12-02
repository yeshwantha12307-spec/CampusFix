// ==============================================================================
// CAMPUSFIX AI — DEPARTMENT INTRODUCTION SECTION
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

import React from 'react';
import { BookOpen, Cpu, GitBranch, Network, ShieldCheck, Terminal, Wrench } from 'lucide-react';

export const DepartmentSection: React.FC = () => {
  return (
    <section id="it-department" className="py-16 bg-white border-b border-slate-200 scroll-mt-20">
      <div className="w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-block text-xs font-bold text-[#A6192E] tracking-widest uppercase mb-1">
            Academic Excellence & Technology Infrastructure
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-[#0B1B3D] uppercase font-serif tracking-tight">
            Department of Information Technology
          </h2>
          <div className="w-16 h-1 bg-[#A6192E] mx-auto my-3"></div>
          <p className="text-sm sm:text-base 2xl:text-lg text-slate-600 leading-relaxed">
            The Department of Information Technology at M.A.M. College of Engineering & Technology provides a 
            rigorous educational ecosystem fostering engineering expertise, software craftsmanship, and 
            technological research grounded in practical industry requirements.
          </p>
        </div>

        {/* Content Grid: IT Infrastructure Visual Card & Core Pillars */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          
          {/* IT Infrastructure & Dispatch Visual Card (No Duplicate Building Image) */}
          <div className="lg:col-span-5 relative order-2 lg:order-1 animate-fade-in-up">
            <div className="rounded-2xl bg-[#0B1B3D] text-white p-6 border border-slate-800 shadow-xl space-y-5 relative overflow-hidden">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/10">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                    <Cpu className="w-5 h-5 text-red-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-red-300">
                      IT Block Workflow
                    </div>
                    <div className="text-sm font-bold text-white truncate">
                      Infrastructure &amp; Triage Topology
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-semibold text-emerald-300 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse-subtle" />
                  Active
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm flex items-start gap-3">
                  <Terminal className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-white">01. Zone &amp; Asset Identification</div>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                      Ground Floor Labs 1–3, First Floor Classrooms, Staff/HOD Zones &amp; Utility Points.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm flex items-start gap-3">
                  <GitBranch className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-white">02. Cross-Team Dispatch Routing</div>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                      System faults route to IT Technical Staff; electrical, civil &amp; plumbing issues route to Facilities Maintenance.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm flex items-start gap-3">
                  <Wrench className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-white">03. Resolution &amp; Reporter Sign-Off</div>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                      Work orders close only after repair notes/evidence and reporter confirmation.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Core Objectives & Pillars */}
          <div className="lg:col-span-7 space-y-6 order-1 lg:order-2">
            <div className="space-y-2 animate-fade-in-up">
              <h3 className="text-lg font-bold text-[#0B1B3D] tracking-tight">
                Operational Readiness &amp; Core Infrastructure
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Modern engineering learning requires uninterrupted access to computing laboratories, 
                high-bandwidth networks, functional audio-visual smart classrooms, and well-maintained physical 
                facilities. The IT Department prioritizes prompt maintenance turnaround to keep academic schedules on track.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-[#0B1B3D]/25 animate-fade-in-up" style={{ animationDelay: '60ms' }}>
                <div className="flex items-center space-x-2 text-[#0B1B3D] font-bold text-sm">
                  <Terminal className="w-4 h-4 text-[#A6192E]" />
                  <span>Computing Laboratories</span>
                </div>
                <p className="text-xs text-slate-600 leading-normal">
                  Dedicated high-configuration laboratory terminals supporting programming, algorithms, networks, and systems engineering.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-[#0B1B3D]/25 animate-fade-in-up" style={{ animationDelay: '120ms' }}>
                <div className="flex items-center space-x-2 text-[#0B1B3D] font-bold text-sm">
                  <Network className="w-4 h-4 text-[#A6192E]" />
                  <span>Network Infrastructure</span>
                </div>
                <p className="text-xs text-slate-600 leading-normal">
                  Campus-wide Gigabit Ethernet switches, dedicated developer subnets, and high-reliability lab connectivity.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-[#0B1B3D]/25 animate-fade-in-up" style={{ animationDelay: '180ms' }}>
                <div className="flex items-center space-x-2 text-[#0B1B3D] font-bold text-sm">
                  <BookOpen className="w-4 h-4 text-[#A6192E]" />
                  <span>Interactive Classrooms</span>
                </div>
                <p className="text-xs text-slate-600 leading-normal">
                  Classrooms equipped with audio-visual projection equipment, comfortable ergonomic seating, and power backup.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-[#0B1B3D]/25 animate-fade-in-up" style={{ animationDelay: '240ms' }}>
                <div className="flex items-center space-x-2 text-[#0B1B3D] font-bold text-sm">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>Maintenance Dispatch</span>
                </div>
                <p className="text-xs text-slate-600 leading-normal">
                  CampusFix automated triage routes electrical, civil, and plumbing faults directly to the college maintenance teams.
                </p>
              </div>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
};
