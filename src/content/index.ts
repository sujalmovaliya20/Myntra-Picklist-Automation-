import { getSettings } from '../shared/storage';
import { ExtensionMessage, ExtensionSettings } from '../shared/types';

let settings: ExtensionSettings | null = null;
let isDragging = false;
let startX = 0;
let startY = 0;
let buttonX = 20;
let buttonY = 20;
let shadowRoot: ShadowRoot | null = null;
let fabContainer: HTMLDivElement | null = null;
let isAutomationActive = false;

// Safe runtime check to avoid "Extension context invalidated" errors
function isRuntimeAvailable(): boolean {
  return typeof chrome !== 'undefined' && chrome.runtime && !!chrome.runtime.id;
}

// 1. Main Initialization
async function init() {
  // Guard check (matches manifest, but good practice in content script)
  if (!window.location.hostname.includes('mdirect.myntrainfo.com')) {
    return;
  }

  console.log('[Myntra Extension Content Script] Initializing...');

  try {
    if (isRuntimeAvailable()) {
      settings = await getSettings();
      buttonX = settings.fabPosition.x;
      buttonY = settings.fabPosition.y;
      isAutomationActive = settings.automation.isEnabled;
    }
  } catch (err) {
    console.error('[Myntra Extension] Failed to load initial settings:', err);
  }

  createFAB();
  setupMessageListeners();
}

// 2. Create Floating Action Button with Shadow DOM isolation
function createFAB() {
  // Create host element
  const host = document.createElement('div');
  host.id = 'myntra-automation-fab-host';
  document.body.appendChild(host);

  // Attach Shadow DOM
  shadowRoot = host.attachShadow({ mode: 'open' });

  // Styles
  const style = document.createElement('style');
  style.textContent = `
    .fab-container {
      position: fixed;
      z-index: 999999;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      touch-action: none;
      user-select: none;
    }
    
    .fab-btn {
      position: relative;
      width: 56px;
      height: 56px;
      border-radius: 28px;
      background: linear-gradient(135deg, #ec008c 0%, #fc6767 100%);
      box-shadow: 0 4px 16px rgba(236, 0, 140, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: grab;
      transition: transform 0.2s, box-shadow 0.2s, background 0.3s;
      border: 2px solid rgba(255, 255, 255, 0.2);
    }
    
    .fab-btn:active {
      cursor: grabbing;
      transform: scale(0.95);
    }

    .fab-btn:hover {
      transform: scale(1.05);
      box-shadow: 0 6px 20px rgba(236, 0, 140, 0.6);
    }

    .fab-btn.active {
      background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%);
      box-shadow: 0 4px 16px rgba(56, 239, 125, 0.4);
    }

    .fab-btn.active:hover {
      box-shadow: 0 6px 20px rgba(56, 239, 125, 0.6);
    }

    .fab-icon {
      width: 24px;
      height: 24px;
      fill: #ffffff;
      transition: transform 0.3s;
    }

    .fab-btn.active .fab-icon {
      transform: rotate(180deg);
    }

    .fab-badge {
      position: absolute;
      top: -4px;
      right: -4px;
      background-color: #3f51b5;
      color: white;
      font-size: 10px;
      font-weight: bold;
      padding: 2px 6px;
      border-radius: 10px;
      border: 1.5px solid #ffffff;
      pointer-events: none;
    }
    
    .fab-tooltip {
      position: absolute;
      right: 68px;
      background: #1e1e24;
      color: #ffffff;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 12px;
      white-space: nowrap;
      pointer-events: none;
      opacity: 0;
      transform: translateX(10px);
      transition: opacity 0.2s, transform 0.2s;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      border: 1px solid rgba(255, 255, 255, 0.1);
      top: 15px;
    }

    .fab-container:hover .fab-tooltip {
      opacity: 1;
      transform: translateX(0);
    }
  `;
  shadowRoot.appendChild(style);

  // FAB Container
  fabContainer = document.createElement('div');
  fabContainer.className = 'fab-container';

  // Set position (using saved coordinates)
  updatePosition(buttonX, buttonY);

  // FAB Button
  const fabBtn = document.createElement('div');
  fabBtn.className = `fab-btn ${isAutomationActive ? 'active' : ''}`;
  fabBtn.setAttribute('title', 'Myntra Picklist Automation');

  // Badge for status
  const badge = document.createElement('div');
  badge.className = 'fab-badge';
  badge.textContent = isAutomationActive ? 'ON' : 'OFF';
  fabBtn.appendChild(badge);

  // Icon (SVG Play or Gear)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'fab-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  if (isAutomationActive) {
    svg.innerHTML = `<path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>`;
  } else {
    svg.innerHTML = `<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/>`;
  }
  fabBtn.appendChild(svg);

  // Tooltip
  const tooltip = document.createElement('div');
  tooltip.className = 'fab-tooltip';
  tooltip.textContent = isAutomationActive ? 'Automation Active' : 'Automation Stopped';

  fabContainer.appendChild(tooltip);
  fabContainer.appendChild(fabBtn);
  shadowRoot.appendChild(fabContainer);

  // Dragging event handlers
  fabBtn.addEventListener('pointerdown', onDragStart);
  window.addEventListener('pointermove', onDrag);
  window.addEventListener('pointerup', onDragEnd);

  // FAB Click event (toggles automation)
  fabBtn.addEventListener('click', () => {
    if (isDragging) return; // Prevent click on drag release
    toggleAutomation();
  });
}

