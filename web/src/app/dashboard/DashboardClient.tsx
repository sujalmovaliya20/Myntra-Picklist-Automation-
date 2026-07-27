'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { CreditCard, CheckCircle, AlertCircle, RefreshCw, LogOut, ArrowRight, ShieldCheck } from 'lucide-react';

interface BillingRecord {
  id: string;
  user_id: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
}

interface UserProfile {
  id: string;
  email: string;
  trial_start: string;
  trial_end: string;
  subscription_status: 'trial' | 'active' | 'expired';
}

interface Props {
  user: any;
  profile: UserProfile;
  billingHistory: BillingRecord[];
}

export default function DashboardClient({ user, profile, billingHistory }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  useEffect(() => {
    // Inject Razorpay checkout script dynamically
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script);
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/');
    router.refresh();
  };

  const handleUpgrade = async () => {
    setLoading(true);
    setCheckoutError(null);

    try {
      // 1. Create order via Next.js API
      const res = await fetch('/api/razorpay/order', {
        method: 'POST',
      });
      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to initialize payment order');
      }

      // 2. Configure Razorpay modal
      const options = {
        key: data.key,
        amount: data.amount,
        currency: data.currency,
        name: 'Myntra Picklist Automation',
        description: 'Premium Monthly Access',
        order_id: data.orderId,
        prefill: {
          email: user.email,
        },
        handler: async function (response: any) {
          // Razorpay returns checkout handshake tokens.
          // Webhook verifies it server-side, but client-side we reload to display updated status.
          setLoading(true);
          // Wait a brief moment for the webhook to execute first
          setTimeout(() => {
            router.refresh();
            setLoading(false);
          }, 2000);
        },
        modal: {
          ondismiss: function () {
            setLoading(false);
          },
        },
        theme: {
          color: '#ec008c',
        },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch (err: any) {
      console.error('[Checkout Error]', err);
      setCheckoutError(err.message || 'Payment initiation failed. Please try again.');
      setLoading(false);
    }
  };

  const getDaysLeft = (endTime: string) => {
    const end = new Date(endTime);
    const now = new Date();
    if (end <= now) return 0;
    const diff = Math.abs(end.getTime() - now.getTime());
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const daysLeft = getDaysLeft(profile.trial_end);
  const status = profile.subscription_status;

  return (
    <>
      <nav className="navbar flex justify-between items-center px-8 py-5 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50">
        <Link href="/" className="logo flex items-center gap-3 font-extrabold text-xl tracking-tight text-zinc-50">
          <svg className="w-7 h-7" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="5" y="8" width="2.5" height="16" rx="1" fill="#a1a1aa" />
            <rect x="10" y="8" width="1.2" height="16" rx="0.6" fill="#a1a1aa" />
            <path
              d="M15 12L19 20L24 8L27 24"
              stroke="url(#logo-grad-dash-cli)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <defs>
              <linearGradient id="logo-grad-dash-cli" x1="15" y1="8" x2="27" y2="24" gradientUnits="userSpaceOnUse">
                <stop stopColor="#ec008c" />
                <stop offset="1" stopColor="#fc6767" />
              </linearGradient>
            </defs>
          </svg>
          <span>Myntra <span className="bg-gradient-to-r from-brand-pink to-brand-orange bg-clip-text text-transparent font-medium">Automation</span></span>
        </Link>
        <div className="flex items-center gap-6">
          <Link href="/" className="text-zinc-400 font-semibold text-sm hover:text-zinc-100 transition-colors">
            Home
          </Link>
          <Link href="/dashboard" className="text-brand-pink font-semibold text-sm transition-colors">
            Dashboard
          </Link>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 border border-zinc-850 text-zinc-400 hover:border-red-500/30 hover:text-red-400 hover:bg-red-500/5 rounded-lg text-sm font-semibold transition-all"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </nav>

      <main className="flex-grow max-w-6xl mx-auto w-full px-6 md:px-12 py-12 flex flex-col gap-10">
        <div className="flex justify-between items-center border-b border-zinc-850 pb-6">
          <div>
            <h1 className="text-3xl font-extrabold text-zinc-50">Billing Hub</h1>
            <p className="text-sm text-zinc-400 mt-1">Manage subscriptions, keys, and payments history</p>
          </div>
          <button
            onClick={() => router.refresh()}
            className="p-2 border border-zinc-800 rounded-lg hover:bg-zinc-900 text-zinc-400 hover:text-zinc-50 transition-colors"
            title="Refresh Account Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Profile Overview Card */}
          <div className="bg-zinc-900 border border-zinc-850 rounded-2xl p-6 flex flex-col gap-6 md:col-span-2">
            <h2 className="text-lg font-bold text-zinc-200">Account Status</h2>

            <div className="flex flex-col gap-4 text-sm">
              <div className="flex justify-between py-3 border-b border-zinc-850">
                <span className="text-zinc-400 font-medium">Linked Email Address</span>
                <span className="text-zinc-100 font-bold">{user.email}</span>
              </div>

              <div className="flex justify-between py-3 border-b border-zinc-850 items-center">
                <span className="text-zinc-400 font-medium">Subscription Level</span>
                <div>
                  {status === 'trial' && (
                    <span className="bg-brand-pink/10 border border-brand-pink/20 text-brand-pink font-bold text-xs px-3 py-1 rounded-full">
                      Trial Mode
                    </span>
                  )}
                  {status === 'active' && (
                    <span className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-xs px-3 py-1 rounded-full">
                      Premium Plan
                    </span>
                  )}
                  {status === 'expired' && (
                    <span className="bg-red-500/10 border border-red-500/20 text-red-400 font-bold text-xs px-3 py-1 rounded-full">
                      Expired
                    </span>
                  )}
                </div>
              </div>

              <div className="flex justify-between py-3 border-b border-zinc-850">
                <span className="text-zinc-400 font-medium">Expiry / Access Threshold</span>
                {status === 'trial' ? (
                  <span className="text-brand-pink font-bold">
                    {daysLeft} days remaining (ends {new Date(profile.trial_end).toLocaleDateString()})
                  </span>
                ) : status === 'active' ? (
                  <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> Lifetime / Active Sub
                  </span>
                ) : (
                  <span className="text-red-400 font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" /> Expired (Upgrade Required)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Pricing Action Panel */}
          <div className="bg-zinc-900 border border-zinc-850 rounded-2xl p-6 flex flex-col justify-between align-start">
            <div className="flex flex-col gap-4">
              <h2 className="text-lg font-bold text-zinc-200">Plan Options</h2>

              {status === 'active' ? (
                <div className="flex flex-col gap-4">
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    You have unlocked all premium automation tools. No actions are required at this time.
                  </p>
                  <div className="bg-emerald-500/5 border border-emerald-500/20 text-emerald-400 text-xs p-4 rounded-xl flex flex-col gap-2">
                    <span className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4" /> Unlimited validate scans
                    </span>
                    <span className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4" /> Multi-Zebra printing
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Upgrade to the Pro Plan to validate unlimited picklists and enable direct raw network printing.
                  </p>
                  <div className="bg-zinc-950 p-4 border border-zinc-850 rounded-xl text-zinc-100 flex flex-col gap-2">
                    <div className="flex items-baseline gap-1 text-2xl font-black">
                      <span>₹999</span>
                      <span className="text-xs text-zinc-500 font-normal">/ month</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {status !== 'active' && (
              <div className="flex flex-col gap-2 mt-6">
                {checkoutError && (
                  <div className="p-2.5 bg-red-500/10 border border-red-500/20 text-red-500 text-[11px] rounded-lg">
                    {checkoutError}
                  </div>
                )}
                <button
                  onClick={handleUpgrade}
                  disabled={loading}
                  className="w-full py-3 bg-gradient-to-r from-brand-pink to-brand-orange text-white font-bold rounded-xl hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-2 text-sm shadow-md shadow-brand-pink/20"
                >
                  {loading ? 'Processing Checkout...' : 'Upgrade with Razorpay'}
                  {!loading && <ArrowRight className="w-4 h-4" />}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Invoice List Table */}
        <div className="bg-zinc-900 border border-zinc-850 rounded-2xl p-6">
          <h2 className="text-lg font-bold text-zinc-200 mb-6 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-zinc-400" />
            Billing & Invoices History
          </h2>

          {billingHistory.length > 0 ? (
            <div className="overflow-x-auto border border-zinc-850 rounded-xl">
              <table className="min-w-full divide-y divide-zinc-850 text-left text-sm text-zinc-300">
                <thead className="bg-zinc-950/60 text-zinc-400 text-xs font-semibold uppercase">
                  <tr>
                    <th className="px-6 py-4">Transaction Date</th>
                    <th className="px-6 py-4">Invoice / Receipt ID</th>
                    <th className="px-6 py-4">Amount Paid</th>
                    <th className="px-6 py-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-850 bg-zinc-900/20">
                  {billingHistory.map((inv) => (
                    <tr key={inv.id} className="hover:bg-zinc-850/20 transition-colors">
                      <td className="px-6 py-4 font-medium">
                        {new Date(inv.created_at).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 font-mono text-zinc-400 text-xs">{inv.id}</td>
                      <td className="px-6 py-4 font-bold text-zinc-200">
                        {inv.currency === 'INR' ? '₹' : inv.currency}
                        {inv.amount}
                      </td>
                      <td className="px-6 py-4">
                        <span className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold px-2 py-0.5 rounded">
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-12 border border-dashed border-zinc-800 rounded-xl text-zinc-500 text-sm">
              No payments captured. Upgraded invoices will populate here automatically.
            </div>
          )}
        </div>
      </main>

      <footer className="footer bg-zinc-950 text-center py-8 border-t border-zinc-900 text-zinc-500 text-sm">
        &copy; {new Date().getFullYear()} Myntra Picklist Automation Hub. All rights reserved.
      </footer>
    </>
  );
}
