import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { User } from '@/types/database';
import { Session } from '@supabase/supabase-js';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: any }>;
  signUp: (email: string, password: string, name: string) => Promise<{ error?: any }>;
  signOut: () => Promise<{ error?: any }>;
}

// Test accounts for demo purposes
const TEST_ACCOUNTS = {
  'of@thisismerci.com': {
    password: '1234',
    user: {
      id: 'test-admin-001',
      role: 'admin' as const,
      name: 'Admin User',
      email: 'of@thisismerci.com',
      status: 'active' as const,
      created_at: new Date().toISOString(),
    }
  }
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // If Supabase is not configured, set loading to false immediately
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        fetchUserProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setSession(session);
        if (session?.user) {
          await fetchUserProfile(session.user.id);
        } else {
          setUser(null);
          setLoading(false);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    // This effect is now handled above with the configuration check
  }, []);

  const fetchUserProfile = async (userId: string) => {
    if (!supabase) return;
    
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) throw error;
      setUser(data);
    } catch (error) {
      console.error('Error fetching user profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const signIn = async (email: string, password: string) => {
    if (!supabase) {
      // Check test accounts when Supabase is not configured
      const testAccount = TEST_ACCOUNTS[email as keyof typeof TEST_ACCOUNTS];
      if (testAccount && testAccount.password === password) {
        // Simulate successful login with test account
        const mockSession = {
          access_token: 'test-token',
          refresh_token: 'test-refresh',
          expires_in: 3600,
          token_type: 'bearer',
          user: {
            id: testAccount.user.id,
            email: testAccount.user.email,
            created_at: testAccount.user.created_at,
          }
        } as Session;
        
        setSession(mockSession);
        setUser(testAccount.user);
        setLoading(false);
        return { error: null };
      }
      
      return { error: { message: 'Invalid credentials or Supabase not configured.' } };
    }
    
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const signUp = async (email: string, password: string, name: string) => {
    if (!supabase) {
      return { error: { message: 'Supabase not configured. Please set up your environment variables.' } };
    }
    
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (!error && data.user) {
      // Create user profile
      await supabase.from('users').insert({
        id: data.user.id,
        name,
        email,
        role: 'customer',
        status: 'active',
      });
    }

    return { error };
  };

  const signOut = async () => {
    if (!supabase) {
      return { error: { message: 'Supabase not configured.' } };
    }
    
    const { error } = await supabase.auth.signOut();
    return { error };
  };

  const value = {
    session,
    user,
    loading,
    signIn,
    signUp,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}