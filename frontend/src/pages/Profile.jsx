import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Save, User, Mail, ShieldCheck, AlertCircle, CheckCircle2, ArrowLeft, RefreshCw, KeyRound, Clock, MessageSquare, ArrowRight, Send, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../supabaseClient';
import { toFriendlyError } from '../utils/errorMessages';

export default function Profile() {
  const { user, refreshProfile } = useAuth();
  
  const [profile, setProfile] = useState({
    username: user?.name || '',
    description: user?.description || '',
    avatar: user?.avatarUrl || null
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);

  // Email change & verification states
  const [newEmailInput, setNewEmailInput] = useState('');
  const [isSendingEmailLink, setIsSendingEmailLink] = useState(false);
  const [isCancellingEmail, setIsCancellingEmail] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [notification, setNotification] = useState(null); // { type: 'success' | 'error' | 'info', message: '' }
  const [infoModal, setInfoModal] = useState({ isOpen: false, type: 'reset', title: '', message: '' });

  useEffect(() => {
    if (user) {
      setProfile({
        username: user.name || '',
        description: user.description || '',
        avatar: user.avatarUrl || null
      });
      checkPendingEmail();
    }
  }, [user]);

  // Check if Supabase has a pending unconfirmed email for this user
  const checkPendingEmail = async () => {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (authUser?.new_email) {
        const isCancelled = localStorage.getItem(`cancelled_email_change_${authUser.id}_${authUser.new_email}`);
        if (!isCancelled) {
          setPendingEmail(authUser.new_email);
        } else {
          setPendingEmail('');
        }
      } else {
        setPendingEmail('');
      }
    } catch (e) {
      console.warn('Could not check pending email:', e);
    }
  };

  const handleAvatarChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      const imgUrl = URL.createObjectURL(file);
      setProfile({ ...profile, avatar: imgUrl });
    }
  };

  const showNotification = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(null);
    }, 6000);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setNotification(null);

    try {
      let avatarUrl = profile.avatar;

      // 1. Upload Avatar if selected
      if (selectedFile) {
        const fileExt = selectedFile.name.split('.').pop();
        const fileName = `${user.id}-${Date.now()}.${fileExt}`;
        const filePath = `${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(filePath, selectedFile, { upsert: true });

        if (uploadError) throw uploadError;

        const { data } = supabase.storage
          .from('avatars')
          .getPublicUrl(filePath);

        avatarUrl = data?.publicUrl || '';
      }

      // 2. Update public profiles table
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          username: profile.username.trim(),
          profile_image_url: avatarUrl,
          description: profile.description.trim()
        })
        .eq('id', user.id);

      if (profileError) throw profileError;

      if (refreshProfile) {
        await refreshProfile();
      }

      setSelectedFile(null);
      showNotification('success', 'Profile updated successfully!');
    } catch (err) {
      console.error('Error saving profile:', err);
      showNotification('error', toFriendlyError(err, 'Unable to save your profile changes right now. Please try again.'));
    } finally {
      setIsSaving(false);
    }
  };

  // Send verification link to change email
  const handleSendEmailChangeLink = async (e) => {
    if (e) e.preventDefault();
    const targetEmail = newEmailInput.trim();
    if (!targetEmail) {
      showNotification('error', 'Please enter a new email address.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(targetEmail)) {
      showNotification('error', 'Please enter a valid email address format.');
      return;
    }
    if (targetEmail.toLowerCase() === (user?.email || '').toLowerCase()) {
      showNotification('error', 'The new email must be different from your current email.');
      return;
    }

    setIsSendingEmailLink(true);
    try {
      // Check if the target email is already registered to another account
      const { data: existingUser } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', targetEmail.toLowerCase())
        .maybeSingle();

      if (existingUser && existingUser.id !== user?.id) {
        showNotification('error', 'This email is already registered to another account.');
        setIsSendingEmailLink(false);
        return;
      }

      const origin = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, '');
      const { error } = await supabase.auth.updateUser(
        { email: targetEmail },
        { emailRedirectTo: `${origin}/profile` }
      );

      if (error) throw error;

      if (user?.id) {
        localStorage.removeItem(`cancelled_email_change_${user.id}_${targetEmail}`);
      }
      setPendingEmail(targetEmail);
      setNewEmailInput('');
      setInfoModal({
        isOpen: true,
        type: 'email',
        title: 'Verification Link Sent',
        message: `A verification link has been sent to ${targetEmail}. Please check your email inbox and click the confirmation link to update your email address.`
      });
      showNotification('success', `Verification link sent to ${targetEmail}! Please check your email inbox to confirm.`);
    } catch (err) {
      console.error('Error sending email change link:', err);
      const msg = err.message || '';
      if (
        msg.toLowerCase().includes('already registered') ||
        msg.toLowerCase().includes('already been registered') ||
        msg.toLowerCase().includes('unique constraint') ||
        msg.toLowerCase().includes('already in use')
      ) {
        showNotification('error', 'This email is already registered to another account.');
      } else {
        showNotification('error', toFriendlyError(err, 'Unable to send the verification email right now. Please try again later.'));
      }
    } finally {
      setIsSendingEmailLink(false);
    }
  };

  const handleResendEmailVerification = async () => {
    if (!pendingEmail) return;
    setIsSendingEmailLink(true);
    try {
      const origin = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, '');
      const { error } = await supabase.auth.updateUser(
        { email: pendingEmail },
        { emailRedirectTo: `${origin}/profile` }
      );
      if (error) throw error;
      setInfoModal({
        isOpen: true,
        type: 'email',
        title: 'Verification Link Resent',
        message: `A verification link has been resent to ${pendingEmail}. Please check your email inbox.`
      });
      showNotification('success', `Verification link resent to ${pendingEmail}! Check your inbox.`);
    } catch (err) {
      console.error('Error resending email link:', err);
      showNotification('error', toFriendlyError(err, 'Unable to resend the verification email right now. Please try again later.'));
    } finally {
      setIsSendingEmailLink(false);
    }
  };

  const handleCancelEmailChange = async () => {
    setIsCancellingEmail(true);
    try {
      if (user?.id && pendingEmail) {
        localStorage.setItem(`cancelled_email_change_${user.id}_${pendingEmail}`, 'true');
      }
      setPendingEmail('');
      setNewEmailInput('');
      showNotification('info', 'Email change request cancelled.');
    } catch (err) {
      console.error('Error cancelling email change:', err);
      setPendingEmail('');
      showNotification('info', 'Email change request cancelled.');
    } finally {
      setIsCancellingEmail(false);
    }
  };

  const handleResetPassword = async () => {
    setIsSendingReset(true);
    try {
      const origin = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, '');
      const { error } = await supabase.auth.resetPasswordForEmail(user?.email, {
        redirectTo: `${origin}/reset-password`,
      });
      if (error) throw error;
      setInfoModal({
        isOpen: true,
        type: 'reset',
        title: 'Password Reset Link Sent',
        message: `A secure password reset link has been dispatched to ${user?.email}. Please check your email inbox and follow the instructions to reset your password.`
      });
      showNotification('success', `Password reset instructions sent to ${user?.email}!`);
    } catch (err) {
      console.error('Error sending reset link:', err);
      showNotification('error', toFriendlyError(err, 'Unable to send the password reset email right now. Please try again later.'));
    } finally {
      setIsSendingReset(false);
    }
  };

  return (
    <>
      <div className="max-w-3xl mx-auto space-y-5 animate-fade-in-up pb-12">
      {/* Header bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button 
            type="button"
            onClick={() => window.history.back()} 
            className="p-2 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 rounded-xl shadow-2xs border border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition flex items-center justify-center font-medium text-xs cursor-pointer"
            title="Go back"
          >
            <ArrowLeft className="w-4 h-4 mr-1 text-slate-500" /> Back
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Profile Settings</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Manage your personal information and account credentials</p>
          </div>
        </div>
      </div>

      {/* Global In-app Toast / Notification Banner */}
      {notification && (
        <div className={`p-4 rounded-xl text-xs font-medium border flex items-center justify-between gap-3 shadow-xs animate-in fade-in slide-in-from-top-2 duration-200 ${
          notification.type === 'success' 
            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' 
            : notification.type === 'error'
            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
            : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
        }`}>
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{notification.message}</span>
          </div>
          <button type="button" onClick={() => setNotification(null)} className="text-xs opacity-70 hover:opacity-100 cursor-pointer">✕</button>
        </div>
      )}

      {/* Profile Form Card */}
      <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 rounded-2xl shadow-xs border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="p-6 sm:p-7 space-y-6">
          
          {/* Avatar & Header Section */}
          <div className="flex flex-col sm:flex-row items-center gap-5 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="relative group">
              <div className="w-20 h-20 bg-gradient-to-tr from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-700 rounded-full flex items-center justify-center overflow-hidden border-2 border-white dark:border-slate-700 shadow-xs">
                {profile.avatar ? (
                  <img src={profile.avatar} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-10 h-10 text-slate-400 dark:text-slate-500" />
                )}
              </div>
              <label 
                className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-white backdrop-blur-2xs"
                title="Upload avatar image"
              >
                <Camera className="w-5 h-5" />
                <input type="file" className="hidden" accept="image/*" onChange={handleAvatarChange} />
              </label>
            </div>
            
            <div className="text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{profile.username || 'User Profile'}</h3>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60">
                  <ShieldCheck className="w-3 h-3 mr-0.5" /> Active
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{user?.email}</p>
            </div>
          </div>

          {/* Personal Information */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Personal Information
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Username Input */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Full Name / Username
                </label>
                <input 
                  type="text" 
                  required
                  placeholder="Your display name"
                  className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl p-2.5 text-xs focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition" 
                  value={profile.username} 
                  onChange={e => setProfile({ ...profile, username: e.target.value })} 
                />
              </div>

              {/* Primary Account Email Display */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Primary Account Email
                  </label>
                  <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                    <CheckCircle2 className="w-3 h-3" /> Verified
                  </span>
                </div>
                <div className="relative">
                  <input 
                    type="email" 
                    readOnly 
                    disabled
                    value={user?.email || ''} 
                    className="w-full border border-slate-200 dark:border-slate-700/60 bg-slate-50/80 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 rounded-xl p-2.5 text-xs outline-none cursor-not-allowed select-none"
                  />
                </div>
              </div>
            </div>

            {/* Description / Bio */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Biography / Engineering Role
              </label>
              <textarea 
                rows={3} 
                className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 rounded-xl p-2.5 text-xs focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition" 
                placeholder="e.g. Lead Humanoid Robotics Requirements Engineer..." 
                value={profile.description} 
                onChange={e => setProfile({ ...profile, description: e.target.value })} 
              />
            </div>
          </div>

          <div className="h-px bg-slate-100 dark:bg-slate-800 w-full" />

          {/* Security & Credentials */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Security & Credentials
            </h4>

            {/* Change Email Address Card (Send Change Link) */}
            <div className="bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-4.5 space-y-3.5">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Change Email Address</p>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      (Current: <strong className="font-medium text-slate-700 dark:text-slate-300">{user?.email}</strong>)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Enter your new email address. We will send a confirmation link to verify and activate the change.
                  </p>
                </div>
              </div>

              {/* Pending confirmation indicator if active */}
              {/* Pending Email Notice with Resend and Cancel */}
              {pendingEmail && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/80 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs">
                  <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
                    <Clock className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>
                      Confirmation email sent to <strong className="font-bold text-amber-950 dark:text-white">{pendingEmail}</strong>. Check your inbox.
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isSendingEmailLink || isCancellingEmail}
                      onClick={handleResendEmailVerification}
                      className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-md text-[11px] font-semibold transition shrink-0 cursor-pointer shadow-2xs disabled:opacity-50"
                    >
                      {isSendingEmailLink ? 'Resending...' : 'Resend Link'}
                    </button>
                    <button
                      type="button"
                      disabled={isCancellingEmail || isSendingEmailLink}
                      onClick={handleCancelEmailChange}
                      className="px-2.5 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md text-[11px] font-semibold transition shrink-0 cursor-pointer shadow-2xs disabled:opacity-50"
                    >
                      {isCancellingEmail ? 'Cancelling...' : 'Cancel Request'}
                    </button>
                  </div>
                </div>
              )}

              {/* Email Input & Send Change Link Action */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                <div className="relative flex-1">
                  <input
                    type="email"
                    placeholder="Enter new email address (e.g. user@newdomain.com)"
                    value={newEmailInput}
                    onChange={e => setNewEmailInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSendEmailChangeLink();
                      }
                    }}
                    className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
                <button
                  type="button"
                  disabled={isSendingEmailLink || !newEmailInput.trim()}
                  onClick={handleSendEmailChangeLink}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition shadow-2xs cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                >
                  {isSendingEmailLink ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending Link...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Change Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Password Reset Card (Send Reset Link) */}
            <div className="bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-4.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Password Reset</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    We will send a secure password reset link to your registered email address ({user?.email}).
                  </p>
                </div>
              </div>
              <button 
                type="button" 
                disabled={isSendingReset}
                onClick={handleResetPassword} 
                className="px-3.5 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700/70 transition shadow-2xs cursor-pointer shrink-0 disabled:opacity-50 flex items-center gap-1.5"
              >
                {isSendingReset ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Sending Link...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Send Reset Link</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="h-px bg-slate-100 dark:bg-slate-800 w-full" />

          {/* Feedback & System Improvement */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Feedback & System Support
            </h4>
            
            <div className="bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Share Your Feedback</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Help us improve HumanoidReqSpecApp. Share your suggestions, report issues, or propose new AI verification features.
                  </p>
                </div>
              </div>
              <Link
                to="/feedback" 
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700/70 transition shadow-2xs cursor-pointer shrink-0"
              >
                <span>Give Feedback</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-end pt-2">
            <button 
              type="submit" 
              disabled={isSaving} 
              className="flex items-center px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs transition shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 mr-2 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5 mr-2" /> Save Profile
                </>
              )}
            </button>
          </div>

        </div>
      </form>
    </div>

    {/* Security Link Confirmation Modal (Outside animated container for full-screen backdrop blur) */}
    {infoModal.isOpen && (
      <div 
        className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={() => setInfoModal({ isOpen: false, type: 'reset', title: '', message: '' })}
      >
        <div 
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                {infoModal.type === 'reset' ? <KeyRound className="w-5 h-5" /> : <Mail className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{infoModal.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Security Notification</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setInfoModal({ isOpen: false, type: 'reset', title: '', message: '' })}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800">
            {infoModal.message}
          </p>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => setInfoModal({ isOpen: false, type: 'reset', title: '', message: '' })}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs shadow-xs transition cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      </div>
    )}
  </>
);
}
