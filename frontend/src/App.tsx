import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TaskProvider } from './context/TaskContext';
import { ProjectProvider } from './context/ProjectContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { Footer } from './components/layout/Footer';
import { HandStackOverlay } from './components/board/HandStackOverlay';
import { BoardPage } from './pages/BoardPage';
import { ProfilePage } from './pages/ProfilePage';
import { ReportsPage } from './pages/ReportsPage';
import { AuthPage } from './pages/AuthPage';
import { HomePage } from './pages/HomePage';

type AppPage = 'home' | 'board' | 'profile' | 'reports';

function MainLayout() {
  const { isAuthenticated, isAuthChecking } = useAuth();
  const [currentPage, setCurrentPage] = useState<AppPage>('board');
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [authScreenMode, setAuthScreenMode] = useState<'login' | 'register' | null>(null);
  const [isResetPasswordRoute, setIsResetPasswordRoute] = useState(
    () => window.location.pathname === '/reset-password'
  );

  useEffect(() => {
    setCurrentPage('board');
    setAuthScreenMode(null);
  }, [isAuthenticated]);

  if (isResetPasswordRoute) {
    return <AuthPage onResetRouteExit={() => setIsResetPasswordRoute(false)} />;
  }

  if (isAuthChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#edf2f9] text-sm font-semibold text-gray-600">
        Проверка авторизации...
      </div>
    );
  }

  if (!isAuthenticated) {
    if (!authScreenMode) {
      return <HomePage onOpenAuth={(mode) => setAuthScreenMode(mode)} />;
    }
    return (
      <AuthPage
        initialMode={authScreenMode}
        onBackHome={() => setAuthScreenMode(null)}
      />
    );
  }

  if (currentPage === 'home') {
    return <HomePage onOpenAuth={() => setCurrentPage('board')} isAuthenticated={isAuthenticated} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#edf2f9]">
      {/* Header */}
      <Header
        onNavigate={(page) => setCurrentPage(page)}
        onOpenAuth={(mode) => setAuthScreenMode(mode)}
        onToggleSidebar={() => setIsMobileSidebarOpen((v) => !v)}
      />

      {/* Main Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        <Sidebar
          currentPage={currentPage}
          onNavigate={(page) => {
            setCurrentPage(page);
            setIsMobileSidebarOpen(false);
          }}
          onOpenNewProjectModal={() => {
            setIsNewProjectModalOpen(true);
            setIsMobileSidebarOpen(false);
          }}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        {/* Content Area */}
        <main className="flex-1 flex overflow-hidden">
          {currentPage === 'board' && (
            <BoardPage
              isNewProjectModalOpen={isNewProjectModalOpen}
              setIsNewProjectModalOpen={setIsNewProjectModalOpen}
            />
          )}

          {currentPage === 'profile' && (
            <ProfilePage onBack={() => setCurrentPage('board')} />
          )}

          {currentPage === 'reports' && (
            <ReportsPage onBack={() => setCurrentPage('board')} />
          )}
        </main>
      </div>

      {/* Footer */}
      <Footer />
      <HandStackOverlay />
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <TaskProvider>
            <ProjectProvider>
              <MainLayout />
            </ProjectProvider>
          </TaskProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
