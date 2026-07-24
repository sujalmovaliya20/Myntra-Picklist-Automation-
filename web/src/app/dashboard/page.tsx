'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';

interface UserProfile {
  id: string;
  email: string;
  trial_start: string;
  trial_end: string;
  subscription_status: 'trial' | 'active' | 'expired';
}

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [checkoutStatus, setCheckoutStatus] = useState<'idle' | 'processing' | 'success'>('idle');

  const loadData = async () => {
    setLoading(true);
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      router.push('/login');
      return;
    }

    setUser(session.user);

    // Query RLS-protected profile
    const { data, error } = await supabase.from('users').select('*').eq('id', session.user.id).single();

    if (error) {
      console.error('Error fetching profile:', error.message);
    } else {
      setProfile(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  const handleSimulateUpgrade = async () => {
    if (!user || !profile) return;
    setCheckoutStatus('processing');

    // Simulate payment gateway delay (e.g. Stripe checkout)
    setTimeout(async () => {
      try {
        // Trigger DB Update (tests RLS write permissions)
        const { error } = await supabase
          .from('users')
          .update({ subscription_status: 'active' })
          .eq('id', user.id);

        if (error) throw error;

        setCheckoutStatus('success');
        setTimeout(() => {
          setCheckoutStatus('idle');
          loadData(); // Reload profile details
        }, 1500);
      } catch (err: any) {
        console.error('Upgrade simulation failed:', err.message);
        setCheckoutStatus('idle');
      }
    }, 1500);
  };

  const handleSimulateCancel = async () => {
    if (!user || !profile) return;
    setUpdating(true);

    try {
      const { error } = await supabase
        .from('users')
        .update({ subscription_status: 'expired' })
        .eq('id', user.id);

      if (error) throw error;
      loadData();
    } catch (err: any) {
      console.error('Cancellation failed:', err.message);
    } finally {
      setUpdating(false);
    }
  };

  const getDaysLeft = (endTime: string) => {
    const end = new Date(endTime);
    const now = new Date();
    if (end <= now) return 0;
    const diff = Math.abs(end.getTime() - now.getTime());
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  if (loading) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          backgroundColor: '#050507',
          color: '#88889c',
          gap: '12px',
        }}
      >
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ animation: 'spin 1s linear infinite' }}
        >
          <circle cx="12" cy="12" r="10" stroke="rgba(255,255,255,0.1)" strokeWidth="3" />
          <path d="M12 2C6.47715 2 2 6.47715 2 12" stroke="url(#spinner-grad-dash)" strokeWidth="3" strokeLinecap="round" />
          <defs>
            <linearGradient id="spinner-grad-dash" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
              <stop stopColor="#ec008c" />
              <stop offset="1" stopColor="#fc6767" />
            </linearGradient>
          </defs>
        </svg>
        <span>Loading Profile...</span>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  const daysLeft = profile ? getDaysLeft(profile.trial_end) : 0;
  const status = profile?.subscription_status || 'trial';

  return (
    <>
      <nav className="navbar">
        <Link href="/" className="logo">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="24" height="24" rx="6" fill="url(#logo-grad-dash-bar)" />
            <path
              d="M6 17V7L12 12L18 7V17"
              stroke="white"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <defs>
              <linearGradient id="logo-grad-dash-bar" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                <stop stopColor="#ec008c" />
                <stop offset="1" stopColor="#fc6767" />
              </linearGradient>
            </defs>
          </svg>
          Myntra Automation
        </Link>
        <div className="nav-links">
          <Link href="/" className="nav-link">
            Home
          </Link>
          <Link href="/dashboard" className="nav-link active">
            Dashboard
          </Link>
          <button onClick={handleLogout} className="nav-btn-logout">
            Sign Out
          </button>
        </div>
      </nav>

      <main className="main-content" style={{ paddingBottom: '80px' }}>
        <div className="dashboard-grid">
          {/* Profile Overview Card */}
          <div className="dashboard-card">
            <h2 className="dashboard-title">Account Profile</h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div className="profile-info-row">
                <span className="profile-info-label">User Email</span>
                <span className="profile-info-value">{user?.email}</span>
              </div>

              <div className="profile-info-row">
                <span className="profile-info-label">Status</span>
                <span className="profile-info-value">
                  <span className={`badge-status badge-${status}`}>
                    {status === 'trial' && 'Trial Active'}
                    {status === 'active' && 'Premium Active'}
                    {status === 'expired' && 'Expired'}
                  </span>
                </span>
              </div>

              {status === 'trial' && (
                <div className="profile-info-row">
                  <span className="profile-info-label">Trial Period</span>
                  <span className="profile-info-value" style={{ color: 'var(--primary)' }}>
                    {daysLeft} days remaining (ends {new Date(profile!.trial_end).toLocaleDateString()})
                  </span>
                </div>
              )}

              {status !== 'trial' && profile && (
                <div className="profile-info-row">
                  <span className="profile-info-label">Account Created</span>
                  <span className="profile-info-value">
                    {new Date(profile.trial_start).toLocaleDateString()}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Subscription Action Panel */}
          <div className="dashboard-card" style={{ alignSelf: 'start' }}>
            <h2 className="dashboard-title">Plan Details</h2>

            {status === 'active' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  You are currently subscribed to the **Premium Plan**. Your extension features are fully unlocked.
                </p>
                <div
                  style={{
                    backgroundColor: 'rgba(56, 239, 125, 0.05)',
                    border: '1px solid rgba(56, 239, 125, 0.2)',
                    borderRadius: '10px',
                    padding: '16px',
                    fontSize: '12px',
                    color: 'var(--success)',
                  }}
                >
                  ✔ Full automation unlocked<br />
                  ✔ Unlimited label prints<br />
                  ✔ Real-time status sync
                </div>
                <button
                  className="nav-btn-logout"
                  style={{ width: '100%', padding: '12px' }}
                  onClick={handleSimulateCancel}
                  disabled={updating}
                >
                  {updating ? 'Processing...' : 'Simulate Downgrade/Cancel'}
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  Upgrade to the **Premium Plan** to access full, uninterrupted validation scans and automated label
                  triggers.
                </p>
                <div
                  style={{
                    backgroundColor: 'rgba(236, 0, 140, 0.05)',
                    border: '1px solid rgba(236, 0, 140, 0.15)',
                    borderRadius: '10px',
                    padding: '16px',
                    fontSize: '12px',
                    color: 'var(--text-main)',
                    lineHeight: '1.8',
                  }}
                >
                  🚀 Unlimited picklist conversions<br />
                  🚀 Direct ZPL/EPL ZDC Zebra integrations<br />
                  🚀 Multi-session cookie extraction
                </div>
                <button
                  onClick={handleSimulateUpgrade}
                  className="btn-submit"
                  disabled={checkoutStatus === 'processing'}
                  style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}
                >
                  {checkoutStatus === 'idle' && 'Simulate Stripe Upgrade'}
                  {checkoutStatus === 'processing' && 'Routing Checkout...'}
                  {checkoutStatus === 'success' && 'Upgrade Complete!'}
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="footer">
        &copy; {new Date().getFullYear()} Myntra Picklist Automation Hub. All rights reserved.
      </footer>
    </>
  );
}
