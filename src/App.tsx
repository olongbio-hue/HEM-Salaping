import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SchoolProvider, useSchool } from './context/SchoolContext';
import { registerHemSyncListener } from './hemSyncListener';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { BottomNav } from './components/BottomNav';
import { ResetDemoModal } from './components/ResetDemoModal';
import { ButtonMotionLayer } from './components/ButtonMotionLayer';

// Pages
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Students } from './pages/Students';
import { StudentDetail } from './pages/StudentDetail';
import { Attendance } from './pages/Attendance';
import { DropoutRisk } from './pages/DropoutRisk';
import { Discipline } from './pages/Discipline';
import { BullyingCPP } from './pages/BullyingCPP';
import { PublicBullyingReport } from './pages/PublicBullyingReport';
import { Counseling } from './pages/Counseling';
import { Assistance } from './pages/Assistance';
import { Hostel } from './pages/Hostel';
import { HealthSafety3K } from './pages/HealthSafety3K';
import { Prefects } from './pages/Prefects';
import { HemProgramsMeetings } from './pages/HemProgramsMeetings';
import { AuditLog } from './pages/AuditLog';
import { Settings } from './pages/Settings';
import { DataPrivacy } from './pages/DataPrivacy';
import { HelpManual } from './pages/HelpManual';
import { useInactivityTimeout } from './hooks/useInactivityTimeout';

// Toast Notification
const ToastNotification: React.FC = () => {
  const { toast } = useSchool();
  if (!toast) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 animate-in fade-in slide-in-from-bottom-5">
      <div
        className={`px-4 py-3 rounded-xl shadow-xl text-xs font-bold border flex items-center gap-2 ${
          toast.type === 'error'
            ? 'bg-red-900 text-white border-red-800'
            : toast.type === 'info'
            ? 'bg-blue-900 text-white border-blue-800'
            : 'bg-emerald-900 text-white border-emerald-800'
        }`}
      >
        <span>{toast.message}</span>
      </div>
    </div>
  );
};

// Route Guard
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#151c2e] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 font-medium">
        Memuatkan sesi pengguna...
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

// Main App Layout
const AppLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const { showToast, dashboardStyle, lowDataMode } = useSchool();
  const isPremium = dashboardStyle === 'premium';
  const isGlassy = dashboardStyle === 'glassy' || isPremium;

  useEffect(() => {
    const handleHemSync = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { mode, count } = customEvent.detail || {};
      showToast(`HEM Sync: ${count} rekod ${mode === 'students' ? 'murid' : 'kehadiran'} berjaya diselaraskan!`, 'success');
      setRefreshKey(prev => prev + 1);
    };

    window.addEventListener('hem-data-synced', handleHemSync);
    return () => window.removeEventListener('hem-data-synced', handleHemSync);
  }, [showToast]);

  return (
    <MotionConfig reducedMotion={lowDataMode ? 'always' : 'user'}>
      <div
        className={`min-h-screen flex flex-col antialiased transition-colors relative overflow-x-clip ${
          isGlassy
            ? 'bg-[#e8f1fb] dark:bg-[#0b1222] text-slate-900 dark:text-slate-100'
            : 'bg-slate-100 dark:bg-[#151c2e] text-slate-900 dark:text-slate-100'
        }`}
      >
        {/* Lapisan Latar Belakang Atmosfera untuk Mod Glassy & Premium */}
        {isGlassy && (
          <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
            <div
              className={`absolute -top-32 left-1/4 w-[34rem] h-[34rem] rounded-full blur-[120px] ${
                isPremium
                  ? 'bg-[#4bcbb1]/28 dark:bg-[#4bcbb1]/22 animate-aurora-slow'
                  : 'bg-[#4bcbb1]/22 dark:bg-[#4bcbb1]/16'
              }`}
            />
            <div
              className={`absolute top-1/3 -right-24 w-[30rem] h-[30rem] rounded-full blur-[120px] ${
                isPremium
                  ? 'bg-[#0ea5e9]/30 dark:bg-[#0ea5e9]/24 animate-aurora-reverse'
                  : 'bg-[#0ea5e9]/25 dark:bg-[#0ea5e9]/18'
              }`}
            />
            <div
              className={`absolute -bottom-32 left-1/3 w-[32rem] h-[32rem] rounded-full blur-[130px] ${
                isPremium
                  ? 'bg-[#7c3aed]/22 dark:bg-[#6366f1]/24 animate-aurora-slow'
                  : 'bg-[#7c3aed]/16 dark:bg-[#6366f1]/18'
              }`}
            />
          </div>
        )}

      <Navbar
        onToggleSidebar={() => setSidebarOpen(prev => !prev)}
        onOpenResetModal={() => setResetModalOpen(true)}
      />

      <div className="flex flex-1 relative z-10">
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onOpenResetModal={() => setResetModalOpen(true)}
        />

        <main className="flex-1 lg:pl-64 min-w-0 transition-all">
          <Routes key={refreshKey}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/murid" element={<Students />} />
            <Route path="/murid/:id" element={<StudentDetail />} />
            <Route path="/kehadiran" element={<Attendance />} />
            <Route path="/risiko-cicir" element={<DropoutRisk />} />
            <Route path="/disiplin" element={<Discipline />} />
            <Route path="/buli-cpp" element={<BullyingCPP />} />
            <Route path="/aduan-buli" element={<PublicBullyingReport />} />
            <Route path="/kaunseling" element={<Counseling />} />
            <Route path="/bantuan" element={<Assistance />} />
            <Route path="/asrama" element={<Hostel />} />
            <Route path="/3k" element={<HealthSafety3K />} />
            <Route path="/pengawas" element={<Prefects />} />
            <Route path="/program-mesyuarat" element={<HemProgramsMeetings />} />
            <Route path="/audit" element={<AuditLog />} />
            <Route path="/tetapan" element={<Settings onOpenResetModal={() => setResetModalOpen(true)} />} />
            <Route path="/manual" element={<HelpManual />} />
            <Route path="/privasi" element={<DataPrivacy />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      <BottomNav onOpenSidebar={() => setSidebarOpen(true)} />

      <ResetDemoModal
        isOpen={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        onSuccess={() => setRefreshKey(prev => prev + 1)}
      />

        <ToastNotification />
      </div>
    </MotionConfig>
  );
};

export default function App() {
  useEffect(() => {
    const unregister = registerHemSyncListener();
    return () => {
      if (typeof unregister === 'function') {
        unregister();
      }
    };
  }, []);

  return (
    <BrowserRouter>
      <AuthProvider>
        <SchoolProvider>
          <ButtonMotionLayer />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/aduan-buli" element={<PublicBullyingReport />} />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            />
          </Routes>
        </SchoolProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
