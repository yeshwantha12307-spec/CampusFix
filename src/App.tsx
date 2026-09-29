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
import { DepartmentDashboard } from './pages/DepartmentDashboard';
import { NotificationsPage } from './pages/NotificationsPage';
import { StudentProfilePage } from './pages/StudentProfilePage';
import { Sparkles, HelpCircle, X, ArrowRight, CheckCircle2, ChevronRight } from 'lucide-react';

const AppContent: React.FC = () => {
  const { currentUser, activeRole, switchRole } = useApp();

  const [currentView, setCurrentView] = useState<string>('landing');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string>('CF-1024');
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
      {/* Top Navigation */}
      <Navbar currentView={currentView} onNavigate={handleNavigate} />

      {/* Main Container */}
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
            {currentView === 'admin-complaints' && <AdminComplaintsPage onNavigate={handleNavigate} />}
            {currentView === 'staff-dashboard' && <DepartmentDashboard onNavigate={handleNavigate} />}
            {currentView === 'notifications' && <NotificationsPage onNavigate={handleNavigate} />}
            {currentView === 'profile' && <StudentProfilePage onNavigate={handleNavigate} />}
          </main>
        </div>
      )}

      {/* Floating Demo Flow Helper Pill */}
      <div className="fixed bottom-5 right-5 z-50">
        {!showDemoGuide ? (
          <button
            onClick={() => setShowDemoGuide(true)}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-lg hover:shadow-xl transition-all cursor-pointer ring-2 ring-white/50"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            <span>Faculty Demo Guide</span>
          </button>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 max-w-sm w-80 animate-in fade-in slide-in-from-bottom-5">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-blue-100 text-blue-700">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Demo Walkthrough</h4>
                  <p className="text-[10px] text-slate-400">Step-by-step presentation story</p>
                </div>
              </div>
              <button
                onClick={() => setShowDemoGuide(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-700 mb-4">
              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <div>
                  <strong className="text-slate-900">Report Issue:</strong> Click{' '}
                  <span
                    onClick={() => {
                      switchRole('student');
                      handleNavigate('report');
                    }}
                    className="text-blue-600 underline font-semibold cursor-pointer"
                  >
                    Report Problem
                  </span>{' '}
                  and click preset &ldquo;Wi-Fi is not working...&rdquo;.
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <div>
                  <strong className="text-slate-900">AI Analyzes:</strong> Observe multi-step scanner, severity 7/10, confidence 96%, and generated ticket CF-1049.
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <div>
                  <strong className="text-slate-900">Admin Oversight:</strong> Switch to{' '}
                  <span
                    onClick={() => {
                      switchRole('admin');
                      handleNavigate('admin-dashboard');
                    }}
                    className="text-blue-600 underline font-semibold cursor-pointer"
                  >
                    Admin
                  </span>{' '}
                  to view Recharts telemetry and critical hazard alerts.
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  4
                </span>
                <div>
                  <strong className="text-slate-900">Staff Resolution:</strong> Switch to{' '}
                  <span
                    onClick={() => {
                      switchRole('staff');
                      handleNavigate('staff-dashboard');
                    }}
                    className="text-blue-600 underline font-semibold cursor-pointer"
                  >
                    Staff
                  </span>{' '}
                  to Accept work, start inspection, and mark Resolved.
                </div>
              </div>

              <div className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  5
                </span>
                <div>
                  <strong className="text-slate-900">Student Verifies:</strong> Switch back to{' '}
                  <span
                    onClick={() => {
                      switchRole('student');
                      handleNavigate('dashboard');
                    }}
                    className="text-blue-600 underline font-semibold cursor-pointer"
                  >
                    Student
                  </span>{' '}
                  to verify completed timeline and confirm resolution!
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Try quick role buttons in top navbar</span>
              <button
                onClick={() => setShowDemoGuide(false)}
                className="text-blue-600 font-bold hover:underline cursor-pointer"
              >
                Got it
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
