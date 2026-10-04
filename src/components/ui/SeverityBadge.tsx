// ==============================================================================
// CAMPUSFIX AI — SEVERITY BADGE COMPONENT
// ==============================================================================

import React from 'react';
import { SeverityLevel } from '@/types';
import { AlertCircle, AlertOctagon, Info, Flame } from 'lucide-react';

interface SeverityBadgeProps {
  severity: SeverityLevel;
  size?: 'sm' | 'md';
}

export const SeverityBadge: React.FC<SeverityBadgeProps> = ({ severity, size = 'md' }) => {
  const sizeClasses = size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-xs px-2.5 py-1 font-semibold';

  const config: Record<
    SeverityLevel,
    { label: string; bg: string; text: string; border: string; icon: React.ReactNode }
  > = {
    LOW: {
      label: 'Low Priority',
      bg: 'bg-slate-100',
      text: 'text-slate-700',
      border: 'border-slate-200',
      icon: <Info className="w-3 h-3 mr-1 text-slate-500" />,
    },
    MEDIUM: {
      label: 'Medium Priority',
      bg: 'bg-blue-50',
      text: 'text-blue-800',
      border: 'border-blue-200',
      icon: <AlertCircle className="w-3 h-3 mr-1 text-blue-600" />,
    },
    HIGH: {
      label: 'High Priority',
      bg: 'bg-amber-50',
      text: 'text-amber-800',
      border: 'border-amber-200',
      icon: <AlertOctagon className="w-3 h-3 mr-1 text-amber-600" />,
    },
    CRITICAL: {
      label: 'Critical Hazard',
      bg: 'bg-rose-50',
      text: 'text-rose-900',
      border: 'border-rose-300 ring-1 ring-rose-500/20',
      icon: <Flame className="w-3 h-3 mr-1 text-rose-600 animate-pulse" />,
    },
  };

  const current = config[severity] || config.MEDIUM;

  return (
    <span
      className={`inline-flex items-center rounded-md border ${current.bg} ${current.text} ${current.border} ${sizeClasses}`}
    >
      {current.icon}
      <span>{current.label}</span>
    </span>
  );
};
