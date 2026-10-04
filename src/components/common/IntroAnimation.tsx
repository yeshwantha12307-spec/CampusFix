// ==============================================================================
// CAMPUSFIX AI — SUBTLE INSTITUTIONAL OPENING SEQUENCE
// M.A.M. College of Engineering & Technology (MAMCET) - Department of IT
// Sequence: MAMCET Logo -> MAMCET Name -> Dept of IT -> Homepage (1.5-2.0s)
// ==============================================================================

'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { INSTITUTION } from '@/lib/constants';

export const IntroAnimation: React.FC = () => {
  const [stage, setStage] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Check if user already saw the intro in this session
    try {
      const seen = sessionStorage.getItem('mamcet_intro_seen');
      if (seen === 'true') {
        setIsVisible(false);
        return;
      }
    } catch {
      // ignore
    }

    setIsVisible(true);

    // Sequence stages:
    // Stage 1: Logo fade-in (0 - 500ms)
    // Stage 2: MAMCET Name reveal (500 - 1000ms)
    // Stage 3: Department of IT reveal (1000 - 1500ms)
    // Stage 4: Fade out to homepage (1500 - 1800ms)
    const t1 = setTimeout(() => setStage(1), 100);
    const t2 = setTimeout(() => setStage(2), 600);
    const t3 = setTimeout(() => setStage(3), 1100);
    const t4 = setTimeout(() => {
      setStage(4);
      try {
        sessionStorage.setItem('mamcet_intro_seen', 'true');
      } catch {
        // ignore
      }
      setTimeout(() => setIsVisible(false), 400);
    }, 1800);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, []);

  if (!isVisible) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#0B1B3D] text-white transition-opacity duration-400 ${
        stage === 4 ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="text-center px-4 max-w-lg mx-auto flex flex-col items-center">
        {/* Stage 1: Official Logo */}
        <div
          className={`relative w-20 h-24 mb-4 transition-all duration-500 ease-out transform ${
            stage >= 1 ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
          }`}
        >
          <Image
            src={INSTITUTION.logoUrl}
            alt="MAMCET Crest"
            fill
            className="object-contain"
            priority
          />
        </div>

        {/* Stage 2: Institutional Name */}
        <div
          className={`transition-all duration-500 ease-out transform ${
            stage >= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
          }`}
        >
          <h1 className="text-lg sm:text-xl font-black uppercase tracking-wider font-serif text-white">
            M.A.M. College of Engineering & Technology
          </h1>
          <p className="text-xs text-slate-300 italic mt-0.5">
            “{INSTITUTION.tagline}”
          </p>
        </div>

        {/* Stage 3: Department of Information Technology */}
        <div
          className={`mt-3 pt-3 border-t border-slate-700/60 transition-all duration-500 ease-out transform ${
            stage >= 3 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
          }`}
        >
          <p className="text-xs sm:text-sm font-bold text-red-400 uppercase tracking-widest">
            Department of Information Technology
          </p>
          <p className="text-[11px] text-slate-400 mt-1 font-mono">
            Campus Problem Management Service • Powered by CampusFix AI
          </p>
        </div>

        {/* Quick Skip button so users are never blocked */}
        <button
          onClick={() => {
            try {
              sessionStorage.setItem('mamcet_intro_seen', 'true');
            } catch {
              // ignore
            }
            setIsVisible(false);
          }}
          className="mt-6 text-[11px] text-slate-400 hover:text-white underline transition-colors"
        >
          Skip intro
        </button>
      </div>
    </div>
  );
};
