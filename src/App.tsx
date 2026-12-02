import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { canAccessView, getDefaultDashboardForRole } from './lib/permissions';
import { Navbar } from './components/common/Navbar';
import { Sidebar } from './components/common/Sidebar';
import { SupabaseStatusIndicator } from './components/common/SupabaseStatusIndicator';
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
import { Sparkles, X, Loader2, ShieldAlert } from 'lucide-react';

const PUBLIC_VIEWS = new Set(['landing', 'login']);

const AppContent: React.FC = () => {
  const { activeRole, switchRole, switchTenant } = useApp();
  const {
    isSupabaseMode,
    isAuthenticated,
    isLoading,
    canonicalRole,
    isPasswordRecovery,
  } = useAuth();
  const effectiveRole = isSupabaseMode ? canonicalRole : activeRole;

  const [currentView, setCurrentView] = useState<string>('landing');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string>('CF-MAM-2026-000001');
  const [showDemoGuide, setShowDemoGuide] = useState<boolean>(false);
  const [accessDeniedNotice, setAccessDeniedNotice] = useState<string | null>(null);

  const handleNavigate = (view: string, complaintId?: string) => {
    setAccessDeniedNotice(null);

    if (isSupabaseMode && !PUBLIC_VIEWS.has(view)) {
      if (!isAuthenticated) {
        setCurrentView('login');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (!canAccessView(canonicalRole, view)) {
        setAccessDeniedNotice(
          `Access denied: your role (${canonicalRole}) is not authorized to open "${view}".`
        );
        setCurrentView(getDefaultDashboardForRole(canonicalRole));
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }

    if (complaintId) {
      setSelectedComplaintId(complaintId);
    }
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Redirect into recovery screen or protect routes if auth state changes
  useEffect(() => {
    if (!isSupabaseMode) return;

    if (isPasswordRecovery) {
      setCurrentView('login');
      return;
    }

    if (!isLoading && !isAuthenticated && !PUBLIC_VIEWS.has(currentView)) {
      setCurrentView('login');
      return;
    }

    if (!isLoading && isAuthenticated) {
      if (currentView === 'login') {
        setCurrentView(getDefaultDashboardForRole(canonicalRole));
        return;
      }
      if (!PUBLIC_VIEWS.has(currentView) && !canAccessView(canonicalRole, currentView)) {
        setCurrentView(getDefaultDashboardForRole(canonicalRole));
      }
    }
  }, [isSupabaseMode, isLoading, isAuthenticated, isPasswordRecovery, canonicalRole, currentView]);

  const isStandalonePage = currentView === 'landing' || currentView === 'login';
  const isProtectedPortal = !isStandalonePage;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 overflow-x-hidden">
      {/* Top Navigation Bar */}
      <Navbar currentView={currentView} onNavigate={handleNavigate} />

      {/* Session Loading Gate for Protected Views in Supabase Mode */}
      {isSupabaseMode && isLoading && isProtectedPortal ? (
        <main className="flex-1 flex items-center justify-center p-8">
          <div className="flex flex-col items-center gap-3 text-slate-600">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
            <span className="text-xs font-bold">Verifying authenticated session...</span>
          </div>
        </main>
      ) : isStandalonePage ? (
        <main className="flex-1">
          {currentView === 'landing' && <LandingPage onNavigate={handleNavigate} />}
          {currentView === 'login' && <LoginPage onNavigate={handleNavigate} />}
        </main>
      ) : isSupabaseMode && !isAuthenticated ? (
        <main className="flex-1">
          <LoginPage onNavigate={handleNavigate} />
        </main>
      ) : (
        <div className="flex-1 flex max-w-7xl w-full mx-auto pb-24 md:pb-8">
          {/* Desktop Left Sidebar */}
          <Sidebar currentView={currentView} onNavigate={handleNavigate} />

          {/* Portal Content View */}
          <main className="flex-1 min-w-0">
            {accessDeniedNotice && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold">
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{accessDeniedNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAccessDeniedNotice(null)}
                    className="text-rose-500 hover:text-rose-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {currentView === 'dashboard' && <StudentDashboard onNavigate={handleNavigate} />}
            {currentView === 'my-complaints' && <StudentDashboard onNavigate={handleNavigate} />}
            {currentView === 'report' && <ReportProblemPage onNavigate={handleNavigate} />}
            {currentView === 'complaint-detail' && (
              <ComplaintDetailsPage complaintId={selectedComplaintId} onNavigate={handleNavigate} />
            )}
            {currentView === 'admin-dashboard' && canAccessView(effectiveRole, 'admin-dashboard') && (
              <AdminDashboard onNavigate={handleNavigate} />
            )}
            {currentView === 'admin-routing' && canAccessView(effectiveRole, 'admin-routing') && (
              <AdminDashboard initialTab="routing" onNavigate={handleNavigate} />
            )}
            {currentView === 'admin-complaints' && canAccessView(effectiveRole, 'admin-complaints') && (
              <AdminComplaintsPage onNavigate={handleNavigate} />
            )}
            {currentView === 'admin-locations' && canAccessView(effectiveRole, 'admin-locations') && (
              <AdminLocationsPage onNavigate={handleNavigate} />
            )}
            {currentView === 'superadmin-dashboard' &&
              canAccessView(effectiveRole, 'superadmin-dashboard') && (
                <SuperAdminDashboard onNavigate={handleNavigate} />
              )}
            {currentView === 'staff-dashboard' && canAccessView(effectiveRole, 'staff-dashboard') && (
              <DepartmentDashboard onNavigate={handleNavigate} />
            )}
            {currentView === 'ewaste-prediction' && <EWastePredictionPage onNavigate={handleNavigate} />}
            {currentView === 'notifications' && <NotificationsPage onNavigate={handleNavigate} />}
            {currentView === 'profile' && <StudentProfilePage onNavigate={handleNavigate} />}
          </main>
        </div>
      )}

      {/* Development-Only Supabase Diagnostics Indicator */}
      <SupabaseStatusIndicator />

      {/* Presentation Demo Guide Drawer (Strictly disabled when Supabase Auth mode is active) */}
      {!isSupabaseMode && (
        <div className="fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-30">
          {!showDemoGuide ? (
            <button
              onClick={() => setShowDemoGuide(true)}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xl hover:shadow-2xl transition-all cursor-pointer ring-2 ring-blue-400/40"
            >
              <Sparkles className="w-4 h-4 text-blue-400 animate-spin" />
              <span>Live Presentation Story Guide</span>
            </button>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 max-w-sm w-[min(22rem,calc(100vw-2rem))] max-h-[75vh] overflow-y-auto animate-in fade-in slide-in-from-bottom-5 text-slate-800">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-blue-100 text-blue-700">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-900">M.A.M. CET Presentation Story</h4>
                    <p className="text-[10px] text-slate-400">Local Demo Mode Only</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowDemoGuide(false)}
                  className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 text-xs text-slate-700 max-h-80 overflow-y-auto pr-1">
                <div className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <div>
                    <strong className="text-slate-900">Student Logs In:</strong>{' '}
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
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <div>
                    <strong className="text-slate-900">Admin Oversight:</strong>{' '}
                    <span
                      onClick={() => {
                        switchRole('admin');
                        handleNavigate('admin-dashboard');
                      }}
                      className="text-blue-600 font-bold underline cursor-pointer"
                    >
                      College Admin
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <div>
                    <strong className="text-slate-900">Staff Work:</strong>{' '}
                    <span
                      onClick={() => {
                        switchRole('staff');
                        handleNavigate('staff-dashboard');
                      }}
                      className="text-blue-600 font-bold underline cursor-pointer"
                    >
                      Staff Dashboard
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Local demo mode</span>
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
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </AuthProvider>
  );
};

export default App;
