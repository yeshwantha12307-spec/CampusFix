import React, { useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  X,
  Clock,
  AlertCircle,
  User,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../utils/formatters';

interface ReassignmentApprovalsCardProps {
  onNavigate?: (view: string, complaintId?: string) => void;
}

export const ReassignmentApprovalsCard: React.FC<ReassignmentApprovalsCardProps> = ({
  onNavigate,
}) => {
  const {
    reassignmentRequests,
    approveReassignment,
    rejectReassignment,
    getComplaintById,
    collegeUsers,
  } = useApp();
  const { isSupabaseMode } = useAuth();

  const [notes, setNotes] = useState<Record<string, string>>({});
  const [selectedStaffByReq, setSelectedStaffByReq] = useState<Record<string, string>>({});
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const eligibleStaff = collegeUsers.filter((u) => u.role.toUpperCase() !== 'STUDENT');

  const pendingRequests = reassignmentRequests.filter(
    (r) => r.status === 'Pending' || r.status === 'Pending Approval'
  );
  const pastRequests = reassignmentRequests.filter(
    (r) => r.status === 'Approved' || r.status === 'Rejected'
  );

  const handleApprove = async (id: string, defaultStaffId?: string, teamId?: string) => {
    if (processingRequestId) return;
    setActionError(null);
    setActionSuccess(null);

    const chosenStaffId = selectedStaffByReq[id] || defaultStaffId || '';
    if (isSupabaseMode && !chosenStaffId) {
      setActionError('Select an eligible target staff member before approving reassignment.');
      return;
    }

    setProcessingRequestId(id);
    try {
      await approveReassignment(
        id,
        notes[id]?.trim() || undefined,
        isSupabaseMode
          ? { staffId: chosenStaffId || undefined, teamId: teamId || undefined }
          : undefined
      );
      setActionSuccess('Reassignment request approved and complaint transferred.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to approve reassignment.');
    } finally {
      setProcessingRequestId(null);
    }
  };

  const handleReject = async (id: string) => {
    if (processingRequestId) return;
    setActionError(null);
    setActionSuccess(null);

    const trimmedNote = (notes[id] || '').trim();
    if (trimmedNote.length < 3) {
      setActionError('Please enter a rejection reason (at least 3 characters) before rejecting.');
      return;
    }

    setProcessingRequestId(id);
    try {
      await rejectReassignment(id, trimmedNote);
      setActionSuccess('Reassignment request rejected; ticket retained in current team.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to reject reassignment.');
    } finally {
      setProcessingRequestId(null);
    }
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

      {actionError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            {actionError}
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-red-600 hover:text-red-800 font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            {actionSuccess}
          </span>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            className="text-emerald-600 hover:text-emerald-800 font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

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
              typeof req.requestedBy === 'string'
                ? req.requestedBy
                : req.requestedBy?.name || 'Department Admin';
            const isProcessing = processingRequestId === req.id;
            const defaultStaff =
              req.toStaffId ||
              (req.toTeamId
                ? eligibleStaff.find((u) => u.responsible_team_id === req.toTeamId)?.id
                : undefined) ||
              eligibleStaff[0]?.id ||
              '';
            const activeStaffSelection = selectedStaffByReq[req.id] ?? defaultStaff;

            return (
              <div
                key={req.id}
                className="p-4 rounded-2xl bg-amber-50/40 border border-amber-200/80 space-y-3 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate?.('complaint-detail', req.complaintId)}
                      className="font-mono font-bold text-blue-700 hover:text-blue-900 bg-white px-2 py-0.5 rounded-md border border-slate-200 cursor-pointer"
                    >
                      {req.ticketNumber || req.ticketId || req.complaintId}
                    </button>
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
                <div className="text-slate-600">
                  <span className="font-semibold text-slate-900">Reason: </span>
                  <span className="italic">&ldquo;{req.reason}&rdquo;</span>
                  <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                    <User className="w-3 h-3" />
                    Requested by <span className="font-medium text-slate-700">{requesterName}</span>
                  </div>
                </div>

                {/* Reviewer Note & Assignee Selection */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <input
                    type="text"
                    disabled={isProcessing}
                    value={notes[req.id] || ''}
                    onChange={(e) => {
                      setNotes((prev) => ({ ...prev, [req.id]: e.target.value }));
                      if (actionError) setActionError(null);
                    }}
                    placeholder="Admin decision note (required if rejecting)..."
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />

                  {isSupabaseMode && eligibleStaff.length > 0 && (
                    <select
                      disabled={isProcessing}
                      value={activeStaffSelection}
                      onChange={(e) =>
                        setSelectedStaffByReq((prev) => ({
                          ...prev,
                          [req.id]: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">Select target assignee...</option>
                      {eligibleStaff.map((u) => (
                        <option key={u.id} value={u.id}>
                          Assign to: {u.full_name} ({u.role})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void handleReject(req.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 disabled:opacity-60 border border-rose-200 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void handleApprove(req.id, activeStaffSelection, req.toTeamId)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 shadow-sm transition-all cursor-pointer"
                  >
                    {isProcessing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    {isProcessing ? 'Processing...' : 'Approve & Reassign'}
                  </button>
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
                  {req.notes && (
                    <span className="text-slate-400 italic hidden sm:inline">
                      ({req.notes})
                    </span>
                  )}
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
