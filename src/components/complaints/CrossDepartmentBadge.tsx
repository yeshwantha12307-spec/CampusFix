import React from 'react';
import { ArrowRight, ArrowRightLeft, Building2, MapPin, Wrench, AlertTriangle, ShieldCheck, Users } from 'lucide-react';
import { Priority } from '../../types';
import { PriorityBadge } from './StatusBadge';

interface CrossDepartmentBadgeProps {
  reportedDepartment?: string;
  responsibleDepartment?: string;
  responsibleTeam?: string;
  location?: {
    building?: string;
    floor?: string;
    room?: string;
  };
  issueCategory?: string;
  issueTitle?: string;
  priority?: Priority;
  isCrossDepartment?: boolean;
  aiConfidence?: number;
  reasoningSummary?: string;
  collaborators?: Array<{ departmentName?: string; teamName?: string; role?: string }>;
  variant?: 'card' | 'inline' | 'compact';
}

/**
 * Compact Visual Tag
 * Displays [ ⇄ CROSS-DEPARTMENT ISSUE ] or [ ⇥ DIRECT ROUTING ]
 */
export const CrossDepartmentTag: React.FC<{
  isCrossDepartment?: boolean;
  reportedDepartment?: string;
  responsibleDepartment?: string;
  size?: 'sm' | 'md';
  showSubtitle?: boolean;
}> = ({
  isCrossDepartment = false,
  reportedDepartment,
  responsibleDepartment,
  size = 'md',
  showSubtitle = false,
}) => {
  if (isCrossDepartment) {
    return (
      <div className="inline-flex flex-col gap-0.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-bold uppercase tracking-wider bg-gradient-to-r from-amber-50 to-orange-50 text-amber-800 border border-amber-300 shadow-sm ${
            size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
          }`}
          title={`Origin: ${reportedDepartment || 'Unknown'} → Assigned: ${responsibleDepartment || 'Service Team'}`}
        >
          <ArrowRightLeft className={`${size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-amber-600 animate-pulse`} />
          <span>Cross-Department Issue</span>
        </span>
        {showSubtitle && reportedDepartment && responsibleDepartment && (
          <span className="text-[11px] text-amber-700 font-medium">
            Reported from <span className="font-bold">{reportedDepartment}</span>, assigned to <span className="font-bold">{responsibleDepartment}</span>
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col gap-0.5">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full font-semibold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200 ${
          size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
        }`}
        title={`Direct routing within ${responsibleDepartment || 'service unit'}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        <span>Direct Routing</span>
      </span>
      {showSubtitle && (
        <span className="text-[11px] text-slate-500 font-medium">
          Reported and handled within {responsibleDepartment || 'department'}
        </span>
      )}
    </div>
  );
};

/**
 * Structured Section 8 Card Badge:
 * REPORTED FROM | LOCATION | ISSUE | RESPONSIBLE | PRIORITY
 */
export const CrossDepartmentCard: React.FC<CrossDepartmentBadgeProps> = ({
  reportedDepartment = 'General Campus',
  responsibleDepartment = 'Facilities Maintenance',
  responsibleTeam = 'Service Team',
  location,
  issueCategory,
  issueTitle,
  priority = 'Medium',
  isCrossDepartment = false,
  aiConfidence,
  reasoningSummary,
  collaborators = [],
  variant = 'card',
}) => {
  const locString = [location?.building, location?.floor, location?.room]
    .filter(Boolean)
    .join(' • ') || 'Campus Location Unspecified';

  if (variant === 'compact') {
    return (
      <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
        <CrossDepartmentTag
          isCrossDepartment={isCrossDepartment}
          reportedDepartment={reportedDepartment}
          responsibleDepartment={responsibleDepartment}
          size="sm"
        />
        <span className="text-slate-600">
          <strong className="text-slate-800">{reportedDepartment}</strong>
          <ArrowRight className="inline w-3 h-3 mx-1 text-slate-400" />
          <strong className="text-indigo-700">{responsibleDepartment}</strong>
          {responsibleTeam && <span className="text-slate-500"> ({responsibleTeam})</span>}
        </span>
        <span className="ml-auto">
          <PriorityBadge priority={priority} size="sm" />
        </span>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border transition-all ${
        isCrossDepartment
          ? 'bg-gradient-to-br from-amber-50/60 via-white to-orange-50/40 border-amber-200/80 shadow-sm'
          : 'bg-white border-slate-200 shadow-sm'
      } p-4`}
    >
      {/* Header Tag */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 mb-3">
        <CrossDepartmentTag
          isCrossDepartment={isCrossDepartment}
          reportedDepartment={reportedDepartment}
          responsibleDepartment={responsibleDepartment}
          showSubtitle={true}
        />
        <div className="flex items-center gap-2">
          {aiConfidence !== undefined && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              {aiConfidence}% AI Conf.
            </span>
          )}
          <PriorityBadge priority={priority} size="sm" />
        </div>
      </div>

      {/* Structured Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {/* Reported Department */}
        <div className="p-2.5 rounded-lg bg-slate-50/80 border border-slate-100 flex items-start gap-2.5">
          <Building2 className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Reported From
            </div>
            <div className="font-semibold text-slate-800 mt-0.5">
              {reportedDepartment}
            </div>
          </div>
        </div>

        {/* Physical Location */}
        <div className="p-2.5 rounded-lg bg-slate-50/80 border border-slate-100 flex items-start gap-2.5">
          <MapPin className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Location (Where)
            </div>
            <div className="font-semibold text-slate-800 mt-0.5 line-clamp-1" title={locString}>
              {locString}
            </div>
          </div>
        </div>

        {/* Issue / Category */}
        <div className="p-2.5 rounded-lg bg-slate-50/80 border border-slate-100 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Issue (What)
            </div>
            <div className="font-semibold text-slate-800 mt-0.5 line-clamp-1">
              {issueCategory ? `${issueCategory}${issueTitle ? ` – ${issueTitle}` : ''}` : issueTitle || 'Infrastructure Issue'}
            </div>
          </div>
        </div>

        {/* Responsible Department & Team */}
        <div className="p-2.5 rounded-lg bg-indigo-50/80 border border-indigo-100 flex items-start gap-2.5">
          <Wrench className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
              Responsible Team (Who)
            </div>
            <div className="font-bold text-indigo-900 mt-0.5">
              {responsibleDepartment}
              {responsibleTeam && (
                <span className="font-normal text-indigo-700"> • {responsibleTeam}</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* AI Routing Explanation */}
      {reasoningSummary && (
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-600">
          <span className="font-semibold text-indigo-900 shrink-0">Why this assignment?</span>
          <span className="text-slate-600 italic">{reasoningSummary}</span>
        </div>
      )}

      {/* Collaborating Departments if multi-hazard / complex */}
      {collaborators && collaborators.length > 0 && (
        <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-700 flex-wrap">
          <Users className="w-3.5 h-3.5 text-purple-600 shrink-0" />
          <span className="font-semibold text-slate-900">Collaborating Departments:</span>
          {collaborators.map((c, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200 text-[11px] font-medium"
            >
              {c.departmentName || (c as any).department}
              {(c.teamName || (c as any).team) && ` (${c.teamName || (c as any).team})`}
              <span className="text-[10px] text-purple-500 uppercase">[{c.role || 'Secondary'}]</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
