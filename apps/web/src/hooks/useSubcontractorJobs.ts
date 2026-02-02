 import { useState, useEffect, useCallback } from 'react';
 import { supabase } from '@/integrations/supabase/client';
 import { logger } from '@/lib/logger';
 import { type TradeType } from '@/lib/types';
 
 interface JobWithBid {
   id: string;
   title: string;
   description: string;
   trade_type: TradeType;
   location: string;
   budget_min: number;
   budget_max: number;
   status: string;
   created_at: string;
   start_date: string | null;
   end_date: string | null;
   bid_amount: number;
   bid_id: string;
   builder_name: string | null;
   builder_company: string | null;
 }
 
 interface MilestoneInfo {
   job_id: string;
   total: number;
   completed: number;
   pending_approval: number;
 }
 
 export function useSubcontractorJobs(profileId: string | undefined) {
   const [activeJobs, setActiveJobs] = useState<JobWithBid[]>([]);
   const [completedJobs, setCompletedJobs] = useState<JobWithBid[]>([]);
   const [milestones, setMilestones] = useState<Record<string, MilestoneInfo>>({});
   const [loading, setLoading] = useState(true);
 
   const fetchJobs = useCallback(async () => {
     if (!profileId) {
       setLoading(false);
       return;
     }
 
     try {
       // Fetch accepted bids with job details in a single query
       const { data: bids, error } = await supabase
         .from('bids')
         .select(`
           id,
           amount,
           jobs!inner (
             id,
             title,
             description,
             trade_type,
             location,
             budget_min,
             budget_max,
             status,
             created_at,
             start_date,
             end_date,
             builder_id
           )
         `)
         .eq('subcontractor_id', profileId)
         .eq('status', 'accepted');
 
       if (error) throw error;
 
       if (!bids || bids.length === 0) {
         setActiveJobs([]);
         setCompletedJobs([]);
         setMilestones({});
         setLoading(false);
         return;
       }
 
       // Extract unique builder IDs and job IDs
       const builderIds = [...new Set(bids.map(b => (b.jobs as any)?.builder_id).filter(Boolean))];
       const jobIds = bids.map(b => (b.jobs as any)?.id).filter(Boolean);
       const activeJobIds = bids
         .filter(b => (b.jobs as any)?.status === 'in_progress')
         .map(b => (b.jobs as any)?.id);
 
       // Parallel fetch: builders and milestones
       const [buildersResult, milestonesResult] = await Promise.all([
         builderIds.length > 0
           ? supabase
               .from('profiles')
               .select('id, full_name, company_name')
               .in('id', builderIds)
           : Promise.resolve({ data: [] }),
         activeJobIds.length > 0
           ? supabase
               .from('job_milestones')
               .select('id, job_id, status')
               .in('job_id', activeJobIds)
           : Promise.resolve({ data: [] }),
       ]);
 
       // Build builder map
       const builderMap: Record<string, { full_name: string | null; company_name: string | null }> = {};
       (buildersResult.data || []).forEach(b => {
         builderMap[b.id] = { full_name: b.full_name, company_name: b.company_name };
       });
 
       // Transform jobs
       const jobs: JobWithBid[] = bids.map(b => {
         const job = b.jobs as any;
         const builder = builderMap[job.builder_id];
         return {
           id: job.id,
           title: job.title,
           description: job.description,
           trade_type: job.trade_type,
           location: job.location,
           budget_min: job.budget_min,
           budget_max: job.budget_max,
           status: job.status,
           created_at: job.created_at,
           start_date: job.start_date,
           end_date: job.end_date,
           bid_amount: b.amount,
           bid_id: b.id,
           builder_name: builder?.full_name || null,
           builder_company: builder?.company_name || null,
         };
       });
 
       // Separate active and completed
       const active = jobs.filter(j => j.status === 'in_progress');
       const completed = jobs.filter(j => j.status === 'completed');
 
       setActiveJobs(active);
       setCompletedJobs(completed);
 
       // Build milestone info
       if (milestonesResult.data) {
         const milestoneInfo: Record<string, MilestoneInfo> = {};
         activeJobIds.forEach(jobId => {
           const jobMilestones = milestonesResult.data.filter(m => m.job_id === jobId);
           milestoneInfo[jobId] = {
             job_id: jobId,
             total: jobMilestones.length,
             completed: jobMilestones.filter(m => m.status === 'paid').length,
             pending_approval: jobMilestones.filter(m => m.status === 'pending_approval').length,
           };
         });
         setMilestones(milestoneInfo);
       }
     } catch (error) {
       logger.error('Error fetching subcontractor jobs:', error);
     } finally {
       setLoading(false);
     }
   }, [profileId]);
 
   useEffect(() => {
     fetchJobs();
   }, [fetchJobs]);
 
   return {
     activeJobs,
     completedJobs,
     milestones,
     loading,
     refresh: fetchJobs,
   };
 }