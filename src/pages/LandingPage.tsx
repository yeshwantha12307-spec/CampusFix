import React from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Building2,
  Cpu,
  Layers,
  Zap,
  TrendingUp,
  Users,
  Search,
  CheckCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface LandingPageProps {
  onNavigate: (view: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const { switchRole } = useApp();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col selection:bg-blue-100 selection:text-blue-900">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28 border-b border-slate-200/80 bg-gradient-to-b from-white via-white to-slate-50/50">
        {/* Subtle mesh background grid */}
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
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-200/80 text-blue-700 text-xs font-bold shadow-2xs">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>CampusFix AI • Tagline: &ldquo;Report. Route. Resolve.&rdquo;</span>
              </div>

              {/* Main Heading */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.12]">
                Report. Route. Resolve.{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 block">
                  Campus Problem Management Platform
                </span>
              </h1>

              {/* Subheading */}
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                CampusFix AI allows students and staff to report real campus problems and enables the college administration to automatically classify, prioritize, assign, track and resolve those problems with verified before/after evidence and real-time status updates.
              </p>

              {/* Primary & Secondary CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={() => {
                    switchRole('student');
                    onNavigate('report');
                  }}
                  className="px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-500/25 hover:shadow-lg hover:shadow-blue-500/30 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Report a Problem</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </button>

                <button
                  onClick={() => onNavigate('login')}
                  className="px-6 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm border border-slate-300 shadow-2xs hover:border-slate-400 transition-all cursor-pointer"
                >
                  Explore 6 Roles (Demo Login)
                </button>
              </div>

              {/* Trust Indicators */}
              <div className="pt-4 flex flex-wrap items-center gap-6 text-xs text-slate-500 font-medium">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Instant AI Classification
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Multi-Department Dispatch
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Full Audit Trail
                </span>
              </div>
            </motion.div>

            {/* Right Visual Campus Illustration & Live AI Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="lg:col-span-5 relative"
            >
              {/* Outer decorative glow */}
              <div className="absolute -inset-2 bg-gradient-to-r from-blue-500/10 to-indigo-500/10 rounded-3xl blur-2xl -z-10" />

              <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl p-6 relative">
                {/* Header of mock card */}
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                      <Cpu className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">CampusFix Neural Router</h4>
                      <p className="text-[10px] text-slate-400 font-mono">Live Simulation Feed</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Engine Active
                  </span>
                </div>

                {/* Simulated Complaint Input */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 mb-3.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                    Incoming Student Complaint
                  </span>
                  <p className="text-xs text-slate-800 font-medium italic">
                    &ldquo;Wi-Fi is not working in IT Block 2nd floor. Students are unable to access online learning materials.&rdquo;
                  </p>
                  <div className="mt-2 flex items-center gap-2 text-[10px] text-slate-500">
                    <Building2 className="w-3 h-3 text-slate-400" />
                    <span>IT Block • Floor 2 • Room 204</span>
                  </div>
                </div>

                {/* AI Instant Inference Breakdown */}
                <div className="space-y-2">
                  <div className="p-2.5 rounded-lg bg-blue-50/70 border border-blue-100 flex items-center justify-between text-xs">
                    <span className="text-blue-900 font-medium">Predicted Category:</span>
                    <span className="font-bold text-blue-700 font-mono px-2 py-0.5 bg-white rounded border border-blue-200">
                      Network (96% Conf.)
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-100 flex items-center justify-between text-xs">
                    <span className="text-amber-900 font-medium">Calculated Priority:</span>
                    <span className="font-bold text-amber-800 font-mono px-2 py-0.5 bg-white rounded border border-amber-200">
                      High • Severity 7/10
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-100 flex items-center justify-between text-xs">
                    <span className="text-emerald-950 font-medium">Smart Routed To:</span>
                    <span className="font-bold text-emerald-800 font-mono px-2 py-0.5 bg-white rounded border border-emerald-200">
                      IT Support Department
                    </span>
                  </div>
                </div>

                {/* Generated Ticket preview */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">Automated Work Order:</span>
                  <span className="font-mono font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100">
                    CF-1049
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 4 Feature Highlights Grid */}
      <section className="py-12 bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-blue-300 hover:shadow-xs transition-all">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center mb-4 shadow-xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1.5">
                AI-Powered Classification
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Natural language processing immediately categorizes issues across electrical, network, plumbing, safety, and infrastructure.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-blue-300 hover:shadow-xs transition-all">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center mb-4 shadow-xs">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1.5">
                Smart Priority Detection
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Algorithms assess safety risks, property damage threats, and academic disruption to flag critical tickets in seconds.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-blue-300 hover:shadow-xs transition-all">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center mb-4 shadow-xs">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1.5">
                Department Routing
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                No manual triaging. Issues are automatically routed to duty engineers in IT, Maintenance, Civil Works, or Security.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-blue-300 hover:shadow-xs transition-all">
              <div className="w-10 h-10 rounded-xl bg-cyan-600 text-white flex items-center justify-center mb-4 shadow-xs">
                <Clock className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1.5">
                Real-Time Tracking
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Students and administrators track every milestone from submission and staff on-site check to verified resolution.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 bg-slate-50 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 block mb-2">
              Operational Workflow
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              How CampusFix AI Works
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              From student smartphone report to completed maintenance fix in four structured stages.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 relative">
            {/* Step 1 */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs relative">
              <span className="text-4xl font-extrabold text-blue-100 font-mono block mb-2">
                01
              </span>
              <h4 className="text-base font-bold text-slate-900 mb-1.5">Report Issue</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Student inputs problem title, description, and campus location with optional photo upload.
              </p>
            </div>

            {/* Step 2 */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs relative">
              <span className="text-4xl font-extrabold text-blue-100 font-mono block mb-2">
                02
              </span>
              <h4 className="text-base font-bold text-slate-900 mb-1.5">AI Analysis</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Deterministic NLP engine extracts severity, category, priority, and generates an actionable summary.
              </p>
            </div>

            {/* Step 3 */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs relative">
              <span className="text-4xl font-extrabold text-blue-100 font-mono block mb-2">
                03
              </span>
              <h4 className="text-base font-bold text-slate-900 mb-1.5">Smart Assignment</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Complaint is auto-assigned to the appropriate department duty desk with SLA tracking and notifications.
              </p>
            </div>

            {/* Step 4 */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs relative">
              <span className="text-4xl font-extrabold text-blue-100 font-mono block mb-2">
                04
              </span>
              <h4 className="text-base font-bold text-slate-900 mb-1.5">Verified Resolution</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Staff completes maintenance work, logs internal notes, and student receives confirmation.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Realistic Campus Statistics Section */}
      <section className="py-16 bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 text-center divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
            <div className="p-4">
              <span className="text-3xl sm:text-4xl font-extrabold text-blue-600 font-mono block">
                1,248
              </span>
              <span className="text-xs font-semibold text-slate-600 mt-1 block uppercase tracking-wider">
                Problems Reported
              </span>
            </div>

            <div className="p-4">
              <span className="text-3xl sm:text-4xl font-extrabold text-emerald-600 font-mono block">
                1,086
              </span>
              <span className="text-xs font-semibold text-slate-600 mt-1 block uppercase tracking-wider">
                Problems Resolved
              </span>
            </div>

            <div className="p-4">
              <span className="text-3xl sm:text-4xl font-extrabold text-indigo-600 font-mono block">
                87%
              </span>
              <span className="text-xs font-semibold text-slate-600 mt-1 block uppercase tracking-wider">
                Resolution Rate
              </span>
            </div>

            <div className="p-4">
              <span className="text-3xl sm:text-4xl font-extrabold text-slate-800 font-mono block">
                14
              </span>
              <span className="text-xs font-semibold text-slate-600 mt-1 block uppercase tracking-wider">
                Campus Departments
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Features Deep Dive */}
      <section id="features" className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 block mb-2">
              Enterprise Features
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              Built for Modern Higher Education
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Empowering students, field staff technicians, and campus estate directors with real-time operational clarity.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs">
              <div className="p-3 w-12 h-12 rounded-xl bg-blue-50 text-blue-600 mb-4 flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-900 mb-2">Student Centricity</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Simple one-step reporting with mobile-responsive design, live progress timelines, and notification updates when work commences.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs">
              <div className="p-3 w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 mb-4 flex items-center justify-center">
                <Zap className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-900 mb-2">Field Staff Workflow</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Dedicated department work queue with one-click status transitions (Accept, In Progress, Resolved) and internal engineering notes.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs">
              <div className="p-3 w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 mb-4 flex items-center justify-center">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-900 mb-2">Administrative Oversight</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Interactive charts, critical hazard alert banners, department SLA benchmarks, and full ticket search and filter controls.
              </p>
            </div>
          </div>

          {/* Demo Callout Banner */}
          <div className="mt-16 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 rounded-3xl p-8 sm:p-12 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="space-y-2 text-center md:text-left">
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Ready to Experience CampusFix AI?
              </h3>
              <p className="text-blue-100 text-sm max-w-xl">
                Explore the complete student reporting workflow, staff resolution loop, and executive admin dashboard in interactive demo mode.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => {
                  switchRole('student');
                  onNavigate('report');
                }}
                className="px-6 py-3.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 font-bold text-sm shadow-md transition-all cursor-pointer"
              >
                Launch Demo Report
              </button>
              <button
                onClick={() => onNavigate('login')}
                className="px-6 py-3.5 rounded-xl bg-blue-800/80 hover:bg-blue-800 text-white font-semibold text-sm border border-blue-500/40 transition-all cursor-pointer"
              >
                Demo Login
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-white border-t border-slate-200 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <span className="font-bold text-slate-800">CampusFix AI</span>
            <span>— Intelligent Campus Problem Management System</span>
          </div>
          <div>
            <span>College Engineering Project Demo • Autonomous Facility Management</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
