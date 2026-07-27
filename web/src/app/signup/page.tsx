'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';

export default function SignUp() {
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        router.push('/dashboard');
      }
    });
  }, [router, supabase]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;

      if (data.user && data.session) {
        router.push('/dashboard');
      } else {
        setSuccessMsg('Account created successfully! Check your email inbox for a verification link.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <nav className="navbar flex justify-between items-center px-8 py-5 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-md">
        <Link href="/" className="logo flex items-center gap-3 font-extrabold text-xl tracking-tight text-zinc-50">
          <svg className="w-7 h-7" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="5" y="8" width="2.5" height="16" rx="1" fill="#a1a1aa" />
            <rect x="10" y="8" width="1.2" height="16" rx="0.6" fill="#a1a1aa" />
            <path
              d="M15 12L19 20L24 8L27 24"
              stroke="url(#logo-grad-signup)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <defs>
              <linearGradient id="logo-grad-signup" x1="15" y1="8" x2="27" y2="24" gradientUnits="userSpaceOnUse">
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
        </div>
      </nav>

      <div className="flex justify-center items-center py-20 px-4 flex-grow bg-zinc-950">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 w-full max-w-md shadow-2xl shadow-brand-pink/5 flex flex-col gap-6">
          <div className="text-center flex flex-col gap-2">
            <h2 className="text-2xl font-extrabold bg-gradient-to-r from-brand-pink to-brand-orange bg-clip-text text-transparent">
              Create Hub Account
            </h2>
            <p className="text-xs text-zinc-400">
              Sign up to get access to automated validation and ZPL thermal printing
            </p>
          </div>

          <form onSubmit={handleSignUp} className="flex flex-col gap-4">
            <div className="form-group flex flex-col gap-2">
              <label htmlFor="signup-email" className="text-xs font-semibold text-zinc-400">
                Email Address
              </label>
              <input
                id="signup-email"
                type="email"
                className="form-input bg-zinc-950 border border-zinc-850 text-zinc-50 px-4 py-3 rounded-lg text-sm outline-none focus:border-brand-pink/80 transition-all"
                required
                placeholder="email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-group flex flex-col gap-2">
              <label htmlFor="signup-password" className="text-xs font-semibold text-zinc-400">
                Password
              </label>
              <input
                id="signup-password"
                type="password"
                className="form-input bg-zinc-950 border border-zinc-850 text-zinc-50 px-4 py-3 rounded-lg text-sm outline-none focus:border-brand-pink/80 transition-all"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-500 text-xs rounded-lg">
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div className="p-3 bg-green-500/10 border border-green-500/20 text-green-500 text-xs rounded-lg">
                {successMsg}
              </div>
            )}

            <button
              type="submit"
              className="btn-submit py-3 bg-gradient-to-r from-brand-pink to-brand-orange text-white font-bold rounded-lg hover:shadow-lg hover:shadow-brand-pink/15 active:scale-[0.99] transition-all text-sm mt-2"
              disabled={loading}
            >
              {loading ? 'Registering...' : 'Create Account'}
            </button>
          </form>

          <div className="text-center text-xs text-zinc-400">
            Already have an account?{' '}
            <Link href="/login" className="text-brand-pink font-bold hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </div>

      <footer className="footer bg-zinc-950 text-center py-8 border-t border-zinc-900 text-zinc-500 text-sm">
        &copy; {new Date().getFullYear()} Myntra Picklist Automation Hub. All rights reserved.
      </footer>
    </>
  );
}
