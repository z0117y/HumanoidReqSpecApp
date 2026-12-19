import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

const AuthContext = createContext();

const promiseTimeout = (promise, ms) => {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Database query timed out (possibly blocked by an ad-blocker or network proxy)"));
    }, ms);
    promise.then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Helper to fetch profile data from DB
  const fetchProfile = async (uuid, email) => {
    try {
      const queryPromise = supabase
        .from('profiles')
        .select('*')
        .eq('id', uuid)
        .single();

      const { data, error } = await promiseTimeout(queryPromise, 2500);

      if (error || !data) {
        return {
          id: uuid,
          email: email,
          name: email.split('@')[0],
          avatarUrl: '',
          description: '',
        };
      }
      return {
        id: uuid,
        email: email,
        name: data.username || email.split('@')[0],
        avatarUrl: data.profile_image_url || '',
        description: data.description || '',
      };
    } catch (err) {
      console.warn('fetchProfile timeout/error, using fallback auth profile:', err.message);
      return {
        id: uuid,
        email: email,
        name: email.split('@')[0],
        avatarUrl: '',
        description: '',
      };
    }
  };

  useEffect(() => {
    // Check active session on mount
    const initSession = async () => {
      try {
        const { data: { session } = {}, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) {
          console.error('getSession error:', sessionError);
        }
        if (session) {
          // 1. Instant optimistic profile from session / localStorage cache
          let cachedProfile = null;
          try {
            const raw = localStorage.getItem(`auth_profile_${session.user.id}`);
            if (raw) cachedProfile = JSON.parse(raw);
          } catch {
            /* ignore invalid cached profile */
          }

          const optimisticUser = cachedProfile || {
            id: session.user.id,
            email: session.user.email,
            name: session.user.user_metadata?.username || session.user.user_metadata?.name || session.user.email.split('@')[0],
            avatarUrl: session.user.user_metadata?.avatar_url || '',
            description: ''
          };
          setUser(optimisticUser);
          setLoading(false); // Unblock app rendering immediately (<10ms)!

          // 2. Fetch fresh profile silently in background
          fetchProfile(session.user.id, session.user.email).then(freshProfile => {
            if (freshProfile) {
              setUser(freshProfile);
              try {
                localStorage.setItem(`auth_profile_${session.user.id}`, JSON.stringify(freshProfile));
              } catch {
            /* ignore invalid cached profile */
          }
            }
          });
          return;
        } else {
          setUser(null);
        }
      } catch (err) {
        console.warn('initSession timed out or failed:', err.message);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    initSession();

    // Safety fallback: guarantee loading is disabled after 3 seconds
    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 3000);

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      try {
        if (session) {
          let cachedProfile = null;
          try {
            const raw = localStorage.getItem(`auth_profile_${session.user.id}`);
            if (raw) cachedProfile = JSON.parse(raw);
          } catch {
            /* ignore invalid cached profile */
          }

          const optimisticUser = cachedProfile || {
            id: session.user.id,
            email: session.user.email,
            name: session.user.user_metadata?.username || session.user.user_metadata?.name || session.user.email.split('@')[0],
            avatarUrl: session.user.user_metadata?.avatar_url || '',
            description: ''
          };
          setUser(optimisticUser);

          fetchProfile(session.user.id, session.user.email).then(freshProfile => {
            if (freshProfile) {
              setUser(freshProfile);
              try {
                localStorage.setItem(`auth_profile_${session.user.id}`, JSON.stringify(freshProfile));
              } catch {
            /* ignore invalid cached profile */
          }
            }
          });
        } else {
          setUser(null);
        }
      } catch (err) {
        console.error('onAuthStateChange profile error:', err);
      }
    });

    return () => {
      clearTimeout(safetyTimer);
      subscription.unsubscribe();
    };
  }, []);

  const login = async (emailOrUsername, password) => {
    let email = emailOrUsername.trim();

    // If input is a username (does not contain '@')
    if (!email.includes('@')) {
      let resolvedEmail = null;
      try {
        const { data: rpcEmail, error: rpcErr } = await supabase.rpc('get_email_by_username', { uname: email });
        if (!rpcErr && rpcEmail) {
          resolvedEmail = rpcEmail;
        }
      } catch {
        // Fallback below if RPC not yet deployed
      }

      if (!resolvedEmail) {
        const { data, error } = await supabase
          .from('profiles')
          .select('email')
          .eq('username', email)
          .single();
        if (!error && data?.email) {
          resolvedEmail = data.email;
        }
      }

      if (!resolvedEmail) {
        throw new Error('Username not found. Please register or check your spelling.');
      }
      email = resolvedEmail;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;

    // Strict Email Verification Enforcement (UAT-01 Fix)
    if (data.user && !data.user.email_confirmed_at && !data.user.confirmed_at) {
      await supabase.auth.signOut();
      const unverifiedError = new Error('EMAIL_NOT_VERIFIED');
      unverifiedError.email = email;
      throw unverifiedError;
    }

    return true;
  };

  const register = async (name, email, password) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name: name,
        },
      },
    });
    if (error) throw error;
    return data;
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  const refreshProfile = async () => {
    if (user) {
      const updated = await fetchProfile(user.id, user.email);
      setUser(updated);
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, loading, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

