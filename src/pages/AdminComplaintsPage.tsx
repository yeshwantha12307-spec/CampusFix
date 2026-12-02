import React, { useState } from 'react';
import {
  Search,
  Filter,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Sparkles,
  Download,
  RotateCcw,
  Camera,
  Maximize2,
  X,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { PriorityBadge, StatusBadge, DemoDataBadge } from '../components/complaints/StatusBadge';
import { formatDate, timeAgo, getCategoryBadge } from '../utils/formatters';
import { Category, Department, Priority, Status } from '../types';
import { DEPARTMENTS_LIST } from '../data/mockData';

interface AdminComplaintsPageProps {
  onNavigate: (view: string, complaintId?: string) => void;
}

export const AdminComplaintsPage: React.FC<AdminComplaintsPageProps> = ({ onNavigate }) => {
  const { complaints, updateComplaintStatus, currentTenant, isDataLoading, dataError } = useApp();
  const { isSupabaseMode } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | Status>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | Category>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | Priority>('All');
  const [departmentFilter, setDepartmentFilter] = useState<'All' | Department>('All');
  const [adminPhotoModal, setAdminPhotoModal] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredComplaints = complaints.filter((c) => {
    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        c.id.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.location.building.toLowerCase().includes(q) ||
        c.reportedBy.name.toLowerCase().includes(q);
      if (!match) return false;
    }

    if (statusFilter !== 'All' && c.status !== statusFilter) return false;
    if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
    if (priorityFilter !== 'All' && c.priority !== priorityFilter) return false;
    if (departmentFilter !== 'All' && c.department !== departmentFilter) return false;

    return true;
  });

  const handleQuickResolve = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (resolvingId) return;
    setActionError(null);
    setResolvingId(id);
    try {
      await updateComplaintStatus(id, 'Resolved', 'Marked resolved by Administrator quick action.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to resolve complaint.');
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {(dataError || actionError) && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{dataError || actionError}</span>
          </div>
          {actionError && (
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-red-600 underline font-bold cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          )}
        </div>
      )}
      {isSupabaseMode && isDataLoading && (
        <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-blue-700 font-semibold flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
          <span>Syncing campus complaints from Supabase...</span>
        </div>
      )}
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-black text-blue-700 mb-1">
            <Building2 className="w-3.5 h-3.5" />
            <span>Campus Ledger • {currentTenant.name}</span>
            <span className="text-slate-300">•</span>
            <span className="font-mono text-slate-500">{currentTenant.shortName}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Campus Complaints Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Central repository of all student and faculty reported campus maintenance tickets.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-slate-500 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200">
            Showing <strong className="text-slate-800">{filteredComplaints.length}</strong> of{' '}
            {complaints.length} tickets
          </span>
        </div>
      </div>

      {/* Filter and Search Panel */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ticket ID, title, keyword, student, or building..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
            />
          </div>

          {(statusFilter !== 'All' || categoryFilter !== 'All' || priorityFilter !== 'All' || departmentFilter !== 'All' || searchQuery) && (
            <button
              onClick={() => {
                setStatusFilter('All');
                setCategoryFilter('All');
                setPriorityFilter('All');
                setDepartmentFilter('All');
                setSearchQuery('');
              }}
              className="px-3 py-2 rounded-xl text-xs text-slate-600 hover:bg-slate-100 font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        {/* 4 Multi-Select Dropdown Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 border-t border-slate-100">
          {/* Status */}
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
              Filter Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="All">All Statuses</option>
              <option value="Submitted">Submitted</option>
              <option value="AI Analyzed">AI Analyzed</option>
              <option value="Open">Open</option>
              <option value="Assigned">Assigned</option>
              <option value="Accepted">Accepted</option>
              <option value="In Progress">In Progress</option>
              <option value="Work Completed">Work Completed</option>
              <option value="Student Verification">Student Verification</option>
              <option value="Resolved">Resolved</option>
              <option value="Reopened">Reopened</option>
              <option value="Escalated">Escalated</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          {/* Priority */}
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
              Filter Priority
            </label>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="All">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          {/* Category */}
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
              Filter Category
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="All">All Categories</option>
              <option value="Network">Network</option>
              <option value="Electrical">Electrical</option>
              <option value="Plumbing">Plumbing</option>
              <option value="Sanitation">Sanitation</option>
              <option value="Hostel">Hostel</option>
              <option value="Laboratory">Laboratory</option>
              <option value="Security">Security</option>
              <option value="Transport">Transport</option>
              <option value="Infrastructure">Infrastructure</option>
            </select>
          </div>

          {/* Department */}
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
              Department
            </label>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="All">All Departments</option>
              {DEPARTMENTS_LIST.map((dept) => (
                <option key={dept.name} value={dept.name}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <th className="py-3.5 px-4">Ticket</th>
                <th className="py-3.5 px-4">Title &amp; Reported By</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4">Priority</th>
                <th className="py-3.5 px-4">Department</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Created</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredComplaints.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 font-medium">
                    No active complaints.
                  </td>
                </tr>
              ) : (
                filteredComplaints.map((c) => {
                  const catStyle = getCategoryBadge(c.category);

                  return (
                    <tr
                      key={c.id}
                      onClick={() => onNavigate('complaint-detail', c.id)}
                      className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1 items-start">
                          <span className="font-mono font-bold text-blue-600">
                            #{c.id}
                          </span>
                          <DemoDataBadge isLiveDemo={c.isLiveDemo} size="sm" />
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors block truncate">
                          {c.title}
                        </span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[11px] text-slate-400">
                            by {c.reportedBy.name}
                          </span>
                          {c.imageUrl && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAdminPhotoModal(c.imageUrl!);
                              }}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors cursor-pointer"
                              title="Click to view student-captured evidence photo"
                            >
                              <Camera className="w-3 h-3 text-blue-600" />
                              <span>Photo</span>
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${catStyle.badge}`}>
                          {c.category}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-slate-600">
                        <div className="font-medium text-slate-800">{c.location.building}</div>
                        <div className="text-[11px] text-slate-400">{c.location.room}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <PriorityBadge priority={c.priority} size="sm" />
                      </td>

                      <td className="py-3.5 px-4 font-medium text-slate-700">
                        {c.department}
                      </td>

                      <td className="py-3.5 px-4">
                        <StatusBadge status={c.status} size="sm" />
                      </td>

                      <td className="py-3.5 px-4 text-slate-500 font-mono">
                        {timeAgo(c.createdAt)}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isSupabaseMode && c.status !== 'Resolved' && c.status !== 'Rejected' && (
                            <button
                              type="button"
                              disabled={resolvingId === c.id}
                              onClick={(e) => handleQuickResolve(e, c.id)}
                              title="Mark as Resolved"
                              className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-700 transition-colors cursor-pointer"
                            >
                              {resolvingId === c.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          <span className="text-blue-600 font-semibold group-hover:underline inline-flex items-center gap-0.5 ml-1">
                            <span>Open</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin Evidence Photo Lightbox Modal */}
      {adminPhotoModal && (
        <div
          onClick={() => setAdminPhotoModal(null)}
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl max-h-[92vh] bg-slate-900 rounded-3xl overflow-hidden border border-slate-800 p-2 flex flex-col items-center"
          >
            <button
              onClick={() => setAdminPhotoModal(null)}
              className="absolute top-4 right-4 z-10 p-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-white transition-colors cursor-pointer"
              aria-label="Close Preview"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={adminPhotoModal}
              alt="Evidence Photo Full Resolution"
              className="max-h-[80vh] w-auto max-w-full object-contain rounded-2xl"
            />
            <div className="py-2.5 px-4 text-center text-xs text-slate-300 font-medium">
              Administrative Review • Student-captured incident evidence photo
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
