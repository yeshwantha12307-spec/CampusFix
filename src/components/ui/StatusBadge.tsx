// ==============================================================================
// CAMPUSFIX AI — STATUS BADGE COMPONENT
// ==============================================================================

import React from 'react';
import { TicketStatus, ResolutionStatus, ReporterConfirmation } from '@/types';
import { CheckCircle2, Clock, AlertTriangle, RefreshCw, UserCheck, ShieldCheck } from 'lucide-react';
import { PulseBeacon } from '@/components/ui/PulseBeacon';

interface StatusBadgeProps {
  status: TicketStatus;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'md',
  showIcon = true,
}) => {
  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs px-2.5 py-1 font-semibold',
    lg: 'text-sm px-3.5 py-1.5 font-bold',
  }[size];

  const config: Record<
    TicketStatus,
    { label: string; bg: string; text: string; border: string; icon: React.ReactNode }
  > = {
    REPORTED: {
      label: 'Reported',
      bg: 'bg-blue-50',
      text: 'text-blue-800',
      border: 'border-blue-200',
      icon: <Clock className="w-3.5 h-3.5 mr-1" />,
    },
    UNDER_REVIEW: {
      label: 'Under Review',
      bg: 'bg-amber-50',
      text: 'text-amber-800',
      border: 'border-amber-200',
      icon: <Clock className="w-3.5 h-3.5 mr-1" />,
    },
    ASSIGNED: {
      label: 'Staff Assigned',
      bg: 'bg-indigo-50',
      text: 'text-indigo-800',
      border: 'border-indigo-200',
      icon: <UserCheck className="w-3.5 h-3.5 mr-1" />,
    },
    IN_PROGRESS: {
      label: 'In Progress',
      bg: 'bg-purple-50',
      text: 'text-purple-800',
      border: 'border-purple-200',
      icon: <RefreshCw className="w-3.5 h-3.5 mr-1" />,
    },
    RESOLVED_BY_STAFF: {
      label: 'Staff Resolved',
      bg: 'bg-teal-50',
      text: 'text-teal-800',
      border: 'border-teal-200',
      icon: <CheckCircle2 className="w-3.5 h-3.5 mr-1" />,
    },
    AWAITING_CONFIRMATION: {
      label: 'Awaiting Reporter Confirmation',
      bg: 'bg-amber-100',
      text: 'text-amber-900',
      border: 'border-amber-300 ring-1 ring-amber-400/30',
      icon: <AlertTriangle className="w-3.5 h-3.5 mr-1 text-amber-700" />,
    },
    REOPENED: {
      label: 'Reopened by Reporter',
      bg: 'bg-rose-50',
      text: 'text-rose-800',
      border: 'border-rose-200',
      icon: <RefreshCw className="w-3.5 h-3.5 mr-1 text-rose-700" />,
    },
    CLOSED: {
      label: 'Successfully Closed',
      bg: 'bg-emerald-50',
      text: 'text-emerald-800',
      border: 'border-emerald-200',
      icon: <ShieldCheck className="w-3.5 h-3.5 mr-1 text-emerald-700" />,
    },
  };

  const current = config[status] || config.REPORTED;
  const beaconTone =
    status === 'AWAITING_CONFIRMATION' || status === 'UNDER_REVIEW'
      ? 'amber'
      : status === 'REOPENED'
      ? 'crimson'
      : 'navy';

  return (
    <span
      className={`inline-flex items-center rounded-full border ${current.bg} ${current.text} ${current.border} ${sizeClasses}`}
    >
      {status !== 'CLOSED' && (
        <PulseBeacon tone={beaconTone} size="xs" className="mr-1.5" />
      )}
      {showIcon && current.icon}
      <span>{current.label}</span>
    </span>
  );
};

export const DualStatusIndicator: React.FC<{
  resolutionStatus: ResolutionStatus;
  reporterConfirmation: ReporterConfirmation;
}> = ({ resolutionStatus, reporterConfirmation }) => {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span
        className={`px-2 py-0.5 rounded border font-medium ${
          resolutionStatus === 'RESOLVED'
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : resolutionStatus === 'IN_PROGRESS'
            ? 'bg-purple-50 text-purple-700 border-purple-200'
            : 'bg-slate-100 text-slate-700 border-slate-200'
        }`}
      >
        Staff Status: {resolutionStatus}
      </span>
      <span
        className={`px-2 py-0.5 rounded border font-medium ${
          reporterConfirmation === 'CONFIRMED'
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : reporterConfirmation === 'PENDING'
            ? 'bg-amber-50 text-amber-800 border-amber-300 font-semibold'
            : reporterConfirmation === 'REJECTED'
            ? 'bg-rose-50 text-rose-800 border-rose-200 font-semibold'
            : 'bg-slate-50 text-slate-500 border-slate-200'
        }`}
      >
        Reporter Confirmation:{' '}
        {reporterConfirmation === 'PENDING'
          ? 'Verification Required'
          : reporterConfirmation === 'CONFIRMED'
          ? 'Verified Satisfied'
          : reporterConfirmation === 'REJECTED'
          ? 'Unresolved / Rejected'
          : 'Pending Staff Work'}
      </span>
    </div>
  );
};
