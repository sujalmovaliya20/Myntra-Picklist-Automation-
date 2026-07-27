export const getPanelStyles = (): string => `
  :host {
    all: initial;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color-scheme: dark;
  }

  *, *::before, *::after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    font-family: inherit;
  }

  /* Keyframe Animations */
  @keyframes panelSpin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }

  @keyframes panelPulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.6; transform: scale(0.95); }
  }

  @keyframes panelSlideUp {
    from {
      opacity: 0;
      transform: translateY(16px) scale(0.98);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  /* FAB Button Styles */
  .fab-container {
    position: fixed;
    z-index: 999999;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    touch-action: none;
    user-select: none;
  }

  .fab-btn {
    position: relative;
    width: 56px;
    height: 56px;
    border-radius: 28px;
    background: linear-gradient(135deg, #ec008c 0%, #fc6767 100%);
    box-shadow: 0 8px 24px rgba(236, 0, 140, 0.45);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: grab;
    transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s, background 0.3s;
    border: 2px solid rgba(255, 255, 255, 0.25);
  }

  .fab-btn:active {
    cursor: grabbing;
    transform: scale(0.93);
  }

  .fab-btn:hover {
    transform: scale(1.06);
    box-shadow: 0 10px 28px rgba(236, 0, 140, 0.6);
  }

  .fab-btn.running {
    background: linear-gradient(135deg, #10b981 0%, #059669 100%);
    box-shadow: 0 8px 24px rgba(16, 185, 129, 0.45);
  }

  .fab-icon {
    width: 24px;
    height: 24px;
    fill: #ffffff;
    transition: transform 0.3s ease;
  }

  .fab-badge {
    position: absolute;
    top: -4px;
    right: -4px;
    background: #6366f1;
    color: #ffffff;
    font-size: 10px;
    font-weight: 800;
    padding: 2px 7px;
    border-radius: 10px;
    border: 1.5px solid #ffffff;
    pointer-events: none;
    letter-spacing: 0.5px;
  }

  .fab-tooltip {
    position: absolute;
    right: 68px;
    top: 14px;
    background: #181924;
    color: #f3f4f6;
    padding: 6px 12px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    pointer-events: none;
    opacity: 0;
    transform: translateX(8px);
    transition: opacity 0.2s, transform 0.2s;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
    border: 1px solid rgba(255, 255, 255, 0.1);
  }

  .fab-container:hover .fab-tooltip {
    opacity: 1;
    transform: translateX(0);
  }

  /* Automation Panel Modal */
  .panel-window {
    position: fixed;
    z-index: 999998;
    width: 420px;
    max-width: calc(100vw - 32px);
    max-height: calc(100vh - 100px);
    background: #0f1017;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 16px;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6), 0 0 1px rgba(255, 255, 255, 0.2);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    animation: panelSlideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    color: #e5e7eb;
  }

  /* Header */
  .panel-header {
    background: #161824;
    padding: 14px 18px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  }

  .header-brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .brand-logo {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    background: linear-gradient(135deg, #ec008c 0%, #fc6767 100%);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 2px 8px rgba(236, 0, 140, 0.4);
  }

  .brand-title {
    font-size: 14px;
    font-weight: 800;
    color: #ffffff;
    letter-spacing: -0.01em;
  }

  .brand-subtitle {
    font-size: 10px;
    color: #9ca3af;
    font-weight: 500;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .status-pill {
    padding: 3px 9px;
    border-radius: 12px;
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 5px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .status-pill.idle {
    background: rgba(156, 163, 175, 0.15);
    color: #9ca3af;
    border: 1px solid rgba(156, 163, 175, 0.3);
  }

  .status-pill.running {
    background: rgba(16, 185, 129, 0.15);
    color: #34d399;
    border: 1px solid rgba(16, 185, 129, 0.4);
  }

  .status-pill.paused {
    background: rgba(245, 158, 11, 0.15);
    color: #fbbf24;
    border: 1px solid rgba(245, 158, 11, 0.4);
  }

  .status-pill.completed {
    background: rgba(99, 102, 241, 0.15);
    color: #818cf8;
    border: 1px solid rgba(99, 102, 241, 0.4);
  }

  .status-pill.failed {
    background: rgba(239, 68, 68, 0.15);
    color: #f87171;
    border: 1px solid rgba(239, 68, 68, 0.4);
  }

  .close-btn {
    background: transparent;
    border: none;
    color: #9ca3af;
    cursor: pointer;
    padding: 6px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.2s, color 0.2s;
  }

  .close-btn:hover {
    background: rgba(255, 255, 255, 0.1);
    color: #ffffff;
  }

  /* Body Container */
  .panel-body {
    padding: 16px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-height: calc(100vh - 180px);
  }

  /* Mode Switcher Tabs */
  .mode-tabs {
    display: flex;
    background: #161824;
    padding: 4px;
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.06);
  }

  .mode-tab-btn {
    flex: 1;
    padding: 8px 12px;
    border: none;
    background: transparent;
    color: #9ca3af;
    font-size: 12px;
    font-weight: 700;
    border-radius: 7px;
    cursor: pointer;
    transition: all 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }

  .mode-tab-btn.active {
    background: linear-gradient(135deg, #ec008c 0%, #fc6767 100%);
    color: #ffffff;
    box-shadow: 0 2px 8px rgba(236, 0, 140, 0.3);
  }

  /* Section Card */
  .section-card {
    background: #161824;
    border: 1px solid rgba(255, 255, 255, 0.07);
    border-radius: 12px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .section-title {
    font-size: 11px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #9ca3af;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  /* Form Inputs */
  .form-group {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .form-label {
    font-size: 12px;
    font-weight: 600;
    color: #d1d5db;
  }

  .input-text {
    width: 100%;
    background: #0b0c12;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 8px;
    padding: 9px 12px;
    color: #ffffff;
    font-size: 13px;
    outline: none;
    transition: border-color 0.2s, box-shadow 0.2s;
  }

  .input-text:focus {
    border-color: #ec008c;
    box-shadow: 0 0 0 3px rgba(236, 0, 140, 0.2);
  }

  /* Radio Group */
  .radio-group {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }

  .radio-option {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 8px;
    background: #0b0c12;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.2s;
    user-select: none;
  }

  .radio-option:hover {
    border-color: rgba(255, 255, 255, 0.25);
  }

  .radio-option.selected {
    background: rgba(236, 0, 140, 0.12);
    border-color: #ec008c;
    color: #fc6767;
  }

  .radio-option input {
    display: none;
  }

  .radio-label {
    font-size: 12px;
    font-weight: 700;
  }

  /* Action Buttons */
  .btn-primary {
    width: 100%;
    background: linear-gradient(135deg, #ec008c 0%, #fc6767 100%);
    border: none;
    border-radius: 8px;
    padding: 11px;
    color: #ffffff;
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 4px 14px rgba(236, 0, 140, 0.35);
    transition: transform 0.15s, box-shadow 0.15s, opacity 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .btn-primary:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 6px 18px rgba(236, 0, 140, 0.5);
  }

  .btn-primary:active:not(:disabled) {
    transform: translateY(0);
  }

  .btn-primary:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .btn-secondary {
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 8px;
    padding: 9px 14px;
    color: #e5e7eb;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s;
  }

  .btn-secondary:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.14);
  }

  .btn-danger {
    background: rgba(239, 68, 68, 0.15);
    border: 1px solid rgba(239, 68, 68, 0.4);
    border-radius: 8px;
    padding: 9px 14px;
    color: #f87171;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s;
  }

  .btn-danger:hover:not(:disabled) {
    background: rgba(239, 68, 68, 0.25);
  }

  /* 5-Step Pipeline */
  .pipeline-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .step-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 12px;
    background: #0b0c12;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 9px;
    transition: all 0.25s ease;
  }

  .step-item.active {
    border-color: #6366f1;
    background: rgba(99, 102, 241, 0.08);
    box-shadow: 0 0 12px rgba(99, 102, 241, 0.15);
  }

  .step-item.done {
    border-color: rgba(16, 185, 129, 0.3);
    background: rgba(16, 185, 129, 0.04);
  }

  .step-item.failed {
    border-color: rgba(239, 68, 68, 0.4);
    background: rgba(239, 68, 68, 0.06);
  }

  .step-left {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .step-num {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.1);
    color: #9ca3af;
    font-size: 11px;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .step-item.active .step-num {
    background: #6366f1;
    color: #ffffff;
  }

  .step-item.done .step-num {
    background: #10b981;
    color: #ffffff;
  }

  .step-item.failed .step-num {
    background: #ef4444;
    color: #ffffff;
  }

  .step-title {
    font-size: 12.5px;
    font-weight: 700;
    color: #e5e7eb;
  }

  .step-subtext {
    font-size: 10px;
    color: #9ca3af;
    margin-top: 2px;
  }

  .step-status-badge {
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 5px;
  }

  .step-status-badge.pending {
    color: #6b7280;
  }

  .step-status-badge.active {
    color: #818cf8;
  }

  .step-status-badge.done {
    color: #34d399;
  }

  .step-status-badge.failed {
    color: #f87171;
  }

  .spinner-sm {
    width: 14px;
    height: 14px;
    border: 2px solid rgba(129, 140, 248, 0.2);
    border-top-color: #818cf8;
    border-radius: 50%;
    animation: panelSpin 0.8s linear infinite;
  }

  /* Activity Log Component */
  .log-container {
    background: #08090e;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 9px;
    padding: 10px;
    max-height: 140px;
    min-height: 90px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11px;
  }

  .log-container::-webkit-scrollbar {
    width: 5px;
  }
  .log-container::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.15);
    border-radius: 4px;
  }

  .log-row {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    line-height: 1.4;
    word-break: break-word;
  }

  .log-time {
    color: #6b7280;
    flex-shrink: 0;
  }

  .log-msg.info { color: #9ca3af; }
  .log-msg.success { color: #34d399; }
  .log-msg.warn { color: #fbbf24; }
  .log-msg.error { color: #f87171; }

  /* Settings Footer Quick Bar */
  .settings-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 8px;
    border-top: 1px solid rgba(255, 255, 255, 0.06);
    font-size: 11px;
    color: #9ca3af;
  }

  .settings-chip {
    background: rgba(255, 255, 255, 0.05);
    padding: 2px 8px;
    border-radius: 6px;
    border: 1px solid rgba(255, 255, 255, 0.08);
  }
`;
