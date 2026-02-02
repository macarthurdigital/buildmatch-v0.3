import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Process pending notifications that are ready to be sent
// SECURITY: This function should only be called by cron jobs with service role key
Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    // SECURITY: Validate service role key authentication
    // This function should only be called by scheduled cron jobs
    const authHeader = req.headers.get('Authorization');
    const token = authHeader?.replace('Bearer ', '');
    
    if (token !== supabaseServiceKey) {
      console.log('[process-delayed-notifications] Unauthorized access attempt');
      return new Response(
        JSON.stringify({ error: 'Unauthorized - Service role key required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log('[process-delayed-notifications] Starting processing...');

    // 1) Process pending job-match notifications
    const { data: pendingNotifications, error: fetchError } = await supabase
      .from('pending_job_notifications')
      .select(`
        id,
        job_id,
        profile_id,
        job:jobs(id, title, trade_type, suburb, state)
      `)
      .is('sent_at', null)
      .lte('send_at', new Date().toISOString())
      .limit(100); // Process in batches

    if (fetchError) {
      console.error('[process-delayed-notifications] Error fetching pending:', fetchError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch pending notifications' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!pendingNotifications || pendingNotifications.length === 0) {
      console.log('[process-delayed-notifications] No pending notifications to process');
      return new Response(
        JSON.stringify({ success: true, processed: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[process-delayed-notifications] Found ${pendingNotifications.length} pending notifications`);

    // 2. Get user_ids for the profiles
    const profileIds = pendingNotifications.map(n => n.profile_id);
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, user_id')
      .in('id', profileIds);

    if (profilesError) {
      console.error('[process-delayed-notifications] Error fetching profiles:', profilesError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch profiles' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const profileUserMap = new Map(profiles?.map(p => [p.id, p.user_id]) || []);

    // 3. Create notifications for each pending item
    const notifications = [];
    const processedIds = [];

    for (const pending of pendingNotifications) {
      const userId = profileUserMap.get(pending.profile_id);
      const job = pending.job as any;
      
      if (!userId || !job) {
        console.warn(`[process-delayed-notifications] Skipping ${pending.id} - missing user or job`);
        continue;
      }

      const tradeLabel = job.trade_type?.replace(/_/g, ' ') || 'trade';
      const locationText = job.suburb && job.state 
        ? ` in ${job.suburb}, ${job.state}` 
        : job.state 
          ? ` in ${job.state}` 
          : '';

      notifications.push({
        user_id: userId,
        type: 'job_match',
        title: '🔔 New Job Match!',
        message: `A new ${tradeLabel} job "${job.title}"${locationText} matches your skills.`,
        link: `/subcontractor/jobs/${job.id}`,
      });

      processedIds.push(pending.id);
    }

    // 4. Insert notifications
    if (notifications.length > 0) {
      const { error: insertError } = await supabase
        .from('notifications')
        .insert(notifications);

      if (insertError) {
        console.error('[process-delayed-notifications] Error inserting notifications:', insertError);
        return new Response(
          JSON.stringify({ error: 'Failed to create notifications' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // 5. Mark pending notifications as sent
    if (processedIds.length > 0) {
      const { error: updateError } = await supabase
        .from('pending_job_notifications')
        .update({ sent_at: new Date().toISOString() })
        .in('id', processedIds);

      if (updateError) {
        console.error('[process-delayed-notifications] Error marking as sent:', updateError);
      }
    }

    console.log(`[process-delayed-notifications] Processed ${processedIds.length} notifications`);

    // 2) Process expired inactivity flags (job inactivity handling)
    // If still no response after the 72h countdown:
    // - cancel the accepted bid
    // - reopen the job
    // - record a strike on the inactive profile
    // - clear the active flag pointer
    try {
      const nowIso = new Date().toISOString();

      const { data: expiredFlags, error: expiredError } = await supabase
        .from('job_inactivity_flags')
        .select(
          `
          id,
          job_id,
          inactive_profile_id,
          flagged_by_profile_id,
          response_deadline_at,
          job:jobs(id, title, builder_id, active_inactivity_flag_id, status)
        `
        )
        .is('resolved_at', null)
        .lte('response_deadline_at', nowIso)
        .limit(50);

      if (expiredError) {
        console.error('[process-delayed-notifications] Error fetching expired inactivity flags:', expiredError);
      } else if (expiredFlags && expiredFlags.length > 0) {
        console.log(`[process-delayed-notifications] Found ${expiredFlags.length} expired inactivity flags`);

        for (const flag of expiredFlags as any[]) {
          const job = flag.job;
          if (!job) continue;

          // Only act on the currently active flag for a job
          if (job.active_inactivity_flag_id && job.active_inactivity_flag_id !== flag.id) {
            continue;
          }

          // Only act on jobs that are still in progress
          if (job.status !== 'in_progress') {
            // Resolve flag to avoid repeated processing
            await supabase
              .from('job_inactivity_flags')
              .update({ resolved_at: nowIso, resolved_reason: 'job_not_in_progress' })
              .eq('id', flag.id);
            await supabase
              .from('jobs')
              .update({ active_inactivity_flag_id: null, updated_at: nowIso })
              .eq('id', job.id);
            continue;
          }

          // Find accepted bid (if any)
          const { data: acceptedBid } = await supabase
            .from('bids')
            .select('id, subcontractor_id')
            .eq('job_id', job.id)
            .eq('status', 'accepted')
            .maybeSingle();

          // Cancel accepted bid + reopen job
          if (acceptedBid?.id) {
            await supabase
              .from('bids')
              .update({ status: 'withdrawn', updated_at: nowIso })
              .eq('id', acceptedBid.id);
          }

          await supabase
            .from('jobs')
            .update({ status: 'open', active_inactivity_flag_id: null, updated_at: nowIso })
            .eq('id', job.id);

          // Resolve flag
          await supabase
            .from('job_inactivity_flags')
            .update({ resolved_at: nowIso, resolved_reason: 'expired_cancelled' })
            .eq('id', flag.id);

          // Record a strike (strike on cancellation only)
          await supabase
            .from('inactivity_strikes')
            .insert({
              profile_id: flag.inactive_profile_id,
              job_id: flag.job_id,
              flag_id: flag.id,
              reason: 'inactivity',
              notes: 'No response within countdown; job reopened.'
            });

          // Notify both parties (in-app)
          const { data: participants } = await supabase
            .from('profiles')
            .select('id, user_id')
            .in('id', [job.builder_id, acceptedBid?.subcontractor_id].filter(Boolean));

          const userIdByProfileId = new Map((participants || []).map((p: any) => [p.id, p.user_id]));
          const builderUserId = userIdByProfileId.get(job.builder_id);
          const subcontractorUserId = acceptedBid?.subcontractor_id ? userIdByProfileId.get(acceptedBid.subcontractor_id) : null;

          const notificationsToInsert: any[] = [];
          if (builderUserId) {
            notificationsToInsert.push({
              user_id: builderUserId,
              type: 'job_updated',
              title: 'Job Reopened (Inactivity)',
              message: `The job "${job.title}" was reopened due to inactivity after a flag countdown expired.`,
              link: `/builder/jobs/${job.id}`,
            });
          }
          if (subcontractorUserId) {
            notificationsToInsert.push({
              user_id: subcontractorUserId,
              type: 'job_updated',
              title: 'Job Reopened (Inactivity)',
              message: `The job "${job.title}" was reopened due to inactivity after a flag countdown expired.`,
              link: `/subcontractor/jobs/${job.id}`,
            });
          }

          if (notificationsToInsert.length > 0) {
            await supabase.from('notifications').insert(notificationsToInsert);
          }
        }
      }
    } catch (inactivityError) {
      console.error('[process-delayed-notifications] Unexpected inactivity processing error:', inactivityError);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        processed: processedIds.length,
        total_pending: pendingNotifications.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[process-delayed-notifications] Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