function updatePosition(x: number, y: number) {
  if (!fabContainer) return;

  const maxX = window.innerWidth - 65;
  const maxY = window.innerHeight - 65;
  buttonX = Math.max(10, Math.min(maxX, x));
  buttonY = Math.max(10, Math.min(maxY, y));

  // Set CSS positioning
  fabContainer.style.right = `${buttonX}px`;
  fabContainer.style.bottom = `${buttonY}px`;
}

function onDragStart(e: PointerEvent) {
  const fabBtn = shadowRoot?.querySelector('.fab-btn');
  if (!fabBtn || !fabContainer) return;

  isDragging = false;
  startX = e.clientX;
  startY = e.clientY;

  // Request pointer capture
  fabBtn.setPointerCapture(e.pointerId);
}

function onDrag(e: PointerEvent) {
  const fabBtn = shadowRoot?.querySelector('.fab-btn');
  if (!fabBtn || (!isDragging && Math.abs(e.clientX - startX) < 3 && Math.abs(e.clientY - startY) < 3)) {
    return; // Differentiate slight mouse movements from dragging
  }

  isDragging = true;
  const deltaX = startX - e.clientX;
  const deltaY = startY - e.clientY;

  updatePosition(buttonX + deltaX, buttonY + deltaY);

  startX = e.clientX;
  startY = e.clientY;
}

async function onDragEnd(e: PointerEvent) {
  const fabBtn = shadowRoot?.querySelector('.fab-btn');
  if (!fabBtn) return;

  try {
    fabBtn.releasePointerCapture(e.pointerId);
  } catch (_err) {
    // Capture release might fail
  }

  if (isDragging) {
    if (isRuntimeAvailable()) {
      chrome.runtime.sendMessage({
        type: 'UPDATE_FAB_POSITION',
        payload: { x: buttonX, y: buttonY },
      });
    }
    // Timeout to clear dragging flag safely
    setTimeout(() => {
      isDragging = false;
    }, 50);
  }
}

// Toggle Automation on Click
async function toggleAutomation() {
  isAutomationActive = !isAutomationActive;
  console.log('[Myntra Extension] Automation toggled:', isAutomationActive);

  updateFABVisuals();

  if (isRuntimeAvailable()) {
    try {
      const current = await getSettings();
      current.automation.isEnabled = isAutomationActive;

      // Save setting back to local storage
      chrome.runtime.sendMessage({
        type: 'SAVE_SETTINGS',
        payload: current,
      });

      // Dispatch event message to background service worker
      chrome.runtime.sendMessage({
        type: isAutomationActive ? 'START_AUTOMATION' : 'STOP_AUTOMATION',
      });
    } catch (err) {
      console.error('[Myntra Extension] Error toggling automation settings:', err);
    }
  }
}

