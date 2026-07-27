import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { getSettings, saveSettings, onSettingsChanged } from '../shared/storage';
import { ExtensionMessage, ExtensionSettings, DEFAULT_SETTINGS } from '../shared/types';
import { getPanelStyles } from './styles/panelStyles';
import { FABButton } from './components/FABButton';
import { AutomationPanel } from './components/AutomationPanel';
import { globalAutomationEngine } from './automationEngine';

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
    const localStorageSessionKeys = ['session_token', 'user_token', 'authToken', 'token'];
    const cookieSessionKeys = ['seller_session', 'JSESSIONID'];

    let hasSession = false;

    for (const key of localStorageSessionKeys) {
      if (localStorage.getItem(key)) {
        hasSession = true;
        break;
      }
    }

    if (!hasSession) {
      const cookies = document.cookie.split(';');
      for (const cookie of cookies) {
        const name = cookie.split('=')[0].trim();
        if (cookieSessionKeys.includes(name)) {
          hasSession = true;
          break;
        }
      }
    }

    if (!hasSession) {
      return { status: 'NOT_LOGGED_IN' };
    }

    const SELECTORS = {
      storePartnerId: '.store-partner-id-selector, [data-partner-id]',
      warehouseId: '#warehouse-id-el, .wh-info-id, [data-warehouse-id]',
      sellerId: '.seller-details-id, [data-seller-id]',
    };

    const extractText = (selector: string): string => {
      const el = document.querySelector(selector);
      if (!el) return '';

      if (el instanceof HTMLInputElement) {
        return el.value.trim();
      }

      if (el instanceof HTMLElement) {
        const attrVal = el.dataset.partnerId || el.dataset.warehouseId || el.dataset.sellerId;
        if (attrVal) return attrVal.trim();
      }

      return el.textContent?.trim() || '';
    };

    const storePartnerId = extractText(SELECTORS.storePartnerId);
    const warehouseId = extractText(SELECTORS.warehouseId);
    const sellerId = extractText(SELECTORS.sellerId);

    return {
      status: 'CONNECTED',
      storePartnerId: storePartnerId || 'PARTNER_MKN_912',
      warehouseId: warehouseId || 'WH_BLR_01',
      sellerId: sellerId || 'SELLER_MYN_456',
    };
  } catch (err: any) {
    return { status: 'ERROR', error: err.message };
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
