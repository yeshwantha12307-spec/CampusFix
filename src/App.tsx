import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/common/Navbar';
import { Sidebar } from './components/common/Sidebar';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { ReportProblemPage } from './pages/ReportProblemPage';
import { ComplaintDetailsPage } from './pages/ComplaintDetailsPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminComplaintsPage } from './pages/AdminComplaintsPage';
import { AdminLocationsPage } from './pages/AdminLocationsPage';
import { SuperAdminDashboard } from './pages/SuperAdminDashboard';
import { DepartmentDashboard } from './pages/DepartmentDashboard';
import { NotificationsPage } from './pages/NotificationsPage';
import { StudentProfilePage } from './pages/StudentProfilePage';
import { EWastePredictionPage } from './pages/EWastePredictionPage';
import {
  Sparkles,
  HelpCircle,
  X,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Shield,
  Clock,
  Camera,
  Layers,
  Globe,
} from 'lucide-react';

const AppContent: React.FC = () => {
  const { currentUser, activeRole, switchRole, currentTenant, switchTenant } = useApp();

  const [currentView, setCurrentView] = useState<string>('landing');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string>('CF-MAM-2026-000001');
  const [showDemoGuide, setShowDemoGuide] = useState<boolean>(false);

  const handleNavigate = (view: string, complaintId?: string) => {
    if (complaintId) {
      setSelectedComplaintId(complaintId);
    }
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isStandalonePage = currentView === 'landing' || currentView === 'login';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Navigation Bar with Tenant Branding & Role Switcher */}
      <Navbar currentView={currentView} onNavigate={handleNavigate} />

      {/* Main Content Area */}
      {isStandalonePage ? (
        <main className="flex-1">
          {currentView === 'landing' && <LandingPage onNavigate={handleNavigate} />}
          {currentView === 'login' && <LoginPage onNavigate={handleNavigate} />}
        </main>
      ) : (
        <div className="flex-1 flex max-w-7xl w-full mx-auto pb-16 md:pb-0">
          {/* Desktop Left Sidebar */}
          <Sidebar currentView={currentView} onNavigate={handleNavigate} />

          {/* Portal Content View */}
          <main className="flex-1 min-w-0">
            {currentView === 'dashboard' && <StudentDashboard onNavigate={handleNavigate} />}
            {currentView === 'my-complaints' && <StudentDashboard onNavigate={handleNavigate} />}
            {currentView === 'report' && <ReportProblemPage onNavigate={handleNavigate} />}
            {currentView === 'complaint-detail' && (
              <ComplaintDetailsPage complaintId={selectedComplaintId} onNavigate={handleNavigate} />
            )}
            {currentView === 'admin-dashboard' && <AdminDashboard onNavigate={handleNavigate} />}
            {currentView === 'admin-routing' && (
              <AdminDashboard initialTab="routing" onNavigate={handleNavigate} />
            )}
            {currentView === 'admin-complaints' && <AdminComplaintsPage onNavigate={handleNavigate} />}
            {currentView === 'admin-locations' && <AdminLocationsPage onNavigate={handleNavigate} />}
            {currentView === 'superadmin-dashboard' && (
              <SuperAdminDashboard onNavigate={handleNavigate} />
            )}
            {currentView === 'staff-dashboard' && <DepartmentDashboard onNavigate={handleNavigate} />}
            {currentView === 'ewaste-prediction' && (
              <EWastePredictionPage onNavigate={handleNavigate} />
            )}
            {currentView === 'notifications' && <NotificationsPage onNavigate={handleNavigate} />}
            {currentView === 'profile' && <StudentProfilePage onNavigate={handleNavigate} />}
          </main>
        </div>
      )}

      {/* Presentation Demo Guide Drawer (Section 28 & 29: Live Demo Story) */}
      <div className="fixed bottom-5 right-5 z-50">
        {!showDemoGuide ? (
          <button
            onClick={() => setShowDemoGuide(true)}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xl hover:shadow-2xl transition-all cursor-pointer ring-2 ring-blue-400/40"
          >
            <Sparkles className="w-4 h-4 text-blue-400 animate-spin" />
            <span>Live Presentation Story Guide</span>
          </button>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 max-w-sm w-88 animate-in fade-in slide-in-from-bottom-5 text-slate-800">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-blue-100 text-blue-700">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-900">M.A.M. CET Presentation Story</h4>
                  <p className="text-[10px] text-slate-400">One platform. Every campus.</p>
                </div>
              </div>
              <button
                onClick={() => setShowDemoGuide(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Intro Pitch */}
            <div className="p-2.5 rounded-xl bg-blue-50/80 border border-blue-200/70 mb-3 text-[11px] text-blue-900 leading-snug">
              <strong>Key Presentation Message:</strong>
              <div className="text-[10px] text-blue-800 mt-0.5">
                &ldquo;CampusFix AI is a multi-tenant platform for ANY college. Today we demonstrate using M.A.M. College of Engineering and Technology as our live customer tenant.&rdquo;
              </div>
            </div>

            {/* Step-by-Step Flow */}
            <div className="space-y-2 text-xs text-slate-700 max-h-80 overflow-y-auto pr-1">
              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <div>
                  <strong className="text-slate-900">Student Logs In:</strong> Select{' '}
                  <span
                    onClick={() => {
                      switchTenant('mam-cet-demo');
                      switchRole('student');
                      handleNavigate('dashboard');
                    }}
                    className="text-blue-600 font-bold underline cursor-pointer"
                  >
                    M.A.M. CET Student Portal
                  </span>
                  .
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <div>
                  <strong className="text-slate-900">Capture Live Evidence:</strong> Click{' '}
                  <span
                    onClick={() => {
                      switchRole('student');
                      handleNavigate('report');
                    }}
                    className="text-blue-600 font-bold underline cursor-pointer"
                  >
                    Report Problem
                  </span>{' '}
                  and capture actual photo using laptop/mobile camera.
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <div>
                  <strong className="text-slate-900">AI Diagnostic &amp; Ticket:</strong> AI classifies severity, priority, and generates ticket{' '}
                  <span className="font-mono text-blue-600 font-bold">CF-MAM-2026-XXXXXX</span>.
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  4
                </span>
                <div>
                  <strong className="text-slate-900">Admin Oversight:</strong> Switch to{' '}
                  <span
                    onClick={() => {
                      switchRole('admin');
                      handleNavigate('admin-dashboard');
                    }}
                    className="text-blue-600 font-bold underline cursor-pointer"
                  >
                    College Admin
                  </span>{' '}
                  to view live counters and assign staff.
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  5
                </span>
                <div>
                  <strong className="text-slate-900">Staff Work &amp; Proof:</strong> Switch to{' '}
                  <span
                    onClick={() => {
                      switchRole('staff');
                      handleNavigate('staff-dashboard');
                    }}
                    className="text-blue-600 font-bold underline cursor-pointer"
                  >
                    Staff Dashboard
                  </span>{' '}
                  to Accept, capture Before/After camera photos, and complete.
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  6
                </span>
                <div>
                  <strong className="text-slate-900">Student Verifies:</strong> Switch to Student to verify fix with{' '}
                  <span className="text-emerald-600 font-bold">[ Problem Fixed ]</span>!
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-purple-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  7
                </span>
                <div>
                  <strong className="text-slate-900">Multi-Tenancy Isolation:</strong> Open{' '}
                  <span
                    onClick={() => {
                      switchRole('superadmin');
                      handleNavigate('superadmin-dashboard');
                    }}
                    className="text-purple-600 font-bold underline cursor-pointer"
                  >
                    Super Admin Dashboard
                  </span>{' '}
                  or switch to NIT Trichy to prove complete cross-college data isolation.
                </div>
              </div>
            </div>

            <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Audio chimes active on sync</span>
              <button
                onClick={() => setShowDemoGuide(false)}
                className="text-blue-600 font-bold hover:underline cursor-pointer"
              >
                Close Guide
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
};

export default App;
