import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import DashboardClient from './DashboardClient';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = createClient();

  // 1. Get active user session server-side
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // 2. Query user profile record (RLS protected)
  const { data: profile } = await supabase
    .from('users')
    .select('*')
    .eq('id', user.id)
    .single();

  // 3. Query user billing invoice logs (RLS protected)
  const { data: billingHistory } = await supabase
    .from('billing_history')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  // Default fallback if profile trigger has delay
  const defaultProfile = {
    id: user.id,
    email: user.email || '',
    trial_start: new Date().toISOString(),
    trial_end: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    subscription_status: 'trial' as const,
  };

  return (
    <DashboardClient
      user={user}
      profile={profile || defaultProfile}
      billingHistory={billingHistory || []}
    />
  );
}
