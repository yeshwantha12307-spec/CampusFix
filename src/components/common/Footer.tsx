// ==============================================================================
// CAMPUSFIX AI — INSTITUTIONAL FOOTER COMPONENT
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { INSTITUTION } from '@/lib/constants';
import { ShieldCheck, MapPin, Mail, Phone, ExternalLink } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#0B1B3D] text-white border-t-4 border-[#A6192E]">
      <div className="w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Institutional Brand Column (85% dominance) */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center space-x-3.5">
              <div className="relative w-12 h-14 shrink-0 bg-white/10 p-1 rounded">
                <Image
                  src={INSTITUTION.logoUrl}
                  alt="MAMCET Crest"
                  fill
                  className="object-contain"
                />
              </div>
              <div>
                <h3 className="text-base font-extrabold tracking-tight uppercase font-serif text-white leading-tight">
                  M.A.M. College of Engineering & Technology
                </h3>
                <p className="text-xs font-bold text-red-300 uppercase tracking-wide">
                  Department of Information Technology
                </p>
                <p className="text-xs text-slate-300 mt-0.5">
                  Tiruchirappalli, Tamil Nadu
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed max-w-md">
              M.A.M. College of Engineering and Technology (MAMCET), established to impart quality technical education, focuses on experiential engineering, academic discipline, and student-centered technological empowerment.
            </p>

            <div className="flex items-center gap-2 pt-2">
              <span className="inline-flex items-center text-[11px] font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-700/50 px-2.5 py-1 rounded">
                <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                Authorized Institutional Domain: @{INSTITUTION.domain}
              </span>
            </div>
          </div>

          {/* Department Facilities & Quick Links */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200 border-b border-slate-700 pb-1.5">
              IT Department
            </h4>
            <ul className="space-y-2 text-xs text-slate-300">
              <li>
                <Link href="/#it-department" className="hover:text-white transition-colors">
                  Overview & Objectives
                </Link>
              </li>
              <li>
                <Link href="/#facilities" className="hover:text-white transition-colors">
                  Computing & Academic Labs
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-white transition-colors">
                  Issue Resolution Protocol
                </Link>
              </li>
              <li>
                <Link href="/track" className="hover:text-white transition-colors">
                  Track Resolution Status
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white transition-colors">
                  MAMCET Portal Sign In
                </Link>
              </li>
            </ul>
          </div>

          {/* Service Information & Technology Layer (15% CampusFix AI) */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200 border-b border-slate-700 pb-1.5">
              Service Infrastructure
            </h4>
            <div className="backdrop-blur-sm bg-slate-900/60 p-3.5 rounded-xl border border-white/15 text-xs space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">CampusFix AI</span>
                <span className="text-[10px] bg-red-950 text-red-300 px-1.5 py-0.5 rounded border border-red-800">
                  Pilot Phase 1
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal">
                Campus problem triage and resolution workflow system configured for the MAMCET Information Technology Department block.
              </p>
              <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800">
                Rule: Reporter Verification Mandatory Prior to Ticket Closure.
              </div>
            </div>

            <div className="text-[11px] text-slate-400 space-y-1">
              <div>Trichy - Chennai Trunk Road, Siruganur, Tiruchirappalli, Tamil Nadu 621105</div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-8 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-3">
          <div>
            © {new Date().getFullYear()} M.A.M. College of Engineering & Technology. Department of Information Technology. All rights reserved.
          </div>
          <div className="flex items-center space-x-4 text-[11px]">
            <span>Pilot Release 1.0</span>
            <span>•</span>
            <span>Restricted to @mamcet.com</span>
            <span>•</span>
            <Link href="/dashboard/admin" className="text-slate-400 hover:text-white underline">
              Admin Gateway
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
