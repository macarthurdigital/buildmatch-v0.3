import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

export type NotificationType = 
  | 'bid_received' 
  | 'bid_accepted' 
  | 'bid_rejected' 
  | 'site_visit_requested' 
  | 'site_visit_accepted' 
  | 'site_visit_rejected'
  | 'milestone_complete'
  | 'milestone_approved'
  | 'milestone_disputed'
  | 'milestone_paid'
  | 'message_received'
  | 'job_updated'
  | 'job_match'
  | 'private_job_invite'
  | 'variation_request'
  | 'variation_approved'
  | 'variation_rejected'
  | 'time_log_submitted'
  | 'time_log_approved'
  | 'time_log_rejected'
  | 'job_completion_requested'
  | 'job_completion_approved'
  | 'no_show_reported'
  | 'review_received'
  | 'document_revision';

interface CreateNotificationParams {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  /** Recommended for cross-user notifications so backend can authorize. */
  jobId?: string;
}

export async function createNotification({
  userId,
  type,
  title,
  message,
  link,
  jobId,
}: CreateNotificationParams): Promise<void> {
  try {
    // IMPORTANT: notifications are inserted via backend to avoid RLS issues
    // when notifying another user (e.g. builder -> subcontractor).
    const { error } = await supabase.functions.invoke('create-notification', {
      body: {
        recipientUserId: userId,
        type,
        title,
        message,
        link: link || null,
        jobId: jobId || null,
      },
    });

    if (error) logger.error('Error creating notification (function):', error);
  } catch (error) {
    logger.error('Error creating notification:', error);
  }
}

// Helper to get user_id from profile_id
export async function getUserIdFromProfileId(profileId: string): Promise<string | null> {
  const { data } = await supabase
    .from('profiles')
    .select('user_id')
    .eq('id', profileId)
    .maybeSingle();
  
  return data?.user_id || null;
}

// Batch create notifications for multiple users
export async function createNotifications(
  notifications: CreateNotificationParams[]
): Promise<void> {
  try {
    if (notifications.length === 0) return;

    const { error } = await supabase.functions.invoke('create-notification', {
      body: {
        notifications: notifications.map((n) => ({
          recipientUserId: n.userId,
          type: n.type,
          title: n.title,
          message: n.message,
          link: n.link || null,
          jobId: n.jobId || null,
        })),
      },
    });

    if (error) logger.error('Error creating notifications (function):', error);
  } catch (error) {
    logger.error('Error creating notifications:', error);
  }
}
