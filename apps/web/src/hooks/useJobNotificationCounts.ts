import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

/**
 * Returns a map of job_id → unread notification count
 * by parsing the `link` field of unread notifications.
 * Links follow the patterns:
 *   /builder/jobs/{jobId}
 *   /subcontractor/jobs/{jobId}
 *   /subcontractor/projects/{jobId}  (legacy — kept for backwards compatibility)
 */
export function useJobNotificationCounts() {
  const { user } = useAuth();
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!user) return;

    fetchCounts();

    // Subscribe to new notifications for live updates
    const channel = supabase
      .channel('job-notification-counts')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          // Refetch on any notification change (insert, update to read, etc.)
          fetchCounts();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const fetchCounts = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('notifications')
      .select('link')
      .eq('user_id', user.id)
      .eq('read', false)
      .not('link', 'is', null);

    if (!data) {
      setCounts({});
      return;
    }

    const jobPattern = /\/(?:builder\/jobs|subcontractor\/jobs|subcontractor\/projects)\/([a-f0-9-]+)/;
    const map: Record<string, number> = {};

    for (const row of data) {
      const match = row.link?.match(jobPattern);
      if (match) {
        const jobId = match[1];
        map[jobId] = (map[jobId] || 0) + 1;
      }
    }

    setCounts(map);
  };

  return counts;
}
