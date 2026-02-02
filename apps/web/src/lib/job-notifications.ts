import { supabase } from '@/integrations/supabase/client';
import { type Job } from './types';
import { logger } from './logger';

export async function notifyJobBidders(
  bidderIds: string[],
  job: Job,
  updatedFields: string[]
): Promise<void> {
  if (bidderIds.length === 0 || !job) return;

  try {
    // Get user_ids for all bidders
    const { data: bidderProfiles } = await supabase
      .from('profiles')
      .select('user_id')
      .in('id', bidderIds);

    if (!bidderProfiles || bidderProfiles.length === 0) return;

    // Create notifications for each bidder
    const notifications = bidderProfiles.map(bp => ({
      user_id: bp.user_id,
      title: 'Job Updated',
      message: `The job "${job.title}" that you bid on has been updated. Changes: ${updatedFields.join(', ')}.`,
      type: 'job_update',
      link: `/subcontractor/jobs/${job.id}`
    }));

    await supabase.from('notifications').insert(notifications);
  } catch (error) {
    logger.error('Error notifying bidders:', error);
    // Don't fail the main operation if notifications fail
  }
}
