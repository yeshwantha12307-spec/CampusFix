import React, { useEffect, useState } from 'react';
import { ArrowRightLeft, XCircle, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { SERVICE_DEPARTMENTS, getTeamNamesForDepartment } from '../../services/routing/departmentResolver';
import { Complaint } from '../../types';

interface ReassignmentModalProps {
  complaint: Complaint;
  isOpen: boolean;
  onClose: () => void;
}

export const ReassignmentModal: React.FC<ReassignmentModalProps> = ({
  complaint,
  isOpen,
  onClose,
}) => {
  const {
    requestReassignment,
    directReassign,
    reassignmentRequests,
    activeRole,
    supabaseRefs,
    collegeUsers,
  } = useApp();
  const { isSupabaseMode, canonicalRole } = useAuth();

  const supabaseTeams = supabaseRefs?.responsibleTeams || [];
  const eligibleStaff = collegeUsers.filter((u) => u.role.toUpperCase() !== 'STUDENT');

  const defaultDept =
    complaint.responsibleDepartment === 'Maintenance' ? 'Electrical Maintenance' : 'Maintenance';
  const [toDepartment, setToDepartment] = useState<string>(defaultDept);
  const [toTeam, setToTeam] = useState<string>(() => {
    const teams = getTeamNamesForDepartment(defaultDept);
    return teams[0] || 'General Maintenance';
  });
  const [toTeamId, setToTeamId] = useState<string>('');
  const [toStaffId, setToStaffId] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setIsSuccess(false);
    setReason('');

    if (isSupabaseMode && supabaseTeams.length > 0) {
      const altTeam =
        supabaseTeams.find((t) => t.id !== complaint.responsible_team_id) || supabaseTeams[0];
      setToTeamId(altTeam.id);
      setToTeam(altTeam.name);
      setToDepartment(altTeam.name);
      const matchedStaff =
        eligibleStaff.find((u) => u.responsible_team_id === altTeam.id) || eligibleStaff[0];
      setToStaffId(matchedStaff?.id || '');
    } else {
      const nextDept =
        complaint.responsibleDepartment === 'Maintenance' ? 'Electrical Maintenance' : 'Maintenance';
      setToDepartment(nextDept);
      const teams = getTeamNamesForDepartment(nextDept);
      setToTeam(teams[0] || 'General Maintenance');
      setToTeamId('');
      setToStaffId('');
    }
  }, [isOpen, complaint.id]);

  if (!isOpen) return null;

  const isCollegeAdmin = isSupabaseMode
    ? canonicalRole === 'IT_ADMIN' || canonicalRole === 'SUPER_ADMIN'
    : activeRole === 'admin' || activeRole === 'superadmin';
  const fromDept = complaint.responsibleDepartment || complaint.department;
  const isClosedStatus =
    complaint.status === 'Resolved' ||
    complaint.status === 'Work Completed' ||
    complaint.status === 'Rejected';
  const hasPendingRequest = reassignmentRequests.some(
    (r) =>
      r.complaintId === complaint.id &&
      (r.status === 'Pending' || r.status === 'Pending Approval')
  );

  const handleDepartmentChange = (dept: string) => {
    setToDepartment(dept);
    const teams = getTeamNamesForDepartment(dept);
    setToTeam(teams[0] || 'General Service Team');
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setFormError(null);
    const trimmedReason = reason.trim();

    if (isClosedStatus) {
      setFormError(`Complaints in "${complaint.status}" status cannot be reassigned.`);
      return;
    }
    if (!isCollegeAdmin && hasPendingRequest) {
      setFormError('A pending transfer request already exists for this complaint.');
      return;
    }
    if (trimmedReason.length < 5) {
      setFormError('Please provide a detailed justification (at least 5 characters).');
      return;
    }
    if (isCollegeAdmin && isSupabaseMode && !toStaffId) {
      setFormError('Please select a target staff member to complete direct reassignment.');
      return;
    }

    setIsSubmitting(true);
    try {
      const selectedStaff = eligibleStaff.find((u) => u.id === toStaffId);
      if (isCollegeAdmin) {
        await directReassign(complaint.id, toDepartment, toTeam, trimmedReason, {
          toTeamId: toTeamId || undefined,
          toStaffId: toStaffId || undefined,
        });
      } else {
        await requestReassignment(complaint.id, toDepartment, toTeam, trimmedReason, {
          toTeamId: toTeamId || undefined,
          toStaffId: toStaffId || undefined,
          toStaffName: selectedStaff?.full_name,
        });
      }

      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        onClose();
      }, 900);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to process department reassignment.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
              <ArrowRightLeft className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                {isCollegeAdmin ? 'Direct Department Reassignment' : 'Request Department Reassignment'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Ticket: <span className="font-mono font-semibold">{complaint.ticket_id || complaint.id}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
          >
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        {isSuccess ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h4 className="text-base font-bold text-slate-900">
              {isCollegeAdmin ? 'Ticket Successfully Reassigned' : 'Reassignment Request Submitted'}
            </h4>
            <p className="text-xs text-slate-500 max-w-xs mx-auto">
              {isCollegeAdmin
                ? `Handoff completed to ${toDepartment} (${toTeam}).`
                : 'College Admin has been notified and will review your transfer request.'}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4 text-xs">
            {formError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
              >
                {formError}
              </div>
            )}

            {(isClosedStatus || (!isCollegeAdmin && hasPendingRequest)) && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
                {isClosedStatus
                  ? `Cannot reassign this complaint because it is currently "${complaint.status}".`
                  : 'A reassignment request is already pending approval for this complaint.'}
              </div>
            )}

            {/* Current vs Target Comparison */}
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Currently Assigned
                </div>
                <div className="font-bold text-slate-800 mt-1">{fromDept}</div>
                <div className="text-[11px] text-slate-500">
                  {complaint.responsibleTeam || 'General Team'}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                  Transfer Target
                </div>
                <div className="font-bold text-indigo-900 mt-1">{toDepartment}</div>
                <div className="text-[11px] text-indigo-700">{toTeam}</div>
              </div>
            </div>

            {isSupabaseMode && supabaseTeams.length > 0 ? (
              <>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Select Target Responsible Team
                  </label>
                  <select
                    disabled={isSubmitting}
                    value={toTeamId}
                    onChange={(e) => {
                      const team = supabaseTeams.find((t) => t.id === e.target.value);
                      setToTeamId(e.target.value);
                      if (team) {
                        setToTeam(team.name);
                        setToDepartment(team.name);
                        const teamStaff =
                          eligibleStaff.find((u) => u.responsible_team_id === team.id) ||
                          eligibleStaff[0];
                        setToStaffId(teamStaff?.id || '');
                      }
                      setFormError(null);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {supabaseTeams.map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.name} ({team.code})
                      </option>
                    ))}
                  </select>
                </div>

                {eligibleStaff.length > 0 && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Target Staff Member {isCollegeAdmin ? '*' : '(Suggested)'}
                    </label>
                    <select
                      disabled={isSubmitting}
                      value={toStaffId}
                      onChange={(e) => {
                        setToStaffId(e.target.value);
                        setFormError(null);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">Select staff member...</option>
                      {eligibleStaff.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} ({u.role})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            ) : (
              <>
                {/* Department Selector */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Select Responsible Service Department
                  </label>
                  <select
                    disabled={isSubmitting}
                    value={toDepartment}
                    onChange={(e) => handleDepartmentChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {SERVICE_DEPARTMENTS.filter((d) => d.name !== fromDept).map((dept) => (
                      <option key={dept.id} value={dept.name}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Team Selector */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Select Responsible Sub-Team
                  </label>
                  <select
                    disabled={isSubmitting}
                    value={toTeam}
                    onChange={(e) => setToTeam(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {getTeamNamesForDepartment(toDepartment).map((team) => (
                      <option key={team} value={team}>
                        {team}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* Reason */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Reason for Reassignment <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                disabled={isSubmitting}
                placeholder="Explain why this ticket belongs to the selected team (e.g. 'On-site inspection confirmed root cause is underground pipe joint rather than IT cabling')..."
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (formError) setFormError(null);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {!isCollegeAdmin && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 flex items-start gap-2 text-[11px]">
                <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                <div>
                  This request will be routed to the <strong>College Administrator</strong> for approval before the ticket is officially transferred.
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  isSubmitting ||
                  !reason.trim() ||
                  isClosedStatus ||
                  (!isCollegeAdmin && hasPendingRequest)
                }
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 shadow-sm transition-all cursor-pointer inline-flex items-center gap-1.5"
              >
                {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {isSubmitting
                    ? 'Submitting...'
                    : isCollegeAdmin
                    ? 'Reassign Now'
                    : 'Submit Transfer Request'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
