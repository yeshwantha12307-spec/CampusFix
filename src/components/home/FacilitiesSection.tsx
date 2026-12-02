// ==============================================================================
// CAMPUSFIX AI — FACILITIES SECTION
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import {
  Monitor,
  Presentation,
  Server,
  Layers,
  HeartHandshake,
  CheckCircle,
  Building,
  PlusCircle,
} from 'lucide-react';
import { ScrollReveal } from '@/components/common/ScrollReveal';
import { PulseBeacon } from '@/components/ui/PulseBeacon';

export const FacilitiesSection: React.FC = () => {
  const facilityCategories = [
    {
      title: 'Computer Laboratories',
      subtitle: 'Ground Floor Labs 1, 2 & 3',
      description: 'Dedicated computing environments supporting systems programming, web technologies, and database engineering.',
      icon: Monitor,
      items: ['Workstation Terminals', 'Dedicated Power/UPS', 'LAN Switch Infrastructure', 'Lab Technician Coverage'],
    },
    {
      title: 'Academic Classrooms',
      subtitle: 'First Floor Classrooms 1, 2 & 3',
      description: 'Lecture and seminar spaces designed for interactive engineering instruction and presentations.',
      icon: Presentation,
      items: ['Ceiling AV Projectors', 'Display & Audio Ports', 'Ergonomic Student Desks', 'Controlled Lighting'],
    },
    {
      title: 'Technical Infrastructure',
      subtitle: 'Departmental Network & Power',
      description: 'Core backbone infrastructure ensuring high-availability computing and reliable power continuity.',
      icon: Server,
      items: ['Switchboard Connections', 'Departmental Wi-Fi Coverage', 'Structured Cabling', 'Rapid IT Diagnostics'],
    },
    {
      title: 'Common Facilities',
      subtitle: 'Ground & First Floor Amenities',
      description: 'Essential student hygiene and common utility points maintained according to institutional health standards.',
      icon: Layers,
      items: ['Purified Drinking Water Point', 'Sanitized Handwash Stations', 'Boys & Girls Restrooms', 'Well-lit Staircases'],
    },
    {
      title: 'Student & Faculty Support',
      subtitle: 'Campus Problem Management',
      description: 'Structured mechanism for reporting, tracking, and physically verifying resolution of facility defects.',
      icon: HeartHandshake,
      items: ['Instant Mobile Reporting', 'Automated Maintenance Triage', 'Mandatory Reporter Verification', 'Real-time Status Tracking'],
    },
  ];

  return (
    <section id="facilities" className="py-16 bg-slate-50 border-b border-slate-200 scroll-mt-20">
      <div className="w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12">
        
        {/* Section Header */}
        <ScrollReveal className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-block text-xs font-bold text-[#A6192E] tracking-widest uppercase mb-1">
            Departmental Infrastructure
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-[#0B1B3D] uppercase font-serif tracking-tight">
            IT Department Facilities
          </h2>
          <div className="w-16 h-1 bg-[#A6192E] mx-auto my-3"></div>
          <p className="text-sm sm:text-base 2xl:text-lg text-slate-600 leading-relaxed">
            The IT Department block is systematically configured with academic, computing, and utility zones. 
            All facilities are covered under the CampusFix AI operational resolution system.
          </p>
        </ScrollReveal>

        {/* Clean Visual Cards Grid (No Invented Photos) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {facilityCategories.map((facility, idx) => {
            const Icon = facility.icon;
            return (
              <ScrollReveal
                key={facility.title}
                delayMs={idx * 65}
                className="flex"
              >
                <div className="w-full relative overflow-hidden group bg-white rounded-xl p-6 border border-slate-200 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-[#0B1B3D]/25 flex flex-col justify-between">
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-0 h-[3px] bg-[#A6192E] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out"
                  />
                  <div>
                    <div className="w-12 h-12 rounded-lg bg-[#0B1B3D]/5 group-hover:bg-[#A6192E] text-[#0B1B3D] flex items-center justify-center mb-4 transition-colors duration-300">
                      <Icon className="w-6 h-6 text-[#A6192E] group-hover:text-white group-hover:scale-110 transition-all duration-300" />
                    </div>
                    <div className="text-xs font-bold text-[#A6192E] uppercase tracking-wider mb-1">
                      {facility.subtitle}
                    </div>
                    <h3 className="text-base font-bold text-[#0B1B3D] mb-2">
                      {facility.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mb-4 leading-relaxed">
                      {facility.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <ul className="space-y-1.5 text-xs text-slate-600">
                      {facility.items.map((item) => (
                        <li key={item} className="flex items-center">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600 mr-2 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </ScrollReveal>
            );
          })}

          {/* Quick IT Building Zone Overview Card */}
          <ScrollReveal delayMs={325} className="flex">
            <div className="w-full relative overflow-hidden group bg-[#0B1B3D] text-white rounded-xl p-6 flex flex-col justify-between shadow-md transition-all duration-300 hover:-translate-y-1 hover:shadow-xl border border-slate-800">
              <span
                aria-hidden="true"
                className="absolute top-0 inset-x-0 h-[3px] bg-[#A6192E] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out"
              />
              <div>
                <div className="w-12 h-12 rounded-lg bg-white/10 group-hover:bg-[#A6192E]/85 flex items-center justify-center mb-4 transition-colors duration-300">
                  <Building className="w-6 h-6 text-red-300 group-hover:text-white group-hover:scale-110 transition-all duration-300" />
                </div>
                <div className="text-xs font-bold text-red-300 uppercase tracking-wider mb-1">
                  Phase 1 Coverage
                </div>
                <h3 className="text-base font-bold text-white mb-2">
                  IT Block Building Directory
                </h3>
                <p className="text-xs text-slate-300 mb-4 leading-relaxed">
                  Currently tracking Ground Floor (Labs 1–3, Handwash, Restroom, Staircase) and First Floor (Classrooms 1–3, Staff/HOD, Water Point, Restroom).
                </p>

                <div className="space-y-2 text-xs text-slate-200">
                  <div className="flex items-center">
                    <PulseBeacon tone="crimson" size="xs" className="mr-2.5" />
                    <span>Ground Floor: 6 Active Service Zones</span>
                  </div>
                  <div className="flex items-center">
                    <PulseBeacon tone="crimson" size="xs" className="mr-2.5" />
                    <span>First Floor: 9 Active Service Zones</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-700">
                <Link
                  href="/report"
                  className="w-full inline-flex items-center justify-center bg-[#A6192E] hover:bg-[#831222] text-white text-xs font-semibold py-2.5 px-4 rounded-lg transition-all duration-200 active:scale-[0.98]"
                >
                  <PlusCircle className="w-3.5 h-3.5 mr-1.5" />
                  Report an Issue in this Block
                </Link>
              </div>
            </div>
          </ScrollReveal>
        </div>

      </div>
    </section>
  );
};
