// ==============================================================================
// CAMPUSFIX AI — INSTITUTIONAL STATUS PULSE BEACON
// Subtle concentric pulse ring for active MAMCET infrastructure zones & tickets
// ==============================================================================

import React from 'react';

type BeaconTone = 'crimson' | 'emerald' | 'amber' | 'navy' | 'white';
type BeaconSize = 'xs' | 'sm' | 'md';

interface PulseBeaconProps {
  tone?: BeaconTone;
  size?: BeaconSize;
  className?: string;
}

const TONE_CLASSES: Record<BeaconTone, { core: string; ring: string }> = {
  crimson: { core: 'bg-[#A6192E]', ring: 'bg-[#A6192E]/45' },
  emerald: { core: 'bg-emerald-400', ring: 'bg-emerald-400/50' },
  amber: { core: 'bg-amber-500', ring: 'bg-amber-500/45' },
  navy: { core: 'bg-[#0B1B3D]', ring: 'bg-[#0B1B3D]/40' },
  white: { core: 'bg-white', ring: 'bg-white/55' },
};

const SIZE_CLASSES: Record<BeaconSize, string> = {
  xs: 'w-1.5 h-1.5',
  sm: 'w-2 h-2',
  md: 'w-2.5 h-2.5',
};

export const PulseBeacon: React.FC<PulseBeaconProps> = ({
  tone = 'crimson',
  size = 'sm',
  className = '',
}) => {
  const palette = TONE_CLASSES[tone];
  const dim = SIZE_CLASSES[size];

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex items-center justify-center shrink-0 ${dim} ${className}`}
    >
      <span
        className={`animate-beacon-ring absolute inset-0 rounded-full ${palette.ring}`}
      />
      <span className={`relative rounded-full ${dim} ${palette.core}`} />
    </span>
  );
};
