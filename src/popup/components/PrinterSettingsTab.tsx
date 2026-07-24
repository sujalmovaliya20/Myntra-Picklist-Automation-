import React, { useState, useEffect } from 'react';
import { PrinterSettings } from '../../shared/types';
import {
  connectQZ,
  fetchInstalledPrinters,
  printRawLabel,
  printPDFLabel,
} from '../../shared/qz-helper';

interface Props {
  settings: PrinterSettings;
  onChange: (field: keyof PrinterSettings, value: any) => void;
}

interface LogEntry {
  time: string;
  msg: string;
  type: 'info' | 'error' | 'success';
}

const PrinterSettingsTab: React.FC<Props> = ({ settings, onChange }) => {
  const [isScanning, setIsScanning] = useState(false);
  const [testPrintStatus, setTestPrintStatus] = useState<'idle' | 'printing' | 'success' | 'error'>('idle');
  const [printers, setPrinters] = useState<string[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const logActivity = (msg: string, type: 'info' | 'error' | 'success' = 'info') => {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => [{ time, msg, type }, ...prev].slice(0, 8)); // keep last 8 entries
  };

  const loadPrinters = async (quiet = false) => {
    if (!quiet) setIsScanning(true);
    try {
      if (!quiet) logActivity('Contacting local QZ Tray service...', 'info');
      await connectQZ();
      const list = await fetchInstalledPrinters();
      setPrinters(list);
      if (!quiet) logActivity(`Scan completed. Found ${list.length} active printer(s).`, 'success');
    } catch (err: any) {
      setPrinters([]);
      logActivity(err.message || 'Could not connect to QZ Tray instance.', 'error');
    } finally {
      if (!quiet) setIsScanning(false);
    }
  };

  useEffect(() => {
    // Attempt QZ handshake on component mount quietly
    loadPrinters(true);
  }, []);

  const handleTestPrint = async () => {
    if (!settings.deviceId) {
      setTestPrintStatus('error');
      logActivity('Test print aborted: No printer selected.', 'error');
      setTimeout(() => setTestPrintStatus('idle'), 2000);
      return;
    }

    setTestPrintStatus('printing');
    logActivity(`Sending sample test label to printer [${settings.deviceId}]...`, 'info');

    try {
      if (settings.labelFormat === 'zpl') {
        const testZpl = `^XA
^FX Top Header
^CF0,50
^FO50,50^FDMyntra Automation^FS
^CF0,25
^FO50,120^FDFlow: Direct Thermal Print^FS
^FO50,155^FDPrinter: ${settings.deviceId}^FS
^FO50,190^FDResolution: ${settings.dpi} DPI^FS
^BY2,3,80
^FO50,230^BCN,80,Y,N,N
^FDTEST-LABEL-09876^FS
^XZ`;
        await printRawLabel(settings.deviceId, testZpl);
        logActivity('ZPL print job processed successfully.', 'success');
      } else if (settings.labelFormat === 'pdf') {
        // Minimal valid single-page base64 PDF
        const testPdfBase64 = 
          'JVBERi0xLjMKMSAwIG9iagogIDw8IC9UeXBlIC9DYXRhbG9nCiAgICAgL1BhZ2VzIDIgMCBSCgogID4+CmVuZG9iagoyIDAgb2JqCiAgPDwgL1R5cGUgL1BhZ2VzCiAgICAgL0tpZHMgWyAzIDAgUiBdCiAgICAgL0NvdW50IDEKICAgPj4KZW5kb2JqCjMgMCBvYmoKICA8PCAvTypeIC9QYWdlCiAgICAgL1BhcmVudCAyIDAgUgogICAgIC9NZWRpYUJveCBbIDAgMCAyMDAgMzAwIF0KICAgICAvQ29udGVudHMgNCAwIFIKICAgPj4KZW5kb2JqCjQgMCBvYmoKICA8PCAvTGVuZ3RoIDIzID4+CnN0cmVhbQpCVCAvRjEgMTIgVGYgNzAgNTAgVGQgKFRlc3QgUERGKSBUaiBFVAplbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA1CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAxOCAwMDAwMCBuIAowMDAwMDAwMDc5IDAwMDAwIG4gCjAwMDAwMDAxMzkgMDAwMDAgbiAKMDAwMDAwMDIzMiAwMDAwMCBuIAp0cmFpbGVyCiAgPDwgL1NpemUgNSAvUm9vdCAxIDAgUiA+PgpzdGFydHhyZWYKMzAxCiUlRU9G';
        
        await printPDFLabel(settings.deviceId, testPdfBase64);
        logActivity('PDF print job processed successfully.', 'success');
      } else {
        // EPL / Other raw formats
        const testEpl = `\nN\nS2\nD15\nZT\nq400\nQ300,26\nB40,40,0,1,2,3,70,B,"TEST-EPL-09876"\nA40,130,0,3,1,1,N,"Myntra Test"\nA40,160,0,2,1,1,N,"Printer: ${settings.deviceId}"\nP1\n`;
        await printRawLabel(settings.deviceId, testEpl);
        logActivity('EPL print job processed successfully.', 'success');
      }
      setTestPrintStatus('success');
      setTimeout(() => setTestPrintStatus('idle'), 2000);
    } catch (err: any) {
      console.error(err);
      setTestPrintStatus('error');
      logActivity(`Print failed: ${err.message || 'Unknown device error'}`, 'error');
      setTimeout(() => setTestPrintStatus('idle'), 2000);
    }
  };

  return (
    <>
      {/* Printer Selection Card */}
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
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <button
              onClick={() => loadPrinters(false)}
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
          {testPrintStatus === 'error' && 'Error: Job Failed'}
        </button>
      </div>

      {/* Label Formatting Settings Card */}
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
              <option value="zpl">ZPL (Raw Zebra)</option>
              <option value="pdf">PDF (Document)</option>
              <option value="epl">EPL (Raw TSC)</option>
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

      {/* Activity Log Dashboard Card */}
      <div className="card">
        <div className="card-title">Activity Log</div>
        <div
          style={{
            backgroundColor: '#09090b',
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            padding: '10px',
            height: '140px',
            overflowY: 'auto',
            fontFamily: 'monospace',
            fontSize: '11px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          {logs.length > 0 ? (
            logs.map((log, idx) => (
              <div key={idx} style={{ display: 'flex', gap: '6px', lineHeight: '1.4' }}>
                <span style={{ color: 'var(--text-muted)' }}>[{log.time}]</span>
                <span
                  style={{
                    color:
                      log.type === 'error'
                        ? 'rgba(255, 100, 100, 1)'
                        : log.type === 'success'
                        ? '#38ef7d'
                        : 'var(--text-main)',
                  }}
                >
                  {log.msg}
                </span>
              </div>
            ))
          ) : (
            <div style={{ color: 'var(--text-muted)', textAlign: 'center', paddingTop: '50px' }}>
              No recent print log events.
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default PrinterSettingsTab;
