import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { logger } from '@/lib/logger';

export function useSubcontractorPendingActions() {
  const { profile } = useAuth();
  const [pendingBidsCount, setPendingBidsCount] = useState(0);
  const [pendingJobsCount, setPendingJobsCount] = useState(0);

  const fetchPendingCounts = useCallback(async () => {
    if (!profile || profile.role !== 'subcontractor') {
      setPendingBidsCount(0);
      setPendingJobsCount(0);
      return;
    }

    try {
      // Fetch unread notifications relevant to bids and jobs
      const [bidNotificationsResult, jobNotificationsResult] = await Promise.all([
        // For My Bids: bid acceptance/rejection notifications
        supabase
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', profile.user_id)
          .eq('read', false)
          .in('type', ['bid_accepted', 'bid_rejected', 'private_job_invite']),
        // For My Jobs: milestone/variation/timesheet notifications
        supabase
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', profile.user_id)
          .eq('read', false)
          .in('type', [
            'milestone_approved', 
            'milestone_paid', 
            'milestone_disputed', 
            'variation_approved', 
            'variation_rejected', 
            'time_log_approved', 
            'time_log_rejected', 
            'job_completion_approved'
          ]),
      ]);

      setPendingBidsCount(bidNotificationsResult.count || 0);
      setPendingJobsCount(jobNotificationsResult.count || 0);
    } catch (error) {
      logger.error('Error fetching subcontractor pending actions:', error);
    }
  }, [profile]);

  useEffect(() => {
    if (!profile || profile.role !== 'subcontractor') return;

    fetchPendingCounts();

    // Realtime updates for notifications - filter by user_id for efficiency
    const channel = supabase
      .channel(`subcontractor-pending-actions-${profile.user_id}`)
      .on(
        'postgres_changes',
        { 
          event: '*', 
          schema: 'public', 
          table: 'notifications',
          filter: `user_id=eq.${profile.user_id}`
        },
        () => {
          // Small delay to ensure DB write is complete before refetching
          setTimeout(fetchPendingCounts, 100);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile, fetchPendingCounts]);

  return { 
    pendingBidsCount, 
    pendingJobsCount, 
    refreshPendingCounts: fetchPendingCounts 
  };
}
