import React, { useState } from 'react';
import { ShieldCheck, Search, Filter, Clock, User, ArrowRight, History } from 'lucide-react';
import { AuditLogEntry } from '../../types';
import { formatDate } from '../../utils/formatters';

interface AuditLogViewerProps {
  auditLogs: AuditLogEntry[];
  ticketIdFilter?: string;
}

export const AuditLogViewer: React.FC<AuditLogViewerProps> = ({
  auditLogs,
  ticketIdFilter,
}) => {
  const [searchTerm, setSearchTerm] = useState(ticketIdFilter || '');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  const filteredLogs = auditLogs.filter((log) => {
    if (searchTerm) {
      const matchTicket = log.ticketId?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchAction = log.action.toLowerCase().includes(searchTerm.toLowerCase());
      const matchActor = log.actorName.toLowerCase().includes(searchTerm.toLowerCase());
      if (!matchTicket && !matchAction && !matchActor) return false;
    }
    if (roleFilter !== 'all' && log.actorRole !== roleFilter) {
      return false;
    }
    return true;
  });

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              System Audit &amp; Accountability Trail
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-700 font-mono">
              Immutable Log
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Cryptographically timestamped record of state changes, triage actions, priority overrides, and verifications.
          </p>
        </div>

        <div className="text-xs text-slate-400 font-mono">
          {filteredLogs.length} total events recorded
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search audit trail by Ticket ID (e.g. CF-1024), staff member, or action..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-700 bg-white outline-none"
          >
            <option value="all">All Roles</option>
            <option value="student">Student Actions</option>
            <option value="staff">Staff Actions</option>
            <option value="coordinator">Coordinator Actions</option>
            <option value="admin">Admin Actions</option>
            <option value="superadmin">Super Admin Actions</option>
          </select>
        </div>
      </div>

      {/* Log Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-2xl">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="py-3 px-4">Timestamp</th>
              <th className="py-3 px-4">Ticket</th>
              <th className="py-3 px-4">Actor</th>
              <th className="py-3 px-4">Action</th>
              <th className="py-3 px-4">Transition</th>
              <th className="py-3 px-4">Reason / Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400 italic">
                  No audit log entries matching current search filter.
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {formatDate(log.timestamp)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {log.ticketId ? (
                      <span className="font-mono font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200/60">
                        #{log.ticketId}
                      </span>
                    ) : (
                      <span className="text-slate-400">System</span>
                    )}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="font-semibold text-slate-800 block">{log.actorName}</span>
                    <span className="text-[10px] text-slate-400 font-mono capitalize">
                      {log.actorRole}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900">
                    {log.action}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {log.previousValue || log.newValue ? (
                      <div className="flex items-center gap-1.5 font-mono text-[11px]">
                        {log.previousValue && (
                          <span className="text-slate-400 line-through truncate max-w-[100px]">
                            {log.previousValue}
                          </span>
                        )}
                        {log.previousValue && log.newValue && <span>→</span>}
                        {log.newValue && (
                          <span className="font-semibold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded truncate max-w-[120px]">
                            {log.newValue}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                    {log.reason || '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
