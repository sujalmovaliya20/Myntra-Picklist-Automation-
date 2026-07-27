import React, { useEffect, useState } from 'react';
import { getSettings, saveSettings, onSettingsChanged } from '../shared/storage';
import { ExtensionSettings, DEFAULT_SETTINGS, SubscriptionInfo, SellerContext } from '../shared/types';
import { supabase } from '../shared/supabase';
import AutomationTab from './components/AutomationTab';
import PrinterSettingsTab from './components/PrinterSettingsTab';
import CoverIdBarcodeTab from './components/CoverIdBarcodeTab';
import AdvancedTab from './components/AdvancedTab';
import AuthPage from './components/AuthPage';

type Tab = 'automation' | 'printer' | 'barcode' | 'advanced';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('automation');
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  // Authentication & Subscription states
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [checkingSubscription, setCheckingSubscription] = useState(true);

  // Seller Portal Context (from active tab)
  const [sellerContext, setSellerContext] = useState<SellerContext | null>(null);
  const [loadingContext, setLoadingContext] = useState(true);

  const checkSellerContext = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      setLoadingContext(true);
      chrome.runtime.sendMessage({ type: 'GET_SELLER_CONTEXT' }, (response) => {
        setSellerContext(response?.success ? response.data : { status: 'NO_TAB' });
        setLoadingContext(false);
      });
    } else {
      // Local development mock values
      setSellerContext({
        status: 'CONNECTED',
        storePartnerId: 'MOCK_PARTNER_123',
        warehouseId: 'MOCK_WH_987',
        sellerId: 'MOCK_SELLER_456',
      });
      setLoadingContext(false);
    }
  };


  const checkSessionAndSubscription = async () => {
    setCheckingSubscription(true);
    try {
      let session = null;
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        session = await new Promise((resolve) => {
          chrome.runtime.sendMessage({ type: 'GET_SESSION' }, (response) => {
            resolve(response || null);
          });
        });
      } else {
        const { data } = await supabase.auth.getSession();
        session = data.session;
      }

      if (!session) {
        setIsAuthenticated(false);
        setSubscription(null);
        setCheckingSubscription(false);
        return;
      }

      setIsAuthenticated(true);

      let subInfo: SubscriptionInfo | null = null;
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        subInfo = await new Promise((resolve) => {
          chrome.runtime.sendMessage({ type: 'CHECK_SUBSCRIPTION' }, (response) => {
            resolve(response?.success ? response.data : null);
          });
        });
      } else {
        // Fallback invoking Edge Function directly for local web development
        const { data, error } = await supabase.functions.invoke('verify-subscription');
        if (!error && data?.success) {
          subInfo = data.data;
        } else {
          // If keys are not set up locally yet, simulate active trial session
          subInfo = {
            userId: 'dev-user-id',
            email: 'dev@myntrainfo.com',
            status: 'trial',
            trialEnd: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
            valid: true,
            daysLeft: 5,
          };
        }
      }

      setSubscription(subInfo);
    } catch (err) {
      console.error('Error verifying auth/subscription:', err);
    } finally {
      setCheckingSubscription(false);
    }
  };

  useEffect(() => {
    // Initial verification
    checkSessionAndSubscription();
    checkSellerContext();

    // Load initial settings
    getSettings().then((loaded) => {
      setSettings(loaded);
      setLoading(false);
    });

    // Listen for storage changes from background or other parts of the extension
    const unsubscribe = onSettingsChanged((newSettings) => {
      setSettings(newSettings);
    });

    return unsubscribe;
  }, []);

  const handleSettingChange = <K extends keyof ExtensionSettings>(
    category: K,
    field: keyof ExtensionSettings[K],
    value: any
  ) => {
    const updatedCategory = {
      ...settings[category],
      [field]: value,
    };
    const updatedSettings = {
      ...settings,
      [category]: updatedCategory,
    };

    setSettings(updatedSettings);
    saveSettings(updatedSettings);
  };

  const handleLogout = async () => {
    setCheckingSubscription(true);
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ type: 'LOGOUT' }, () => {
        setIsAuthenticated(false);
        setSubscription(null);
        setCheckingSubscription(false);
      });
    } else {
      await supabase.auth.signOut();
      setIsAuthenticated(false);
      setSubscription(null);
      setCheckingSubscription(false);
    }
  };

  if (loading || checkingSubscription) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          height: '500px',
          backgroundColor: '#09090b',
          color: '#8d8d9f',
          fontFamily: 'sans-serif',
          fontSize: '14px',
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
          <path d="M12 2C6.47715 2 2 6.47715 2 12" stroke="url(#spinner-grad)" strokeWidth="3" strokeLinecap="round" />
          <defs>
            <linearGradient id="spinner-grad" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
              <stop stopColor="#ec008c" />
              <stop offset="1" stopColor="#fc6767" />
            </linearGradient>
          </defs>
        </svg>
        <span>Loading Configuration...</span>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  // 1. Auth Gate
  if (!isAuthenticated) {
    return <AuthPage onAuthSuccess={checkSessionAndSubscription} />;
  }

  // 2. Subscription Expired Block Gate
  const isTrialExpired = subscription && !subscription.valid;
  if (isTrialExpired) {
    return (
      <div
        className="app-container"
        style={{
          minHeight: '500px',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '24px',
          textAlign: 'center',
          backgroundColor: '#09090b',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center' }}>
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '50px',
              backgroundColor: 'rgba(255, 77, 77, 0.1)',
              border: '1px solid var(--danger)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--text-main)', marginBottom: '8px' }}>
              Subscription Expired
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: '1.6' }}>
              Your trial period or active subscription has concluded. Please upgrade to continue using Myntra Picklist
              automation features.
            </p>
          </div>

          <a
            href="http://localhost:3000/dashboard"
            target="_blank"
            rel="noreferrer"
            className="btn-primary"
            style={{ textDecoration: 'none', width: '100%', display: 'flex', justifyContent: 'center' }}
          >
            Upgrade to Premium
          </a>

          <button
            onClick={handleLogout}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: '12px',
              cursor: 'pointer',
              textDecoration: 'underline',
              marginTop: '8px',
            }}
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const isAutomationEnabled = settings.automation.isEnabled;

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo-section">
          <svg className="logo-mark" width="26" height="26" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="5" y="8" width="2.5" height="16" rx="1" fill="#8d8d9f" />
            <rect x="10" y="8" width="1.2" height="16" rx="0.6" fill="#8d8d9f" />
            <path
              d="M15 12L19 20L24 8L27 24"
              stroke="url(#logo-grad-svg)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <defs>
              <linearGradient id="logo-grad-svg" x1="15" y1="8" x2="27" y2="24" gradientUnits="userSpaceOnUse">
                <stop stopColor="#ec008c" />
                <stop offset="1" stopColor="#fc6767" />
              </linearGradient>
            </defs>
          </svg>
          <span style={{ fontSize: '14px', fontWeight: 800, letterSpacing: '-0.02em', color: '#ffffff', display: 'flex', gap: '4px' }}>
            Myntra <span style={{ background: 'linear-gradient(90deg, #ec008c 0%, #fc6767 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', fontWeight: 500 }}>Automation</span>
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div className="status-indicator">
            <span className={`status-dot ${isAutomationEnabled ? 'active' : ''}`}></span>
            {isAutomationEnabled ? 'Active' : 'Idle'}
          </div>
          {/* Logout Action Trigger */}
          <button
            onClick={handleLogout}
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-muted)',
              borderRadius: '6px',
              padding: '5px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            title="Sign Out"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </header>

      {/* Trial Notification Banner */}
      {subscription && subscription.status === 'trial' && (
        <div
          style={{
            background: 'linear-gradient(90deg, rgba(236,0,140,0.15) 0%, rgba(252,103,103,0.15) 100%)',
            borderBottom: '1px solid rgba(236,0,140,0.2)',
            padding: '6px 12px',
            fontSize: '11px',
            fontWeight: 700,
            color: '#fc6767',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>TRIAL MODE: {subscription.daysLeft} days remaining</span>
          <a
            href="http://localhost:3000/dashboard"
            target="_blank"
            rel="noreferrer"
            style={{
              color: '#ffffff',
              textDecoration: 'none',
              background: 'var(--primary-gradient)',
              padding: '2px 8px',
              borderRadius: '4px',
              fontSize: '10px',
            }}
          >
            Upgrade
          </a>
        </div>
      )}

      <nav className="tab-navigation">
        <button
          className={`tab-btn ${activeTab === 'automation' ? 'active' : ''}`}
          onClick={() => setActiveTab('automation')}
        >
          <svg viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z" />
          </svg>
          Automation
        </button>
        <button
          className={`tab-btn ${activeTab === 'printer' ? 'active' : ''}`}
          onClick={() => setActiveTab('printer')}
        >
          <svg viewBox="0 0 24 24">
            <path d="M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z" />
          </svg>
          Printer
        </button>
        <button
          className={`tab-btn ${activeTab === 'barcode' ? 'active' : ''}`}
          onClick={() => setActiveTab('barcode')}
        >
          <svg viewBox="0 0 24 24">
            <path d="M3 5h2v14H3zm4 0h1v14H7zm3 0h2v14h-2zm4 0h1v14h-1zm3 0h3v14h-3zm5 0h1v14h-1z" />
          </svg>
          Barcode
        </button>
        <button
          className={`tab-btn ${activeTab === 'advanced' ? 'active' : ''}`}
          onClick={() => setActiveTab('advanced')}
        >
          <svg viewBox="0 0 24 24">
            <path d="M19.43 12.98c.04-.32.07-.64.07-.98s-.03-.66-.07-.98l2.11-1.65c.19-.15.24-.42.12-.64l-2-3.46c-.12-.22-.39-.3-.61-.22l-2.49 1c-.52-.4-1.08-.73-1.69-.98l-.38-2.65C14.46 2.18 14.25 2 14 2h-4c-.25 0-.46.18-.49.42l-.38 2.65c-.61.25-1.17.59-1.69.98l-2.49-1c-.23-.09-.49 0-.61.22l-2 3.46c-.13.22-.07.49.12.64l2.11 1.65c-.04.32-.07.65-.07.98s.03.66.07.98l-2.11 1.65c-.19.15-.24.42-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1c.52.4 1.08.73 1.69.98l.38 2.65c.03.24.24.42.49.42h4c.25 0 .46-.18.49-.42l.38-2.65c.61-.25 1.17-.59 1.69-.98l2.49 1c.23.09.49 0 .61-.22l2-3.46c.12-.22.07-.49-.12-.64l-2.11-1.65zM12 15.5c-1.93 0-3.5-1.57-3.5-3.5s1.57-3.5 3.5-3.5 3.5 1.57 3.5 3.5-1.57 3.5-3.5 3.5z" />
          </svg>
          Advanced
        </button>
      </nav>

      <main className="tab-content">
        {activeTab === 'automation' && (
          <AutomationTab
            settings={settings.automation}
            sellerContext={sellerContext}
            loadingContext={loadingContext}
            onRefresh={checkSellerContext}
            onChange={(field, value) => handleSettingChange('automation', field, value)}
          />
        )}
        {activeTab === 'printer' && (
          <PrinterSettingsTab
            settings={settings.printer}
            onChange={(field, value) => handleSettingChange('printer', field, value)}
          />
        )}
        {activeTab === 'barcode' && (
          <CoverIdBarcodeTab
            settings={settings.coverIdBarcode}
            onChange={(field, value) => handleSettingChange('coverIdBarcode', field, value)}
          />
        )}
        {activeTab === 'advanced' && (
          <AdvancedTab
            settings={settings.advanced}
            onChange={(field, value) => handleSettingChange('advanced', field, value)}
          />
        )}
      </main>

      <footer className="app-footer">
        Myntra Automation Shell &bull; V1.0.0 &bull; <span className="badge-green">MV3</span>
      </footer>
    </div>
  );
};

export default App;
