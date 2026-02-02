import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type InactivityAction = 'flag';

interface InactivityRequest {
  action: InactivityAction;
  jobId: string;
}

function hoursFromNow(hours: number) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const resendKey = Deno.env.get('RESEND_API_KEY');

    const supabaseAdmin = createClient(supabaseUrl, serviceKey);

    const authHeader = req.headers.get('Authorization');
    const token = authHeader?.replace('Bearer ', '');
    if (!token) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !authData?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = (await req.json()) as InactivityRequest;
    if (!body?.action || !body?.jobId) {
      return new Response(JSON.stringify({ error: 'Missing action or jobId' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (body.action !== 'flag') {
      return new Response(JSON.stringify({ error: 'Unsupported action' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userId = authData.user.id;

    // Get requester profile
    const { data: myProfile, error: myProfileError } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, role')
      .eq('user_id', userId)
      .maybeSingle();

    if (myProfileError || !myProfile) {
      return new Response(JSON.stringify({ error: 'Profile not found' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Load job + accepted bid
    const { data: job, error: jobError } = await supabaseAdmin
      .from('jobs')
      .select('id, title, builder_id, status, last_message_at, active_inactivity_flag_id')
      .eq('id', body.jobId)
      .maybeSingle();

    if (jobError || !job) {
      return new Response(JSON.stringify({ error: 'Job not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (job.status !== 'in_progress') {
      return new Response(JSON.stringify({ error: 'Job is not in progress' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: acceptedBid } = await supabaseAdmin
      .from('bids')
      .select('id, subcontractor_id, status')
      .eq('job_id', job.id)
      .eq('status', 'accepted')
      .maybeSingle();

    if (!acceptedBid?.subcontractor_id) {
      return new Response(JSON.stringify({ error: 'No accepted bid found' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const isBuilder = myProfile.id === job.builder_id;
    const isSubcontractor = myProfile.id === acceptedBid.subcontractor_id;
    if (!isBuilder && !isSubcontractor) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (job.active_inactivity_flag_id) {
      return new Response(JSON.stringify({ error: 'Job already has an active inactivity flag' }), {
        status: 409,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Require 72h no messages
    const lastMessageAt = job.last_message_at ? new Date(job.last_message_at) : null;
    if (!lastMessageAt) {
      return new Response(JSON.stringify({ error: 'Job has no message activity timestamp' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const hoursSince = (Date.now() - lastMessageAt.getTime()) / (1000 * 60 * 60);
    if (hoursSince < 72) {
      return new Response(
        JSON.stringify({ error: 'Inactivity threshold not reached', hours_since_last_message: hoursSince }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const inactiveProfileId = isBuilder ? acceptedBid.subcontractor_id : job.builder_id;
    const deadlineIso = hoursFromNow(72);

    // Create flag
    const { data: flag, error: flagError } = await supabaseAdmin
      .from('job_inactivity_flags')
      .insert({
        job_id: job.id,
        flagged_by_profile_id: myProfile.id,
        inactive_profile_id: inactiveProfileId,
        response_deadline_at: deadlineIso,
      })
      .select('id, job_id, inactive_profile_id, flagged_by_profile_id, flagged_at, response_deadline_at')
      .single();

    if (flagError || !flag) {
      console.error('[inactivity] Failed to create flag:', flagError);
      return new Response(JSON.stringify({ error: 'Failed to flag inactivity' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Point job to active flag
    const { error: jobUpdateError } = await supabaseAdmin
      .from('jobs')
      .update({ active_inactivity_flag_id: flag.id, updated_at: new Date().toISOString() })
      .eq('id', job.id);

    if (jobUpdateError) {
      console.error('[inactivity] Failed to set active flag on job:', jobUpdateError);
    }

    // Notify inactive user
    const { data: inactiveProfile } = await supabaseAdmin
      .from('profiles')
      .select('id, user_id, full_name, email, role')
      .eq('id', inactiveProfileId)
      .maybeSingle();

    if (inactiveProfile?.user_id) {
      const link = inactiveProfile.role === 'builder' ? `/builder/jobs/${job.id}` : `/subcontractor/jobs/${job.id}`;
      await supabaseAdmin.from('notifications').insert({
        user_id: inactiveProfile.user_id,
        type: 'job_updated',
        title: 'Action Required: Inactivity Flagged',
        message: `You’ve been flagged for inactivity on “${job.title}”. Reply or take action within 72 hours to avoid cancellation.`,
        link,
      });

      // Email (best-effort)
      if (resendKey && inactiveProfile.email) {
        try {
          await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${resendKey}`,
            },
            body: JSON.stringify({
              from: 'BuilderConnect <onboarding@resend.dev>',
              to: [inactiveProfile.email],
              subject: 'Action Required: Inactivity Flagged',
              html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                  <h2 style="color:#111827;">Hi ${inactiveProfile.full_name || 'there'},</h2>
                  <p style="color:#374151; font-size: 16px; line-height: 1.6;">
                    Your job <strong>“${job.title}”</strong> has been flagged for inactivity.
                  </p>
                  <p style="color:#374151; font-size: 16px; line-height: 1.6;">
                    Please reply in the job chat within <strong>72 hours</strong> to avoid the job being reopened.
                  </p>
                  <p style="color:#6b7280; font-size: 14px;">If you’ve already responded, you can ignore this email.</p>
                </div>
              `,
            }),
          });
        } catch (e) {
          console.error('[inactivity] Email send failed (best-effort):', e);
        }
      }
    }

    return new Response(JSON.stringify({ success: true, flag }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[inactivity] Unexpected error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
