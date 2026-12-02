// ==============================================================================
// CAMPUSFIX AI — SUBTLE SERVICE LAYER SECTION (15% FOOTPRINT)
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

import React from 'react';
import { Cpu, ShieldCheck, Zap } from 'lucide-react';

export const PoweredByCampusFix: React.FC = () => {
  return (
    <section className="py-12 bg-slate-100/70 border-b border-slate-200">
      <div className="max-w-4xl mx-auto px-4 sm:px-8 text-center">
        
        {/* Subtle badge */}
        <div className="inline-flex items-center space-x-1.5 bg-white border border-slate-300 px-3 py-1 rounded-full text-xs font-semibold text-slate-700 shadow-2xs mb-3">
          <Cpu className="w-3.5 h-3.5 text-[#A6192E]" />
          <span>Service Architecture</span>
        </div>

        {/* Required Heading & Text */}
        <h3 className="text-xl sm:text-2xl font-black text-[#0B1B3D] tracking-tight uppercase font-serif mb-2">
          Powered by CampusFix AI
        </h3>
        
        <p className="text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto leading-relaxed">
          A structured campus problem management system designed to help report, route, and track maintenance issues within the MAMCET IT Department.
        </p>

        {/* 3 Lightweight Pill Indicators */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600">
          <div className="flex items-center space-x-1.5 bg-white px-3 py-1.5 rounded-md border border-slate-200 shadow-2xs">
            <Zap className="w-3.5 h-3.5 text-[#A6192E]" />
            <span>Automated Team Routing</span>
          </div>
          <div className="flex items-center space-x-1.5 bg-white px-3 py-1.5 rounded-md border border-slate-200 shadow-2xs">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Mandatory Reporter Confirmation</span>
          </div>
          <div className="flex items-center space-x-1.5 bg-white px-3 py-1.5 rounded-md border border-slate-200 shadow-2xs">
            <span className="font-mono text-[11px] font-bold text-[#0B1B3D]">@mamcet.com</span>
            <span>Domain Secured</span>
          </div>
        </div>

      </div>
    </section>
  );
};
