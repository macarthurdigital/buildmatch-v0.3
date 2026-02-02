import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { calculateGST, calculateCommissionWithGST } from '@/lib/gst';
import { getCommissionRate } from '@/lib/commission';
import { logger } from '@/lib/logger';

interface NetEarningsResult {
  grossEarnings: number;
  netEarnings: number;
  totalCommission: number;
  loading: boolean;
}

/**
 * Hook to calculate net earnings after commission for a subcontractor
 * Commission rates:
 * - 10% base
 * - 7.5% for 3+ completed jobs with the same builder
 * - 5% for bids >= $75k (takes precedence)
 */
export function useNetEarnings(profileId: string | undefined): NetEarningsResult {
  const [result, setResult] = useState<NetEarningsResult>({
    grossEarnings: 0,
    netEarnings: 0,
    totalCommission: 0,
    loading: true,
  });

  useEffect(() => {
    if (!profileId) {
      setResult(prev => ({ ...prev, loading: false }));
      return;
    }

    calculateNetEarnings(profileId);
  }, [profileId]);

  const calculateNetEarnings = async (profileId: string) => {
    try {
      // Get GST registration status
      const { data: subProfile } = await supabase
        .from('subcontractor_profiles')
        .select('is_gst_registered')
        .eq('profile_id', profileId)
        .maybeSingle();

      const isGstRegistered = subProfile?.is_gst_registered || false;

      // Get all accepted bids with their jobs and paid milestones
      const { data: acceptedBids } = await supabase
        .from('bids')
        .select(`
          id,
          amount,
          is_gst_inclusive,
          job:jobs!inner(id, builder_id, status)
        `)
        .eq('subcontractor_id', profileId)
        .eq('status', 'accepted');

      if (!acceptedBids || acceptedBids.length === 0) {
        setResult({ grossEarnings: 0, netEarnings: 0, totalCommission: 0, loading: false });
        return;
      }

      // Count completed jobs with each builder (for 7.5% repeat tier at 3+)
      const completedCounts: Record<string, number> = {};
      acceptedBids.forEach((bid: any) => {
        const builderId = bid.job?.builder_id;
        if (!builderId) return;
        if (bid.job?.status === 'completed') {
          completedCounts[builderId] = (completedCounts[builderId] || 0) + 1;
        }
      });

      // Get paid milestones for these jobs
      const jobIds = acceptedBids.map((b: any) => b.job?.id).filter(Boolean);
      const { data: paidMilestones } = await supabase
        .from('job_milestones')
        .select('amount, job_id')
        .eq('status', 'paid')
        .in('job_id', jobIds);

      if (!paidMilestones || paidMilestones.length === 0) {
        setResult({ grossEarnings: 0, netEarnings: 0, totalCommission: 0, loading: false });
        return;
      }

      // Create a map of bid info by job_id
      const bidByJobId = new Map<string, any>();
      acceptedBids.forEach((bid: any) => {
        if (bid.job?.id) {
          bidByJobId.set(bid.job.id, bid);
        }
      });

      let totalGross = 0;
      let totalNet = 0;
      let totalCommission = 0;

      // Calculate net for each paid milestone
      paidMilestones.forEach((milestone: any) => {
        const bid = bidByJobId.get(milestone.job_id);
        if (!bid) return;

        const milestoneAmount = Number(milestone.amount);
        totalGross += milestoneAmount;

        const isGstInclusive = bid.is_gst_inclusive ?? true;
        const gstBreakdown = calculateGST(milestoneAmount, isGstInclusive, isGstRegistered);

        // Commission is based on the *bid amount* (not milestone amount), but applied to milestone ex-GST.
        const bidGst = calculateGST(Number(bid.amount ?? 0), isGstInclusive, isGstRegistered);
        const builderId = bid.job?.builder_id;
        const completedJobsWithBuilder = builderId ? (completedCounts[builderId] || 0) : 0;

        const rateRule = getCommissionRate({
          amountExGst: bidGst.exGst,
          completedJobsWithBuilder,
        });

        const commissionRate = rateRule.finalRate;

        const commission = calculateCommissionWithGST(gstBreakdown.exGst, commissionRate);
        
        totalNet += commission.netToSubcontractor;
        totalCommission += commission.commissionIncGst;
      });

      setResult({
        grossEarnings: Math.round(totalGross * 100) / 100,
        netEarnings: Math.round(totalNet * 100) / 100,
        totalCommission: Math.round(totalCommission * 100) / 100,
        loading: false,
      });
    } catch (error) {
      logger.error('Error calculating net earnings:', error);
      setResult(prev => ({ ...prev, loading: false }));
    }
  };

  return result;
}
