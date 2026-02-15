import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { DisputeDetails } from '@/components/disputes/DisputeStatusCard';

export function useJobDisputes(jobId: string | undefined) {
  const [disputes, setDisputes] = useState<DisputeDetails[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDisputes = async () => {
    if (!jobId) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('job_issues')
        .select(`
          *,
          reporter:profiles!job_issues_reporter_id_fkey(full_name, company_name),
          reported_party:profiles!job_issues_reported_party_id_fkey(full_name, company_name)
        `)
        .eq('job_id', jobId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setDisputes((data || []) as unknown as DisputeDetails[]);
    } catch (error) {
      console.error('Error fetching disputes:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDisputes();
  }, [jobId]);

  const getDisputeForMilestone = (milestoneId: string): DisputeDetails | undefined => {
    return disputes.find(d => d.milestone_id === milestoneId);
  };

  const getActiveDisputes = (): DisputeDetails[] => {
    return disputes.filter(d => d.status !== 'resolved');
  };

  return {
    disputes,
    loading,
    refetch: fetchDisputes,
    getDisputeForMilestone,
    getActiveDisputes,
  };
}