function updateFABVisuals() {
  const fabBtn = shadowRoot?.querySelector('.fab-btn') as HTMLDivElement;
  const badge = shadowRoot?.querySelector('.fab-badge') as HTMLDivElement;
  const tooltip = shadowRoot?.querySelector('.fab-tooltip') as HTMLDivElement;
  const svg = shadowRoot?.querySelector('.fab-icon') as SVGElement;

  if (fabBtn && badge && tooltip) {
    if (isAutomationActive) {
      fabBtn.classList.add('active');
      badge.textContent = 'ON';
      tooltip.textContent = 'Automation Active';
      if (svg) {
        svg.innerHTML = `<path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>`;
      }
    } else {
      fabBtn.classList.remove('active');
      badge.textContent = 'OFF';
      tooltip.textContent = 'Automation Stopped';
      if (svg) {
        svg.innerHTML = `<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/>`;
      }
    }
  }
}

// 4. Message Listeners
function setupMessageListeners() {
  if (!isRuntimeAvailable()) return;

  chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
    console.log('[Myntra Extension Content Script] Received message:', message.type);

    switch (message.type) {
      case 'START_AUTOMATION':
        if (!isAutomationActive) {
          isAutomationActive = true;
          updateFABVisuals();
          startDummyAutomation();
        }
        sendResponse({ success: true, message: 'Automation initiated' });
        break;

      case 'STOP_AUTOMATION':
        if (isAutomationActive) {
          isAutomationActive = false;
          updateFABVisuals();
          stopDummyAutomation();
        }
        sendResponse({ success: true, message: 'Automation paused' });
        break;

      case 'AUTOMATION_STATUS_CHANGE':
        if (message.payload && message.payload.automation) {
          const newStatus = message.payload.automation.isEnabled;
          if (newStatus !== isAutomationActive) {
            isAutomationActive = newStatus;
            updateFABVisuals();
            if (isAutomationActive) {
              startDummyAutomation();
            } else {
              stopDummyAutomation();
            }
          }
        }
        sendResponse({ success: true });
        break;

      case 'GET_SELLER_CONTEXT': {
        const context = getSellerContext();
        sendResponse({ success: true, data: context });
        break;
      }

      default:
        sendResponse({ success: false, error: 'Unknown message type in content script' });
    }
    return true; // async response
  });
}


function startDummyAutomation() {
  console.log('[Myntra Extension] Automation active. Ready for picklist actions...');
}

function stopDummyAutomation() {
  console.log('[Myntra Extension] Automation stopped.');
}

/**
 * Extract seller metadata from the Myntra Direct Portal page.
 * Identifies session state and reads DOM elements or attributes.
 */
function getSellerContext() {
  try {
    // 1. Session Verification check
    // TODO: USER_CAPTURE - Inspect mdirect.myntrainfo.com in DevTools Application -> Local Storage/Cookies
    // and replace the placeholder keys below with your actual auth session keys.
    const localStorageSessionKeys = ['session_token', 'user_token', 'authToken', 'token'];
    const cookieSessionKeys = ['seller_session', 'JSESSIONID'];

    let hasSession = false;

    // Check local storage for session keys
    for (const key of localStorageSessionKeys) {
      if (localStorage.getItem(key)) {
        hasSession = true;
        break;
      }
    }

    // Check cookies for session keys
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

    // 2. DOM Metadata Extraction
    // TODO: USER_CAPTURE - Inspect elements in mdirect.myntrainfo.com and update the CSS selectors.
    // Replace the placeholders below with the actual selectors or attribute keys.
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
      storePartnerId: storePartnerId || 'TODO_PARTNER_ID',
      warehouseId: warehouseId || 'TODO_WAREHOUSE_ID',
      sellerId: sellerId || 'TODO_SELLER_ID',
    };
  } catch (err: any) {
    console.error('[Myntra Extension Context] Error extracting seller data:', err);
    return { status: 'ERROR', error: err.message };
  }
}

// Run Initializer
init();

