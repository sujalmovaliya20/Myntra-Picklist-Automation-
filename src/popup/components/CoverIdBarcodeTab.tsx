import React, { useState } from 'react';
import { CoverIdBarcodeSettings } from '../../shared/types';

interface Props {
  settings: CoverIdBarcodeSettings;
  onChange: (field: keyof CoverIdBarcodeSettings, value: any) => void;
}

const CoverIdBarcodeTab: React.FC<Props> = ({ settings, onChange }) => {
  const [testInput, setTestInput] = useState('');
  const [testResult, setTestResult] = useState<{ valid: boolean; reason: string } | null>(null);

  const handleTestBarcode = (barcode: string) => {
    setTestInput(barcode);
    if (!barcode) {
      setTestResult(null);
      return;
    }

    if (settings.prefix && !barcode.startsWith(settings.prefix)) {
      setTestResult({
        valid: false,
        reason: `Does not start with prefix: "${settings.prefix}"`,
      });
      return;
    }

    if (barcode.length < settings.minLength) {
      setTestResult({
        valid: false,
        reason: `Length (${barcode.length}) is less than minimum (${settings.minLength})`,
      });
      return;
    }

    if (settings.validateCheckDigit) {
      // Simple Mod10 check validation simulation
      const lastDigit = parseInt(barcode.slice(-1), 10);
      if (isNaN(lastDigit) || lastDigit % 2 !== 0) {
        setTestResult({
          valid: false,
          reason: 'Check digit (last digit must be even in test mode) validation failed',
        });
        return;
      }
    }

    setTestResult({
      valid: true,
      reason: settings.autoSubmit
        ? 'Valid! Action: Auto-submitted'
        : 'Valid! Ready for submission',
    });
  };

  return (
    <>
      <div className="card">
        <div className="card-title">Barcode Filtering Rules</div>

        <div className="form-group">
          <label htmlFor="prefix-input">Target ID Prefix</label>
          <input
            id="prefix-input"
            type="text"
            className="input-text"
            placeholder="e.g. MYN-"
            value={settings.prefix}
            onChange={(e) => onChange('prefix', e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="default-cover-input">Default Cover ID</label>
          <input
            id="default-cover-input"
            type="text"
            className="input-text"
            placeholder="e.g. MYN-COVER-01"
            value={settings.defaultCoverId || ''}
            onChange={(e) => onChange('defaultCoverId', e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="min-length-input">Minimum Characters Length</label>
          <input
            id="min-length-input"
            type="number"
            className="input-text"
            min="1"
            max="50"
            value={settings.minLength}
            onChange={(e) => onChange('minLength', parseInt(e.target.value, 10) || 0)}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-title">Workflow Actions</div>

        <div className="switch-row">
          <div className="switch-label">
            <span className="switch-title">Auto-Submit Barcode</span>
            <span className="switch-desc">Submit form immediately when rules match</span>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.autoSubmit}
              onChange={(e) => onChange('autoSubmit', e.target.checked)}
            />
            <span className="slider"></span>
          </label>
        </div>

        <div className="switch-row">
          <div className="switch-label">
            <span className="switch-title">Validate Check-Digit</span>
            <span className="switch-desc">Require Modulo-10 checksum validation</span>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.validateCheckDigit}
              onChange={(e) => onChange('validateCheckDigit', e.target.checked)}
            />
            <span className="slider"></span>
          </label>
        </div>
      </div>

      <div className="card">
        <div className="card-title">Validation Tester</div>
        <div className="form-group">
          <label htmlFor="barcode-test-input">Test Barcode Scan</label>
          <input
            id="barcode-test-input"
            type="text"
            className="input-text"
            placeholder="Scan or type a barcode to test..."
            value={testInput}
            onChange={(e) => handleTestBarcode(e.target.value)}
          />
        </div>

        {testResult && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 600,
              backgroundColor: testResult.valid ? 'rgba(56, 239, 125, 0.1)' : 'rgba(255, 77, 77, 0.1)',
              border: `1px solid ${testResult.valid ? 'var(--success)' : 'var(--danger)'}`,
              color: testResult.valid ? 'var(--success)' : 'var(--danger)',
              display: 'flex',
              flexDirection: 'column',
              gap: '2px',
            }}
          >
            <span>{testResult.valid ? '✓ Passed Verification' : '✗ Validation Error'}</span>
            <span style={{ fontSize: '11px', fontWeight: 'normal', opacity: 0.85 }}>
              {testResult.reason}
            </span>
          </div>
        )}
      </div>
    </>
  );
};

export default CoverIdBarcodeTab;
