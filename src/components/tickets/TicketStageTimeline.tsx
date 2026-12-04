// ==============================================================================
// CAMPUSFIX AI — TICKET LIFECYCLE STAGE TIMELINE COMPONENTS
// Aligned to 2-Portal statuses: SUBMITTED -> IN_PROGRESS -> AWAITING_CONFIRMATION -> CONFIRMED
// ==============================================================================

'use client';

import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { TicketStatus } from '@/types';
import { normalizeTicketStatus } from '@/lib/auth';
import { PulseBeacon } from '@/components/ui/PulseBeacon';

const STAGES = [
  { key: 'submitted', label: 'Submitted', shortLabel: 'Submitted' },
  { key: 'in_progress', label: 'In Progress', shortLabel: 'In Progress' },
  { key: 'verify', label: 'Awaiting Confirm', shortLabel: 'Verify' },
  { key: 'confirmed', label: 'Verified Closed', shortLabel: 'Confirmed' },
] as const;

export function getTicketStageIndex(status: TicketStatus | string): number {
  const normalized = normalizeTicketStatus(status);
  switch (normalized) {
    case 'SUBMITTED':
      return 0;
    case 'IN_PROGRESS':
    case 'REOPENED':
      return 1;
    case 'AWAITING_CONFIRMATION':
      return 2;
    case 'CONFIRMED':
      return 3;
    default:
      return 0;
  }
}

function useMountedTransition(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setReady(true);
      return;
    }
    const raf = window.requestAnimationFrame(() => setReady(true));
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return ready;
}

export const TicketCompactProgressBar: React.FC<{ status: TicketStatus | string }> = ({
  status,
}) => {
  const ready = useMountedTransition();
  const normalized = normalizeTicketStatus(status);
  const activeIndex = getTicketStageIndex(normalized);
  const targetPct = (activeIndex / (STAGES.length - 1)) * 100;
  const isClosed = normalized === 'CONFIRMED';
  const isReopened = normalized === 'REOPENED';

  const fillClass = isClosed
    ? 'bg-emerald-600'
    : isReopened
    ? 'bg-rose-600'
    : 'bg-gradient-to-r from-[#0B1B3D] to-[#A6192E]';

  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
        <span>Resolution Progress</span>
        <span className={isClosed ? 'text-emerald-700 font-bold' : 'text-[#0B1B3D] font-bold'}>
          {isReopened
            ? 'Reopened — Active Pipeline'
            : `Stage ${activeIndex + 1} of ${STAGES.length} • ${STAGES[activeIndex].shortLabel}`}
        </span>
      </div>

      <div className="relative h-4 flex items-center">
        <div className="w-full h-1 bg-slate-200 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-[width] duration-700 ease-out ${fillClass}`}
            style={{ width: `${ready ? targetPct : 0}%` }}
          />
        </div>

        <div className="absolute inset-x-0 flex items-center justify-between pointer-events-none">
          {STAGES.map((stage, idx) => {
            const done = idx < activeIndex || (isClosed && idx === activeIndex);
            const current = idx === activeIndex && !isClosed;

            return (
              <span
                key={stage.key}
                className={`w-2.5 h-2.5 rounded-full border transition-all duration-500 flex items-center justify-center ${
                  done
                    ? isClosed
                      ? 'bg-emerald-600 border-emerald-600'
                      : 'bg-[#0B1B3D] border-[#0B1B3D]'
                    : current
                    ? 'bg-white border-[#A6192E] scale-110 shadow-2xs'
                    : 'bg-white border-slate-300'
                }`}
              >
                {current && <span className="w-1 h-1 rounded-full bg-[#A6192E]" />}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const TicketLifecycleStepper: React.FC<{ status: TicketStatus | string }> = ({
  status,
}) => {
  const ready = useMountedTransition();
  const normalized = normalizeTicketStatus(status);
  const activeIndex = getTicketStageIndex(normalized);
  const targetPct = (activeIndex / (STAGES.length - 1)) * 100;
  const isClosed = normalized === 'CONFIRMED';
  const isAwaiting = normalized === 'AWAITING_CONFIRMATION';
  const isReopened = normalized === 'REOPENED';

  const barColor = isClosed
    ? 'bg-emerald-600'
    : isReopened
    ? 'bg-rose-600'
    : 'bg-gradient-to-r from-[#0B1B3D] via-[#A6192E] to-[#A6192E]';

  return (
    <div className="pt-3 border-t border-slate-100 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold uppercase tracking-wider text-slate-500">
          Resolution Stage Timeline
        </span>
        <span className="font-mono font-bold text-[#0B1B3D]">
          {isReopened
            ? 'Reopened — Returned to Admin Pipeline'
            : isClosed
            ? '4 / 4 Verified & Closed (CONFIRMED)'
            : `Stage ${activeIndex + 1} / 4: ${STAGES[activeIndex].label}`}
        </span>
      </div>

      <div className="relative">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute top-3.5 left-[12.5%] right-[12.5%] h-[2px] bg-slate-200 rounded-full overflow-hidden z-0 pointer-events-none"
        >
          <div
            className={`h-full origin-left transition-transform duration-700 ease-out ${barColor}`}
            style={{
              transform: `scaleX(${ready ? targetPct / 100 : 0})`,
            }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-2 relative z-10">
          {STAGES.map((stage, idx) => {
            const isComplete = idx < activeIndex || (isClosed && idx === activeIndex);
            const isCurrent = idx === activeIndex && !isClosed;

            return (
              <div
                key={stage.key}
                className="flex sm:flex-col items-center sm:text-center gap-2 sm:gap-1.5"
              >
                <div
                  className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-500 ${
                    isComplete
                      ? isClosed
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-[#0B1B3D] border-[#0B1B3D] text-white'
                      : isCurrent
                      ? isAwaiting
                        ? 'bg-amber-50 border-amber-500 text-amber-800 shadow-xs'
                        : 'bg-red-50 border-[#A6192E] text-[#A6192E] shadow-xs'
                      : 'bg-white border-slate-300 text-slate-400'
                  }`}
                >
                  {isComplete ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : isCurrent ? (
                    <PulseBeacon
                      tone={isAwaiting ? 'amber' : 'crimson'}
                      size="sm"
                    />
                  ) : (
                    <span className="text-[10px] font-mono font-bold">{idx + 1}</span>
                  )}
                </div>

                <span
                  className={`text-[11px] leading-tight transition-colors ${
                    isComplete
                      ? 'font-bold text-[#0B1B3D]'
                      : isCurrent
                      ? 'font-bold text-[#A6192E]'
                      : 'font-medium text-slate-400'
                  }`}
                >
                  {stage.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
