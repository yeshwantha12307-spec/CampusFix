import React, { useState } from 'react';
import {
  Recycle,
  Sparkles,
  Cpu,
  TrendingUp,
  AlertTriangle,
  ShieldCheck,
  BatteryCharging,
  Laptop,
  Server,
  Leaf,
  ArrowRight,
  BarChart3,
  PieChart,
  Download,
  FileText,
  CheckCircle2,
  RotateCcw,
  Building2,
  Calendar,
  Layers,
  Wrench,
  Search,
  Filter,
  DollarSign,
  Zap,
  Info,
  Clock,
  Check,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  MOCK_EWASTE_ASSETS,
  MOCK_EWASTE_FORECAST,
  MOCK_RECYCLING_BATCHES,
  predictDeviceObsolescence,
  AUTHORIZED_RECYCLERS,
} from '../services/ewaste/ewastePredictionEngine';
import {
  EWasteAsset,
  EWasteCategory,
  EWasteSimulationInput,
  EWasteSimulationResult,
} from '../types';

interface EWastePredictionPageProps {
  onNavigate: (view: string, complaintId?: string) => void;
}

export const EWastePredictionPage: React.FC<EWastePredictionPageProps> = ({ onNavigate }) => {
  const { currentTenant, activeRole } = useApp();

  const [activeTab, setActiveTab] = useState<'forecasting' | 'inventory' | 'simulator' | 'batches'>(
    'forecasting'
  );

  // Search & Filter for Asset Inventory
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState('All');
  const [selectedRiskFilter, setSelectedRiskFilter] = useState('All');

  // Simulator State
  const [simCategory, setSimCategory] = useState<EWasteCategory>('Computers & Servers');
  const [simQuantity, setSimQuantity] = useState<number>(30);
  const [simAgeYears, setSimAgeYears] = useState<number>(4.5);
  const [simDailyHours, setSimDailyHours] = useState<number>(10);
  const [simRepairCount, setSimRepairCount] = useState<number>(4);
  const [simDept, setSimDept] = useState<string>('Information Technology');

  // Simulator Result
  const [simulationResult, setSimulationResult] = useState<EWasteSimulationResult>(() =>
    predictDeviceObsolescence({
      deviceType: 'Computers & Servers',
      quantity: 30,
      ageYears: 4.5,
      dailyUsageHours: 10,
      repairHistoryCount: 4,
      department: 'Information Technology',
    })
  );

  // Schedule Drive Modal State
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [driveDept, setDriveDept] = useState('Information Technology Block Labs');
  const [drivePartner, setDrivePartner] = useState(AUTHORIZED_RECYCLERS[0]);
  const [driveDate, setDriveDate] = useState('2026-11-20');
  const [driveSuccess, setDriveSuccess] = useState(false);

  const handleRunSimulation = (e: React.FormEvent) => {
    e.preventDefault();
    const result = predictDeviceObsolescence({
      deviceType: simCategory,
      quantity: simQuantity,
      ageYears: simAgeYears,
      dailyUsageHours: simDailyHours,
      repairHistoryCount: simRepairCount,
      department: simDept,
    });
    setSimulationResult(result);
  };

  const handleScheduleDriveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDriveSuccess(true);
    setTimeout(() => {
      setDriveSuccess(false);
      setIsDriveModalOpen(false);
    }, 1800);
  };

  // KPIs
  const totalMonitoredUnits = MOCK_EWASTE_ASSETS.reduce((sum, a) => sum + a.quantity, 0);
  const immediateEolCount = MOCK_EWASTE_ASSETS.filter((a) => a.predictedRulMonths <= 3).reduce(
    (sum, a) => sum + a.quantity,
    0
  );
  const forecast12mKg = MOCK_EWASTE_FORECAST.filter((f) => !f.isHistorical).reduce(
    (sum, f) => sum + f.predictedVolumeKg,
    0
  );
  const co2AvoidedKg = Math.round(forecast12mKg * 1.44);

  // Filtered Assets
  const filteredAssets = MOCK_EWASTE_ASSETS.filter((asset) => {
    const matchesSearch =
      asset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.labLocation.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.category.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesDept = selectedDeptFilter === 'All' || asset.department === selectedDeptFilter;
    const matchesRisk =
      selectedRiskFilter === 'All' ||
      (selectedRiskFilter === 'Immediate EOL' && asset.predictedRulMonths <= 3) ||
      (selectedRiskFilter === 'High' && asset.predictedRulMonths > 3 && asset.predictedRulMonths <= 12) ||
      (selectedRiskFilter === 'Moderate' && asset.predictedRulMonths > 12 && asset.predictedRulMonths <= 24) ||
      (selectedRiskFilter === 'Low' && asset.predictedRulMonths > 24);

    return matchesSearch && matchesDept && matchesRisk;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-black text-emerald-700 mb-1">
            <Leaf className="w-3.5 h-3.5" />
            <span>Green Campus Sustainability Initiative • {currentTenant.name}</span>
            <span className="text-slate-300">•</span>
            <span className="font-mono text-slate-500">CPCB &amp; TNPCB Aligned</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              AI E-Waste Prediction &amp; Circular Recycling Hub
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              AI Weibull Reliability Engine
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Predict lab electronics obsolescence, forecast e-waste generation spikes, prevent toxic landfill dumping, and schedule certified recycling.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setActiveTab('simulator')}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4 text-blue-600" />
            <span>Simulate Device Lifecycle</span>
          </button>

          <button
            onClick={() => setIsDriveModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Recycle className="w-4 h-4" />
            <span>Schedule E-Waste Drive</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase text-slate-500">Monitored Lab Hardware</span>
            <Laptop className="w-4 h-4 text-blue-600" />
          </div>
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono">
            {totalMonitoredUnits}
          </span>
          <span className="text-[10px] text-slate-400 mt-1 block">Active across 14 campus labs</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase text-amber-600">Immediate EOL Obsolescence</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 font-mono">
            {immediateEolCount} units
          </span>
          <span className="text-[10px] text-slate-400 mt-1 block">RUL &le; 3 months (Decommission soon)</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase text-emerald-600">Forecasted E-Waste (12 Mo)</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <span className="text-2xl sm:text-3xl font-extrabold text-emerald-700 font-mono">
            {(forecast12mKg / 1000).toFixed(2)} Tonnes
          </span>
          <span className="text-[10px] text-slate-400 mt-1 block">{forecast12mKg.toLocaleString()} kg generation volume</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase text-teal-600">Carbon Offset (ESG Impact)</span>
            <Leaf className="w-4 h-4 text-teal-600" />
          </div>
          <span className="text-2xl sm:text-3xl font-extrabold text-teal-700 font-mono">
            {(co2AvoidedKg / 1000).toFixed(2)} t CO₂e
          </span>
          <span className="text-[10px] text-slate-400 mt-1 block">Averted from landfill pollution</span>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        {[
          { id: 'forecasting', label: '12-Month AI Generation Forecast', icon: BarChart3 },
          { id: 'inventory', label: `Campus Hardware Lifecycle (${MOCK_EWASTE_ASSETS.length} Batches)`, icon: Laptop },
          { id: 'simulator', label: 'AI Obsolescence Risk Simulator', icon: Sparkles },
          { id: 'batches', label: `Recycling Drives & Certifications (${MOCK_RECYCLING_BATCHES.length})`, icon: Recycle },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                isActive
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: FORECASTING & PREDICTIVE ANALYTICS */}
      {activeTab === 'forecasting' && (
        <div className="space-y-6 animate-in fade-in">
          {/* Methodological Context Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 border border-emerald-200 flex items-start gap-3.5">
            <div className="p-2 rounded-xl bg-emerald-600 text-white shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-950">
                Predictive Time-Series Forecasting Model
              </h4>
              <p className="text-xs text-emerald-900 mt-0.5 leading-relaxed">
                CampusFix uses an ensemble statistical forecasting pipeline combining <strong>Weibull Electronics Wear-Out curves</strong> with <strong>Campus Academic Replacement Cycles</strong>. Notice the forecasted volume spikes in <strong>December 2026 (920 kg)</strong> and <strong>May 2026 (890 kg)</strong> aligning with end-of-semester lab hardware decommissioning.
              </p>
            </div>
          </div>

          {/* Time Series Chart / Table */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200/90 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-emerald-600" />
                  Monthly Campus E-Waste Generation Trajectory (kg)
                </h3>
                <p className="text-xs text-slate-500">Historical intake records vs. AI predictive demand model</p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5 font-bold text-slate-700">
                  <span className="w-3 h-3 rounded-full bg-blue-500 inline-block" />
                  Historical Actual
                </span>
                <span className="flex items-center gap-1.5 font-bold text-emerald-700">
                  <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" />
                  AI Forecast
                </span>
              </div>
            </div>

            {/* Visual Bar Graph */}
            <div className="pt-4 pb-2">
              <div className="h-64 flex items-end gap-2 sm:gap-3 overflow-x-auto pb-4">
                {MOCK_EWASTE_FORECAST.map((point) => {
                  const maxVal = 1100;
                  const value = point.isHistorical ? point.actualVolumeKg || 0 : point.predictedVolumeKg;
                  const heightPercent = Math.round((value / maxVal) * 100);

                  return (
                    <div
                      key={point.period}
                      className="flex-1 min-w-[50px] flex flex-col items-center justify-end h-full group cursor-pointer"
                    >
                      {/* Tooltip on hover */}
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] bg-slate-900 text-white p-1.5 rounded-lg mb-1.5 text-center pointer-events-none whitespace-nowrap shadow-lg z-10">
                        <strong className="block">{point.period}</strong>
                        <span>{value} kg</span>
                        <span className="block text-slate-400 text-[9px]">{point.topDepartment}</span>
                      </div>

                      {/* Bar */}
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full rounded-t-xl transition-all duration-300 relative group-hover:scale-y-105 ${
                          point.isHistorical
                            ? 'bg-gradient-to-t from-blue-700 to-blue-500 hover:from-blue-600 hover:to-blue-400'
                            : 'bg-gradient-to-t from-emerald-600 to-teal-400 hover:from-emerald-500 hover:to-teal-300 border-2 border-emerald-300 border-dashed'
                        }`}
                      >
                        {!point.isHistorical && (
                          <span className="absolute -top-4 inset-x-0 text-center text-[9px] font-mono font-bold text-emerald-700">
                            AI
                          </span>
                        )}
                      </div>

                      {/* Month Label */}
                      <span className="text-[10px] font-bold text-slate-600 mt-2 truncate w-full text-center">
                        {point.period.split(' ')[0]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Detailed Table */}
            <div className="overflow-x-auto pt-2 border-t border-slate-100">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider font-semibold">
                    <th className="py-2.5 px-3">Timeline</th>
                    <th className="py-2.5 px-3">Mode</th>
                    <th className="py-2.5 px-3 text-right">Volume (kg)</th>
                    <th className="py-2.5 px-3 text-right">Confidence Window</th>
                    <th className="py-2.5 px-3">Primary Contributing Dept</th>
                    <th className="py-2.5 px-3">Dominant Category</th>
                    <th className="py-2.5 px-3 text-right">CO₂ Averted (kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {MOCK_EWASTE_FORECAST.map((item) => (
                    <tr
                      key={item.period}
                      className={item.period.includes('Current') ? 'bg-emerald-50/50 font-medium' : ''}
                    >
                      <td className="py-2 px-3 font-bold text-slate-900">{item.period}</td>
                      <td className="py-2 px-3">
                        {item.isHistorical ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                            Historical Actual
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            AI Forecast
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                        {item.isHistorical ? item.actualVolumeKg : item.predictedVolumeKg} kg
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-500">
                        {item.lowerBoundKg} - {item.upperBoundKg} kg
                      </td>
                      <td className="py-2 px-3 text-slate-800 font-medium">{item.topDepartment}</td>
                      <td className="py-2 px-3 text-slate-600">{item.primaryCategory}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-teal-700">
                        {item.co2SavingsKg} kg
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Department Breakdown Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-xs space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-blue-600" />
                Department E-Waste Share
              </h4>
              <div className="space-y-2">
                {[
                  { dept: 'Information Technology (IT)', pct: 100, color: 'bg-indigo-600' },
                ].map((item) => (
                  <div key={item.dept} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-slate-700">
                      <span>{item.dept}</span>
                      <span className="font-mono">{item.pct}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full ${item.color} rounded-full`} style={{ width: `${item.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-xs space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-emerald-600" />
                Material Recovery Potential
              </h4>
              <p className="text-xs text-slate-500">Target yield from next 12-month recycling cycles:</p>
              <div className="space-y-2 pt-1 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-amber-800 font-bold">Gold (Au):</span>
                  <span className="font-mono font-bold text-slate-900">148.5 grams (~₹10.4L)</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-orange-800 font-bold">Copper (Cu):</span>
                  <span className="font-mono font-bold text-slate-900">840 kg</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-700 font-bold">Aluminum (Al):</span>
                  <span className="font-mono font-bold text-slate-900">1,210 kg</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-indigo-800 font-bold">High-Grade Plastics:</span>
                  <span className="font-mono font-bold text-slate-900">1,890 kg</span>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-xs space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-teal-600" />
                Hazardous Toxic Neutralization
              </h4>
              <p className="text-xs text-slate-500">Toxic compounds diverted from campus groundwater:</p>
              <div className="space-y-2 pt-1 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-red-700 font-semibold">Lead (Pb) neutralized:</span>
                  <span className="font-mono font-bold text-red-700">920 kg (UPS banks)</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-purple-700 font-semibold">Mercury (Hg) lamps:</span>
                  <span className="font-mono font-bold text-purple-700">142 units</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-amber-700 font-semibold">BFR Flame Retardants:</span>
                  <span className="font-mono font-bold text-amber-700">310 kg</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CAMPUS HARDWARE LIFECYCLE & OBSOLESCENCE REGISTRY */}
      {activeTab === 'inventory' && (
        <div className="space-y-6 animate-in fade-in">
          {/* Controls Bar */}
          <div className="p-4 rounded-3xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search lab batch, hardware name, or room..."
                  className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <select
                value={selectedDeptFilter}
                onChange={(e) => setSelectedDeptFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white outline-none focus:border-blue-500"
              >
                <option value="All">All Departments</option>
                <option value="Information Technology">Information Technology</option>
              </select>

              <select
                value={selectedRiskFilter}
                onChange={(e) => setSelectedRiskFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white outline-none focus:border-blue-500"
              >
                <option value="All">All Risk Levels</option>
                <option value="Immediate EOL">Immediate EOL (&le;3m)</option>
                <option value="High">High Risk (4-12m)</option>
                <option value="Moderate">Moderate (13-24m)</option>
                <option value="Low">Low Risk (&gt;24m)</option>
              </select>
            </div>

            <div className="text-xs text-slate-400 font-mono">
              Showing {filteredAssets.length} of {MOCK_EWASTE_ASSETS.length} batches
            </div>
          </div>

          {/* Asset Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredAssets.map((asset) => {
              const isEol = asset.predictedRulMonths <= 3;
              const isHigh = asset.predictedRulMonths > 3 && asset.predictedRulMonths <= 12;

              return (
                <div
                  key={asset.id}
                  className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4 hover:border-blue-300 hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    {/* Top Tag Bar */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-lg">
                          {asset.id}
                        </span>
                        <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-100">
                          {asset.category}
                        </span>
                      </div>

                      {/* Obsolescence Badge */}
                      {isEol ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-red-100 text-red-800 border border-red-200 flex items-center gap-1 animate-pulse">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Immediate EOL ({asset.predictedRulMonths}m RUL)</span>
                        </span>
                      ) : isHigh ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          High Risk ({asset.predictedRulMonths}m RUL)
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Operational ({asset.predictedRulMonths}m RUL)
                        </span>
                      )}
                    </div>

                    {/* Hardware Name & Lab Location */}
                    <div>
                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        {asset.name}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        <span>{asset.department}</span>
                        <span>•</span>
                        <span className="font-semibold text-slate-700">{asset.labLocation}</span>
                      </div>
                    </div>

                    {/* Health Score Meter */}
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-600">Weibull Hardware Health Score</span>
                        <span className="font-mono font-extrabold text-slate-900">
                          {asset.currentHealthScore}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            asset.currentHealthScore > 65
                              ? 'bg-emerald-500'
                              : asset.currentHealthScore > 35
                              ? 'bg-amber-500'
                              : 'bg-red-500'
                          }`}
                          style={{ width: `${asset.currentHealthScore}%` }}
                        />
                      </div>
                    </div>

                    {/* Key Attributes Grid */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Batch Units</span>
                        <span className="font-mono font-extrabold text-slate-900 text-sm">
                          {asset.quantity} units ({asset.quantity * asset.weightKgPerUnit} kg)
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Daily Duty Cycle</span>
                        <span className="font-mono font-extrabold text-slate-900 text-sm">
                          {asset.dailyUsageHours} hrs/day ({asset.repairCount} repairs)
                        </span>
                      </div>
                    </div>

                    {/* AI Recommendation */}
                    <div className="p-3 rounded-xl bg-blue-50/80 border border-blue-200 text-xs">
                      <div className="flex items-center gap-1.5 font-bold uppercase text-[11px] text-blue-800 mb-0.5">
                        <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                        <span>Recommended Action</span>
                      </div>
                      <p className="text-blue-950 font-medium">
                        <strong>{asset.recommendedAction}:</strong> Predicted EOL date is{' '}
                        <span className="font-mono font-bold">{asset.predictedEolDate}</span>. Hazardous materials include{' '}
                        {asset.hazardousMaterials.join(', ')}.
                      </p>
                    </div>
                  </div>

                  {/* Card Bottom Actions */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400 font-mono">
                      Acquired: {asset.purchaseDate}
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setDriveDept(asset.department);
                        setIsDriveModalOpen(true);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Recycle className="w-3.5 h-3.5" />
                      <span>Tag for Recycling Drive</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: INTERACTIVE AI OBSOLESCENCE SIMULATOR / CALCULATOR */}
      {activeTab === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in">
          {/* Form Column */}
          <div className="lg:col-span-5 p-6 rounded-3xl bg-white border border-slate-200/90 shadow-xs space-y-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-xl bg-blue-50 text-blue-600">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Hardware Lifecycle Simulator
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Enter lab electronic specs to predict Remaining Useful Life (RUL) and circular economy yield.
              </p>
            </div>

            <form onSubmit={handleRunSimulation} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Device Category
                </label>
                <select
                  value={simCategory}
                  onChange={(e) => setSimCategory(e.target.value as EWasteCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="Computers & Servers">Computers &amp; Servers (Desktops / Racks)</option>
                  <option value="Displays & Monitors">Displays &amp; Monitors (LCD / LED / CRT)</option>
                  <option value="Networking Hardware">Networking Hardware (Switches / Routers)</option>
                  <option value="Batteries & UPS">Batteries &amp; UPS Power Banks</option>
                  <option value="Lab Instruments">Lab Instruments (Oscilloscopes / Meters)</option>
                  <option value="Printers & Peripherals">Printers &amp; Peripherals</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Academic Department / Lab
                </label>
                <select
                  value={simDept}
                  onChange={(e) => setSimDept(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="Information Technology">Information Technology</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Batch Quantity (Units)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={simQuantity}
                    onChange={(e) => setSimQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Current Age (Years)
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    min={0.5}
                    max={15}
                    value={simAgeYears}
                    onChange={(e) => setSimAgeYears(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Daily Duty (Hours/Day)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={simDailyHours}
                    onChange={(e) => setSimDailyHours(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Past Repairs (Ticket Count)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={simRepairCount}
                    onChange={(e) => setSimRepairCount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all cursor-pointer flex items-center justify-center gap-2 mt-4"
              >
                <Sparkles className="w-4 h-4" />
                <span>Calculate Obsolescence &amp; Yield</span>
              </button>
            </form>
          </div>

          {/* Results Column */}
          <div className="lg:col-span-7 p-6 rounded-3xl bg-white border border-slate-200/90 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  AI Prediction &amp; Sustainability Assessment
                </h3>
                <p className="text-xs text-slate-500">Based on Weibull microelectronic reliability physics</p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 font-mono">
                {simulationResult.confidenceScore}% Model Confidence
              </span>
            </div>

            {/* Top Risk Outcome Box */}
            <div
              className={`p-4 rounded-2xl border ${
                simulationResult.obsolescenceRisk === 'Immediate EOL'
                  ? 'bg-red-50 border-red-200 text-red-950'
                  : simulationResult.obsolescenceRisk === 'High'
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : simulationResult.obsolescenceRisk === 'Moderate'
                  ? 'bg-blue-50 border-blue-200 text-blue-950'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-950'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider block">
                    Obsolescence Risk Assessment
                  </span>
                  <h4 className="text-xl font-extrabold mt-0.5">
                    {simulationResult.obsolescenceRisk} Risk Level
                  </h4>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">
                    Remaining Useful Life
                  </span>
                  <span className="text-2xl font-extrabold font-mono">
                    {simulationResult.predictedRulMonths} Months
                  </span>
                </div>
              </div>
              <p className="text-xs mt-2 font-medium">
                Action Recommendation: <strong>{simulationResult.suggestedAction}</strong>. Weibull Reliability is currently evaluated at{' '}
                <strong>{simulationResult.weibullReliabilityScore}%</strong>.
              </p>
            </div>

            {/* Metrics Breakdown Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Predicted E-Waste Mass
                </span>
                <span className="text-lg font-extrabold text-slate-900 font-mono mt-0.5 block">
                  {simulationResult.totalPredictedEwasteKg} kg
                </span>
                <span className="text-[10px] text-slate-400">Total batch weight</span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-emerald-600 block">
                  Carbon Offset Saved
                </span>
                <span className="text-lg font-extrabold text-emerald-700 font-mono mt-0.5 block">
                  {simulationResult.carbonFootprintAvoidedKg} kg CO₂e
                </span>
                <span className="text-[10px] text-slate-400">vs virgin raw materials</span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-blue-600 block">
                  Salvage Market Value
                </span>
                <span className="text-lg font-extrabold text-blue-700 font-mono mt-0.5 block">
                  ₹{simulationResult.estimatedRecoverableValueINR.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400">Recoverable precious materials</span>
              </div>
            </div>

            {/* Toxic Hazards Contained */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <h5 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Hazardous Substances in this Hardware Batch ({simulationResult.hazardousMaterialsCount})
              </h5>
              <div className="flex flex-wrap gap-1.5">
                {simulationResult.hazardousMaterials.map((mat) => (
                  <span
                    key={mat}
                    className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 shadow-2xs"
                  >
                    ⚠️ {mat}
                  </span>
                ))}
              </div>
            </div>

            {/* Assigned TNPCB Certified Recycler */}
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs flex items-center justify-between">
              <div>
                <span className="text-[10px] font-extrabold uppercase text-emerald-800 block">
                  Recommended Certified Recycler
                </span>
                <span className="font-bold text-emerald-950 block mt-0.5">
                  {simulationResult.recommendedRecycler}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsDriveModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                Assign Partner
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CERTIFIED RECYCLING DRIVES & CERTIFICATES */}
      {activeTab === 'batches' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="flex items-center justify-between pb-2">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Authorized Recycling Drives &amp; CPCB Compliance
              </h3>
              <p className="text-xs text-slate-500">Official manifest records for college governance and environmental audits</p>
            </div>
            <button
              onClick={() => setIsDriveModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5"
            >
              <Recycle className="w-3.5 h-3.5" />
              <span>Create New Batch</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {MOCK_RECYCLING_BATCHES.map((batch) => (
              <div
                key={batch.id}
                className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-5 space-y-3.5 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                      {batch.batchNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                        batch.status === 'Processed & Certified'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {batch.status}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-900 leading-snug">{batch.department}</h4>

                  <div className="text-xs space-y-1 text-slate-600">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Total Volume:</span>
                      <strong className="font-mono text-slate-900">{batch.totalWeightKg} kg ({batch.itemCount} items)</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Authorized Recycler:</span>
                      <span className="font-semibold text-slate-800 truncate max-w-[160px]">{batch.certifiedRecycler}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">CO₂ Offset:</span>
                      <span className="font-mono font-bold text-emerald-700">{batch.co2OffsetKg} kg CO₂e</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Toxic Lead/Acid Neutralized:</span>
                      <span className="font-mono font-bold text-red-600">{batch.hazardousNeutralizedKg} kg</span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-[11px] text-slate-700 font-medium">
                    {batch.materialsRecoveredSummary}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-mono">Date: {batch.scheduledDate}</span>
                  <button
                    onClick={() => alert(`Certificate Manifest ${batch.batchNumber} successfully exported for MAMCET Environmental Cell audit.`)}
                    className="font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Certificate</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SCHEDULE DRIVE MODAL */}
      {isDriveModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
                  <Recycle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Schedule E-Waste Pickup</h3>
                  <p className="text-xs text-slate-500">MAMCET Certified Green Recycling</p>
                </div>
              </div>
              <button
                onClick={() => setIsDriveModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {driveSuccess ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto animate-bounce" />
                <h4 className="text-base font-bold text-slate-900">E-Waste Drive Scheduled!</h4>
                <p className="text-xs text-slate-500">
                  Manifest generated and sent to {drivePartner}. Collection crew dispatched for {driveDate}.
                </p>
              </div>
            ) : (
              <form onSubmit={handleScheduleDriveSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Department / Lab Batch Source
                  </label>
                  <input
                    type="text"
                    value={driveDept}
                    onChange={(e) => setDriveDept(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Certified E-Waste Recycler (TNPCB / CPCB)
                  </label>
                  <select
                    value={drivePartner}
                    onChange={(e) => setDrivePartner(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-emerald-500"
                  >
                    {AUTHORIZED_RECYCLERS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Scheduled Collection Date
                  </label>
                  <input
                    type="date"
                    value={driveDate}
                    onChange={(e) => setDriveDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-950 font-medium">
                  🌿 <strong>Circular Economy Guarantee:</strong> All processed hardware will receive CPCB Form-6 manifests detailing material recovery rates and toxic disposal certificates.
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsDriveModalOpen(false)}
                    className="px-3 py-2 text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>Confirm &amp; Dispatch</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
