import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Job, Bid } from '@/lib/types';
import { logger } from '@/lib/logger';

interface CompletedJobForReview {
  job: Job;
  subcontractorName: string;
  hasReviewed: boolean;
}

interface DashboardStats {
  activeJobs: number;
  totalBids: number;
  completedJobs: number;
}

interface UseBuilderDashboardResult {
  jobs: Job[];
  recentBids: (Bid & { job: Job })[];
  pendingReviews: CompletedJobForReview[];
  stats: DashboardStats;
  loading: boolean;
  refresh: () => Promise<void>;
}

export function useBuilderDashboard(profileId: string | undefined): UseBuilderDashboardResult {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [recentBids, setRecentBids] = useState<(Bid & { job: Job })[]>([]);
  const [pendingReviews, setPendingReviews] = useState<CompletedJobForReview[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    activeJobs: 0,
    totalBids: 0,
    completedJobs: 0,
  });
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = useCallback(async () => {
    if (!profileId) {
      setLoading(false);
      return;
    }

    try {
      // Single query to get all jobs - we'll derive stats from this
      const { data: allJobs } = await supabase
        .from('jobs')
        .select('*')
        .eq('builder_id', profileId)
        .order('created_at', { ascending: false });

      if (!allJobs || allJobs.length === 0) {
        setJobs([]);
        setRecentBids([]);
        setPendingReviews([]);
        setStats({ activeJobs: 0, totalBids: 0, completedJobs: 0 });
        setLoading(false);
        return;
      }

      // Set recent jobs (limit 5)
      setJobs(allJobs.slice(0, 5) as Job[]);

      // Calculate stats from the single jobs query
      const activeCount = allJobs.filter(j => j.status === 'open').length;
      const completedCount = allJobs.filter(j => j.status === 'completed').length;
      const completedJobs = allJobs.filter(j => j.status === 'completed');
      const jobIds = allJobs.map(j => j.id);
      const completedJobIds = completedJobs.map(j => j.id);

      // Parallel fetch: bids, completed jobs with subcontractor info, and reviews
      const [bidsResult, completedWithSubResult, reviewsResult] = await Promise.all([
        // Fetch bids with job info
        supabase
          .from('bids')
          .select('*, job:jobs(*)')
          .in('job_id', jobIds)
          .order('created_at', { ascending: false })
          .limit(5),
        
        // Fetch completed jobs with accepted bid subcontractor info
        completedJobIds.length > 0
          ? supabase
              .from('jobs')
              .select('*, accepted_bid:bids(id, subcontractor:profiles!bids_subcontractor_id_fkey(id, full_name, company_name))')
              .in('id', completedJobIds)
          : Promise.resolve({ data: [] }),
        
        // Fetch existing reviews by this builder
        completedJobIds.length > 0
          ? supabase
              .from('reviews')
              .select('job_id')
              .eq('reviewer_id', profileId)
              .in('job_id', completedJobIds)
          : Promise.resolve({ data: [] }),
      ]);

      // Process bids
      if (bidsResult.data) {
        setRecentBids(bidsResult.data as (Bid & { job: Job })[]);
      }

      // Count total bids
      const totalBidsCount = bidsResult.data?.length || 0;

      // Process pending reviews
      const reviewedJobIds = new Set((reviewsResult.data || []).map(r => r.job_id));
      
      const pendingReviewJobs: CompletedJobForReview[] = (completedWithSubResult.data || [])
        .filter(job => !reviewedJobIds.has(job.id))
        .map(job => {
          const acceptedBid = (job.accepted_bid as any[])?.find((b: any) => b.subcontractor);
          return {
            job: job as Job,
            subcontractorName: acceptedBid?.subcontractor?.company_name || acceptedBid?.subcontractor?.full_name || 'Subcontractor',
            hasReviewed: false,
          };
        });

      setPendingReviews(pendingReviewJobs);

      // Set stats
      setStats({
        activeJobs: activeCount,
        totalBids: totalBidsCount,
        completedJobs: completedCount,
      });

    } catch (error) {
      logger.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }, [profileId]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  return {
    jobs,
    recentBids,
    pendingReviews,
    stats,
    loading,
    refresh: fetchDashboardData,
  };
}
