import React, { useState, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { FileText, User, LogOut, MessageSquare, Sun, Moon, ChevronDown, Settings, LayoutDashboard } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AIAuditProvider, useAIAudit } from './context/AIAuditContext';
import { DialogProvider } from './context/DialogContext';
import Dashboard from './pages/Dashboard';
import ProjectView from './pages/ProjectView';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';
import CreateProject from './pages/CreateProject';
import EditProject from './pages/EditProject';
import ForgotPassword from './pages/ForgotPassword';
import Feedback from './pages/Feedback';
import ResetPassword from './pages/ResetPassword';
import ErrorBoundary from './components/ErrorBoundary';

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mb-4"></div>
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Loading HumanoidReqSpecApp...</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" />;
  return children;
};

const MainLayout = ({ children }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { isCopilotOpen, setIsCopilotOpen } = useAIAudit();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
  const location = useLocation();
  const isProjectPage = location.pathname.startsWith('/project/');

  // Close copilot drawer automatically when navigating away from project page
  useEffect(() => {
    if (!isProjectPage && isCopilotOpen) {
      setIsCopilotOpen(false);
    }
  }, [isProjectPage, isCopilotOpen, setIsCopilotOpen]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    if (userMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [userMenuOpen]);
  
  return (
    <div className={`${isProjectPage ? 'h-screen max-h-screen overflow-hidden' : 'min-h-screen'} bg-slate-50 dark:bg-slate-950 flex flex-col print:bg-white print:h-auto print:min-h-0 text-slate-800 dark:text-slate-100 transition-colors duration-200`}>
      {/* Sleek, Modern Glassmorphic Header */}
      <header className={`${isProjectPage ? 'flex-shrink-0' : 'sticky top-0'} z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md shadow-xs border-b border-slate-200/80 dark:border-slate-800/80 no-print print:hidden transition-colors duration-200`}>
        <div className="max-w-[95%] 2xl:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            {/* Brand Logo & Name */}
            <div className="flex items-center gap-3">
              <Link to="/" className="flex items-center gap-2.5 group">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-xs group-hover:scale-105 transition-transform duration-200">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                    HumanoidReqSpecApp
                  </span>
                </div>
              </Link>
            </div>

            {/* Right-Side Actions */}
            <div className="flex items-center gap-3">
              {/* Interactive iOS/macOS Style Sliding Pill Theme Switch */}
              <button
                type="button"
                onClick={toggleTheme}
                className="relative w-14 h-7 rounded-full bg-slate-200 dark:bg-slate-800 p-0.5 flex items-center justify-between border border-slate-300/80 dark:border-slate-700 shadow-inner transition-colors duration-300 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/40 select-none"
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label="Toggle theme mode"
              >
                <Sun className={`w-3.5 h-3.5 text-amber-500 transition-opacity duration-200 z-0 ml-1.5 ${theme === 'dark' ? 'opacity-30' : 'opacity-100'}`} />
                <Moon className={`w-3.5 h-3.5 text-indigo-400 transition-opacity duration-200 z-0 mr-1.5 ${theme === 'dark' ? 'opacity-100' : 'opacity-30'}`} />
                
                {/* Sliding Thumb */}
                <div
                  className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white dark:bg-slate-900 shadow-md border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center transform transition-transform duration-300 ease-out ${
                    theme === 'dark' ? 'translate-x-7' : 'translate-x-0'
                  }`}
                >
                  {theme === 'dark' ? (
                    <Moon className="w-3.5 h-3.5 text-indigo-400" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                  )}
                </div>
              </button>

              <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />

              {/* Sleek Minimalist User Avatar Button (No cluttered name in header) */}
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center p-0.5 rounded-full hover:ring-2 hover:ring-indigo-500/40 transition-all cursor-pointer group"
                  aria-expanded={userMenuOpen}
                  title="User Profile & Settings"
                >
                  <div className="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-tr from-indigo-500 via-indigo-600 to-blue-600 flex items-center justify-center text-white text-xs font-bold border-2 border-white dark:border-slate-800 shadow-sm group-hover:scale-105 transition-transform">
                    {user?.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user?.name || 'User'} className="w-full h-full object-cover" />
                    ) : (
                      <span>{(user?.name || user?.email || 'U').charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                </button>

                {/* Dropdown Menu Card */}
                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200/80 dark:border-slate-800/90 py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                    {/* User Card */}
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800/80">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {user?.name || 'User'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {user?.email}
                      </p>
                    </div>

                    {/* Navigation Items */}
                    <div className="p-1.5 space-y-0.5">
                      <Link
                        to="/"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      >
                        <LayoutDashboard className="w-4 h-4 text-indigo-500" />
                        <span>Project Dashboard</span>
                      </Link>

                      <Link
                        to="/profile"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      >
                        <Settings className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                        <span>Profile Settings</span>
                      </Link>

                      <Link
                        to="/feedback"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      >
                        <MessageSquare className="w-4 h-4 text-indigo-500" />
                        <span>Give Feedback</span>
                      </Link>
                    </div>

                    <div className="my-1 border-t border-slate-100 dark:border-slate-800/80" />

                    {/* Sign Out Option */}
                    <div className="p-1.5">
                      <button
                        type="button"
                        onClick={() => { setUserMenuOpen(false); logout(); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>
      
      {/* Main Container: dynamically adapts when Copilot drawer opens to center content in available space */}
      <main className={`flex-1 min-h-0 w-full ${isProjectPage ? 'overflow-hidden flex flex-col py-2.5' : 'py-5 overflow-y-auto'} print:p-0 print:m-0 print:max-w-none print:w-full transition-all duration-300 ease-in-out ${
        isProjectPage && isCopilotOpen 
          ? 'lg:pr-[380px] max-w-full px-3 sm:px-6' 
          : 'max-w-[95%] 2xl:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8'
      }`}>
        {children}
      </main>
    </div>
  );
};

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <DialogProvider>
          <AuthProvider>
            <AIAuditProvider>
              <Router>
                <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                
                <Route path="/" element={
                  <ProtectedRoute>
                  <MainLayout><Dashboard /></MainLayout>
                </ProtectedRoute>
              } />
              <Route path="/create-project" element={
                <ProtectedRoute>
                  <MainLayout><CreateProject /></MainLayout>
                </ProtectedRoute>
              } />
              <Route path="/edit-project/:id" element={
                <ProtectedRoute>
                  <MainLayout><EditProject /></MainLayout>
                </ProtectedRoute>
              } />
              <Route path="/project/:id" element={
                <ProtectedRoute>
                  <MainLayout><ProjectView /></MainLayout>
                </ProtectedRoute>
              } />
              <Route path="/profile" element={
                <ProtectedRoute>
                  <MainLayout><Profile /></MainLayout>
                </ProtectedRoute>
              } />
              <Route path="/feedback" element={
                <ProtectedRoute>
                  <MainLayout><Feedback /></MainLayout>
                </ProtectedRoute>
              } />
              <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>

              </Router>
            </AIAuditProvider>
          </AuthProvider>
        </DialogProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
