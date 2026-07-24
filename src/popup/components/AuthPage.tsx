import React, { useState } from 'react';
import { supabase } from '../../shared/supabase';

interface Props {
  onAuthSuccess: () => void;
}

const AuthPage: React.FC<Props> = ({ onAuthSuccess }) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
        });
        if (error) throw error;
        if (data.user && data.session) {
          onAuthSuccess();
        } else {
          setSuccessMsg('Account created successfully! Check your email for confirmation link.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        onAuthSuccess();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred during authentication.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        padding: '30px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        minHeight: '500px',
        backgroundColor: 'var(--bg-base)',
        justifyContent: 'center',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect width="24" height="24" rx="6" fill="url(#logo-grad-auth)" />
          <path
            d="M6 17V7L12 12L18 7V17"
            stroke="white"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <defs>
            <linearGradient id="logo-grad-auth" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
              <stop stopColor="#ec008c" />
              <stop offset="1" stopColor="#fc6767" />
            </linearGradient>
          </defs>
        </svg>
        <h2
          style={{
            fontSize: '20px',
            fontWeight: '800',
            background: 'var(--primary-gradient)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            textAlign: 'center',
          }}
        >
          {isSignUp ? 'Create Account' : 'Welcome Back'}
        </h2>
        <p style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', marginTop: '-4px' }}>
          {isSignUp
            ? 'Sign up to get access to picklist automation tools'
            : 'Sign in to manage picklist automation'}
        </p>
      </div>

      <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div className="form-group">
          <label htmlFor="auth-email">Email Address</label>
          <input
            id="auth-email"
            type="email"
            className="input-text"
            required
            placeholder="email@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="auth-password">Password</label>
          <input
            id="auth-password"
            type="password"
            className="input-text"
            required
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {errorMsg && (
          <div
            style={{
              padding: '10px',
              borderRadius: '8px',
              fontSize: '12px',
              backgroundColor: 'rgba(255, 77, 77, 0.1)',
              border: '1px solid var(--danger)',
              color: 'var(--danger)',
            }}
          >
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div
            style={{
              padding: '10px',
              borderRadius: '8px',
              fontSize: '12px',
              backgroundColor: 'rgba(56, 239, 125, 0.1)',
              border: '1px solid var(--success)',
              color: 'var(--success)',
            }}
          >
            {successMsg}
          </div>
        )}

        <button type="submit" className="btn-primary" disabled={loading} style={{ marginTop: '10px' }}>
          {loading ? 'Authenticating...' : isSignUp ? 'Create Account' : 'Sign In'}
        </button>
      </form>

      <div style={{ textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
        {isSignUp ? 'Already have an account?' : "Don't have an account yet?"}{' '}
        <button
          onClick={() => {
            setIsSignUp(!isSignUp);
            setErrorMsg(null);
            setSuccessMsg(null);
          }}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--primary)',
            fontWeight: 'bold',
            cursor: 'pointer',
            outline: 'none',
          }}
        >
          {isSignUp ? 'Sign In' : 'Sign Up'}
        </button>
      </div>
    </div>
  );
};

export default AuthPage;
