import { getSettings, saveSettings } from '../shared/storage';
import { ExtensionMessage, MessageResponse } from '../shared/types';
import { supabase } from '../shared/supabase';

// Logging helper based on user preferences
async function log(...args: any[]) {
  const settings = await getSettings();
  if (settings.advanced.developerMode) {
    console.log('[Myntra Extension Background]', ...args);
  }
}

// 1. Initialize settings on install
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('[Myntra Extension] Installed/Updated. Reason:', details.reason);
  const currentSettings = await getSettings();
  // Initialize storage if empty or not fully populated
  await saveSettings(currentSettings);
  console.log('[Myntra Extension] Default settings initialized successfully.');
});

// 2. Handle Message Passing
chrome.runtime.onMessage.addListener((
  message: ExtensionMessage,
  sender,
  sendResponse: (response: MessageResponse) => void
) => {
  log('Received message:', message.type, 'from:', sender.tab ? 'Content Script' : 'Popup');

  // Handle message asynchronously
  handleMessage(message, sender)
    .then((data) => {
      sendResponse({ success: true, data });
    })
    .catch((error) => {
      console.error('[Myntra Extension Background] Error handling message:', error);
      sendResponse({ success: false, error: error.message || 'Unknown error' });
    });

  // Return true to indicate we will reply asynchronously
  return true;
});

async function handleMessage(message: ExtensionMessage, sender: chrome.runtime.MessageSender): Promise<any> {
  const { type, payload } = message;

  switch (type) {
    case 'GET_SETTINGS':
      return await getSettings();

    case 'SAVE_SETTINGS':
      await saveSettings(payload);
      // Notify active content script tabs of settings changes
      await broadcastToContentScripts({ type: 'AUTOMATION_STATUS_CHANGE', payload });
      return { saved: true };

    case 'GET_COOKIES': {
      const url = 'https://mdirect.myntrainfo.com/';
      return new Promise((resolve, reject) => {
        chrome.cookies.getAll({ url }, (cookies) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve(cookies.map(c => ({ name: c.name, value: c.value })));
          }
        });
      });
    }

    case 'GET_TAB_STATUS':
      return {
        tabId: sender.tab?.id,
        url: sender.tab?.url,
        active: true
      };

    case 'UPDATE_FAB_POSITION':
      if (payload && typeof payload.x === 'number' && typeof payload.y === 'number') {
        const settings = await getSettings();
        settings.fabPosition = { x: payload.x, y: payload.y };
        await saveSettings(settings);
        log('FAB position updated in background:', settings.fabPosition);
        return { success: true };
      }
      throw new Error('Invalid FAB position payload');

    case 'START_AUTOMATION':
      log('Request to start automation received');
      return await forwardToContentScript({ type: 'START_AUTOMATION', payload });

    case 'STOP_AUTOMATION':
      log('Request to stop automation received');
      return await forwardToContentScript({ type: 'STOP_AUTOMATION', payload });

    case 'GET_SESSION': {
      const { data: { session } } = await supabase.auth.getSession();
      return session;
    }

    case 'LOGOUT': {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      return { success: true };
    }

    case 'CHECK_SUBSCRIPTION': {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        return { valid: false, status: 'expired', error: 'No active session' };
      }

      const { data, error } = await supabase.functions.invoke('verify-subscription');
      if (error) {
        throw new Error(error.message || 'Edge function error');
      }

      const subscriptionInfo = data?.data;
      if (subscriptionInfo && !subscriptionInfo.valid) {
        const currentSettings = await getSettings();
        if (currentSettings.automation.isEnabled) {
          currentSettings.automation.isEnabled = false;
          await saveSettings(currentSettings);
          // Broadcast status change to force-disable running content scripts
          await broadcastToContentScripts({
            type: 'AUTOMATION_STATUS_CHANGE',
            payload: currentSettings
          });
        }
      }
      return subscriptionInfo;
    }

    default:
      throw new Error(`Unsupported message type: ${type}`);
  }
}


// Forward a message to the active Myntra tab content script
async function forwardToContentScript(message: ExtensionMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0];
      if (!activeTab || !activeTab.id) {
        reject(new Error('No active tab found.'));
        return;
      }

      if (!activeTab.url?.includes('mdirect.myntrainfo.com')) {
        reject(new Error('Active tab is not on mdirect.myntrainfo.com'));
        return;
      }

      chrome.tabs.sendMessage(activeTab.id, message, (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve(response);
        }
      });
    });
  });
}

// Broadcast message to all open Myntra tabs content scripts
async function broadcastToContentScripts(message: ExtensionMessage): Promise<void> {
  return new Promise((resolve) => {
    chrome.tabs.query({ url: '*://mdirect.myntrainfo.com/*' }, (tabs) => {
      tabs.forEach((tab) => {
        if (tab.id) {
          chrome.tabs.sendMessage(tab.id, message, () => {
            // Ignore potential errors from tabs that are not loaded yet or lack listener
            if (chrome.runtime.lastError) {
              // Silently catch
            }
          });
        }
      });
      resolve();
    });
  });
}
