import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../supabaseClient';
import { User, Lock, Eye, EyeOff, Mail, FileText, CheckCircle2 } from 'lucide-react';
import { toFriendlyError } from '../utils/errorMessages';

const validatePassword = (pwd) => {
  if (pwd.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Z]/.test(pwd)) return 'Password must contain at least one uppercase letter (A-Z).';
  if (!/[a-z]/.test(pwd)) return 'Password must contain at least one lowercase letter (a-z).';
  if (!/[0-9]/.test(pwd)) return 'Password must contain at least one number (0-9).';
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd)) return 'Password must contain at least one symbol (!@#$%^&*...).';
  return null;
};

export default function Register() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [verificationPending, setVerificationPending] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  useEffect(() => {
    if (user && !verificationPending) {
      navigate('/');
    }
  }, [user, navigate, verificationPending]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const pwdErr = validatePassword(password);
    if (pwdErr) {
      setError(pwdErr);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setIsSubmitting(true);
    try {
      // 1. Check if email is already registered
      const trimmedEmail = email.trim().toLowerCase();
      let emailExists = false;
      const { data: rpcExists, error: rpcExistsErr } = await supabase.rpc('check_email_exists', { target_email: trimmedEmail });
      if (!rpcExistsErr && typeof rpcExists === 'boolean') {
        emailExists = rpcExists;
      } else {
        const { data: existingUser } = await supabase
          .from('profiles')
          .select('id')
          .eq('email', trimmedEmail)
          .maybeSingle();
        emailExists = Boolean(existingUser);
      }

      if (emailExists) {
        setError("An account with this email is already registered.");
        return;
      }

      const data = await register(username, email, password);

      // 2. Supabase Auth enumeration protection returns empty identities if user already exists
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError("An account with this email is already registered.");
        return;
      }

      // If email confirmation is required, Supabase returns a user but no active session
      if (data?.user && !data?.session) {
        setVerificationPending(true);
      } else {
        navigate('/');
      }
    } catch (err) {
      if (err.message && (err.message.toLowerCase().includes('already registered') || err.message.toLowerCase().includes('unique constraint') || err.message.toLowerCase().includes('already been registered'))) {
        setError("An account with this email is already registered.");
      } else {
        setError(toFriendlyError(err, 'Unable to create your account right now. Please try again.'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };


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
          
          {verificationPending ? (
            <div className="text-center py-4 space-y-5">
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                <Mail className="h-8 w-8" />
              </div>
              <h2 className="text-2xl font-extrabold text-gray-900">Check your inbox</h2>
              <p className="text-sm text-gray-600 leading-relaxed">
                A verification link has been sent to <strong className="text-gray-900 font-semibold">{email}</strong>.
              </p>
              <div className="p-3.5 bg-blue-50/80 border border-blue-200/60 rounded-xl text-xs text-blue-900 text-left space-y-1.5">
                <p className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-600" /> Account created successfully
                </p>
                <p className="text-blue-700">1. Open the activation email in your inbox.</p>
                <p className="text-blue-700">2. Click the confirmation link to activate your account.</p>
                <p className="text-blue-700">3. Return and sign in below.</p>
              </div>
              <div className="pt-2">
                <Link
                  to="/login"
                  className="w-full inline-flex justify-center py-3 px-4 rounded-full text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md transition-all"
                >
                  Proceed to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="text-center mb-8">
                <h2 className="text-3xl font-extrabold text-gray-900 mb-2">Create account</h2>
              </div>

              <form className="space-y-5" onSubmit={handleSubmit}>
                {error && (
                  <div className="bg-red-50 text-red-600 text-xs p-3 rounded-lg border border-red-100 font-medium text-center">
                    {error}
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-800 mb-1">Username</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <User className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      type="text"
                      required
                      className="block w-full pl-10 px-3 py-3 border border-gray-200 rounded-lg text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      placeholder="Enter username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-800 mb-1">Email</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Mail className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      type="email"
                      required
                      className="block w-full pl-10 px-3 py-3 border border-gray-200 rounded-lg text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      placeholder="xxx@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-800 mb-1">Password</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      className="block w-full pl-10 pr-10 px-3 py-3 border border-gray-200 rounded-lg text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      placeholder="Enter your password"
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
                  <label className="block text-sm font-medium text-gray-800 mb-1">Confirm password</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      className="block w-full pl-10 pr-10 px-3 py-3 border border-gray-200 rounded-lg text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      placeholder="Confirm your password"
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
                    className="w-full flex justify-center py-3 px-4 rounded-full text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-60"
                  >
                    {isSubmitting ? 'Creating account...' : 'Create account'}
                  </button>
                </div>
              </form>

              <div className="mt-8 text-center text-sm">
                <span className="text-gray-500">Already have an account? </span>
                <Link to="/login" className="font-medium text-blue-600 hover:underline">
                  Sign In
                </Link>
              </div>
            </>
          )}

        </div>
      </div>
    </div>
  );
}
