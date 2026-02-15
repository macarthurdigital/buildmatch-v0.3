 import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
 import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
 
 const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
 const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 
 const corsHeaders = {
   "Access-Control-Allow-Origin": "*",
   "Access-Control-Allow-Headers":
     "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
 };
 
 interface ClaimInviteRequest {
   claimToken: string;
   fullName: string;
   password: string;
   phone?: string;
 }
 
 const handler = async (req: Request): Promise<Response> => {
   if (req.method === "OPTIONS") {
     return new Response("ok", { headers: corsHeaders });
   }
 
   try {
     const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
       auth: { autoRefreshToken: false, persistSession: false }
     });
 
     const { claimToken, fullName, password, phone }: ClaimInviteRequest = await req.json();
 
     // Validate inputs
     if (!claimToken || !fullName || !password) {
       return new Response(
         JSON.stringify({ success: false, error: "Missing required fields" }),
         { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
       );
     }
 
     if (password.length < 8) {
       return new Response(
         JSON.stringify({ success: false, error: "Password must be at least 8 characters" }),
         { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
       );
     }
 
     console.log(`Processing invite claim for token: ${claimToken.substring(0, 8)}...`);
 
     // Validate the invite
     const { data: validation, error: validationError } = await supabaseAdmin.rpc(
       'claim_builder_company_invite',
       { p_claim_token: claimToken, p_full_name: fullName, p_password: password }
     );
 
     if (validationError) {
       console.error("Validation error:", validationError);
       return new Response(
         JSON.stringify({ success: false, error: validationError.message }),
         { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
       );
     }
 
     if (!validation?.success) {
       console.error("Invite validation failed:", validation?.error);
       return new Response(
         JSON.stringify({ success: false, error: validation?.error || "Invalid invite" }),
         { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
       );
     }
 
     console.log(`Invite validated. Creating user for: ${validation.invited_email}`);
 
     // Create auth user with admin API
     const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
       email: validation.invited_email,
       password: password,
       email_confirm: true, // Auto-confirm since they're invited
       user_metadata: {
         full_name: fullName,
         role: 'builder',
         company_role: validation.role
       }
     });
 
     if (authError) {
       console.error("Auth user creation error:", authError);
       return new Response(
         JSON.stringify({ success: false, error: authError.message }),
         { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
       );
     }
 
     console.log(`Auth user created: ${authData.user.id}`);
 
     // Create profile
     const { data: profileData, error: profileError } = await supabaseAdmin
       .from('profiles')
       .insert({
         user_id: authData.user.id,
         email: validation.invited_email,
         full_name: fullName,
         phone: phone || null,
         role: 'builder',
         application_status: 'approved' // Site managers are pre-approved
       })
       .select('id')
       .single();
 
     if (profileError) {
       console.error("Profile creation error:", profileError);
       // Rollback: delete the auth user
       await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
       return new Response(
         JSON.stringify({ success: false, error: "Failed to create profile" }),
         { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
       );
     }
 
     console.log(`Profile created: ${profileData.id}`);
 
     // Complete the invite claim (creates membership)
     const { data: claimResult, error: claimError } = await supabaseAdmin.rpc(
       'complete_builder_company_invite_claim',
       { p_invite_id: validation.invite_id, p_profile_id: profileData.id }
     );
 
     if (claimError || !claimResult?.success) {
       console.error("Claim completion error:", claimError || claimResult?.error);
       // Don't rollback here - the user is created, they can still log in
     }
 
     console.log(`Invite claim completed for company: ${validation.company_id}`);
 
     return new Response(
       JSON.stringify({
         success: true,
         email: validation.invited_email,
         companyId: validation.company_id
       }),
       { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
     );
   } catch (error: any) {
     console.error("Error in claim-company-invite:", error);
     return new Response(
       JSON.stringify({ success: false, error: error.message }),
       { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
     );
   }
 };
 
 serve(handler);