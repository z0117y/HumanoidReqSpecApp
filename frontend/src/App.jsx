import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import { FileText, User, LogOut, MessageSquare, Sun, Moon } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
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
  
  return (
    <div className="min-h-screen bg-[#EEF2F6] dark:bg-slate-950 flex flex-col print:bg-white print:min-h-0 text-slate-800 dark:text-slate-100 transition-colors duration-200">
      {/* Seamless Header */}
      <header className="bg-white dark:bg-slate-900 shadow-sm border-b border-gray-200 dark:border-slate-800 no-print print:hidden transition-colors duration-200">
        <div className="max-w-[95%] 2xl:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-20 items-center">
            <div className="flex items-center">
              <Link to="/" className="flex items-center">
                <FileText className="h-7 w-7 text-blue-600 dark:text-blue-400 mr-2" />
                <h1 className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">HumanoidReqSpecApp</h1>
              </Link>
            </div>
            <div className="flex items-center space-x-3">
              {/* Pill-shaped Dark / Light Mode Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                className="relative inline-flex h-8 w-15 items-center rounded-full p-1 transition-colors duration-300 cursor-pointer bg-slate-200 dark:bg-slate-700/80 border border-slate-300/80 dark:border-slate-600 shadow-inner focus:outline-hidden focus:ring-2 focus:ring-indigo-500/50"
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label="Toggle Dark / Light Mode"
              >
                {/* Background Track Icons */}
                <span className="flex w-full justify-between items-center px-1 select-none pointer-events-none">
                  <Sun className={`w-3.5 h-3.5 transition-opacity duration-200 ${theme === 'dark' ? 'opacity-40 text-slate-400' : 'opacity-90 text-amber-500'}`} />
                  <Moon className={`w-3.5 h-3.5 transition-opacity duration-200 ${theme === 'dark' ? 'opacity-90 text-indigo-300' : 'opacity-40 text-slate-400'}`} />
                </span>

                {/* Sliding Knob */}
                <span
                  className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-white dark:bg-slate-900 shadow-md transform transition-transform duration-300 flex items-center justify-center border border-slate-200/60 dark:border-slate-700 ${
                    theme === 'dark' ? 'translate-x-7' : 'translate-x-0'
                  }`}
                >
                  {theme === 'dark' ? (
                    <Moon className="w-3.5 h-3.5 text-indigo-400" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                  )}
                </span>
              </button>

              <Link to="/feedback" className="p-2 text-gray-500 hover:text-[#8DA4F7] dark:text-slate-400 dark:hover:text-indigo-400 transition rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800" title="Share Feedback">
                <MessageSquare className="w-5 h-5" />
              </Link>
              <Link to="/profile" className="w-10 h-10 bg-gray-200 dark:bg-slate-800 rounded-full flex items-center justify-center hover:bg-gray-300 dark:hover:bg-slate-700 transition cursor-pointer overflow-hidden border border-gray-200 dark:border-slate-700 shadow-inner" title="Profile Settings">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-6 h-6 text-gray-500 dark:text-slate-400" />
                )}
              </Link>
              <button onClick={logout} className="p-2 text-gray-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 transition rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer" title="Log Out">
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>
      
      {/* Main Container */}
      <main className="flex-1 max-w-[95%] 2xl:max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 print:p-0 print:m-0 print:max-w-none print:w-full">
        {children}
      </main>
    </div>
  );
};

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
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
            </Routes>
          </Router>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
