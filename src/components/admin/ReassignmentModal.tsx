import React, { useState } from 'react';
import { ArrowRightLeft, XCircle, AlertCircle, Building2, Wrench, CheckCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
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
  const { requestReassignment, directReassign, currentUser } = useApp();

  const [toDepartment, setToDepartment] = useState<string>(
    complaint.responsibleDepartment === 'Maintenance' ? 'Electrical Maintenance' : 'Maintenance'
  );
  const [toTeam, setToTeam] = useState<string>(() => {
    const teams = getTeamNamesForDepartment(
      complaint.responsibleDepartment === 'Maintenance' ? 'Electrical Maintenance' : 'Maintenance'
    );
    return teams[0] || 'General Maintenance';
  });
  const [reason, setReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  if (!isOpen) return null;

  const isCollegeAdmin = currentUser?.role === 'admin' || currentUser?.role === 'superadmin';
  const fromDept = complaint.responsibleDepartment || complaint.department;

  const handleDepartmentChange = (dept: string) => {
    setToDepartment(dept);
    const teams = getTeamNamesForDepartment(dept);
    setToTeam(teams[0] || 'General Service Team');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;

    setIsSubmitting(true);

    if (isCollegeAdmin) {
      // College Admin directly executes reassignment
      directReassign(complaint.id, toDepartment, toTeam, reason.trim());
    } else {
      // Department Admin / Staff files a request for College Admin approval
      requestReassignment(complaint.id, toDepartment, toTeam, reason.trim());
    }

    setIsSubmitting(false);
    setIsSuccess(true);
    setTimeout(() => {
      setIsSuccess(false);
      onClose();
    }, 1200);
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
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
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
          <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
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

            {/* Department Selector */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Select Responsible Service Department
              </label>
              <select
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

            {/* Reason */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Reason for Reassignment <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                placeholder="Explain why this ticket belongs to the selected team (e.g. 'On-site inspection confirmed root cause is underground pipe joint rather than IT cabling')..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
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
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !reason.trim()}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 shadow-sm transition-all"
              >
                {isCollegeAdmin ? 'Reassign Now' : 'Submit Transfer Request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
