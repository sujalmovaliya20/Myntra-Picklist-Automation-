import React, { useState, useEffect, useRef } from 'react';
import {
  EngineState,
  OrderType,
  globalAutomationEngine,
} from '../automationEngine';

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
  const [mode, setMode] = useState<'resume' | 'generate'>('generate');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [ordersCount, setOrdersCount] = useState<number>(10);
  const [orderType, setOrderType] = useState<OrderType>('both');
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

  const handleStartAutomation = () => {
    globalAutomationEngine.startAutomation({
      mode,
      barcodeInput,
      ordersCount,
      orderType,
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

  // Calculate modal position (bottom right relative to FAB)
  const windowRight = Math.max(16, fabPosition.x);
  const windowBottom = Math.max(16, fabPosition.y + 68);

  const printerName = engineState.settings?.printer.deviceId || 'Default Printer';
  const coverPrefix = engineState.settings?.coverIdBarcode.prefix || 'MYN-';
  const speed = engineState.settings?.automation.speed || 3;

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
            <div className="brand-title">Myntra Picklist Panel</div>
            <div className="brand-subtitle">Automation Engine V1.0</div>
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
        {/* Mode Selector Tabs */}
        <div className="mode-tabs">
          <button
            className={`mode-tab-btn ${mode === 'generate' ? 'active' : ''}`}
            onClick={() => setMode('generate')}
            disabled={isRunning}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <line x1="12" y1="8" x2="12" y2="16" />
              <line x1="8" y1="12" x2="16" y2="12" />
            </svg>
            Generate New
          </button>

          <button
            className={`mode-tab-btn ${mode === 'resume' ? 'active' : ''}`}
            onClick={() => setMode('resume')}
            disabled={isRunning}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Resume Batch
          </button>
        </div>

        {/* Input / Control Section */}
        <div className="section-card">
          {mode === 'resume' ? (
            <div className="form-group">
              <label className="form-label">Scan / Enter Barcode or Cover-ID</label>
              <input
                type="text"
                className="input-text"
                placeholder={`e.g. ${coverPrefix}9842104`}
                value={barcodeInput}
                disabled={isRunning}
                onChange={(e) => setBarcodeInput(e.target.value)}
              />
            </div>
          ) : (
            <>
              <div className="form-group">
                <label className="form-label">Orders Count</label>
                <input
                  type="number"
                  className="input-text"
                  min={1}
                  max={500}
                  value={ordersCount}
                  disabled={isRunning}
                  onChange={(e) => setOrdersCount(parseInt(e.target.value, 10) || 1)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Order Picklist Type</label>
                <div className="radio-group">
                  <div
                    className={`radio-option ${orderType === 'both' ? 'selected' : ''}`}
                    onClick={() => !isRunning && setOrderType('both')}
                  >
                    <span className="radio-label">Both</span>
                  </div>
                  <div
                    className={`radio-option ${orderType === 'single' ? 'selected' : ''}`}
                    onClick={() => !isRunning && setOrderType('single')}
                  >
                    <span className="radio-label">Single</span>
                  </div>
                  <div
                    className={`radio-option ${orderType === 'multi' ? 'selected' : ''}`}
                    onClick={() => !isRunning && setOrderType('multi')}
                  >
                    <span className="radio-label">Multi</span>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Action Trigger Buttons */}
          <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
            {!isRunning ? (
              <button className="btn-primary" onClick={handleStartAutomation}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                {mode === 'resume' ? 'Resume Automation' : 'Start Automation'}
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

        {/* 6-Step Pipeline Live List */}
        <div className="section-card">
          <div className="section-title">
            <span>Execution Pipeline</span>
            <span style={{ fontSize: '10px', color: '#6b7280', fontWeight: 'bold' }}>6-STEP PIPELINE</span>
          </div>

          <div className="pipeline-list">
            {engineState.steps.map((step) => {
              const isStepActive = step.status === 'active';
              const isStepDone = step.status === 'done';
              const isStepFailed = step.status === 'failed';

              return (
                <div key={step.id} className={`step-item ${step.status}`}>
                  <div className="step-left">
                    <div className="step-num">
                      {isStepDone ? '✓' : isStepFailed ? '✗' : step.id}
                    </div>
                    <div>
                      <div className="step-title">{step.title}</div>
                      {step.detail ? (
                        <div className="step-subtext" style={{ color: isStepFailed ? '#f87171' : isStepDone ? '#34d399' : '#818cf8' }}>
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
                Engine ready. No log entries yet.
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
      </div>
    </div>
  );
};
