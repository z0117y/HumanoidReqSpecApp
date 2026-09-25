import React, { useState, useEffect } from 'react';
import { Camera, Save, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../supabaseClient';

export default function Profile() {
  const { user, refreshProfile } = useAuth();
  
  const [profile, setProfile] = useState({
    username: user?.name || '',
    email: user?.email || '',
    description: user?.description || '',
    avatar: user?.avatarUrl || null
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setProfile({
        username: user.name || '',
        email: user.email || '',
        description: user.description || '',
        avatar: user.avatarUrl || null
      });
    }
  }, [user]);

  const handleAvatarChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      const imgUrl = URL.createObjectURL(file);
      setProfile({...profile, avatar: imgUrl});
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      let avatarUrl = profile.avatar;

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

      const { error } = await supabase
        .from('profiles')
        .update({
          username: profile.username,
          profile_image_url: avatarUrl,
          description: profile.description
        })
        .eq('id', user.id);

      if (error) throw error;

      if (refreshProfile) {
        await refreshProfile();
      }

      setSelectedFile(null);
      alert("Profile saved successfully!");
    } catch (err) {
      console.error('Error saving profile:', err);
      alert("Error saving profile: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetPassword = async () => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(profile.email, {
        redirectTo: window.location.origin + '/reset-password',
      });
      if (error) throw error;
      alert("Password reset link sent to your email!");
    } catch (err) {
      console.error('Error sending reset link:', err);
      alert("Failed to send reset link: " + err.message);
    }
  };


  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in-up pb-20">
      <div className="flex items-center space-x-4 mb-4">
        <button onClick={() => window.history.back()} className="p-2 bg-white dark:bg-slate-800 text-gray-600 dark:text-slate-300 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700 transition flex items-center justify-center font-medium text-sm cursor-pointer">
          <span className="mr-1">&larr;</span> Back
        </button>
        <h2 className="text-2xl font-semibold text-gray-900 dark:text-white tracking-tight">Profile Settings</h2>
      </div>

      <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-200 dark:border-slate-800 overflow-hidden">
        <div className="p-8 space-y-8">
          
          {/* Avatar Section */}
          <div className="flex flex-col sm:flex-row items-center gap-6 pb-6 border-b border-gray-100 dark:border-slate-800">
            <div className="relative group">
              <div className="w-24 h-24 bg-gray-200 dark:bg-slate-800 rounded-full flex items-center justify-center overflow-hidden border-4 border-white dark:border-slate-700 shadow-sm">
                {profile.avatar ? (
                  <img src={profile.avatar} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-12 h-12 text-gray-400 dark:text-slate-500" />
                )}
              </div>
              <label className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-white">
                <Camera className="w-6 h-6" />
                <input type="file" className="hidden" accept="image/*" onChange={handleAvatarChange} />
              </label>
            </div>
            <div className="text-center sm:text-left">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">{profile.username}</h3>
              <p className="text-sm text-gray-500 dark:text-slate-400">{profile.email}</p>
            </div>
          </div>

          {/* Personal Information */}
          <div className="space-y-5">
            <h4 className="text-sm font-bold text-gray-800 dark:text-slate-100 uppercase tracking-wider">Personal Information</h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Username</label>
                <input type="text" className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg p-2.5 text-sm focus:ring-1 focus:ring-blue-500 outline-none" value={profile.username} onChange={e => setProfile({...profile, username: e.target.value})} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Email Address</label>
                <input type="email" required className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 rounded-lg p-2.5 text-sm focus:ring-1 focus:ring-blue-500 outline-none" value={profile.email} onChange={e => setProfile({...profile, email: e.target.value})} />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1">Profile Description</label>
              <textarea rows={3} className="w-full border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-500 rounded-lg p-2.5 text-sm focus:ring-1 focus:ring-blue-500 outline-none" placeholder="Tell us about your role..." value={profile.description} onChange={e => setProfile({...profile, description: e.target.value})} />
            </div>
          </div>

          <div className="h-px bg-gray-100 dark:bg-slate-800 w-full" />

          {/* Change Password */}
          <div className="space-y-5">
            <h4 className="text-sm font-bold text-gray-800 dark:text-slate-100 uppercase tracking-wider">Password Management</h4>
            
            <div className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-gray-800 dark:text-slate-100">Password Reset</p>
                <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">We will send a password reset link to your registered email address.</p>
              </div>
              <button type="button" onClick={handleResetPassword} className="px-4 py-2 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 text-gray-700 dark:text-slate-200 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-slate-600 transition shadow-sm cursor-pointer shrink-0">
                Send Reset Link
              </button>
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex justify-end pt-4">
            <button type="submit" disabled={isSaving} className="flex items-center px-6 py-2.5 bg-blue-600 text-white font-semibold rounded-lg text-sm hover:bg-blue-700 transition shadow-sm disabled:opacity-50 cursor-pointer">
              {isSaving ? 'Saving...' : <><Save className="w-4 h-4 mr-2" /> Save Changes</>}
            </button>
          </div>

        </div>
      </form>
    </div>
  );
}
