import React from 'react';
import { AutomationSettings, SellerContext } from '../../shared/types';

interface Props {
  settings: AutomationSettings;
  sellerContext: SellerContext | null;
  loadingContext: boolean;
  onRefresh: () => void;
  onChange: (field: keyof AutomationSettings, value: any) => void;
}

const AutomationTab: React.FC<Props> = ({
  settings,
  sellerContext,
  loadingContext,
  onRefresh,
  onChange,
}) => {
  const getSpeedLabel = (speed: number) => {
    switch (speed) {
      case 1:
        return 'Very Slow (Safe)';
      case 2:
        return 'Slow';
      case 3:
        return 'Normal';
      case 4:
        return 'Fast';
      case 5:
        return 'Turbo (Aggressive)';
      default:
        return 'Normal';
    }
  };

  const isConnected = sellerContext?.status === 'CONNECTED';
  const isNoTab = sellerContext?.status === 'NO_TAB';
  const isNotLoggedIn = sellerContext?.status === 'NOT_LOGGED_IN';

  return (
    <>
      {/* 1. Connection Status Card */}
      <div className="card" style={{ padding: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--text-main)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Myntra Tab Connection
          </span>
          <button
            onClick={onRefresh}
            disabled={loadingContext}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--primary)',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              textDecoration: 'underline',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            {loadingContext ? 'Refreshing...' : 'Retry Connection'}
          </button>
        </div>

        {loadingContext ? (
          <div style={{ padding: '8px 0', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
            <span className="pulse-glow" style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ec008c' }}></span>
            Establishing handshake with Myntra portal...
          </div>
        ) : isNoTab ? (
          <div
            style={{
              backgroundColor: 'rgba(255, 77, 77, 0.05)',
              border: '1px solid rgba(255, 77, 77, 0.2)',
              borderRadius: '8px',
              padding: '12px',
              color: 'rgba(255, 100, 100, 1)',
              fontSize: '12px',
              lineHeight: '1.5',
            }}
          >
            <div style={{ fontWeight: 800, marginBottom: '4px' }}>No Myntra tab found.</div>
            Open <a href="https://mdirect.myntrainfo.com/" target="_blank" rel="noreferrer" style={{ color: '#fc6767', textDecoration: 'underline' }}>mdirect.myntrainfo.com</a> first to initiate context sync.
          </div>
        ) : isNotLoggedIn ? (
          <div
            style={{
              backgroundColor: 'rgba(252, 103, 103, 0.05)',
              border: '1px solid rgba(252, 103, 103, 0.2)',
              borderRadius: '8px',
              padding: '12px',
              color: 'rgba(252, 103, 103, 1)',
              fontSize: '12px',
              lineHeight: '1.5',
            }}
          >
            <div style={{ fontWeight: 800, marginBottom: '4px' }}>Authentication Required.</div>
            Please sign in to your seller dashboard on Myntra Direct to link the automation extension.
          </div>
        ) : isConnected ? (
          <div
            style={{
              backgroundColor: 'rgba(56, 239, 125, 0.05)',
              border: '1px solid rgba(56, 239, 125, 0.2)',
              borderRadius: '8px',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#38ef7d', fontWeight: 800 }}>
              <span className="pulse-glow" style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#38ef7d' }}></span>
              Connected to Myntra Direct Portal
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '4px', fontSize: '11px', color: 'var(--text-muted)' }}>
              <div>
                <div style={{ fontSize: '9px', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '2px' }}>Partner ID</div>
                <div style={{ color: 'var(--text-main)', fontWeight: 700, fontFamily: 'monospace' }}>
                  {sellerContext?.storePartnerId}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '9px', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '2px' }}>Warehouse ID</div>
                <div style={{ color: 'var(--text-main)', fontWeight: 700, fontFamily: 'monospace' }}>
                  {sellerContext?.warehouseId}
                </div>
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <div style={{ fontSize: '9px', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '2px' }}>Seller ID</div>
                <div style={{ color: 'var(--text-main)', fontWeight: 700, fontFamily: 'monospace' }}>
                  {sellerContext?.sellerId}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Status unknown. Please check your browser connection.
          </div>
        )}
      </div>

      {/* 2. Master Toggle */}
      <div
        className="card"
        style={{
          borderColor: settings.isEnabled && isConnected ? 'var(--primary)' : 'var(--border-color)',
          boxShadow: settings.isEnabled && isConnected ? '0 0 15px var(--primary-glow)' : 'none',
          transition: 'all 0.3s ease',
          opacity: isConnected ? 1 : 0.6,
        }}
      >
        <div className="switch-row">
          <div className="switch-label">
            <span
              className="switch-title"
              style={{
                color: settings.isEnabled && isConnected ? 'var(--primary)' : 'inherit',
                transition: 'color 0.3s',
              }}
            >
              Master Toggle
            </span>
            <span className="switch-desc">Enable or disable all automation operations</span>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.isEnabled && isConnected}
              disabled={!isConnected}
              onChange={(e) => onChange('isEnabled', e.target.checked)}
            />
            <span className="slider"></span>
          </label>
        </div>
      </div>

      {/* 3. Automation Features */}
      <div className="card" style={{ opacity: isConnected && settings.isEnabled ? 1 : 0.6 }}>
        <div className="card-title">Automation Features</div>

        <div className="switch-row">
          <div className="switch-label">
            <span className="switch-title">Auto-Print Labels</span>
            <span className="switch-desc">Instantly print labels on successful packing</span>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.autoPrint}
              disabled={!settings.isEnabled || !isConnected}
              onChange={(e) => onChange('autoPrint', e.target.checked)}
            />
            <span className="slider"></span>
          </label>
        </div>

        <div className="switch-row">
          <div className="switch-label">
            <span className="switch-title">Auto-Confirm Picklists</span>
            <span className="switch-desc">Automatically confirm order items validation</span>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.autoConfirm}
              disabled={!settings.isEnabled || !isConnected}
              onChange={(e) => onChange('autoConfirm', e.target.checked)}
            />
            <span className="slider"></span>
          </label>
        </div>
      </div>

      {/* 4. Execution Speed */}
      <div className="card" style={{ opacity: isConnected && settings.isEnabled ? 1 : 0.6 }}>
        <div className="card-title">Execution Speed</div>
        <div className="form-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
            <label>Automation Interval Delay</label>
            <span className="range-value" style={{ width: 'auto' }}>
              {getSpeedLabel(settings.speed)}
            </span>
          </div>
          <div className="range-container">
            <input
              type="range"
              min="1"
              max="5"
              step="1"
              value={settings.speed}
              disabled={!settings.isEnabled || !isConnected}
              className="range-slider"
              onChange={(e) => onChange('speed', parseInt(e.target.value, 10))}
            />
          </div>
        </div>
      </div>
    </>
  );
};

export default AutomationTab;
