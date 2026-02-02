import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { logger } from '@/lib/logger';

export interface BuilderSubscriptionStatus {
  current_tier: 'starter' | 'pro' | 'premium';
  required_tier: 'starter' | 'pro' | 'premium';
  job_count: number;
  monthly_volume: number;
  trial_days_remaining: number;
  can_post_jobs: boolean;
  upgrade_reason: string | null;
  subscription_active: boolean;
  subscription_ends: string | null;
  has_overdue_payments?: boolean;
  has_pending_reviews?: boolean;
}

export function useBuilderSubscription() {
  const { profile } = useAuth();
  const [status, setStatus] = useState<BuilderSubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchStatus() {
      if (!profile || profile.role !== 'builder') {
        setLoading(false);
        return;
      }

      try {
        const { data, error: rpcError } = await supabase.rpc('get_builder_subscription_status', {
          builder_profile_id: profile.id
        });

        if (rpcError) throw rpcError;
        
        const result = data as unknown as BuilderSubscriptionStatus & { error?: string };
        
        if (result?.error) {
          setError(result.error);
        } else {
          setStatus(result);
        }
      } catch (err) {
        logger.error('Error fetching builder subscription status:', err);
        setError('Failed to load subscription status');
      } finally {
        setLoading(false);
      }
    }

    fetchStatus();
  }, [profile]);

  const refresh = async () => {
    if (!profile) return;
    setLoading(true);
    
    try {
      const { data, error: rpcError } = await supabase.rpc('get_builder_subscription_status', {
        builder_profile_id: profile.id
      });

      if (rpcError) throw rpcError;
      
      const result = data as unknown as BuilderSubscriptionStatus & { error?: string };
      
      if (result?.error) {
        setError(result.error);
      } else {
        setStatus(result);
      }
    } catch (err) {
      logger.error('Error refreshing builder subscription status:', err);
    } finally {
      setLoading(false);
    }
  };

  return { status, loading, error, refresh };
}
