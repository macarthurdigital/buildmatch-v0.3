import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { type Job, type TradeType } from '@/lib/types';
import { getEditingRules } from '@/lib/job-editing-rules';
import { notifyJobBidders } from '@/lib/job-notifications';
import { logger } from '@/lib/logger';
import { useToast } from './use-toast';

const jobSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(100, 'Title too long'),
  description: z.string().min(20, 'Description must be at least 20 characters').max(2000, 'Description too long'),
  trade_type: z.string().min(1, 'Select a trade type'),
  location: z.string().min(3, 'Location is required'),
  street_name: z.string().optional(),
  suburb: z.string().optional(),
  state: z.string().optional(),
  start_date: z.string().optional(),
  site_access_details: z.string().optional(),
  insurance_required: z.boolean().default(false),
});

export type JobFormData = z.infer<typeof jobSchema>;

interface BidInfo {
  count: number;
  hasAccepted: boolean;
  bidderIds: string[];
}

export function useJobEdit(jobId: string, profileId: string | undefined) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();

  // Query for job details
  const { data: job, isLoading, error: jobError } = useQuery({
    queryKey: ['job', jobId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('jobs')
        .select('*')
        .eq('id', jobId)
        .eq('builder_id', profileId!)
        .single();
      
      if (error) throw error;
      return data as Job;
    },
    enabled: !!jobId && !!profileId,
    retry: 1,
  });

  // Query for bid information
  const { data: bidInfo } = useQuery<BidInfo>({
    queryKey: ['job-bids', jobId],
    queryFn: async () => {
      const { data } = await supabase
        .from('bids')
        .select('id, subcontractor_id, status')
        .eq('job_id', jobId);
      
      return {
        count: data?.length || 0,
        hasAccepted: data?.some(b => b.status === 'accepted') || false,
        bidderIds: data?.filter(b => b.status !== 'rejected')
          .map(b => b.subcontractor_id) || []
      };
    },
    enabled: !!jobId,
    initialData: { count: 0, hasAccepted: false, bidderIds: [] },
  });

  // Form setup with values from query
  const form = useForm({
    resolver: zodResolver(jobSchema),
    values: job ? {
      title: job.title,
      description: job.description,
      trade_type: job.trade_type,
      location: job.location,
      street_name: job.street_name || '',
      suburb: job.suburb || '',
      state: job.state || '',
      start_date: job.start_date || '',
      site_access_details: job.site_access_details || '',
      insurance_required: job.insurance_required || false,
    } : undefined,
  });

  // Derived state - editing rules
  const rules = useMemo(
    () => getEditingRules(
      job?.status || 'open',
      bidInfo.count > 0,
      bidInfo.hasAccepted
    ),
    [job?.status, bidInfo.count, bidInfo.hasAccepted]
  );

  // Mutation for updating job
  const updateMutation = useMutation({
    mutationFn: async (data: JobFormData) => {
      if (!job || !profileId) throw new Error('Job or profile not found');

      // Check if editing is allowed
      if (!rules.canEdit) {
        throw new Error(rules.message);
      }

      // Track what fields changed for notification
      const changedFields: string[] = [];
      if (data.title !== job.title) changedFields.push('Title');
      if (data.description !== job.description) changedFields.push('Description');
      if (data.location !== job.location) changedFields.push('Location');
      if (data.suburb !== job.suburb) changedFields.push('Suburb');
      if (data.state !== job.state) changedFields.push('State');
      if (data.start_date !== job.start_date) changedFields.push('Start Date');
      if (data.insurance_required !== job.insurance_required) changedFields.push('Insurance Requirements');

      // Build update object based on what can be edited
      const updateData: Partial<Job> = {
        title: data.title,
        description: data.description,
        location: data.location,
        street_name: data.street_name || null,
        suburb: data.suburb || null,
        state: data.state || null,
        start_date: data.start_date || null,
        site_access_details: data.site_access_details || null,
        insurance_required: data.insurance_required,
      };

      // Only update trade type if allowed
      if (rules.canEditTradeType && data.trade_type !== job.trade_type) {
        updateData.trade_type = data.trade_type as TradeType;
        changedFields.push('Trade Type');
      }

      const { error } = await supabase
        .from('jobs')
        .update(updateData)
        .eq('id', jobId)
        .eq('builder_id', profileId);

      if (error) throw error;

      // Notify bidders if there are changes and rules require it
      if (rules.notifyBidders && changedFields.length > 0 && bidInfo.bidderIds.length > 0) {
        await notifyJobBidders(bidInfo.bidderIds, job, changedFields);
      }

      return { changedFields, bidderCount: bidInfo.bidderIds.length };
    },
    onSuccess: (result) => {
      // Invalidate queries to refetch data
      queryClient.invalidateQueries({ queryKey: ['job', jobId] });
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      
      toast({
        title: 'Job Updated',
        description: rules.notifyBidders && result.changedFields.length > 0
          ? `Changes saved. ${result.bidderCount} subcontractor(s) have been notified.`
          : 'Your changes have been saved.',
      });

      router.push(`/builder/jobs/${jobId}` as Parameters<typeof router.push>[0]);
    },
    onError: (error: any) => {
      logger.error('Error updating job:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to update job',
        variant: 'destructive'
      });
    },
  });

  // Handle query error
  if (jobError && !isLoading) {
    toast({
      title: 'Error',
      description: 'Failed to load job details',
      variant: 'destructive'
    });
    router.push('/builder/jobs' as Parameters<typeof router.push>[0]);
  }

  return {
    job,
    loading: isLoading,
    saving: updateMutation.isPending,
    rules,
    form,
    bidCount: bidInfo.count,
    handleSubmit: (data: JobFormData) => updateMutation.mutate(data),
  };
}
