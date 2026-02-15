import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface PendingApprovals {
  pendingTimeLogsCount: number;
  pendingMilestonesCount: number;
  pendingTimeLogsAmount: number;
  pendingMilestonesAmount: number;
  hasPendingApprovals: boolean;
  pendingJobIds: string[];
}

export function useBuilderPendingApprovals(profileId: string | undefined) {
  const [approvals, setApprovals] = useState<PendingApprovals>({
    pendingTimeLogsCount: 0,
    pendingMilestonesCount: 0,
    pendingTimeLogsAmount: 0,
    pendingMilestonesAmount: 0,
    hasPendingApprovals: false,
    pendingJobIds: [],
  });
  const [loading, setLoading] = useState(true);

  const checkApprovals = useCallback(async () => {
    if (!profileId) {
      setLoading(false);
      return;
    }

    try {
      const [timeLogsResult, milestonesResult] = await Promise.all([
        // Get pending time logs for builder's jobs
        supabase
          .from('time_logs')
          .select('id, total_amount, hours_worked, job_id, jobs!inner(builder_id)')
          .eq('status', 'pending')
          .eq('jobs.builder_id', profileId),
        
        // Get milestones awaiting approval (work_complete status)
        supabase
          .from('job_milestones')
          .select('id, amount, job_id, jobs!inner(builder_id)')
          .eq('status', 'work_complete')
          .eq('jobs.builder_id', profileId),
      ]);

      const pendingTimeLogs = timeLogsResult.data || [];
      const pendingMilestones = milestonesResult.data || [];

      const pendingTimeLogsAmount = pendingTimeLogs.reduce((sum, log) => 
        sum + (log.total_amount || 0), 0);
      const pendingMilestonesAmount = pendingMilestones.reduce((sum, m) => 
        sum + (m.amount || 0), 0);

      // Collect unique job IDs from both time logs and milestones
      const jobIdSet = new Set<string>();
      pendingTimeLogs.forEach(log => {
        if (log.job_id) jobIdSet.add(log.job_id);
      });
      pendingMilestones.forEach(m => {
        if (m.job_id) jobIdSet.add(m.job_id);
      });

      setApprovals({
        pendingTimeLogsCount: pendingTimeLogs.length,
        pendingMilestonesCount: pendingMilestones.length,
        pendingTimeLogsAmount,
        pendingMilestonesAmount,
        hasPendingApprovals: pendingTimeLogs.length > 0 || pendingMilestones.length > 0,
        pendingJobIds: Array.from(jobIdSet),
      });
    } catch (error) {
      console.error('Error checking pending approvals:', error);
    } finally {
      setLoading(false);
    }
  }, [profileId]);

  useEffect(() => {
    checkApprovals();
  }, [checkApprovals]);

  return { ...approvals, loading, refresh: checkApprovals };
}
