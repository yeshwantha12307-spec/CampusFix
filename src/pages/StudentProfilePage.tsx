import React from 'react';
import {
  User,
  GraduationCap,
  Mail,
  Phone,
  Building,
  Calendar,
  CheckCircle2,
  Clock,
  Inbox,
  Sparkles,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface StudentProfilePageProps {
  onNavigate: (view: string) => void;
}

export const StudentProfilePage: React.FC<StudentProfilePageProps> = ({ onNavigate }) => {
  const { currentUser, complaints, currentTenant } = useApp();

  const userComplaints = complaints.filter(
    (c) => c.reportedBy.id === currentUser?.id || c.reportedBy.email === currentUser?.email
  );

  const totalReports = userComplaints.length;
  const resolvedReports = userComplaints.filter((c) => c.status === 'Resolved').length;
  const pendingReports = userComplaints.filter(
    (c) => c.status === 'Open' || c.status === 'Assigned' || c.status === 'In Progress'
  ).length;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Profile Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
          <img
            src={
              currentUser?.avatar ||
              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'
            }
            alt={currentUser?.name || 'Student Avatar'}
            className="w-24 h-24 rounded-2xl object-cover ring-4 ring-blue-50 shadow-md"
          />

          <div className="flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                {currentUser?.name || 'Student'}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                Verified Student
              </span>
            </div>
            <p className="text-xs text-slate-500 font-mono">
              Register No: {currentUser?.registerNumber || 'Not configured'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3 text-xs text-slate-600">
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <GraduationCap className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{currentUser?.department || currentTenant.shortName || 'Institutional Account'}</span>
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{currentUser?.year || 'Not configured'}</span>
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{currentUser?.email || 'Not configured'}</span>
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <Phone className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{currentUser?.phone || 'Not configured'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Complaint Statistics */}
      <div>
        <h3 className="text-base font-bold text-slate-900 mb-3">
          Complaint Filing Statistics
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase text-slate-500">
                Total Reports Filed
              </span>
              <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                <Inbox className="w-4 h-4" />
              </div>
            </div>
            <span className="text-3xl font-extrabold text-slate-900 font-mono">
              {totalReports}
            </span>
            <span className="text-[11px] text-slate-500 mt-1 block">Logged tickets</span>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase text-emerald-600">
                Resolved Issues
              </span>
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <span className="text-3xl font-extrabold text-emerald-600 font-mono">
              {resolvedReports}
            </span>
            <span className="text-[11px] text-slate-500 mt-1 block">Successfully resolved</span>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase text-amber-600">
                Pending Work
              </span>
              <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <span className="text-3xl font-extrabold text-amber-600 font-mono">
              {pendingReports}
            </span>
            <span className="text-[11px] text-slate-500 mt-1 block">In dispatch or repair</span>
          </div>
        </div>
      </div>

      {/* Quick Actions & System Info */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Need to file another report?</h4>
          <p className="text-xs text-slate-500">
            Submit classroom or hostel issues directly for AI classification.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('dashboard')}
            className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
          >
            My Complaints
          </button>
          <button
            onClick={() => onNavigate('report')}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm shadow-blue-500/20 transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Report a Problem</span>
          </button>
        </div>
      </div>
    </div>
  );
};
