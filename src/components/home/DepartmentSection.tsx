// ==============================================================================
// CAMPUSFIX AI — DEPARTMENT INTRODUCTION SECTION
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

import React from 'react';
import { BookOpen, Cpu, GitBranch, Network, ShieldCheck, Terminal, Wrench } from 'lucide-react';
import { ScrollReveal } from '@/components/common/ScrollReveal';
import { PulseBeacon } from '@/components/ui/PulseBeacon';

export const DepartmentSection: React.FC = () => {
  const workflowSteps = [
    {
      title: '01. Zone & Asset Identification',
      description:
        'Ground Floor Labs 1–3, First Floor Classrooms, Staff/HOD Zones & Utility Points.',
      icon: Terminal,
      iconClass: 'text-red-300',
    },
    {
      title: '02. Cross-Team Dispatch Routing',
      description:
        'System faults route to IT Technical Staff; electrical, civil & plumbing issues route to Facilities Maintenance.',
      icon: GitBranch,
      iconClass: 'text-red-300',
    },
    {
      title: '03. Resolution & Reporter Sign-Off',
      description:
        'Work orders close only after repair notes/evidence and reporter confirmation.',
      icon: Wrench,
      iconClass: 'text-emerald-400',
    },
  ];

  const pillars = [
    {
      title: 'Computing Laboratories',
      description:
        'Dedicated high-configuration laboratory terminals supporting programming, algorithms, networks, and systems engineering.',
      icon: Terminal,
      iconClass: 'text-[#A6192E]',
    },
    {
      title: 'Network Infrastructure',
      description:
        'Campus-wide Gigabit Ethernet switches, dedicated developer subnets, and high-reliability lab connectivity.',
      icon: Network,
      iconClass: 'text-[#A6192E]',
    },
    {
      title: 'Interactive Classrooms',
      description:
        'Classrooms equipped with audio-visual projection equipment, comfortable ergonomic seating, and power backup.',
      icon: BookOpen,
      iconClass: 'text-[#A6192E]',
    },
    {
      title: 'Maintenance Dispatch',
      description:
        'CampusFix automated triage routes electrical, civil, and plumbing faults directly to the college maintenance teams.',
      icon: ShieldCheck,
      iconClass: 'text-emerald-700',
    },
  ];

  return (
    <section id="it-department" className="py-16 bg-white border-b border-slate-200 scroll-mt-20">
      <div className="w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12">
        {/* Section Header */}
        <ScrollReveal className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-block text-xs font-bold text-[#A6192E] tracking-widest uppercase mb-1">
            Academic Excellence &amp; Technology Infrastructure
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-[#0B1B3D] uppercase font-serif tracking-tight">
            Department of Information Technology
          </h2>
          <div className="w-16 h-1 bg-[#A6192E] mx-auto my-3"></div>
          <p className="text-sm sm:text-base 2xl:text-lg text-slate-600 leading-relaxed">
            The Department of Information Technology at M.A.M. College of Engineering &amp; Technology provides a
            rigorous educational ecosystem fostering engineering expertise, software craftsmanship, and
            technological research grounded in practical industry requirements.
          </p>
        </ScrollReveal>

        {/* Content Grid: IT Infrastructure Visual Card & Core Pillars */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* IT Infrastructure & Dispatch Visual Card (Interactive Step Connectors) */}
          <ScrollReveal delayMs={60} className="lg:col-span-5 relative order-2 lg:order-1">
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
                  <PulseBeacon tone="emerald" size="xs" />
                  Active
                </span>
              </div>

              <div className="text-xs">
                {workflowSteps.map((ws, idx) => {
                  const StepIcon = ws.icon;
                  const isLast = idx === workflowSteps.length - 1;
                  return (
                    <div key={ws.title} className="relative group/step">
                      <div className="p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-red-300/35 backdrop-blur-sm flex items-start gap-3 transition-all duration-300 hover:translate-x-0.5 relative overflow-hidden">
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-2.5 left-0 w-[2.5px] rounded-full bg-[#A6192E] origin-top scale-y-0 group-hover/step:scale-y-100 transition-transform duration-300 ease-out"
                        />
                        <div className="w-7 h-7 rounded-lg bg-white/10 border border-white/10 group-hover/step:border-red-300/40 group-hover/step:bg-white/15 flex items-center justify-center shrink-0 transition-all duration-300 group-hover/step:scale-105">
                          <StepIcon className={`w-3.5 h-3.5 ${ws.iconClass}`} />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-white group-hover/step:text-red-200 transition-colors">
                            {ws.title}
                          </div>
                          <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                            {ws.description}
                          </p>
                        </div>
                      </div>

                      {!isLast && (
                        <div
                          aria-hidden="true"
                          className="ml-7 h-3.5 w-[2px] bg-white/15 relative overflow-hidden"
                        >
                          <div className="w-full h-full bg-[#A6192E] origin-top scale-y-40 group-hover/step:scale-y-100 transition-transform duration-300 ease-out" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </ScrollReveal>

          {/* Core Objectives & Pillars */}
          <div className="lg:col-span-7 space-y-6 order-1 lg:order-2">
            <ScrollReveal className="space-y-2">
              <h3 className="text-lg font-bold text-[#0B1B3D] tracking-tight">
                Operational Readiness &amp; Core Infrastructure
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Modern engineering learning requires uninterrupted access to computing laboratories,
                high-bandwidth networks, functional audio-visual smart classrooms, and well-maintained physical
                facilities. The IT Department prioritizes prompt maintenance turnaround to keep academic schedules on track.
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {pillars.map((pillar, idx) => {
                const PillarIcon = pillar.icon;
                return (
                  <ScrollReveal
                    key={pillar.title}
                    delayMs={idx * 65}
                    className="flex"
                  >
                    <div className="w-full p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-[#0B1B3D]/25 relative overflow-hidden group">
                      <span
                        aria-hidden="true"
                        className="absolute top-0 inset-x-0 h-[2.5px] bg-[#A6192E] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out"
                      />
                      <div className="flex items-center space-x-2 text-[#0B1B3D] font-bold text-sm">
                        <PillarIcon
                          className={`w-4 h-4 ${pillar.iconClass} transition-transform duration-300 group-hover:scale-110`}
                        />
                        <span>{pillar.title}</span>
                      </div>
                      <p className="text-xs text-slate-600 leading-normal">
                        {pillar.description}
                      </p>
                    </div>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
