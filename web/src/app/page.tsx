'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../lib/supabase';

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <>
      <nav className="navbar">
        <Link href="/" className="logo">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="24" height="24" rx="6" fill="url(#logo-grad-web)" />
            <path
              d="M6 17V7L12 12L18 7V17"
              stroke="white"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <defs>
              <linearGradient id="logo-grad-web" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                <stop stopColor="#ec008c" />
                <stop offset="1" stopColor="#fc6767" />
              </linearGradient>
            </defs>
          </svg>
          Myntra Automation
        </Link>
        <div className="nav-links">
          <Link href="/" className="nav-link active">
            Home
          </Link>
          {session ? (
            <>
              <Link href="/dashboard" className="nav-link">
                Dashboard
              </Link>
              <button onClick={handleLogout} className="nav-btn-logout">
                Sign Out
              </button>
            </>
          ) : (
            !loading && (
              <Link href="/login" className="btn-nav-primary">
                Sign In
              </Link>
            )
          )}
        </div>
      </nav>

      <main className="main-content">
        <section className="hero-section">
          <h1 className="hero-title">Automate Myntra Picklist Validation & Label Printing</h1>
          <p className="hero-subtitle">
            A production-grade Manifest V3 browser extension and central hub to manage order validations, connect
            Zebra/TSC thermal printers, and streamline logistics operations.
          </p>
          <div className="hero-actions">
            {session ? (
              <Link href="/dashboard" className="btn-cta-main">
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className="btn-cta-main">
                  Get Started Free
                </Link>
                <a
                  href="https://mdirect.myntrainfo.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="btn-cta-secondary"
                >
                  Portal Link
                </a>
              </>
            )}
          </div>
        </section>

        <section className="features-grid">
          <div className="feature-card">
            <div className="feature-icon-box">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h3 className="feature-title">Instant validation</h3>
            <p className="feature-desc">
              Validate picklists automatically as items are scanned. Save hours of manual checking with smart automatic
              confirmation logic.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon-box">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                />
              </svg>
            </div>
            <h3 className="feature-title">Thermal Printer Support</h3>
            <p className="feature-desc">
              Connect raw ZPL thermal printers directly via local connections. Configure paper widths, resolutions, and
              auto-print triggers.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon-box">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122"
                />
              </svg>
            </div>
            <h3 className="feature-title">Isolated Controls</h3>
            <p className="feature-desc">
              A floating action button is injected directly into Myntra's portal inside a Shadow DOM, shielding it from
              styles collision.
            </p>
          </div>
        </section>
      </main>

      <footer className="footer">
        &copy; {new Date().getFullYear()} Myntra Picklist Automation Hub. All rights reserved.
      </footer>
    </>
  );
}
