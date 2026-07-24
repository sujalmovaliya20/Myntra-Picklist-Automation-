import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.8';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight options request
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: 'No Authorization token provided' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    // Initialize client using the incoming JWT to check its validity
    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Check user authentication (verifies signature)
    const {
      data: { user },
      error: authError,
    } = await supabaseClient.auth.getUser(token);
    if (authError || !user) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Invalid user session token: ' + (authError?.message || ''),
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Initialize admin client to query user data bypass RLS safely on server
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Fetch profile record
    const { data: profile, error: dbError } = await supabaseAdmin
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    if (dbError || !profile) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'User profile not found: ' + (dbError?.message || ''),
        }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let status = profile.subscription_status;
    const trialEnd = new Date(profile.trial_end);
    const now = new Date();
    let daysLeft = 0;
    let valid = false;

    if (status === 'active') {
      valid = true;
      daysLeft = 365; // Placeholders
    } else if (status === 'trial') {
      if (trialEnd > now) {
        valid = true;
        const diffTime = Math.abs(trialEnd.getTime() - now.getTime());
        daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      } else {
        // Trial period completed, update subscription_status to expired
        status = 'expired';
        const { error: updateError } = await supabaseAdmin
          .from('users')
          .update({ subscription_status: 'expired' })
          .eq('id', user.id);

        if (updateError) {
          console.error('Failed to update status to expired:', updateError);
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          userId: user.id,
          email: user.email,
          status,
          trialEnd: profile.trial_end,
          valid,
          daysLeft,
        },
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
