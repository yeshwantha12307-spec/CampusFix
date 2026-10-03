import React, { useState } from 'react';
import {
  Building2,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  MapPin,
  Flame,
  ArrowRight,
  X,
  Layers,
  Clock,
  Wifi,
  Zap,
  Droplets,
  Radio,
} from 'lucide-react';
import { Complaint, HotspotArea, Priority } from '../../types';
import { CAMPUS_HOTSPOTS } from '../../data/mockData';
import { PriorityBadge, StatusBadge } from '../complaints/StatusBadge';

interface CampusProblemMapProps {
  complaints: Complaint[];
  onSelectComplaint?: (id: string) => void;
  onDeclareIncidentForBlock?: (blockName: string) => void;
}

interface BuildingInfo {
  name: string;
  code: string;
  category: string;
  x: number; // grid column position
  y: number; // grid row position
}

const BUILDINGS: BuildingInfo[] = [
  { name: 'Information Technology Block', code: 'IT', category: 'Information Technology (IT)', x: 1, y: 1 },
];

export const CampusProblemMap: React.FC<CampusProblemMapProps> = ({
  complaints,
  onSelectComplaint,
  onDeclareIncidentForBlock,
}) => {
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingInfo | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('All');

  // Filter complaints by active status
  const activeComplaints = complaints.filter(
    (c) => c.status !== 'Resolved' && c.status !== 'Rejected'
  );

  // Group by building
  const buildingStats = BUILDINGS.map((b) => {
    const bComplaints = activeComplaints.filter(
      (c) =>
        c.location.building.toLowerCase() === b.name.toLowerCase() ||
        c.location.building.toLowerCase().includes(b.code.toLowerCase())
    );

    const criticalCount = bComplaints.filter((c) => c.priority === 'Critical').length;
    const highCount = bComplaints.filter((c) => c.priority === 'High').length;

    // Find most common category
    const catCounts: Record<string, number> = {};
    bComplaints.forEach((c) => {
      catCounts[c.category] = (catCounts[c.category] || 0) + 1;
    });
    let topCat = 'None';
    let maxC = 0;
    Object.entries(catCounts).forEach(([cat, cnt]) => {
      if (cnt > maxC) {
        maxC = cnt;
        topCat = cat;
      }
    });

    return {
      building: b,
      complaints: bComplaints,
      totalActive: bComplaints.length,
      criticalCount,
      highCount,
      topCategory: topCat,
    };
  });

  const activeBuildingStat = selectedBuilding
    ? buildingStats.find((s) => s.building.name === selectedBuilding.name)
    : null;

  // Dynamically compute hotspots from actual database complaints
  const dynamicHotspots = React.useMemo(() => {
    const locMap: Record<string, { building: string; floor: string; count: number; category: string; staffName: string }> = {};

    complaints.filter((c) => c.status !== 'Resolved').forEach((c) => {
      const key = `${c.location.building}__${c.location.floor}`;
      if (!locMap[key]) {
        locMap[key] = {
          building: c.location.building,
          floor: c.location.floor,
          count: 0,
          category: c.category || 'General',
          staffName: c.responsibleStaffName || 'Assigned Staff',
        };
      }
      locMap[key].count++;
    });

    return Object.values(locMap)
      .filter((item) => item.count >= 2)
      .map((item) => ({
        building: item.building,
        floor: item.floor,
        issueCount: item.count,
        aiInsight: `Multiple ${item.category} complaints in this area assigned to ${item.staffName}.`,
      }));
  }, [complaints]);

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
      {/* Map Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
              <MapPin className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Interactive Campus Problem Map
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-100 text-blue-800">
              Live Topology
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time visual map of campus blocks with active fault density, hazard alerts, and hotspot diagnostics.
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
            <span>Critical Hazard</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span>High Priority</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
            <span>Standard</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span>All Clear</span>
          </span>
        </div>
      </div>

      {/* Campus Map Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {buildingStats.map((stat) => {
          const { building, totalActive, criticalCount, highCount, topCategory } = stat;
          const isSelected = selectedBuilding?.name === building.name;

          let cardBorder = 'border-slate-200 hover:border-blue-300';
          let badgeBg = 'bg-slate-100 text-slate-700';

          if (criticalCount > 0) {
            cardBorder = 'border-red-300 bg-red-50/20 hover:border-red-400 ring-1 ring-red-500/20';
            badgeBg = 'bg-red-500 text-white';
          } else if (highCount > 0) {
            cardBorder = 'border-amber-300 bg-amber-50/20 hover:border-amber-400';
            badgeBg = 'bg-amber-500 text-white';
          } else if (totalActive > 0) {
            cardBorder = 'border-blue-200 bg-blue-50/10 hover:border-blue-400';
            badgeBg = 'bg-blue-600 text-white';
          } else {
            badgeBg = 'bg-emerald-100 text-emerald-800';
          }

          return (
            <button
              key={building.code}
              type="button"
              onClick={() => setSelectedBuilding(building)}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden group shadow-2xs ${cardBorder} ${
                isSelected ? 'ring-2 ring-blue-600 shadow-md bg-white' : 'bg-white'
              }`}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${
                      criticalCount > 0
                        ? 'bg-red-100 text-red-700'
                        : highCount > 0
                        ? 'bg-amber-100 text-amber-800'
                        : totalActive > 0
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-900 group-hover:text-blue-600 transition-colors">
                      {building.name}
                    </h3>
                    <span className="text-[10px] text-slate-400 block font-mono">
                      {building.code} • {building.category}
                    </span>
                  </div>
                </div>

                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold shadow-2xs ${badgeBg}`}
                >
                  {totalActive} {totalActive === 1 ? 'issue' : 'issues'}
                </span>
              </div>

              {/* Status metrics footer */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                {criticalCount > 0 ? (
                  <span className="text-red-700 font-bold flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-red-600 animate-pulse" />
                    <span>{criticalCount} Critical Hazard{criticalCount > 1 ? 's' : ''}</span>
                  </span>
                ) : totalActive > 0 ? (
                  <span className="text-slate-500">
                    Top: <strong className="text-slate-700">{topCategory}</strong>
                  </span>
                ) : (
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Operational (0)</span>
                  </span>
                )}

                <span className="text-blue-600 font-semibold group-hover:underline text-[10px]">
                  Inspect →
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Recurring Hotspot Detection AI Section */}
      <div className="pt-4 border-t border-slate-100">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded-md bg-amber-100 text-amber-800">
              <Sparkles className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              AI Problem Hotspot Intelligence
            </h4>
          </div>
          <span className="text-[11px] text-slate-400">
            Detected from multi-week frequency patterns
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {dynamicHotspots.length === 0 ? (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center col-span-full">
              No active problem hotspots detected.
            </div>
          ) : (
            dynamicHotspots.map((hotspot, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-50/60 to-orange-50/40 border border-amber-200/80 text-xs shadow-2xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-950 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-orange-600" />
                    <span>{hotspot.building} ({hotspot.floor})</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-900 font-mono text-[10px] font-bold">
                    {hotspot.issueCount} complaints
                  </span>
                </div>
                <p className="text-[11px] text-slate-700 leading-snug">
                  {hotspot.aiInsight}
                </p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Building Details Slide-over / Modal */}
      {selectedBuilding && activeBuildingStat && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 sm:p-7 max-h-[85vh] flex flex-col animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-base shadow-sm">
                  {selectedBuilding.code}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {selectedBuilding.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {selectedBuilding.category} • {activeBuildingStat.totalActive} Active Issues
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {onDeclareIncidentForBlock && activeBuildingStat.totalActive >= 1 && (
                  <button
                    onClick={() => {
                      onDeclareIncidentForBlock(selectedBuilding.name);
                      setSelectedBuilding(null);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>Declare Incident</span>
                  </button>
                )}
                <button
                  onClick={() => setSelectedBuilding(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-3 gap-3 my-4 shrink-0">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Active</span>
                <span className="text-xl font-extrabold text-slate-900 font-mono">
                  {activeBuildingStat.totalActive}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-red-50 border border-red-200/80 text-center">
                <span className="text-[10px] uppercase font-bold text-red-600 block">Critical Hazards</span>
                <span className="text-xl font-extrabold text-red-700 font-mono">
                  {activeBuildingStat.criticalCount}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200/80 text-center">
                <span className="text-[10px] uppercase font-bold text-blue-600 block">Common Issue</span>
                <span className="text-xs font-bold text-blue-900 block truncate mt-1">
                  {activeBuildingStat.topCategory}
                </span>
              </div>
            </div>

            {/* Active Tickets List */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Active Tickets in this Building ({activeBuildingStat.complaints.length})
              </h4>

              {activeBuildingStat.complaints.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200/80">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-800">All Systems Clear</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    No open complaints or infrastructure defects recorded for {selectedBuilding.name}.
                  </p>
                </div>
              ) : (
                activeBuildingStat.complaints.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => {
                      if (onSelectComplaint) {
                        onSelectComplaint(c.id);
                        setSelectedBuilding(null);
                      }
                    }}
                    className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 bg-white hover:bg-blue-50/30 transition-all text-xs flex items-center justify-between gap-3 cursor-pointer group shadow-2xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono font-bold text-blue-600 text-[11px]">
                          #{c.id}
                        </span>
                        <PriorityBadge priority={c.priority} />
                        <StatusBadge status={c.status} />
                      </div>
                      <h5 className="font-semibold text-slate-800 truncate group-hover:text-blue-600">
                        {c.title}
                      </h5>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {c.location.floor} • {c.location.room} • {c.department}
                      </p>
                    </div>

                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
