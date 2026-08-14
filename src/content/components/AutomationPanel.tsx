import React, { useState, useEffect, useRef } from 'react';
import {
  EngineState,
  globalAutomationEngine,
} from '../automationEngine';
import { parseSkuList, ParsedSkuResult } from '../domScraper';

interface AutomationPanelProps {
  isOpen: boolean;
  fabPosition: { x: number; y: number };
  onClose: () => void;
}

export const AutomationPanel: React.FC<AutomationPanelProps> = ({
  isOpen,
  fabPosition,
  onClose,
}) => {
  const [engineState, setEngineState] = useState<EngineState>(globalAutomationEngine.getState());
  const [skuInputText, setSkuInputText] = useState('');
  const [parseResult, setParseResult] = useState<ParsedSkuResult | null>(null);
  const [showExcludedList, setShowExcludedList] = useState(false);
  const [showFailedSkus, setShowFailedSkus] = useState(true);
  const [copyNotice, setCopyNotice] = useState(false);
  const logContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = globalAutomationEngine.subscribe((newState) => {
      setEngineState(newState);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (isOpen) {
      globalAutomationEngine.refreshSettings();
    }
  }, [isOpen]);

  // Auto-scroll activity log to latest entry
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [engineState.logs]);

  if (!isOpen) return null;

  const isRunning = engineState.status === 'running';

  const handleParseSkus = () => {
    const res = parseSkuList(skuInputText);
    setParseResult(res);
  };

  const handleStartAutomation = () => {
    const res = parseResult || parseSkuList(skuInputText);
    setParseResult(res);

    if (res.valid.length === 0) {
      alert('No valid SKU codes found. Please paste valid Myntra SKU codes (e.g. TMTHTRPT139660460).');
      return;
    }

    globalAutomationEngine.startAutomation({
      skuInputText,
      skuList: res.valid,
    });
  };

  const handleStopAutomation = () => {
    globalAutomationEngine.stopAutomation();
  };

  const handleResetEngine = () => {
    globalAutomationEngine.resetEngine();
  };

  const handleClearLogs = () => {
    globalAutomationEngine.clearLogs();
  };

  const handleCopyFailedSkus = () => {
    if (!engineState.failedSkus || engineState.failedSkus.length === 0) return;
    const textToCopy = engineState.failedSkus.map((f) => f.sku).join('\n');
    navigator.clipboard.writeText(textToCopy).then(() => {
      setCopyNotice(true);
      setTimeout(() => setCopyNotice(false), 2000);
    });
  };

  const handleRetryFailed = () => {
    globalAutomationEngine.retryFailedSkus();
  };

  // Calculate modal position (bottom right relative to FAB)
  const windowRight = Math.max(16, fabPosition.x);
  const windowBottom = Math.max(16, fabPosition.y + 68);

  const printerName = engineState.settings?.printer.deviceId || 'Default Printer';
  const coverPrefix = engineState.settings?.coverIdBarcode.prefix || 'MYN-';
  const speed = engineState.settings?.automation.speed || 3;

  const totalCount = engineState.summary?.total || parseResult?.valid.length || 0;
  const packedCount = engineState.packedSkus?.length || 0;
  const failedCount = engineState.failedSkus?.length || 0;

  return (
    <div
      className="panel-window"
      style={{
        right: `${windowRight}px`,
        bottom: `${windowBottom}px`,
      }}
    >
      {/* Header */}
      <div className="panel-header">
        <div className="header-brand">
          <div className="brand-logo">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.5">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </div>
          <div>
            <div className="brand-title">Myntra Bulk Pack Panel</div>
            <div className="brand-subtitle">SKU List Automation V1.0</div>
          </div>
        </div>

        <div className="header-actions">
          <div className={`status-pill ${engineState.status}`}>
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: 'currentColor',
              }}
            ></span>
            {engineState.status}
          </div>

          <button className="close-btn" onClick={onClose} title="Close Panel">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="panel-body">
        {/* Live Counters Banner */}
        <div
          style={{
            display: 'flex',
            justify: 'space-between',
            alignItems: 'center',
            padding: '10px 14px',
            backgroundColor: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '8px',
            marginBottom: '10px',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          <div style={{ color: '#34d399' }}>
            ✓ Packed: <span style={{ fontSize: '14px', fontWeight: 'bold' }}>{packedCount}</span>
            {totalCount > 0 && <span style={{ color: '#9ca3af', fontSize: '11px' }}> / {totalCount}</span>}
          </div>

          <div style={{ color: failedCount > 0 ? '#f87171' : '#9ca3af' }}>
            ✗ Failed: <span style={{ fontSize: '14px', fontWeight: 'bold' }}>{failedCount}</span>
          </div>
        </div>

        {/* Bulk Pack from SKU List Section */}
        <div className="section-card">
          <div className="section-title">
            <span>Bulk Pack from SKU List</span>
          </div>

          <div className="form-group">
            <label className="form-label">Paste SKU Codes (from Excel column)</label>
            <textarea
              className="input-text"
              rows={4}
              placeholder="e.g.&#10;TMTHTRPT139660460&#10;SKU6789012345&#10;MYNTSKU998877"
              value={skuInputText}
              disabled={isRunning}
              onChange={(e) => {
                setSkuInputText(e.target.value);
                setParseResult(null);
              }}
              style={{ fontFamily: 'monospace', fontSize: '11px', resize: 'vertical' }}
            />
          </div>

          <button
            className="btn-secondary"
            onClick={handleParseSkus}
            disabled={isRunning}
            style={{ width: '100%', marginBottom: '10px' }}
          >
            Parse SKU List
          </button>

          {parseResult && (
            <>
              {parseResult.valid.length > 0 && (
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(52, 211, 153, 0.1)',
                    border: '1px solid rgba(52, 211, 153, 0.3)',
                    marginBottom: '8px',
                    fontSize: '11px',
                    fontWeight: 'bold',
                    color: '#34d399',
                  }}
                >
                  ✓ {parseResult.valid.length} valid SKU code(s) ready.
                </div>
              )}

              {parseResult.invalid.length > 0 && (
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                    marginBottom: '10px',
                    fontSize: '11px',
                  }}
                >
                  <div style={{ fontWeight: 'bold', color: '#fbbf24', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>⚠️ {parseResult.invalid.length} entries excluded (invalid SKU format)</span>
                    <button
                      style={{ background: 'none', border: 'none', color: '#fbbf24', fontSize: '10px', textDecoration: 'underline', cursor: 'pointer' }}
                      onClick={() => setShowExcludedList(!showExcludedList)}
                    >
                      {showExcludedList ? 'Hide' : 'View Excluded'}
                    </button>
                  </div>
                  {showExcludedList && (
                    <div style={{ marginTop: '6px', color: '#d1d5db', fontFamily: 'monospace', fontSize: '10px', maxHeight: '80px', overflowY: 'auto' }}>
                      {parseResult.invalid.map((inv, idx) => (
                        <div key={idx} style={{ color: '#f59e0b' }}>• {inv}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* Action Trigger Buttons */}
          <div style={{ display: 'flex', gap: '8px', marginTop: '4px', flexWrap: 'wrap' }}>
            {globalAutomationEngine.isAwaitingManualConfirmation() && (
              <button
                className="btn-primary"
                style={{ backgroundColor: '#10b981', flex: '1 1 100%', marginBottom: '4px' }}
                onClick={() => globalAutomationEngine.confirmCurrentOrder()}
              >
                ✓ Confirm & Continue (QC Pass)
              </button>
            )}

            {!isRunning && !globalAutomationEngine.isAwaitingManualConfirmation() ? (
              <button className="btn-primary" onClick={handleStartAutomation}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                Start Bulk Packing
              </button>
            ) : (
              <button className="btn-danger" style={{ flex: 1 }} onClick={handleStopAutomation}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="6" width="12" height="12" />
                </svg>
                Pause / Stop Automation
              </button>
            )}

            {(engineState.status === 'completed' || engineState.status === 'failed' || engineState.status === 'paused') && (
              <button className="btn-secondary" onClick={handleResetEngine} title="Reset Engine State">
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Failed SKUs Section */}
        {failedCount > 0 && (
          <div className="section-card" style={{ borderColor: 'rgba(248, 113, 113, 0.4)' }}>
            <div
              className="section-title"
              style={{ cursor: 'pointer', userSelect: 'none' }}
              onClick={() => setShowFailedSkus(!showFailedSkus)}
            >
              <span style={{ color: '#f87171', fontWeight: 'bold' }}>
                Failed SKUs ({failedCount}) {showFailedSkus ? '▲' : '▼'}
              </span>
              <div style={{ display: 'flex', gap: '6px' }} onClick={(e) => e.stopPropagation()}>
                <button
                  className="btn-secondary"
                  style={{ padding: '3px 8px', fontSize: '10px' }}
                  onClick={handleCopyFailedSkus}
                >
                  {copyNotice ? '✓ Copied!' : 'Copy Failed SKUs'}
                </button>

                {!isRunning && (
                  <button
                    className="btn-primary"
                    style={{ padding: '3px 8px', fontSize: '10px', backgroundColor: '#ef4444' }}
                    onClick={handleRetryFailed}
                  >
                    Retry Failed
                  </button>
                )}
              </div>
            </div>

            {showFailedSkus && (
              <div
                className="failed-skus-list"
                style={{ maxHeight: '140px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px' }}
              >
                {engineState.failedSkus.map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '6px',
                      backgroundColor: 'rgba(248, 113, 113, 0.08)',
                      border: '1px solid rgba(248, 113, 113, 0.25)',
                      fontSize: '11px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', color: '#f87171' }}>
                      <span>SKU: {item.sku}</span>
                      <span style={{ fontSize: '10px', color: '#9ca3af' }}>{item.timestamp}</span>
                    </div>
                    <div style={{ color: '#e5e7eb', marginTop: '3px', wordBreak: 'break-word', fontSize: '11px' }}>
                      <span style={{ color: '#f87171', fontWeight: 600 }}>Reason: </span>
                      {item.reason}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Live Execution Steps */}
        <div className="section-card">
          <div className="section-title">
            <span>Execution Pipeline</span>
            <span style={{ fontSize: '10px', color: '#6b7280', fontWeight: 'bold' }}>BULK PACK LOOP</span>
          </div>

          <div className="pipeline-list">
            {engineState.steps.map((step) => {
              const isStepActive = step.status === 'active';
              const isStepDone = step.status === 'done';
              const isStepFailed = step.status === 'failed';

              return (
                <div key={step.id} className={`step-item ${step.status}`}>
                  <div className="step-left">
                    <div className="step-num">{isStepDone ? '✓' : isStepFailed ? '✗' : step.id}</div>
                    <div>
                      <div className="step-title">{step.title}</div>
                      {step.detail ? (
                        <div
                          className="step-subtext"
                          style={{ color: isStepFailed ? '#f87171' : isStepDone ? '#34d399' : '#818cf8' }}
                        >
                          {step.detail}
                        </div>
                      ) : (
                        <div className="step-subtext">{step.subtext}</div>
                      )}
                    </div>
                  </div>

                  <div className={`step-status-badge ${step.status}`}>
                    {isStepActive && <div className="spinner-sm"></div>}
                    <span>{step.status}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Activity Log Section */}
        <div className="section-card">
          <div className="section-title">
            <span>Activity Log</span>
            <button
              onClick={handleClearLogs}
              style={{
                background: 'none',
                border: 'none',
                color: '#6b7280',
                fontSize: '10px',
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              Clear Logs
            </button>
          </div>

          <div className="log-container" ref={logContainerRef}>
            {engineState.logs.length === 0 ? (
              <div style={{ color: '#4b5563', fontStyle: 'italic', padding: '4px' }}>
                Engine ready. Paste SKU list above and click Start Bulk Packing.
              </div>
            ) : (
              engineState.logs.map((log) => (
                <div key={log.id} className="log-row">
                  <span className="log-time">[{log.time}]</span>
                  <span className={`log-msg ${log.type}`}>{log.message}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Settings Quick Bar */}
        <div className="settings-bar">
          <span className="settings-chip">WH: {engineState.warehouseContext?.rawWarehouseId || 'Not Found'}</span>
          <span className="settings-chip">Printer: {printerName}</span>
          <span className="settings-chip">Prefix: {coverPrefix}</span>
          <span className="settings-chip">Speed: Lvl {speed}</span>
        </div>

        {/* Working Hours Reminder */}
        <div style={{ fontSize: '11px', color: '#9ca3af', marginTop: '6px', fontStyle: 'italic', padding: '0 4px', textAlign: 'center' }}>
          ℹ️ For best results, run automation during your normal working hours rather than unattended overnight.
        </div>
      </div>
    </div>
  );
};
