import React from 'react';
import Link from 'next/link';
import { createClient } from '@/utils/supabase/server';

export default async function Home() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <>
      <nav className="navbar flex justify-between items-center px-8 py-5 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50">
        <Link href="/" className="logo flex items-center gap-3 font-extrabold text-xl tracking-tight text-zinc-50">
          <svg className="w-7 h-7" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="5" y="8" width="2.5" height="16" rx="1" fill="#a1a1aa" />
            <rect x="10" y="8" width="1.2" height="16" rx="0.6" fill="#a1a1aa" />
            <path
              d="M15 12L19 20L24 8L27 24"
              stroke="url(#logo-grad-web)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <defs>
              <linearGradient id="logo-grad-web" x1="15" y1="8" x2="27" y2="24" gradientUnits="userSpaceOnUse">
                <stop stopColor="#ec008c" />
                <stop offset="1" stopColor="#fc6767" />
              </linearGradient>
            </defs>
          </svg>
          <span>Myntra <span className="bg-gradient-to-r from-brand-pink to-brand-orange bg-clip-text text-transparent font-medium">Automation</span></span>
        </Link>
        <div className="flex items-center gap-6">
          <Link href="/" className="text-zinc-100 font-semibold text-sm hover:text-brand-pink transition-colors">
            Home
          </Link>
          {user ? (
            <>
              <Link href="/dashboard" className="text-zinc-400 font-semibold text-sm hover:text-zinc-100 transition-colors">
                Dashboard
              </Link>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  className="px-4 py-2 border border-zinc-800 text-zinc-400 hover:border-red-500 hover:text-red-500 hover:bg-red-500/5 rounded-lg text-sm font-semibold transition-all"
                >
                  Sign Out
                </button>
              </form>
            </>
          ) : (
            <Link
              href="/login"
              className="px-5 py-2.5 bg-gradient-to-r from-brand-pink to-brand-orange text-white text-sm font-bold rounded-lg shadow-lg hover:shadow-brand-pink/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
            >
              Sign In
            </Link>
          )}
        </div>
      </nav>

      <main className="flex-1 bg-zinc-950">
        {/* Hero Section */}
        <section className="flex flex-col items-center justify-center text-center px-4 py-28 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-brand-pink/5 via-transparent to-transparent">
          <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-brand-pink to-brand-orange bg-clip-text text-transparent max-w-4xl leading-tight">
            Automate Myntra Picklist Validation & Label Printing
          </h1>
          <p className="text-lg md:text-xl text-zinc-400 max-w-2xl mt-6 leading-relaxed">
            Eliminate validation errors, connect Zebra/TSC thermal label printers, and double your packaging output with
            our production-grade Manifest V3 browser extension and central web hub.
          </p>
          <div className="flex gap-4 mt-8">
            {user ? (
              <Link
                href="/dashboard"
                className="px-8 py-3.5 bg-gradient-to-r from-brand-pink to-brand-orange text-white rounded-xl font-bold hover:scale-[1.02] transition-transform shadow-lg shadow-brand-pink/35"
              >
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-8 py-3.5 bg-gradient-to-r from-brand-pink to-brand-orange text-white rounded-xl font-bold hover:scale-[1.02] transition-transform shadow-lg shadow-brand-pink/35"
                >
                  Get Started Free
                </Link>
                <a
                  href="https://mdirect.myntrainfo.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="px-8 py-3.5 bg-zinc-900 border border-zinc-800 text-zinc-50 rounded-xl font-bold hover:bg-zinc-800/50 transition-colors"
                >
                  Portal Link
                </a>
              </>
            )}
          </div>
        </section>

        {/* Feature Grid */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-8 px-6 md:px-12 py-10 max-w-6xl mx-auto w-full">
          <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-2xl p-8 hover:border-brand-pink/40 hover:-translate-y-1 transition-all">
            <div className="w-11 h-11 rounded-lg bg-brand-pink/10 flex items-center justify-center text-brand-pink mb-6">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-zinc-100 mb-3">Instant Validation</h3>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Confirm picklists instantly on scan matching. Reduce operational errors with automatic validation flags and Form submissions.
            </p>
          </div>

          <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-2xl p-8 hover:border-brand-pink/40 hover:-translate-y-1 transition-all">
            <div className="w-11 h-11 rounded-lg bg-brand-pink/10 flex items-center justify-center text-brand-pink mb-6">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-zinc-100 mb-3">Direct ZPL Printing</h3>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Send raw code directly to local Zebra and TSC printers. Configure resolution (DPI), margins, and width profiles.
            </p>
          </div>

          <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-2xl p-8 hover:border-brand-pink/40 hover:-translate-y-1 transition-all">
            <div className="w-11 h-11 rounded-lg bg-brand-pink/10 flex items-center justify-center text-brand-pink mb-6">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777"
                />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-zinc-100 mb-3">Isolated Shadow DOM</h3>
            <p className="text-sm text-zinc-400 leading-relaxed">
              The content script loads components inside a Shadow DOM, preventing style bleeding and layout breakages in Myntra Direct.
            </p>
          </div>
        </section>

        {/* Pricing Tables */}
        <section className="px-6 md:px-12 py-20 bg-zinc-950/40 border-t border-zinc-900">
          <div className="max-w-4xl mx-auto w-full text-center">
            <h2 className="text-3xl md:text-4xl font-extrabold text-zinc-50 tracking-tight mb-4">
              Simple, Warehouse-Friendly Pricing
            </h2>
            <p className="text-sm text-zinc-400 mb-12 max-w-lg mx-auto">
              Get started with our full-featured trial, and upgrade to premium once you see the validation speed gains.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto text-left">
              {/* Free Trial */}
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-3xl p-8 flex flex-col justify-between">
                <div>
                  <h4 className="text-lg font-bold text-zinc-400 uppercase tracking-wider mb-2">Free Trial</h4>
                  <div className="flex items-baseline gap-1 text-zinc-100 font-extrabold text-4xl mb-4">
                    <span>₹0</span>
                    <span className="text-sm text-zinc-500 font-normal">/ 7 days</span>
                  </div>
                  <p className="text-sm text-zinc-400 mb-6 leading-relaxed">
                    Test the complete picklist validation features and connect local ZPL printers in your active workflow.
                  </p>
                  <ul className="text-sm text-zinc-300 space-y-3 mb-8">
                    <li className="flex items-center gap-2">
                      <span className="text-brand-pink font-bold">✓</span> Full automation tab features
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-brand-pink font-bold">✓</span> Zebra ZDC and TSC TE244 configs
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-brand-pink font-bold">✓</span> Draggable isolated FAB controls
                    </li>
                  </ul>
                </div>
                <Link
                  href="/login"
                  className="w-full text-center py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold rounded-xl transition-colors block"
                >
                  Start 7-Day Trial
                </Link>
              </div>

              {/* Pro Plan */}
              <div className="bg-zinc-900/50 border border-brand-pink/40 rounded-3xl p-8 flex flex-col justify-between shadow-2xl shadow-brand-pink/5">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <h4 className="text-lg font-bold text-brand-pink uppercase tracking-wider">Premium Plan</h4>
                    <span className="bg-brand-pink/10 border border-brand-pink/20 text-brand-pink font-bold text-xs px-2.5 py-1 rounded-full">
                      Popular
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1 text-zinc-100 font-extrabold text-4xl mb-4">
                    <span>₹999</span>
                    <span className="text-sm text-zinc-500 font-normal">/ month</span>
                  </div>
                  <p className="text-sm text-zinc-400 mb-6 leading-relaxed">
                    Unlock unlimited picklist packaging scans, multiple network printer setups, and priority support.
                  </p>
                  <ul className="text-sm text-zinc-300 space-y-3 mb-8">
                    <li className="flex items-center gap-2">
                      <span className="text-brand-pink font-bold">✓</span> **Everything in Free Trial**
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-brand-pink font-bold">✓</span> **Unlimited validation scans**
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-brand-pink font-bold">✓</span> **Cookie credentials downloader**
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-brand-pink font-bold">✓</span> Priority SLA support
                    </li>
                  </ul>
                </div>
                <Link
                  href="/login"
                  className="w-full text-center py-3 bg-gradient-to-r from-brand-pink to-brand-orange text-white font-bold rounded-xl hover:opacity-90 transition-all shadow-md shadow-brand-pink/20 block"
                >
                  Upgrade to Pro
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer bg-zinc-950 text-center py-8 border-t border-zinc-900 text-zinc-500 text-sm">
        &copy; {new Date().getFullYear()} Myntra Picklist Automation Hub. All rights reserved.
      </footer>
    </>
  );
}
