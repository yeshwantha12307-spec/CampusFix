import React, { useState } from 'react';
import { ArrowRightLeft, Check, X, Clock, AlertCircle, Building2, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDate } from '../../utils/formatters';

interface ReassignmentApprovalsCardProps {
  onNavigate?: (view: string, complaintId?: string) => void;
}

export const ReassignmentApprovalsCard: React.FC<ReassignmentApprovalsCardProps> = ({ onNavigate }) => {
  const { reassignmentRequests, approveReassignment, rejectReassignment, getComplaintById } =
    useApp();

  const [notes, setNotes] = useState<Record<string, string>>({});
  const [selectedRequest, setSelectedRequest] = useState<string | null>(null);

  const pendingRequests = reassignmentRequests.filter((r) => r.status === 'Pending' || r.status === 'Pending Approval');
  const pastRequests = reassignmentRequests.filter((r) => r.status === 'Approved' || r.status === 'Rejected');

  const handleApprove = (id: string) => {
    approveReassignment(id, notes[id]);
  };

  const handleReject = (id: string) => {
    rejectReassignment(id, notes[id]);
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-amber-50 text-amber-700">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Department Reassignment Approvals
            </h2>
            {pendingRequests.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 animate-pulse">
                {pendingRequests.length} Pending
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Department administrators can request ticket transfers when on-site diagnosis indicates another team is responsible.
          </p>
        </div>
      </div>

      {/* Pending List */}
      {pendingRequests.length === 0 ? (
        <div className="p-8 text-center rounded-2xl bg-slate-50 border border-slate-100 text-slate-400 text-xs">
          No pending department reassignment requests at this time.
        </div>
      ) : (
        <div className="space-y-3.5">
          {pendingRequests.map((req) => {
            const complaint = getComplaintById(req.complaintId);
            const requesterName =
              typeof req.requestedBy === 'string' ? req.requestedBy : req.requestedBy?.name || 'Department Admin';

            return (
              <div
                key={req.id}
                className="p-4 rounded-2xl bg-amber-50/40 border border-amber-200/80 space-y-3 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                      {req.ticketNumber || req.ticketId || req.complaintId}
                    </span>
                    <span className="font-semibold text-slate-800">
                      {complaint?.title || 'Campus Problem'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{formatDate(req.requestedAt)}</span>
                  </div>
                </div>

                {/* Transfer Pipeline */}
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-amber-100">
                  <div className="flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      From Department
                    </div>
                    <div className="font-bold text-slate-800">{req.fromDepartment}</div>
                  </div>

                  <ArrowRightLeft className="w-4 h-4 text-amber-500 shrink-0" />

                  <div className="flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                      Target Department
                    </div>
                    <div className="font-bold text-indigo-900">
                      {req.toDepartment} <span className="font-normal text-indigo-700">({req.toTeam})</span>
                    </div>
                  </div>
                </div>

                {/* Reason & Requester */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-slate-600">
                  <div>
                    <span className="font-semibold text-slate-900">Reason: </span>
                    <span className="italic">"{req.reason}"</span>
                    <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                      <User className="w-3 h-3" />
                      Requested by <span className="font-medium text-slate-700">{requesterName}</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleReject(req.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                    <button
                      onClick={() => handleApprove(req.id)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition-all"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve &amp; Reassign
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* History */}
      {pastRequests.length > 0 && (
        <div className="pt-4 border-t border-slate-100">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
            Recent Transfer Decisions
          </div>
          <div className="space-y-2 text-xs">
            {pastRequests.slice(0, 4).map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      req.status === 'Approved'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {req.status}
                  </span>
                  <span className="font-mono font-medium text-slate-800">
                    {req.ticketNumber || req.ticketId || req.complaintId}
                  </span>
                  <span className="text-slate-600">
                    {req.fromDepartment} → {req.toDepartment}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono">
                  {formatDate(req.approvedAt || req.reviewedAt || req.requestedAt)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
