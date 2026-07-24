import React, { useState } from 'react';
import { AdvancedSettings } from '../../shared/types';

interface Props {
  settings: AdvancedSettings;
  onChange: (field: keyof AdvancedSettings, value: any) => void;
}

const AdvancedTab: React.FC<Props> = ({ settings, onChange }) => {
  const [cookies, setCookies] = useState<{ name: string; value: string }[]>([]);
  const [loadingCookies, setLoadingCookies] = useState(false);
  const [cookieError, setCookieError] = useState<string | null>(null);

  const fetchSessionCookies = () => {
    setLoadingCookies(true);
    setCookieError(null);

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ type: 'GET_COOKIES' }, (response) => {
        setLoadingCookies(false);
        if (response && response.success) {
          setCookies(response.data || []);
        } else {
          setCookieError(response?.error || 'Failed to retrieve session cookies.');
        }
      });
    } else {
      // Mock for standard web environment
      setTimeout(() => {
        setLoadingCookies(false);
        setCookies([
          { name: 'JSESSIONID', value: 'ABC123XYZ789MNTRAINFO' },
          { name: 'X-Myntra-Auth-Token', value: 'jwt_token_auth_example_key' },
          { name: 'myntra_wh_id', value: 'BLR_WH_04' },
        ]);
      }, 1000);
    }
  };

  return (
    <>
      <div className="card">
        <div className="card-title">Debugging & Logs</div>

        <div className="switch-row">
          <div className="switch-label">
            <span className="switch-title">Developer Mode</span>
            <span className="switch-desc">Enables detailed console logging and helpers</span>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.developerMode}
              onChange={(e) => onChange('developerMode', e.target.checked)}
            />
            <span className="slider"></span>
          </label>
        </div>

        <div className="form-group">
          <label htmlFor="log-level-select">Log Verbosity Threshold</label>
          <select
            id="log-level-select"
            className="select-input"
            value={settings.logLevel}
            disabled={!settings.developerMode}
            onChange={(e) => onChange('logLevel', e.target.value)}
          >
            <option value="info">INFO</option>
            <option value="warn">WARNING</option>
            <option value="error">ERROR</option>
            <option value="debug">DEBUG (Verbose)</option>
          </select>
        </div>
      </div>

      <div className="card">
        <div className="card-title">Network Endpoint</div>

        <div className="form-group">
          <label htmlFor="endpoint-input">Custom Webhook / API URL</label>
          <input
            id="endpoint-input"
            type="url"
            className="input-text"
            placeholder="https://api.custom.com/v1/picklists"
            value={settings.customEndpoint}
            onChange={(e) => onChange('customEndpoint', e.target.value)}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-title">Session Credentials</div>

        <button
          onClick={fetchSessionCookies}
          className="btn-primary"
          style={{ width: '100%', marginBottom: '8px' }}
          disabled={loadingCookies}
        >
          {loadingCookies ? 'Fetching Cookies...' : 'Load Active Session Cookies'}
        </button>

        {cookieError && (
          <div style={{ color: 'var(--danger)', fontSize: '11px', textAlign: 'center' }}>
            {cookieError}
          </div>
        )}

        {cookies.length > 0 ? (
          <div
            style={{
              maxHeight: '120px',
              overflowY: 'auto',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              backgroundColor: 'var(--bg-panel)',
              padding: '8px',
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                  <th style={{ textAlign: 'left', paddingBottom: '4px' }}>Name</th>
                  <th style={{ textAlign: 'left', paddingBottom: '4px' }}>Value</th>
                </tr>
              </thead>
              <tbody>
                {cookies.map((c, i) => (
                  <tr key={i} style={{ borderBottom: i < cookies.length - 1 ? '1px dashed rgba(255,255,255,0.04)' : 'none' }}>
                    <td style={{ padding: '6px 0', fontWeight: 'bold', color: 'var(--primary)', wordBreak: 'break-all' }}>{c.name}</td>
                    <td style={{ padding: '6px 4px', color: 'var(--text-main)', wordBreak: 'break-all' }}>{c.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          !loadingCookies && (
            <div style={{ textSelf: 'center', fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center' }}>
              No session data loaded. Click above to query cookies.
            </div>
          )
        )}
      </div>
    </>
  );
};

export default AdvancedTab;
