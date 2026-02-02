import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

interface Profile {
  id: string;
  user_id: string;
  role: 'builder' | 'subcontractor';
  full_name: string;
  email: string;
  phone: string | null;
  company_name: string | null;
  abn: string | null;
  builder_license_number?: string | null;
  bio?: string | null;
  next_commission_discount_multiplier?: number | null;
  next_commission_discount_reason?: string | null;
  created_at: string;
  updated_at: string;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  hasDualAccess: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasDualAccess, setHasDualAccess] = useState(false);
  const [initializedRef] = useState({ current: false });
  const [fetchingRef] = useState({ current: false });

  const fetchProfileAndDualAccess = async (userId: string) => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    
    try {
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      
      if (profileError) {
        logger.error('Error fetching profile:', profileError);
        setProfile(null);
        setHasDualAccess(false);
        return;
      }
      
      setProfile(profileData as Profile | null);
      
      if (profileData) {
        const { data: dualData } = await supabase
          .from('dual_access_users')
          .select('id')
          .eq('profile_id', profileData.id)
          .maybeSingle();
        
        setHasDualAccess(!!dualData);
      } else {
        setHasDualAccess(false);
      }
    } finally {
      fetchingRef.current = false;
    }
  };

  const refreshProfile = async () => {
    if (user) {
      fetchingRef.current = false; // Allow refresh
      await fetchProfileAndDualAccess(user.id);
    }
  };

  useEffect(() => {
    // Get initial session once
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (initializedRef.current) return;
      initializedRef.current = true;
      
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        fetchProfileAndDualAccess(session.user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    // Listen for auth changes - only respond to actual auth events, not tab visibility
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        // Skip initial session event if we already handled it
        if (event === 'INITIAL_SESSION' && initializedRef.current) return;
        
        // Only respond to actual auth changes, not visibility-triggered events
        const isRealAuthChange = ['SIGNED_IN', 'SIGNED_OUT', 'TOKEN_REFRESHED', 'USER_UPDATED', 'PASSWORD_RECOVERY'].includes(event);
        
        if (!isRealAuthChange) return;
        
        setSession(newSession);
        setUser(newSession?.user ?? null);
        
        if (newSession?.user) {
          fetchProfileAndDualAccess(newSession.user.id);
        } else {
          setProfile(null);
          setHasDualAccess(false);
        }
        
        setLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setHasDualAccess(false);
  };

  return (
    <AuthContext.Provider value={{ user, session, profile, loading, hasDualAccess, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
