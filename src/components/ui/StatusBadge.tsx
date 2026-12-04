// ==============================================================================
// CAMPUSFIX AI — STATUS, ROLE & DUAL-STATUS BADGE COMPONENTS
// ==============================================================================

import React from 'react';
import {
  TicketStatus,
  ResolutionStatus,
  ReporterConfirmation,
  UserRole,
} from '@/types';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { PulseBeacon } from '@/components/ui/PulseBeacon';
import { normalizeRole, normalizeTicketStatus } from '@/lib/auth';

interface StatusBadgeProps {
  status: TicketStatus | string;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'md',
  showIcon = true,
}) => {
  const normalized = normalizeTicketStatus(status);

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs px-2.5 py-1 font-semibold',
    lg: 'text-sm px-3.5 py-1.5 font-bold',
  }[size];

  const config: Record<
    'SUBMITTED' | 'IN_PROGRESS' | 'AWAITING_CONFIRMATION' | 'CONFIRMED' | 'REOPENED',
    {
      label: string;
      bg: string;
      text: string;
      border: string;
      beaconTone: 'navy' | 'crimson' | 'amber';
      icon: React.ReactNode;
    }
  > = {
    SUBMITTED: {
      label: 'Submitted',
      bg: 'bg-blue-50',
      text: 'text-blue-800',
      border: 'border-blue-200',
      beaconTone: 'navy',
      icon: <Clock className="w-3.5 h-3.5 mr-1 shrink-0" />,
    },
    IN_PROGRESS: {
      label: 'In Progress',
      bg: 'bg-indigo-50',
      text: 'text-indigo-800',
      border: 'border-indigo-200',
      beaconTone: 'navy',
      icon: <RefreshCw className="w-3.5 h-3.5 mr-1 shrink-0" />,
    },
    AWAITING_CONFIRMATION: {
      label: 'Awaiting Confirmation',
      bg: 'bg-amber-100',
      text: 'text-amber-900',
      border: 'border-amber-300 ring-1 ring-amber-400/30',
      beaconTone: 'amber',
      icon: <AlertTriangle className="w-3.5 h-3.5 mr-1 text-amber-700 shrink-0" />,
    },
    REOPENED: {
      label: 'Reopened',
      bg: 'bg-rose-50',
      text: 'text-rose-800',
      border: 'border-rose-200',
      beaconTone: 'crimson',
      icon: <RefreshCw className="w-3.5 h-3.5 mr-1 text-rose-700 shrink-0" />,
    },
    CONFIRMED: {
      label: 'Verified Closed',
      bg: 'bg-emerald-50',
      text: 'text-emerald-800',
      border: 'border-emerald-200',
      beaconTone: 'navy',
      icon: <ShieldCheck className="w-3.5 h-3.5 mr-1 text-emerald-700 shrink-0" />,
    },
  };

  const current = config[normalized];

  return (
    <span
      className={`inline-flex items-center rounded-full border whitespace-nowrap ${current.bg} ${current.text} ${current.border} ${sizeClasses}`}
    >
      {normalized !== 'CONFIRMED' && (
        <PulseBeacon tone={current.beaconTone} size="xs" className="mr-1.5" />
      )}
      {showIcon && current.icon}
      <span>{current.label}</span>
    </span>
  );
};

export const RoleBadge: React.FC<{ role: UserRole | string }> = ({ role }) => {
  const normalized = normalizeRole(role);
  const styles: Record<UserRole, string> = {
    ADMIN: 'bg-[#A6192E] text-white border-[#831222]',
    FACULTY: 'bg-[#0B1B3D] text-white border-[#0B1B3D]',
    STUDENT: 'bg-sky-50 text-sky-800 border-sky-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap ${styles[normalized]}`}
    >
      {normalized}
    </span>
  );
};

export const DualStatusIndicator: React.FC<{
  resolutionStatus: ResolutionStatus | string;
  reporterConfirmation: ReporterConfirmation | string;
}> = ({ resolutionStatus, reporterConfirmation }) => {
  const resUpper = (resolutionStatus || 'UNRESOLVED').toUpperCase();
  const confUpper = (reporterConfirmation || 'NOT_APPLICABLE').toUpperCase();

  const isResolved =
    resUpper === 'RESOLVED' ||
    resUpper === 'RESOLVED_PENDING_CONFIRMATION' ||
    resUpper === 'CONFIRMED_RESOLVED';

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-medium ${
          isResolved
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : resUpper === 'IN_PROGRESS'
            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
            : 'bg-slate-100 text-slate-700 border-slate-200'
        }`}
      >
        {isResolved && <CheckCircle2 className="w-3 h-3 shrink-0" />}
        Admin Status: {isResolved ? 'RESOLVED' : resUpper}
      </span>
      <span
        className={`px-2 py-0.5 rounded border font-medium ${
          confUpper === 'CONFIRMED'
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : confUpper === 'PENDING'
            ? 'bg-amber-50 text-amber-800 border-amber-300 font-semibold'
            : confUpper === 'REJECTED' || confUpper === 'REOPENED'
            ? 'bg-rose-50 text-rose-800 border-rose-200 font-semibold'
            : 'bg-slate-50 text-slate-500 border-slate-200'
        }`}
      >
        Reporter Verification:{' '}
        {confUpper === 'PENDING'
          ? 'Confirmation Required'
          : confUpper === 'CONFIRMED'
          ? 'Verified (CONFIRMED)'
          : confUpper === 'REJECTED' || confUpper === 'REOPENED'
          ? 'Reopened by Reporter'
          : 'Pending Resolution'}
      </span>
    </div>
  );
};
