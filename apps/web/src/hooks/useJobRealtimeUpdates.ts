 import { useEffect, useRef } from 'react';
 import { supabase } from '@/integrations/supabase/client';
 import { logger } from '@/lib/logger';
 
 /**
  * Hook to subscribe to realtime updates for a specific job
  * Triggers a callback when any relevant table changes for this job
  */
 export function useJobRealtimeUpdates(
   jobId: string | undefined,
   onUpdate: () => void,
   enabled: boolean = true
 ) {
   const callbackRef = useRef(onUpdate);
   
   // Keep callback ref updated
   useEffect(() => {
     callbackRef.current = onUpdate;
   }, [onUpdate]);
 
   useEffect(() => {
     if (!jobId || !enabled) return;
 
     // Debounce multiple rapid changes
     let debounceTimer: NodeJS.Timeout | null = null;
     const debouncedCallback = () => {
       if (debounceTimer) clearTimeout(debounceTimer);
       debounceTimer = setTimeout(() => {
         logger.info(`Realtime update for job ${jobId}`);
         callbackRef.current();
       }, 300);
     };
 
     // Subscribe to all job-related tables
     const channel = supabase
       .channel(`job-updates-${jobId}`)
       // Job milestones (completion requests, approvals)
       .on(
         'postgres_changes',
         {
           event: '*',
           schema: 'public',
           table: 'job_milestones',
           filter: `job_id=eq.${jobId}`,
         },
         debouncedCallback
       )
       // Bids (new bids, status changes)
       .on(
         'postgres_changes',
         {
           event: '*',
           schema: 'public',
           table: 'bids',
           filter: `job_id=eq.${jobId}`,
         },
         debouncedCallback
       )
       // Time logs (submissions, approvals)
       .on(
         'postgres_changes',
         {
           event: '*',
           schema: 'public',
           table: 'time_logs',
           filter: `job_id=eq.${jobId}`,
         },
         debouncedCallback
       )
       // Variations
       .on(
         'postgres_changes',
         {
           event: '*',
           schema: 'public',
           table: 'job_variations',
           filter: `job_id=eq.${jobId}`,
         },
         debouncedCallback
       )
       // Site visit requests
       .on(
         'postgres_changes',
         {
           event: '*',
           schema: 'public',
           table: 'site_visit_requests',
           filter: `job_id=eq.${jobId}`,
         },
         debouncedCallback
       )
       // Job completion requests (hourly jobs)
       .on(
         'postgres_changes',
         {
           event: '*',
           schema: 'public',
           table: 'job_completion_requests',
           filter: `job_id=eq.${jobId}`,
         },
         debouncedCallback
       )
       // Job disputes/issues
       .on(
         'postgres_changes',
         {
           event: '*',
           schema: 'public',
           table: 'job_issues',
           filter: `job_id=eq.${jobId}`,
         },
         debouncedCallback
       )
       // Job status changes
       .on(
         'postgres_changes',
         {
           event: 'UPDATE',
           schema: 'public',
           table: 'jobs',
           filter: `id=eq.${jobId}`,
         },
         debouncedCallback
       )
      .subscribe((status, err?) => {
        if (status === 'SUBSCRIBED') {
          logger.info(`Subscribed to realtime updates for job ${jobId}`);
        } else if (status === 'CHANNEL_ERROR') {
          if (err) {
            logger.error(`Failed to subscribe to realtime updates for job ${jobId}`, err);
          } else {
            // Connection closed or transient error; realtime may reconnect
            logger.warn(
              `Realtime connection lost for job ${jobId}; updates may resume when reconnected.`
            );
          }
        }
      });
 
     return () => {
       if (debounceTimer) clearTimeout(debounceTimer);
       supabase.removeChannel(channel);
     };
   }, [jobId, enabled]);
 }