// ==============================================================================
// CAMPUSFIX AI — HOW IT WORKS SECTION
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// Workflow: Report -> Analyse -> Route -> Resolve -> Confirm
// ==============================================================================

'use client';

import React from 'react';
import {
  FileText,
  Cpu,
  GitBranch,
  Wrench,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { ScrollReveal, useScrollReveal } from '@/components/common/ScrollReveal';
import { PulseBeacon } from '@/components/ui/PulseBeacon';

export const HowItWorksSection: React.FC = () => {
  const { ref: timelineRef, isVisible: timelineVisible } = useScrollReveal({
    threshold: 0.12,
    triggerOnce: true,
  });

  const steps = [
    {
      step: '01',
      title: 'Report',
      description:
        'Select location in IT Block, pick relevant issue category, add details, and optionally attach a photo from your phone.',
      icon: FileText,
      badge: 'Student / Faculty',
    },
    {
      step: '02',
      title: 'Analyse',
      description:
        'CampusFix AI engine evaluates description keywords, confirms urgency level (Low to Critical), and checks for duplicates.',
      icon: Cpu,
      badge: 'CampusFix AI',
    },
    {
      step: '03',
      title: 'Route',
      description:
        'Applies institutional routing rules (e.g. IT Lab water seepage routes to Plumbing, PC issues route to IT Technicians).',
      icon: GitBranch,
      badge: 'Configured Rules',
    },
    {
      step: '04',
      title: 'Resolve',
      description:
        'Assigned maintenance or tech staff inspects the problem, completes repairs, and uploads resolution proof.',
      icon: Wrench,
      badge: 'Assigned Staff',
    },
    {
      step: '05',
      title: 'Confirm',
      description:
        'NON-NEGOTIABLE: Original reporter receives verification prompt. The ticket is only closed when reporter confirms satisfaction.',
      icon: CheckCircle2,
      badge: 'Original Reporter',
      highlight: true,
    },
  ];

  return (
    <section id="how-it-works" className="py-16 bg-white border-b border-slate-200 scroll-mt-20">
      <div className="w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12">
        {/* Section Header */}
        <ScrollReveal className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-block text-xs font-bold text-[#A6192E] tracking-widest uppercase mb-1">
            Standard Operating Protocol
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-[#0B1B3D] uppercase font-serif tracking-tight">
            How The Resolution Process Works
          </h2>
          <div className="w-16 h-1 bg-[#A6192E] mx-auto my-3"></div>
          <p className="text-sm sm:text-base 2xl:text-lg text-slate-600 leading-relaxed">
            A transparent 5-stage lifecycle ensuring every issue in the MAMCET IT Department is tracked,
            intelligently routed, and verified before official closure.
          </p>
        </ScrollReveal>

        {/* 5-Step Process Timeline with Animated Desktop Connector */}
        <div
          ref={timelineRef}
          className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 relative"
        >
          {/* Animated Horizontal Progress Connector (lg: and above) */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-[3.15rem] left-[10%] right-[10%] h-[2px] bg-slate-200 z-0 pointer-events-none overflow-hidden rounded-full"
          >
            <div
              className={`h-full w-full bg-gradient-to-r from-[#0B1B3D] via-[#A6192E] to-amber-500 origin-left transition-transform duration-1000 ease-out ${
                timelineVisible ? 'scale-x-100' : 'scale-x-0'
              }`}
            />
          </div>

          {steps.map((s, idx) => {
            const Icon = s.icon;
            return (
              <ScrollReveal
                key={s.step}
                delayMs={idx * 75}
                className="flex relative z-10"
              >
                <div
                  className={`w-full relative overflow-hidden group rounded-xl p-5 border flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${
                    s.highlight
                      ? 'bg-amber-50/95 border-amber-300 hover:border-amber-400 ring-2 ring-amber-400/40 shadow-sm'
                      : 'bg-slate-50 border-slate-200 hover:border-[#0B1B3D]/25'
                  }`}
                >
                  {/* Expanding Top Accent Bar on Card Hover */}
                  <span
                    aria-hidden="true"
                    className={`absolute top-0 inset-x-0 h-[3px] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out ${
                      s.highlight ? 'bg-amber-600' : 'bg-[#A6192E]'
                    }`}
                  />

                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xl font-black text-slate-300 group-hover:text-slate-400 transition-colors font-mono">
                        {s.step}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                          s.highlight
                            ? 'bg-amber-200 text-amber-900 font-bold'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {s.badge}
                      </span>
                    </div>

                    <div className="w-10 h-10 rounded-lg bg-white shadow-2xs border border-slate-200 group-hover:border-[#A6192E]/35 group-hover:scale-105 transition-all duration-300 flex items-center justify-center mb-3">
                      <Icon
                        className={`w-5 h-5 ${
                          s.highlight ? 'text-amber-700' : 'text-[#A6192E]'
                        }`}
                      />
                    </div>

                    <h3
                      className={`text-base font-bold mb-2 ${
                        s.highlight ? 'text-amber-950' : 'text-[#0B1B3D]'
                      }`}
                    >
                      {s.title}
                    </h3>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {s.description}
                    </p>
                  </div>

                  {s.highlight && (
                    <div className="mt-4 pt-3 border-t border-amber-200 text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                      <PulseBeacon tone="amber" size="xs" />
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>Non-Negotiable Verification</span>
                    </div>
                  )}
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
};
