import React, { useState } from 'react';
import { PrinterSettings } from '../../shared/types';

interface Props {
  settings: PrinterSettings;
  onChange: (field: keyof PrinterSettings, value: any) => void;
}

const PrinterSettingsTab: React.FC<Props> = ({ settings, onChange }) => {
  const [isScanning, setIsScanning] = useState(false);
  const [testPrintStatus, setTestPrintStatus] = useState<'idle' | 'printing' | 'success' | 'error'>('idle');
  const [printers, setPrinters] = useState<{ id: string; name: string }[]>([
    { id: 'zebra-zdc-420', name: 'Zebra ZDC-420 (USB-001)' },
    { id: 'tsc-te244', name: 'TSC TE244 (USB-002)' },
  ]);

  const handleScanPrinters = () => {
    setIsScanning(true);
    setTimeout(() => {
      setPrinters([
        { id: 'zebra-zdc-420', name: 'Zebra ZDC-420 (USB-001)' },
        { id: 'tsc-te244', name: 'TSC TE244 (USB-002)' },
        { id: 'network-printer-wh', name: 'Warehouse Network Zebra (192.168.1.150)' },
      ]);
      setIsScanning(false);
    }, 1500);
  };

  const handleTestPrint = () => {
    if (!settings.deviceId) {
      setTestPrintStatus('error');
      setTimeout(() => setTestPrintStatus('idle'), 2000);
      return;
    }
    setTestPrintStatus('printing');
    setTimeout(() => {
      setTestPrintStatus('success');
      setTimeout(() => setTestPrintStatus('idle'), 2000);
    }, 1200);
  };

  return (
    <>
      <div className="card">
        <div className="card-title">Printer Connection</div>

        <div className="form-group">
          <label htmlFor="printer-select">Select Active Printer</label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <select
              id="printer-select"
              className="select-input"
              value={settings.deviceId}
              onChange={(e) => onChange('deviceId', e.target.value)}
              style={{ flex: 1 }}
            >
              <option value="">-- Choose Printer --</option>
              {printers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              onClick={handleScanPrinters}
              className="btn-primary"
              style={{ width: 'auto', padding: '10px 14px', whiteSpace: 'nowrap' }}
              disabled={isScanning}
            >
              {isScanning ? 'Scanning...' : 'Scan'}
            </button>
          </div>
        </div>

        <button
          onClick={handleTestPrint}
          className={testPrintStatus === 'success' ? 'btn-success' : 'btn-primary'}
          disabled={testPrintStatus === 'printing'}
          style={{ marginTop: '4px' }}
        >
          {testPrintStatus === 'idle' && 'Test Print Sample Label'}
          {testPrintStatus === 'printing' && 'Sending Print Job...'}
          {testPrintStatus === 'success' && 'Test Print Sent!'}
          {testPrintStatus === 'error' && 'Error: Please Select a Printer'}
        </button>
      </div>

      <div className="card">
        <div className="card-title">Label Formatting</div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <div className="form-group" style={{ flex: 1 }}>
            <label htmlFor="label-format">Format</label>
            <select
              id="label-format"
              className="select-input"
              value={settings.labelFormat}
              onChange={(e) => onChange('labelFormat', e.target.value)}
            >
              <option value="zpl">ZPL (Raw Code)</option>
              <option value="pdf">PDF (Document)</option>
              <option value="epl">EPL (Raw Code)</option>
            </select>
          </div>

          <div className="form-group" style={{ flex: 1 }}>
            <label htmlFor="label-dpi">Resolution</label>
            <select
              id="label-dpi"
              className="select-input"
              value={settings.dpi}
              onChange={(e) => onChange('dpi', parseInt(e.target.value, 10))}
            >
              <option value="203">203 DPI</option>
              <option value="300">300 DPI</option>
              <option value="600">600 DPI</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <div className="form-group" style={{ flex: 1 }}>
            <label htmlFor="label-width">Width (Inches)</label>
            <input
              id="label-width"
              type="number"
              className="input-text"
              min="1"
              max="10"
              step="0.1"
              value={settings.paperWidth}
              onChange={(e) => onChange('paperWidth', parseFloat(e.target.value) || 0)}
            />
          </div>

          <div className="form-group" style={{ flex: 1 }}>
            <label htmlFor="label-height">Height (Inches)</label>
            <input
              id="label-height"
              type="number"
              className="input-text"
              min="1"
              max="20"
              step="0.1"
              value={settings.paperHeight}
              onChange={(e) => onChange('paperHeight', parseFloat(e.target.value) || 0)}
            />
          </div>
        </div>
      </div>
    </>
  );
};

export default PrinterSettingsTab;
