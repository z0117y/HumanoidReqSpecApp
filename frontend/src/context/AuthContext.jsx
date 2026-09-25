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

      const { data, error } = await promiseTimeout(queryPromise, 8000);

      if (error) {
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
        const getSessionPromise = supabase.auth.getSession();
        const { data: { session } = {}, error: sessionError } = await promiseTimeout(getSessionPromise, 10000);
        if (sessionError) {
          console.error('getSession error:', sessionError);
        }
        if (session) {
          const profile = await fetchProfile(session.user.id, session.user.email);
          setUser(profile);
        } else {
          setUser(null);
        }
      } catch (err) {
        console.warn('initSession timed out or failed:', err.message);
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            setUser({ id: session.user.id, email: session.user.email, name: session.user.email.split('@')[0] });
          } else {
            setUser(null);
          }
        } catch {
          setUser(null);
        }
      } finally {
        setLoading(false);
      }
    };

    initSession();

    // Safety fallback: guarantee loading is disabled after 12 seconds
    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 12000);

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      try {
        if (session) {
          const profile = await fetchProfile(session.user.id, session.user.email);
          setUser(profile);
        } else {
          setUser(null);
        }
      } catch (err) {
        console.error('onAuthStateChange error:', err);
      } finally {
        setLoading(false);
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
      const { data, error } = await supabase
        .from('profiles')
        .select('email')
        .eq('username', email)
        .single();

      if (error || !data) {
        throw new Error('Username not found. Please register or check your spelling.');
      }
      email = data.email;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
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
    return true;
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

