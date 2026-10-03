import React from 'react';
import { Priority, Status } from '../../types';
import { getPriorityColor, getStatusColor } from '../../utils/formatters';

export const PriorityBadge: React.FC<{ priority: Priority; size?: 'sm' | 'md' }> = ({
  priority,
  size = 'md',
}) => {
  const colors = getPriorityColor(priority);
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-semibold';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${colors.badge} ${sizeClasses}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${colors.dot}`} />
      {priority}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: Status; size?: 'sm' | 'md' }> = ({
  status,
  size = 'md',
}) => {
  const colors = getStatusColor(status);
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-semibold';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${colors.badge} ${sizeClasses}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${colors.dot}`} />
      {status}
    </span>
  );
};

export const DemoDataBadge: React.FC<{ isLiveDemo?: boolean; size?: 'sm' | 'md' }> = ({
  isLiveDemo,
  size = 'md',
}) => {
  if (isLiveDemo) {
    return (
      <span
        title="Created live in this demo session"
        className={`inline-flex items-center gap-1 rounded-full font-black uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200 ${
          size === 'sm' ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[10px]'
        }`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
        LIVE DEMO ISSUE
      </span>
    );
  }

  return (
    <span
      title="Sample historical baseline data for demonstration purposes"
      className={`inline-flex items-center gap-1 rounded-full font-semibold uppercase tracking-wider bg-slate-100 text-slate-500 border border-slate-200 ${
        size === 'sm' ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[10px]'
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
      DEMO DATA
    </span>
  );
};

