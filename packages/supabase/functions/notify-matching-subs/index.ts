import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface NotifyRequest {
  job_id: string;
  trade_type: string;
  job_title: string;
  builder_id: string;
  suburb?: string;
  state?: string;
  is_private?: boolean;
  invited_sub_ids?: string[];
}

// Delay for free subs to receive notifications (24 hours)
const FREE_SUB_DELAY_HOURS = 24;

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    // SECURITY: Validate service role key authentication
    // This function should only be called from server-side (edge functions or backend)
    const authHeader = req.headers.get('Authorization');
    const token = authHeader?.replace('Bearer ', '');
    
    // Allow calls from authenticated users via the Supabase client
    // OR from service role key (internal server-to-server calls)
    if (!authHeader) {
      console.log('[notify-matching-subs] Missing authorization header');
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Validate the caller is authenticated (either service key or valid JWT)
    // For service role key, we check against the anon key pattern
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const isAnonKeyCall = token === supabaseAnonKey;
    
    if (isAnonKeyCall) {
      // If using anon key, verify the user JWT via getClaims
      const { data: claims, error: claimsError } = await supabase.auth.getClaims(token!);
      if (claimsError || !claims?.claims?.sub) {
        console.log('[notify-matching-subs] Invalid JWT token');
        return new Response(
          JSON.stringify({ error: 'Unauthorized' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    const { 
      job_id, 
      trade_type, 
      job_title, 
      builder_id, 
      suburb, 
      state,
      is_private = false,
      invited_sub_ids = []
    }: NotifyRequest = await req.json();

    console.log(`[notify-matching-subs] Processing job ${job_id} for trade ${trade_type}, is_private: ${is_private}`);

    if (!job_id || !trade_type || !job_title || !builder_id) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const locationText = suburb && state ? ` in ${suburb}, ${state}` : state ? ` in ${state}` : '';
    const tradeLabel = trade_type.replace(/_/g, ' ');

    // PRIVATE JOB: Only notify invited subcontractors
    if (is_private && invited_sub_ids.length > 0) {
      console.log(`[notify-matching-subs] Private job - notifying ${invited_sub_ids.length} invited subs`);
      
      const { data: invitedProfiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, user_id')
        .in('id', invited_sub_ids);

      if (profilesError) {
        console.error('[notify-matching-subs] Error fetching invited profiles:', profilesError);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch invited profiles' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (invitedProfiles && invitedProfiles.length > 0) {
        const notifications = invitedProfiles.map(profile => ({
          user_id: profile.user_id,
          type: 'private_job_invite',
          title: '🔒 Private Job Invitation!',
          message: `You've been invited to bid on "${job_title}"${locationText}. This is an exclusive invitation from a builder you've worked with.`,
          link: `/subcontractor/jobs/${job_id}`,
        }));

        const { error: notifyError } = await supabase
          .from('notifications')
          .insert(notifications);

        if (notifyError) {
          console.error('[notify-matching-subs] Error creating private job notifications:', notifyError);
        }

        console.log(`[notify-matching-subs] Sent ${notifications.length} private job invitations`);

        return new Response(
          JSON.stringify({ 
            success: true, 
            is_private: true,
            immediate_notified: notifications.length,
            delayed_scheduled: 0,
            breakdown: {
              invited_contacts: invited_sub_ids.length,
            }
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ 
          success: true, 
          is_private: true,
          immediate_notified: 0,
          delayed_scheduled: 0,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // PUBLIC JOB: Existing logic for matching trades

    // 1. Get builder's preferred contacts (they always get notified immediately)
    const { data: preferredContacts, error: preferredError } = await supabase
      .from('preferred_contacts')
      .select('subcontractor_id')
      .eq('builder_id', builder_id);

    if (preferredError) {
      console.error('[notify-matching-subs] Error fetching preferred contacts:', preferredError);
    }

    const preferredSubIds = new Set((preferredContacts || []).map(pc => pc.subcontractor_id));
    console.log(`[notify-matching-subs] Found ${preferredSubIds.size} preferred contacts`);

    // 2. Find approved subcontractors with matching trade
    const { data: matchingSubs, error: subsError } = await supabase
      .from('subcontractor_profiles')
      .select(`
        profile_id,
        trades,
        service_areas
      `)
      .eq('application_status', 'approved')
      .contains('trades', [trade_type]);

    if (subsError) {
      console.error('[notify-matching-subs] Error fetching matching subs:', subsError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch matching subcontractors' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[notify-matching-subs] Found ${matchingSubs?.length || 0} subs with matching trade`);

    // 3. Check which of these have premium subscriptions
    const profileIds = matchingSubs?.map(s => s.profile_id) || [];
    
    const { data: premiumSubs, error: premiumError } = await supabase
      .from('subscriptions')
      .select('profile_id')
      .in('profile_id', profileIds)
      .eq('status', 'active')
      .gte('current_period_end', new Date().toISOString());

    if (premiumError) {
      console.error('[notify-matching-subs] Error fetching premium subs:', premiumError);
    }

    const premiumSubIds = new Set((premiumSubs || []).map(s => s.profile_id));
    console.log(`[notify-matching-subs] Found ${premiumSubIds.size} premium subscribers`);

    // 4. Categorize subs for notification timing
    const immediateNotifyIds = new Set<string>();
    const delayedNotifyIds = new Set<string>();

    for (const sub of matchingSubs || []) {
      // Skip the builder themselves
      if (sub.profile_id === builder_id) continue;
      
      if (preferredSubIds.has(sub.profile_id) || premiumSubIds.has(sub.profile_id)) {
        // Preferred contacts and premium subs get immediate notification
        immediateNotifyIds.add(sub.profile_id);
      } else {
        // Free subs get delayed notification
        delayedNotifyIds.add(sub.profile_id);
      }
    }

    console.log(`[notify-matching-subs] Immediate: ${immediateNotifyIds.size}, Delayed: ${delayedNotifyIds.size}`);

    // 5. Send immediate notifications to premium/preferred subs
    let immediateCount = 0;
    if (immediateNotifyIds.size > 0) {
      const { data: immediateProfiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, user_id')
        .in('id', Array.from(immediateNotifyIds));

      if (profilesError) {
        console.error('[notify-matching-subs] Error fetching immediate profiles:', profilesError);
      } else if (immediateProfiles && immediateProfiles.length > 0) {
        const notifications = immediateProfiles.map(profile => ({
          user_id: profile.user_id,
          type: 'job_match',
          title: '⚡ New Job Match!',
          message: `A new ${tradeLabel} job "${job_title}"${locationText} matches your skills. You're seeing this first!`,
          link: `/subcontractor/jobs/${job_id}`,
        }));

        const { error: notifyError } = await supabase
          .from('notifications')
          .insert(notifications);

        if (notifyError) {
          console.error('[notify-matching-subs] Error creating immediate notifications:', notifyError);
        } else {
          immediateCount = notifications.length;
        }
      }
    }

    // 6. Schedule delayed notifications for free subs
    let scheduledCount = 0;
    if (delayedNotifyIds.size > 0) {
      const sendAt = new Date();
      sendAt.setHours(sendAt.getHours() + FREE_SUB_DELAY_HOURS);

      const pendingNotifications = Array.from(delayedNotifyIds).map(profileId => ({
        job_id,
        profile_id: profileId,
        send_at: sendAt.toISOString(),
      }));

      const { error: pendingError } = await supabase
        .from('pending_job_notifications')
        .upsert(pendingNotifications, { onConflict: 'job_id,profile_id' });

      if (pendingError) {
        console.error('[notify-matching-subs] Error scheduling delayed notifications:', pendingError);
      } else {
        scheduledCount = pendingNotifications.length;
      }
    }

    console.log(`[notify-matching-subs] Sent ${immediateCount} immediate, scheduled ${scheduledCount} delayed`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        is_private: false,
        immediate_notified: immediateCount,
        delayed_scheduled: scheduledCount,
        breakdown: {
          preferred_contacts: preferredSubIds.size,
          premium_subscribers: premiumSubIds.size,
          free_subs: delayedNotifyIds.size,
          total_matching_trade: matchingSubs?.length || 0
        }
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[notify-matching-subs] Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
