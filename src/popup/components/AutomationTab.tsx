import React from 'react';
import { AutomationSettings } from '../../shared/types';

interface Props {
  settings: AutomationSettings;
  onChange: (field: keyof AutomationSettings, value: any) => void;
}

const AutomationTab: React.FC<Props> = ({ settings, onChange }) => {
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

  return (
    <>
      <div className="card" style={{ borderColor: settings.isEnabled ? 'var(--primary)' : 'var(--border-color)', boxShadow: settings.isEnabled ? '0 0 15px var(--primary-glow)' : 'none', transition: 'all 0.3s ease' }}>
        <div className="switch-row">
          <div className="switch-label">
            <span className="switch-title" style={{ color: settings.isEnabled ? 'var(--primary)' : 'inherit', transition: 'color 0.3s' }}>
              Master Toggle
            </span>
            <span className="switch-desc">Enable or disable all automation operations</span>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.isEnabled}
              onChange={(e) => onChange('isEnabled', e.target.checked)}
            />
            <span className="slider"></span>
          </label>
        </div>
      </div>

      <div className="card">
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
              disabled={!settings.isEnabled}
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
              disabled={!settings.isEnabled}
              onChange={(e) => onChange('autoConfirm', e.target.checked)}
            />
            <span className="slider"></span>
          </label>
        </div>
      </div>

      <div className="card">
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
              disabled={!settings.isEnabled}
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
