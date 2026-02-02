 import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
 import { logger } from '@/lib/logger';

export function useBuilderPendingActions() {
  const { profile } = useAuth();
  const [pendingCount, setPendingCount] = useState(0);

   const fetchPendingCount = useCallback(async () => {
     if (!profile || profile.role !== 'builder') {
       setPendingCount(0);
       return;
     }

    try {
      // Get builder's job IDs
      const { data: jobs } = await supabase
        .from('jobs')
        .select('id')
        .eq('builder_id', profile.id);

      if (!jobs || jobs.length === 0) {
        setPendingCount(0);
        return;
      }

      const jobIds = jobs.map(j => j.id);

       // Parallel fetch all pending counts
       const [bidsResult, visitsResult, timeLogsResult] = await Promise.all([
         supabase
           .from('bids')
           .select('id', { count: 'exact', head: true })
           .in('job_id', jobIds)
           .eq('status', 'pending'),
         supabase
           .from('site_visit_requests')
           .select('id', { count: 'exact', head: true })
           .in('job_id', jobIds)
           .eq('status', 'pending'),
         supabase
           .from('time_logs')
           .select('id', { count: 'exact', head: true })
           .in('job_id', jobIds)
           .eq('status', 'pending'),
       ]);

       const total = (bidsResult.count || 0) + (visitsResult.count || 0) + (timeLogsResult.count || 0);
      setPendingCount(total);
    } catch (error) {
       logger.error('Error fetching pending actions:', error);
    }
   }, [profile]);
 
   useEffect(() => {
     if (!profile || profile.role !== 'builder') return;
 
     fetchPendingCount();
 
     // Single channel for all realtime updates
     const channel = supabase
       .channel('builder-pending-actions')
       .on(
         'postgres_changes',
         { event: '*', schema: 'public', table: 'bids' },
         fetchPendingCount
       )
       .on(
         'postgres_changes',
         { event: '*', schema: 'public', table: 'site_visit_requests' },
         fetchPendingCount
       )
       .on(
         'postgres_changes',
         { event: '*', schema: 'public', table: 'time_logs' },
         fetchPendingCount
       )
       .subscribe();
 
     return () => {
       supabase.removeChannel(channel);
     };
   }, [profile, fetchPendingCount]);

  return { pendingCount, refreshPendingCount: fetchPendingCount };
}
