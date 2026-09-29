import React, { useState } from 'react';
import { Download, X, FileSpreadsheet, Filter, CheckCircle2, Clock, ThumbsUp, Calendar } from 'lucide-react';
import { Complaint, Department, Category } from '../../types';
import { DEPARTMENTS_LIST } from '../../data/mockData';

interface ReportsExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  complaints: Complaint[];
}

export const ReportsExportModal: React.FC<ReportsExportModalProps> = ({
  isOpen,
  onClose,
  complaints,
}) => {
  const [selectedDept, setSelectedDept] = useState<string>('All');
  const [selectedCat, setSelectedCat] = useState<string>('All');
  const [dateRange, setDateRange] = useState<'all' | '7days' | '30days'>('all');

  if (!isOpen) return null;

  // Filter complaints
  const filtered = complaints.filter((c) => {
    if (selectedDept !== 'All' && c.department !== selectedDept) return false;
    if (selectedCat !== 'All' && c.category !== selectedCat) return false;

    if (dateRange === '7days') {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      return new Date(c.createdAt) >= sevenDaysAgo;
    }
    if (dateRange === '30days') {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      return new Date(c.createdAt) >= thirtyDaysAgo;
    }
    return true;
  });

  const resolvedCount = filtered.filter((c) => c.status === 'Resolved').length;
  const pendingCount = filtered.filter((c) => c.status !== 'Resolved' && c.status !== 'Rejected').length;
  const complianceRate = filtered.length > 0 ? Math.round((resolvedCount / filtered.length) * 100) : 100;

  // CSV Export logic
  const handleDownloadCSV = () => {
    const headers = [
      'Ticket ID',
      'Title',
      'Reporter Name',
      'Reporter Email',
      'Reporter Role',
      'Campus',
      'Building',
      'Floor',
      'Room',
      'Category',
      'Department',
      'Priority',
      'Severity (1-10)',
      'Status',
      'Created At',
      'Resolved At',
      'SLA Hours',
      'Student Rating (1-5)',
    ];

    const rows = filtered.map((c) => [
      `"${c.id}"`,
      `"${c.title.replace(/"/g, '""')}"`,
      `"${c.reportedBy.name.replace(/"/g, '""')}"`,
      `"${c.reportedBy.email}"`,
      `"${c.reportedBy.role || 'student'}"`,
      `"${c.location.campus || 'Main Campus'}"`,
      `"${c.location.building}"`,
      `"${c.location.floor}"`,
      `"${c.location.room}"`,
      `"${c.category}"`,
      `"${c.department}"`,
      `"${c.priority}"`,
      `"${c.severity}"`,
      `"${c.status}"`,
      `"${c.createdAt}"`,
      `"${c.resolvedAt || 'N/A'}"`,
      `"${c.sla?.totalHours || 24}"`,
      `"${c.feedback?.rating || 'N/A'}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `campusfix_report_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 animate-in zoom-in-95">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Institutional Operations &amp; SLA Report
              </h3>
              <p className="text-xs text-slate-500">
                Generate campus-level analytics and export audit-ready CSV records
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-3 gap-3 my-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Timeframe
            </label>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as any)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white outline-none"
            >
              <option value="all">All Records</option>
              <option value="7days">Last 7 Days</option>
              <option value="30days">Last 30 Days</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Department
            </label>
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white outline-none"
            >
              <option value="All">All Departments</option>
              {DEPARTMENTS_LIST.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Category
            </label>
            <select
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white outline-none"
            >
              <option value="All">All Categories</option>
              <option value="Network">Network</option>
              <option value="Electrical">Electrical</option>
              <option value="Plumbing">Plumbing</option>
              <option value="Sanitation">Sanitation</option>
              <option value="Hostel">Hostel</option>
              <option value="Laboratory">Laboratory</option>
              <option value="Security">Security</option>
              <option value="Infrastructure">Infrastructure</option>
            </select>
          </div>
        </div>

        {/* Live Summary Card */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 mb-5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700">
            <span>Filtered Scope Summary:</span>
            <span className="font-mono text-blue-600">{filtered.length} total records</span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
              <span className="text-[10px] text-slate-400 block font-bold uppercase">Resolved</span>
              <span className="text-base font-extrabold text-emerald-700 font-mono">
                {resolvedCount}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
              <span className="text-[10px] text-slate-400 block font-bold uppercase">Pending</span>
              <span className="text-base font-extrabold text-amber-700 font-mono">
                {pendingCount}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
              <span className="text-[10px] text-slate-400 block font-bold uppercase">SLA Compliance</span>
              <span className="text-base font-extrabold text-blue-700 font-mono">
                {complianceRate}%
              </span>
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleDownloadCSV}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-500/20 transition-all cursor-pointer flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>Download CSV Spreadsheet</span>
          </button>
        </div>
      </div>
    </div>
  );
};
