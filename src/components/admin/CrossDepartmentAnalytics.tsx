import React from 'react';
import {
  ArrowRightLeft,
  Building2,
  TrendingUp,
  Clock,
  Layers,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ACADEMIC_DEPARTMENTS, SERVICE_DEPARTMENTS } from '../../services/routing/departmentResolver';

export const CrossDepartmentAnalytics: React.FC = () => {
  const { complaints, reassignmentRequests } = useApp();

  // 1. Cross-Department vs Direct Routing Metrics
  const totalComplaints = complaints.length;
  const crossDeptComplaints = complaints.filter((c) => c.isCrossDepartment);
  const directComplaints = complaints.filter((c) => !c.isCrossDepartment);

  const crossDeptPercent = totalComplaints > 0
    ? Math.round((crossDeptComplaints.length / totalComplaints) * 100)
    : 0;

  // 2. Routing Pathways (From Dept -> To Dept)
  const pathwayCounts: Record<string, { from: string; to: string; count: number }> = {};
  crossDeptComplaints.forEach((c) => {
    const from = c.reportedDepartment || 'Unknown Academic Dept';
    const to = c.responsibleDepartment || c.department || 'Unknown Service Dept';
    const key = `${from}__${to}`;
    if (!pathwayCounts[key]) {
      pathwayCounts[key] = { from, to, count: 0 };
    }
    pathwayCounts[key].count++;
  });

  const sortedPathways = Object.values(pathwayCounts).sort((a, b) => b.count - a.count);

  // 3. Turnaround Times (Calculated dynamically from resolved complaints)
  const resolvedCross = crossDeptComplaints.filter(
    (c) => (c.status === 'Resolved' || c.status === 'Work Completed') && (c.resolvedAt || c.resolved_at || c.completedAt)
  );
  const avgCrossDeptHours =
    resolvedCross.length > 0
      ? Number(
          (
            resolvedCross.reduce((sum, c) => {
              const start = new Date(c.createdAt || c.created_at || Date.now()).getTime();
              const end = new Date(c.resolvedAt || c.resolved_at || c.completedAt || c.updatedAt || Date.now()).getTime();
              return sum + Math.max(0, (end - start) / (1000 * 60 * 60));
            }, 0) / resolvedCross.length
          ).toFixed(1)
        )
      : 0.0;

  const resolvedDirect = directComplaints.filter(
    (c) => (c.status === 'Resolved' || c.status === 'Work Completed') && (c.resolvedAt || c.resolved_at || c.completedAt)
  );
  const avgDirectHours =
    resolvedDirect.length > 0
      ? Number(
          (
            resolvedDirect.reduce((sum, c) => {
              const start = new Date(c.createdAt || c.created_at || Date.now()).getTime();
              const end = new Date(c.resolvedAt || c.resolved_at || c.completedAt || c.updatedAt || Date.now()).getTime();
              return sum + Math.max(0, (end - start) / (1000 * 60 * 60));
            }, 0) / resolvedDirect.length
          ).toFixed(1)
        )
      : 0.0;

  // 4. Breakdown: Academic Dept Reported Issues and where they routed
  const deptBreakdown = ACADEMIC_DEPARTMENTS.map((dept: any) => {
    const reportedIssues = complaints.filter(
      (c) =>
        (c.reportedDepartment && c.reportedDepartment.toLowerCase().includes(dept.code.toLowerCase())) ||
        (c.reportedDepartment && c.reportedDepartment.toLowerCase().includes(dept.shortName.toLowerCase())) ||
        (c.reportedDepartment && c.reportedDepartment.toLowerCase().includes(dept.name.toLowerCase()))
    );

    const byService: Record<string, number> = {};
    reportedIssues.forEach((c) => {
      const resp = c.responsibleDepartment || c.department || 'Other';
      byService[resp] = (byService[resp] || 0) + 1;
    });

    return {
      department: dept.name,
      shortCode: dept.shortName,
      totalReported: reportedIssues.length,
      byService,
    };
  }).filter((d: any) => d.totalReported > 0);

  // 5. Service Department Workload
  const serviceWorkload = SERVICE_DEPARTMENTS.map((serv: any) => {
    const assignedIssues = complaints.filter(
      (c) => (c.responsibleDepartment || c.department) === serv.name
    );
    const resolvedIssues = assignedIssues.filter((c) => c.status === 'Resolved');
    return {
      name: serv.name,
      assigned: assignedIssues.length,
      resolved: resolvedIssues.length,
      active: assignedIssues.length - resolvedIssues.length,
    };
  }).filter((s: any) => s.assigned > 0);

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700">
              <TrendingUp className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Cross-Department Routing Intelligence Analytics
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time analytics demonstrating the core platform capability: <span className="font-semibold text-slate-700">Originating Department ≠ Responsible Resolution Unit</span>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
            {crossDeptPercent}% Cross-Department Volume
          </span>
        </div>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700">
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Cross-Dept Issues
          </div>
          <div className="text-3xl font-black text-amber-950 mt-1.5">{crossDeptComplaints.length}</div>
          <div className="text-[11px] text-amber-700 mt-0.5">{crossDeptPercent}% of all campus tickets</div>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            <CheckCircle className="w-3.5 h-3.5" />
            Direct Routing
          </div>
          <div className="text-3xl font-black text-emerald-950 mt-1.5">{directComplaints.length}</div>
          <div className="text-[11px] text-emerald-700 mt-0.5">Handled within same division</div>
        </div>

        <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/80">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
            <Clock className="w-3.5 h-3.5" />
            Avg Turnaround Time
          </div>
          <div className="text-3xl font-black text-indigo-950 mt-1.5">{avgCrossDeptHours}h</div>
          <div className="text-[11px] text-indigo-700 mt-0.5">Cross-Dept vs {avgDirectHours}h Direct</div>
        </div>

        <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200/80">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-700">
            <Layers className="w-3.5 h-3.5" />
            Reassignments
          </div>
          <div className="text-3xl font-black text-purple-950 mt-1.5">{reassignmentRequests.length}</div>
          <div className="text-[11px] text-purple-700 mt-0.5">Admin-approved handoffs</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Most Common Routing Pathways */}
        <div className="p-5 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Top Cross-Department Routing Pathways
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">Volume breakdown</span>
          </div>

          <div className="space-y-3">
            {sortedPathways.slice(0, 5).map((path, idx) => {
              const pct = crossDeptComplaints.length > 0
                ? Math.round((path.count / crossDeptComplaints.length) * 100)
                : 0;

              return (
                <div key={idx} className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-medium">
                      <span className="font-bold text-slate-900">{path.from}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-amber-500" />
                      <span className="font-bold text-indigo-700">{path.to}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-800">{path.count} issues</span>
                      <span className="text-[11px] text-slate-400 font-mono">({pct}%)</span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-indigo-600 rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Service Department Load Matrix */}
        <div className="p-5 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Service Operations Team Workload
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">Active vs Resolved</span>
          </div>

          <div className="space-y-2.5">
            {serviceWorkload.map((serv: any, idx: number) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">{serv.name}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {serv.assigned} total dispatched tickets
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      {serv.active} Active
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {serv.resolved} Resolved
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Originating Department Matrix */}
      <div className="pt-2">
        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
          Originating Department Dispatch Breakdown (Reported vs Handled)
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {deptBreakdown.map((dept: any, idx: number) => (
            <div
              key={idx}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                <span className="font-bold text-slate-900">{dept.department}</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700">
                  {dept.totalReported} Reported
                </span>
              </div>

              <div className="space-y-1.5 pt-1">
                {Object.entries(dept.byService).map(([servName, count], sIdx) => (
                  <div key={sIdx} className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 flex items-center gap-1">
                      <ArrowRight className="w-2.5 h-2.5 text-slate-400" />
                      {servName}
                    </span>
                    <span className="font-bold text-indigo-700">{Number(count)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
