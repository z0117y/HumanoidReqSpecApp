import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, Eye, EyeOff, CheckCircle, AlertCircle, FileText } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { toFriendlyError } from '../utils/errorMessages';

const validatePassword = (pwd) => {
  if (pwd.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Z]/.test(pwd)) return 'Password must contain at least one uppercase letter (A-Z).';
  if (!/[a-z]/.test(pwd)) return 'Password must contain at least one lowercase letter (a-z).';
  if (!/[0-9]/.test(pwd)) return 'Password must contain at least one number (0-9).';
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd)) return 'Password must contain at least one symbol (!@#$%^&*...).';
  return null;
};

export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    // 1. Listen to Auth State change (handles password recovery and token exchange events)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('ResetPassword onAuthStateChange:', event, session?.user?.email);
      if (isMounted) {
        if (
          event === 'PASSWORD_RECOVERY' ||
          (session && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED'))
        ) {
          setHasSession(true);
          setLoading(false);
        }
      }
    });

    const initRecovery = async () => {
      try {
        // 2. Check for PKCE ?code= in URL query params
        const urlParams = new URLSearchParams(window.location.search);
        const code = urlParams.get('code');
        if (code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (!error && data?.session && isMounted) {
            setHasSession(true);
            setLoading(false);
            return;
          }
        }

        // 3. Check for hash parameters in URL (#access_token=...&type=recovery)
        if (window.location.hash && (window.location.hash.includes('access_token') || window.location.hash.includes('type=recovery'))) {
          await new Promise(r => setTimeout(r, 450));
        }

        // 4. Check active session
        const { data: { session } } = await supabase.auth.getSession();
        if (isMounted) {
          if (session) {
            setHasSession(true);
          } else {
            setHasSession(false);
          }
          setLoading(false);
        }
      } catch (err) {
        console.error('Error checking recovery session:', err);
        if (isMounted) {
          setHasSession(false);
          setLoading(false);
        }
      }
    };

    initRecovery();

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    const pwdErr = validatePassword(password);
    if (pwdErr) {
      setError(pwdErr);
      return;
    }
    
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: password });
      if (error) throw error;
      
      // Clear profile caches to guarantee clean fresh state upon next sign-in (UAT-06 fix)
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.id) localStorage.removeItem(`auth_profile_${user.id}`);
      } catch {
        /* ignore localStorage cleanup error */
      }

      // Explicitly sign out to clear the temporary recovery session
      await supabase.auth.signOut();
      
      setSuccess(true);
      setTimeout(() => {
        navigate('/login');
      }, 3000);
    } catch (err) {
      setError(toFriendlyError(err, 'Unable to update your password right now. Please request a new reset link and try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center">
        <div className="text-gray-500 font-medium">Validating recovery session...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header Bar */}
      <div className="w-full bg-white px-8 py-5 flex items-center shadow-sm z-10">
        <FileText className="h-6 w-6 text-blue-600 mr-2" />
        <h1 className="text-xl font-bold text-gray-900 tracking-tight">HumanoidReqSpecApp</h1>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-[24px] shadow-xl border border-gray-100 w-full max-w-md p-10 px-12">
          
          <div className="text-center mb-8">
            <h2 className="text-3xl font-extrabold text-gray-900 mb-2">Set new password</h2>
            <p className="text-sm text-gray-500">Please enter and confirm your new password below.</p>
          </div>

          {!hasSession ? (
            <div className="space-y-6 text-center">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-amber-800 text-sm font-medium flex items-start space-x-2 text-left">
                <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <span>Your recovery session is invalid or expired. Please request a new password reset link.</span>
              </div>
              <div className="pt-4">
                <Link
                  to="/forgot-password"
                  className="w-full inline-flex justify-center py-3 px-4 rounded-full text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  Request Reset Link
                </Link>
              </div>
              <div className="text-sm">
                <Link to="/login" className="font-medium text-gray-500 hover:text-gray-700 hover:underline">
                  &lt; Back to Login
                </Link>
              </div>
            </div>
          ) : success ? (
            <div className="space-y-6 text-center">
              <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-green-800 text-sm font-medium flex flex-col items-center space-y-2">
                <CheckCircle className="w-8 h-8 text-green-500 animate-bounce" />
                <span className="font-bold">Password updated successfully!</span>
                <span className="text-xs text-green-600 font-normal">Redirecting you to the login page...</span>
              </div>
              <div className="pt-2">
                <Link
                  to="/login"
                  className="w-full inline-flex justify-center py-3 px-4 rounded-full text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md hover:shadow-lg transition-all focus:outline-none"
                >
                  Go to Login
                </Link>
              </div>
            </div>
          ) : (
            <form className="space-y-5" onSubmit={handleSubmit}>
              {error && (
                <div className="bg-red-50 text-red-600 text-xs p-3 rounded-lg border border-red-100 font-medium text-center">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-800 mb-1">New Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    className="block w-full pl-10 pr-10 px-3 py-3 border border-gray-200 rounded-lg text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Min. 8 chars with uppercase, number & symbol"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center cursor-pointer" onClick={() => setShowPassword(!showPassword)}>
                    {showPassword ? (
                      <Eye className="h-5 w-5 text-blue-500" />
                    ) : (
                      <EyeOff className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-gray-500 mt-1">
                  At least 8 characters with uppercase, lowercase, a number, and a symbol.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-800 mb-1">Confirm New Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    className="block w-full pl-10 pr-10 px-3 py-3 border border-gray-200 rounded-lg text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center cursor-pointer" onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                    {showConfirmPassword ? (
                      <Eye className="h-5 w-5 text-blue-500" />
                    ) : (
                      <EyeOff className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full flex justify-center py-3 px-4 rounded-full text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                >
                  {isSubmitting ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          )}

        </div>
      </div>
    </div>
  );
}
