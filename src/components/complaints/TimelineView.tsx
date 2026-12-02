import React from 'react';
import { CheckCircle2, Clock, Sparkles, UserCheck, Wrench, ShieldCheck } from 'lucide-react';
import { Complaint, Status } from '../../types';
import { formatDate } from '../../utils/formatters';

interface TimelineViewProps {
  complaint: Complaint;
  onStudentConfirm?: () => void;
  canConfirm?: boolean;
}

const STAGES: { key: Status | 'Submitted' | 'Analyzed' | 'Confirmed'; label: string; icon: React.ElementType }[] = [
  { key: 'Submitted', label: 'Complaint Submitted', icon: Clock },
  { key: 'Analyzed', label: 'AI Analysis Completed', icon: Sparkles },
  { key: 'Assigned', label: 'Assigned to Department', icon: UserCheck },
  { key: 'In Progress', label: 'Work in Progress', icon: Wrench },
  { key: 'Resolved', label: 'Resolved', icon: ShieldCheck },
  { key: 'Confirmed', label: 'Student Confirmation', icon: CheckCircle2 },
];

export const TimelineView: React.FC<TimelineViewProps> = ({
  complaint,
  onStudentConfirm,
  canConfirm = false,
}) => {
  // Determine progress position (supports all workflow statuses cleanly within the 6-stage layout)
  const isRejected = complaint.status === 'Rejected';
  const isResolved = complaint.status === 'Resolved';
  const isAwaitingVerification =
    complaint.status === 'Work Completed' || complaint.status === 'Student Verification';
  const isInProgress = complaint.status === 'In Progress';
  const isAssigned =
    complaint.status === 'Assigned' ||
    complaint.status === 'Accepted' ||
    complaint.status === 'Reopened' ||
    complaint.status === 'Escalated' ||
    isInProgress ||
    isAwaitingVerification ||
    isResolved;
  const canShowConfirmPrompt =
    Boolean(onStudentConfirm) &&
    canConfirm &&
    !complaint.studentConfirmed &&
    (isAwaitingVerification || isResolved);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6">
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
        <div>
          <h4 className="text-base font-bold text-slate-900">Resolution Progress Timeline</h4>
          <p className="text-xs text-slate-500 mt-0.5">Real-time status updates and department event audit log</p>
        </div>
        <div className="text-right">
          <span className="text-xs font-medium text-slate-400 block">Current Status</span>
          <span className="text-sm font-bold text-slate-800">{complaint.status}</span>
        </div>
      </div>

      {/* Horizontal Flow Stepper on desktop */}
      <div className="hidden lg:grid grid-cols-6 gap-2 mb-8 relative">
        {STAGES.map((stage, idx) => {
          let isComplete = false;
          let isCurrent = false;

          if (stage.key === 'Submitted') isComplete = !isRejected;
          if (stage.key === 'Analyzed') isComplete = !isRejected;
          if (stage.key === 'Assigned') {
            if (!isRejected && isAssigned) isComplete = true;
            if (complaint.status === 'Assigned' || complaint.status === 'Accepted' || complaint.status === 'Reopened') {
              isCurrent = true;
            }
          }
          if (stage.key === 'In Progress') {
            if (isInProgress) isCurrent = true;
            if (isAwaitingVerification || isResolved) isComplete = true;
          }
          if (stage.key === 'Resolved') {
            if (isAwaitingVerification) {
              isCurrent = true;
            } else if (isResolved) {
              isComplete = true;
              if (!complaint.studentConfirmed) isCurrent = true;
            }
          }
          if (stage.key === 'Confirmed') {
            if (complaint.studentConfirmed || isResolved) isComplete = true;
          }

          const IconComponent = stage.icon;

          return (
            <div key={idx} className="flex flex-col items-center text-center relative">
              {/* Connector line */}
              {idx < STAGES.length - 1 && (
                <div
                  className={`absolute top-4 left-1/2 w-full h-0.5 -z-0 ${
                    isComplete && !isCurrent ? 'bg-blue-600' : 'bg-slate-200'
                  }`}
                />
              )}

              <div
                className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                  isComplete
                    ? 'bg-blue-600 text-white shadow-sm ring-4 ring-blue-50'
                    : isCurrent
                    ? 'bg-amber-500 text-white shadow-sm ring-4 ring-amber-50 animate-pulse'
                    : 'bg-slate-100 text-slate-400 border border-slate-200'
                }`}
              >
                <IconComponent className="w-4 h-4" />
              </div>
              <span
                className={`text-xs mt-2 font-medium ${
                  isComplete || isCurrent ? 'text-slate-900 font-semibold' : 'text-slate-400'
                }`}
              >
                {stage.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Detailed Chronological Event Logs */}
      {complaint.timeline.length === 0 ? (
        <div className="py-6 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
          No status timeline entries have been recorded yet.
        </div>
      ) : (
        <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
          {complaint.timeline.map((event, idx) => {
            const isLatest = idx === complaint.timeline.length - 1;

            return (
              <div key={event.id || idx} className="relative">
                {/* Bullet */}
                <div
                  className={`absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-full border-2 border-white ring-2 ${
                    isLatest
                      ? 'bg-blue-600 ring-blue-200'
                      : event.status === 'Resolved'
                      ? 'bg-emerald-600 ring-emerald-200'
                      : 'bg-slate-400 ring-slate-100'
                  }`}
                />

                <div className="bg-slate-50/80 rounded-xl p-3.5 border border-slate-200/70">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-semibold text-slate-900">
                      {event.title}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      {formatDate(event.timestamp)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 mb-2 leading-relaxed">
                    {event.description}
                  </p>

                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-white border border-slate-200 text-slate-700">
                      {event.actorName} ({event.actorRole})
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      Status: <strong className="text-slate-700">{event.status}</strong>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Student Confirmation Banner when Awaiting Verification / Resolved */}
      {canShowConfirmPrompt && (
        <div className="mt-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-600 text-white">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h5 className="text-sm font-bold text-emerald-950">
                Has your problem been resolved satisfactorily?
              </h5>
              <p className="text-xs text-emerald-800">
                Confirming resolution helps maintain university facility performance metrics.
              </p>
            </div>
          </div>
          <button
            onClick={onStudentConfirm}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
          >
            Confirm Issue Fixed
          </button>
        </div>
      )}

      {complaint.studentConfirmed && (
        <div className="mt-4 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>Student confirmation recorded. Ticket closed with verified satisfaction.</span>
        </div>
      )}
    </div>
  );
};
