import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { getSettings, saveSettings, onSettingsChanged } from '../shared/storage';
import { ExtensionMessage, ExtensionSettings, DEFAULT_SETTINGS } from '../shared/types';
import { getPanelStyles } from './styles/panelStyles';
import { FABButton } from './components/FABButton';
import { AutomationPanel } from './components/AutomationPanel';
import { globalAutomationEngine } from './automationEngine';
import { initXsrfInterceptor } from './xsrfInterceptor';

// Check extension runtime environment
function isRuntimeAvailable(): boolean {
  return typeof chrome !== 'undefined' && chrome.runtime && !!chrome.runtime.id;
}

const ContentScriptApp: React.FC = () => {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [isOpen, setIsOpen] = useState(false);
  const [fabPosition, setFabPosition] = useState({ x: 20, y: 20 });
  const [engineStatus, setEngineStatus] = useState(globalAutomationEngine.getState().status);

  useEffect(() => {
    // Load initial settings
    getSettings().then((loaded) => {
      setSettings(loaded);
      if (loaded.fabPosition) {
        setFabPosition(loaded.fabPosition);
      }
    });

    // Listen for storage changes
    const unsubscribeStorage = onSettingsChanged((newSettings) => {
      setSettings(newSettings);
      if (newSettings.fabPosition) {
        setFabPosition(newSettings.fabPosition);
      }
    });

    // Listen for automation engine state
    const unsubscribeEngine = globalAutomationEngine.subscribe((state) => {
      setEngineStatus(state.status);
    });

    return () => {
      unsubscribeStorage();
      unsubscribeEngine();
    };
  }, []);

  const handlePositionChange = (newPos: { x: number; y: number }) => {
    setFabPosition(newPos);

    if (isRuntimeAvailable()) {
      const updated = { ...settings, fabPosition: newPos };
      saveSettings(updated);
    }
  };

  const handleToggleOpen = () => {
    setIsOpen((prev) => !prev);
  };

  return (
    <>
      <FABButton
        status={engineStatus}
        isOpen={isOpen}
        position={fabPosition}
        onToggleOpen={handleToggleOpen}
        onPositionChange={handlePositionChange}
      />
      <AutomationPanel
        isOpen={isOpen}
        fabPosition={fabPosition}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
};

// Extracted seller context helper for Myntra Direct portal
function getSellerContext() {
  try {
    const warehouseId = localStorage.getItem('warehouseId') || localStorage.getItem('warehouse_id');
    const ownerId = localStorage.getItem('ownerId') || localStorage.getItem('owner_id') || localStorage.getItem('sellerId');

    if (!warehouseId && !ownerId) {
      return { status: 'NOT_LOGGED_IN' };
    }

    const warehouseName = localStorage.getItem('warehouseName') || localStorage.getItem('warehouse_name') || '';

    return {
      status: 'CONNECTED',
      storePartnerId: '',
      warehouseId: warehouseId || '',
      sellerId: ownerId || '',
      warehouseName,
    };
  } catch (e) {
    return { status: 'NOT_LOGGED_IN' };
  }
}

// Setup Chrome Runtime Message Listeners
function setupMessageListeners() {
  if (!isRuntimeAvailable()) return;

  chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
    console.log('[Myntra Content Script] Message received:', message.type);

    switch (message.type) {
      case 'START_AUTOMATION':
        globalAutomationEngine.startAutomation();
        sendResponse({ success: true, message: 'Automation initiated' });
        break;

      case 'STOP_AUTOMATION':
        globalAutomationEngine.stopAutomation();
        sendResponse({ success: true, message: 'Automation stopped' });
        break;

      case 'GET_SELLER_CONTEXT': {
        const context = getSellerContext();
        sendResponse({ success: true, data: context });
        break;
      }

      default:
        sendResponse({ success: false, error: 'Unknown message type' });
    }
    return true;
  });
}

// Main Initialization Function
function init() {
  // Always initialize XSRF Token Interceptor
  initXsrfInterceptor();

  // Only inject on Myntra Direct portal or in non-extension dev context
  if (
    typeof window !== 'undefined' &&
    window.location.hostname &&
    !window.location.hostname.includes('mdirect.myntrainfo.com') &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    return;
  }

  console.log('[Myntra Content Script] Injecting Shadow DOM Floating Automation Panel...');

  // Remove pre-existing host if present (prevent double injection)
  const existingHost = document.getElementById('myntra-automation-root');
  if (existingHost) {
    existingHost.remove();
  }

  // Create host element
  const host = document.createElement('div');
  host.id = 'myntra-automation-root';
  document.body.appendChild(host);

  // Attach Shadow DOM for complete CSS isolation
  const shadowRoot = host.attachShadow({ mode: 'open' });

  // Inject Shadow DOM styles
  const styleEl = document.createElement('style');
  styleEl.textContent = getPanelStyles();
  shadowRoot.appendChild(styleEl);

  // Create React mount point inside Shadow DOM
  const container = document.createElement('div');
  container.id = 'shadow-app-mount';
  shadowRoot.appendChild(container);

  // Mount React Root
  const root = createRoot(container);
  root.render(<ContentScriptApp />);

  // Setup extension listeners
  setupMessageListeners();
}

// Execute initialization
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
