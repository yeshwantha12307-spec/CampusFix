// ==============================================================================
// CAMPUSFIX AI — DEPARTMENT INTRODUCTION SECTION
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

import React from 'react';
import Image from 'next/image';
import { INSTITUTION } from '@/lib/constants';
import { BookOpen, Cpu, GraduationCap, Network, ShieldCheck, Terminal } from 'lucide-react';

export const DepartmentSection: React.FC = () => {
  return (
    <section id="it-department" className="py-16 bg-white border-b border-slate-200 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-block text-xs font-bold text-[#A6192E] tracking-widest uppercase mb-1">
            Academic Excellence & Technology Infrastructure
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-[#0B1B3D] uppercase font-serif tracking-tight">
            Department of Information Technology
          </h2>
          <div className="w-16 h-1 bg-[#A6192E] mx-auto my-3"></div>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            The Department of Information Technology at M.A.M. College of Engineering & Technology provides a 
            rigorous educational ecosystem fostering engineering expertise, software craftsmanship, and 
            technological research grounded in practical industry requirements.
          </p>
        </div>

        {/* Content Grid: Institutional Overview & Second Official Photo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          
          {/* Authentic Campus Entrance Photo */}
          <div className="lg:col-span-5 relative order-2 lg:order-1">
            <div className="relative rounded-xl overflow-hidden shadow-lg border border-slate-200 aspect-[4/3]">
              <Image
                src={INSTITUTION.heroImageEntrance}
                alt="M.A.M. College of Engineering & Technology Main Portico and Entrance Stairway"
                fill
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1B3D]/70 via-transparent to-transparent"></div>
              <div className="absolute bottom-3 left-3 right-3 text-white text-xs">
                <div className="font-bold text-[11px] text-red-300 uppercase">
                  Institutional Infrastructure
                </div>
                <div className="text-white text-xs font-semibold">
                  MAMCET Academic Complex & Department Block
                </div>
              </div>
            </div>
          </div>

          {/* Core Objectives & Pillars */}
          <div className="lg:col-span-7 space-y-6 order-1 lg:order-2">
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-[#0B1B3D] tracking-tight">
                Engineering In Action: “Science is about knowing, Engineering is about doing”
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Modern engineering learning requires uninterrupted access to computing laboratories, 
                high-bandwidth networks, functional audio-visual smart classrooms, and well-maintained physical 
                facilities. The IT Department prioritizes rapid operational readiness to ensure uninterrupted academic delivery.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center space-x-2 text-[#0B1B3D] font-bold text-sm">
                  <Terminal className="w-4 h-4 text-[#A6192E]" />
                  <span>Computing Laboratories</span>
                </div>
                <p className="text-xs text-slate-600 leading-normal">
                  Dedicated high-configuration laboratory terminals supporting programming, algorithms, networks, and systems engineering.
                </p>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center space-x-2 text-[#0B1B3D] font-bold text-sm">
                  <Network className="w-4 h-4 text-[#A6192E]" />
                  <span>Network Infrastructure</span>
                </div>
                <p className="text-xs text-slate-600 leading-normal">
                  Campus-wide Gigabit Ethernet switches, dedicated developer subnets, and high-reliability lab connectivity.
                </p>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center space-x-2 text-[#0B1B3D] font-bold text-sm">
                  <BookOpen className="w-4 h-4 text-[#A6192E]" />
                  <span>Interactive Classrooms</span>
                </div>
                <p className="text-xs text-slate-600 leading-normal">
                  Classrooms equipped with audio-visual projection equipment, comfortable ergonomic seating, and power backup.
                </p>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center space-x-2 text-[#0B1B3D] font-bold text-sm">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>Rapid Maintenance Dispatch</span>
                </div>
                <p className="text-xs text-slate-600 leading-normal">
                  CampusFix AI automated triage routes electrical, civil, and plumbing faults directly to the college maintenance teams.
                </p>
              </div>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
};
