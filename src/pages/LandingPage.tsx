import React from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Layers,
  Zap,
  TrendingUp,
  Users,
  Globe,
  Camera,
  QrCode,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { getDefaultDashboardForRole } from '../lib/permissions';

interface LandingPageProps {
  onNavigate: (view: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const { switchTenant, switchRole } = useApp();
  const { isSupabaseMode, isAuthenticated, canonicalRole } = useAuth();

  const handleOpenMamDemo = () => {
    if (isSupabaseMode) {
      if (isAuthenticated) {
        onNavigate(getDefaultDashboardForRole(canonicalRole));
      } else {
        onNavigate('login');
      }
      return;
    }
    switchTenant('mam-cet-demo');
    switchRole('student');
    onNavigate('dashboard');
  };

  const features = [
    {
      icon: Cpu,
      title: 'AI-Powered Complaint Analysis',
      desc: 'Deep multi-modal inspection classifies category, severity (1-10), priority, and confidence in under 800ms.',
      tag: 'Neural Engine',
    },
    {
      icon: Zap,
      title: 'Real-Time Campus Issue Tracking',
      desc: 'Zero-refresh multi-tab WebSocket & Broadcast synchronization across student, staff, and admin portals.',
      tag: 'Real-time Sync',
    },
    {
      icon: Layers,
      title: 'Smart Responsibility Routing',
      desc: 'Intelligent dispatch automatically routes tickets according to configured IT department responsibility mappings.',
      tag: 'Auto-Dispatch',
    },
    {
      icon: QrCode,
      title: 'Location-Aware & QR Reporting',
      desc: 'Scan classroom door QR codes or browse campus structure (Building → Floor → Room) with zero reporting friction.',
      tag: 'Physical QR',
    },
    {
      icon: Users,
      title: 'Duplicate Issue Detection',
      desc: 'Detects simultaneous reports in the same classroom/hall and merges affected students into a unified ticket.',
      tag: 'Anti-Spam',
    },
    {
      icon: Clock,
      title: 'Dynamic SLA Escalation',
      desc: 'Configurable countdown timers (Critical 2h, High 8h) with automated alerts to coordinators and deans.',
      tag: 'SLA Engine',
    },
    {
      icon: Camera,
      title: 'Evidence-Based Resolution',
      desc: 'Staff capture Before and After repair photos using the actual device camera for student verification.',
      tag: 'Visual Proof',
    },
    {
      icon: TrendingUp,
      title: 'Campus Analytics & Hotspots',
      desc: 'Identifies chronic failure clusters, high-risk buildings, and technician turnaround telemetry.',
      tag: 'Analytics',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col selection:bg-blue-100 selection:text-blue-900">
      {/* =======================================================
          HERO SECTION: "One platform. Every campus."
          ======================================================= */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28 border-b border-slate-200/80 bg-gradient-to-b from-white via-white to-slate-50/50">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#f1f5f9_1px,transparent_1px),linear-gradient(to_bottom,#f1f5f9_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Content */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-7 space-y-6"
            >
              {/* Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200/80 text-blue-700 text-xs font-extrabold shadow-2xs">
                <Globe className="w-3.5 h-3.5 text-blue-600" />
                <span>MAMCET • Information Technology Department</span>
              </div>

              {/* Main Heading */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-[1.1]">
                CampusFix AI{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 block">
                  MAMCET IT
                </span>
              </h1>

              {/* Subheading */}
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                Real-time campus issue resolution platform for <strong>M.A.M. College of Engineering and Technology (MAMCET)</strong>. Built with intelligent responsibility-aware routing across the Information Technology (IT) Department.
              </p>

              {/* Primary & Secondary CTAs */}
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <button
                  onClick={() => onNavigate('login')}
                  className="px-7 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 transition-all flex items-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-95"
                >
                  <span>Sign In &amp; Launch Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  onClick={handleOpenMamDemo}
                  className="px-6 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-bold text-sm border-2 border-slate-300 hover:border-blue-600 shadow-2xs transition-all flex items-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-95"
                >
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  <span>Student Issue Portal</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-blue-100 text-blue-700">
                    Active
                  </span>
                </button>
              </div>

              {/* Trust Indicators */}
              <div className="pt-4 flex flex-wrap items-center gap-6 text-xs text-slate-500 font-medium">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Responsibility-Aware Routing
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Real-Time SLA Escalation
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> 5 Dedicated IT Staff Roles
                </span>
              </div>
            </motion.div>

            {/* Right Live Showcase Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="lg:col-span-5"
            >
              <div className="bg-white rounded-3xl border-2 border-slate-200/90 shadow-2xl p-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />

                {/* Header */}
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                      Active Department
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-100 text-blue-900 border border-blue-200">
                    IT Department
                  </span>
                </div>

                {/* College Info */}
                <div className="my-4">
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white font-black text-base flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
                      MAM
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900 leading-tight">
                        M.A.M. College of Engineering and Technology
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Siruganur, Tiruchirappalli, Tamil Nadu •{' '}
                        <span className="font-mono text-slate-700">mamcet.org.in</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Responsibility Routing Highlights */}
                <div className="space-y-2.5 bg-slate-50 rounded-2xl p-4 border border-slate-100 text-xs">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    <span>Intelligent IT Routing Engine</span>
                    <span className="text-blue-600 font-mono">5 Staff Mappings</span>
                  </div>

                  <div className="flex items-center gap-3 text-slate-700">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span className="font-medium">Network / Wi-Fi / LAN Issues → <strong>Analraj Sir</strong></span>
                  </div>

                  <div className="flex items-center gap-3 text-slate-700">
                    <span className="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span className="font-medium">2nd Year Student Coordination → <strong>Lillypet Mam</strong></span>
                  </div>

                  <div className="flex items-center gap-3 text-slate-700">
                    <span className="w-6 h-6 rounded-lg bg-purple-100 text-purple-700 text-xs font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <span className="font-medium">3rd Year Student Coordination → <strong>Revathy Mam</strong></span>
                  </div>

                  <div className="flex items-center gap-3 text-slate-700">
                    <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 text-xs font-bold flex items-center justify-center shrink-0">
                      4
                    </span>
                    <span className="font-medium">Final Year &amp; Placement Issues → <strong>Priyanka Mam</strong></span>
                  </div>

                  <div className="flex items-center gap-3 text-slate-700">
                    <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-700 text-xs font-bold flex items-center justify-center shrink-0">
                      5
                    </span>
                    <span className="font-medium">Department Oversight &amp; Escalations → <strong>Mathumitha Mam (HOD)</strong></span>
                  </div>
                </div>

                {/* Action Button */}
                <button
                  onClick={handleOpenMamDemo}
                  className="mt-4 w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer hover:scale-[1.01]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                  <span>Enter IT Department Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* =======================================================
          SECTION: IT DEPARTMENT STAFF & RESPONSIBILITY STRUCTURE
          ======================================================= */}
      <section className="py-16 bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
              Department Structure
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mt-3">
              MAMCET IT Department Staff &amp; Responsibility Structure
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              Every complaint is routed with explicit responsibility matching — separating the reporter department from the responsible staff person.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Analraj Sir */}
            <div className="p-6 rounded-3xl border-2 border-blue-200 bg-blue-50/20 shadow-xs hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-3">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-black bg-blue-100 text-blue-800 uppercase tracking-wide">
                  Staff
                </span>
                <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Active Staff
                </span>
              </div>
              <h3 className="text-base font-extrabold text-slate-900">Analraj Sir</h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5">Designation: Not configured</p>
              <div className="mt-3">
                <span className="text-[11px] font-bold text-slate-700 block">Responsibility:</span>
                <p className="text-xs text-blue-700 font-semibold mt-0.5">Network issues in the IT Department</p>
              </div>
            </div>

            {/* Mathumitha Mam */}
            <div className="p-6 rounded-3xl border-2 border-indigo-200 bg-indigo-50/20 shadow-xs hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-3">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-black bg-indigo-100 text-indigo-800 uppercase tracking-wide">
                  Department HOD
                </span>
                <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Active Staff
                </span>
              </div>
              <h3 className="text-base font-extrabold text-slate-900">Mathumitha Mam</h3>
              <p className="text-xs text-indigo-600 font-bold mt-0.5">IT Department HOD</p>
              <div className="mt-3">
                <span className="text-[11px] font-bold text-slate-700 block">Designation &amp; Responsibility:</span>
                <p className="text-xs text-indigo-800 font-semibold mt-0.5">IT Department HOD</p>
              </div>
            </div>

            {/* Lillypet Mam */}
            <div className="p-6 rounded-3xl border-2 border-slate-200 bg-white shadow-xs hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-3">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-black bg-purple-100 text-purple-800 uppercase tracking-wide">
                  Staff
                </span>
                <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Active Staff
                </span>
              </div>
              <h3 className="text-base font-extrabold text-slate-900">Lillypet Mam</h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5">Designation: Not configured</p>
              <div className="mt-3">
                <span className="text-[11px] font-bold text-slate-700 block">Responsibility:</span>
                <p className="text-xs text-purple-700 font-semibold mt-0.5">2nd Year Class Coordinator</p>
              </div>
            </div>

            {/* Revathy Mam */}
            <div className="p-6 rounded-3xl border-2 border-slate-200 bg-white shadow-xs hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-3">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-800 uppercase tracking-wide">
                  Staff
                </span>
                <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Active Staff
                </span>
              </div>
              <h3 className="text-base font-extrabold text-slate-900">Revathy Mam</h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5">Designation: Not configured</p>
              <div className="mt-3">
                <span className="text-[11px] font-bold text-slate-700 block">Responsibility:</span>
                <p className="text-xs text-amber-700 font-semibold mt-0.5">3rd Year Class Coordinator</p>
              </div>
            </div>

            {/* Priyanka Mam */}
            <div className="p-6 rounded-3xl border-2 border-slate-200 bg-white shadow-xs hover:shadow-md transition-all md:col-span-2 lg:col-span-2">
              <div className="flex items-center justify-between mb-3">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-black bg-emerald-100 text-emerald-800 uppercase tracking-wide">
                  Staff
                </span>
                <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Active Staff
                </span>
              </div>
              <h3 className="text-base font-extrabold text-slate-900">Priyanka Mam</h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5">Designation: Not configured</p>
              <div className="mt-3 space-y-1">
                <span className="text-[11px] font-bold text-slate-700 block">Responsibilities:</span>
                <ul className="text-xs text-emerald-700 font-semibold space-y-0.5 list-disc list-inside">
                  <li>Final Year Class Coordinator</li>
                  <li>Placement coordination</li>
                  <li>Coordination of participation in activities/events outside the college</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =======================================================
          FEATURES GRID (Prompt Section 5)
          ======================================================= */}
      <section className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
              Core Platform Capabilities
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mt-3">
              Engineered for Real Campus Realities
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              From hardware failure to plumbing leaks, CampusFix AI manages the entire incident lifecycle end-to-end.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((f, i) => {
              const Icon = f.icon;
              return (
                <div
                  key={i}
                  className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-slate-100 text-slate-600">
                        {f.tag}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mb-1.5">{f.title}</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">{f.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

    </div>
  );
};
