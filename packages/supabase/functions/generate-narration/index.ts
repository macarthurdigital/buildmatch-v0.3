import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Professional male voice - "Brian"
const VOICE_ID = "nPczCjzI2devNBz1zQrb";

const NARRATION_SCRIPT = `Welcome to BuildMatch — Australia's exclusive network for elite builders and subcontractors.

Let me walk you through exactly how a job works, from start to finish.

First, a builder posts a job. They set the scope, timeline, budget range, and the trade required. If they're running multiple sites, they can link it to a specific project for easy tracking.

Next, vetted subcontractors in the area receive the job and can request a site visit before quoting. No surprises, no guesswork — just accurate pricing based on what they've actually seen.

Once site visits are done, subbies submit their bids. The builder can compare quotes side by side — reviewing each contractor's track record, ratings, and what's included in the price.

When a bid is accepted, this is where BuildMatch protects everyone. The full payment is secured immediately — locked in and ready to go. But the builder isn't charged a cent until work is approved. It's fair for both sides.

Now the job kicks off. The builder and subcontractor break the project into milestones — manageable chunks of work with clear deliverables and dollar amounts attached.

As the subbie completes each milestone, they submit it for review with progress photos. The builder checks the work, and if they're happy, they approve it. The moment they hit approve, that milestone payment is released instantly. No chasing invoices. No waiting 30, 60, or 90 days.

Throughout the job, both parties can log time, share site diaries, manage documents, and communicate directly through the platform. Everything is tracked and timestamped.

And here's the kicker — builders are incentivised to pay on time. If they delay approvals beyond 7 days, their "Pays on Time" rating drops. Beyond 30 days? They cop a strike and may be blocked from posting new jobs until they settle up.

That's BuildMatch. Built by a chippy with 12 years on the tools, for the builders and subbies who are tired of the runaround. Apply for membership today.`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const ELEVENLABS_API_KEY = Deno.env.get("ELEVENLABS_API_KEY");
    if (!ELEVENLABS_API_KEY) {
      throw new Error("ELEVENLABS_API_KEY is not configured");
    }

    console.log("Generating narration audio with ElevenLabs TTS...");

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": ELEVENLABS_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: NARRATION_SCRIPT,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.6,
            similarity_boost: 0.75,
            style: 0.3,
            use_speaker_boost: true,
            speed: 0.95,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("ElevenLabs API error:", response.status, errorText);
      throw new Error(`ElevenLabs API error: ${response.status}`);
    }

    console.log("Narration audio generated successfully");

    const audioBuffer = await response.arrayBuffer();

    return new Response(audioBuffer, {
      headers: {
        ...corsHeaders,
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (error) {
    console.error("Narration generation error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
