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

// Keep track of the most recently active or loaded Myntra tab
let lastActiveMyntraTabId: number | null = null;

// Listen for tab focus/activation changes to track active Myntra tabs
chrome.tabs.onActivated.addListener((activeInfo) => {
  chrome.tabs.get(activeInfo.tabId, (tab) => {
    if (chrome.runtime.lastError) return;
    if (tab && tab.url && tab.url.includes('mdirect.myntrainfo.com')) {
      lastActiveMyntraTabId = activeInfo.tabId;
      log('Tracked active Myntra tab:', lastActiveMyntraTabId);
    }
  });
});

// Session storage helper for concurrency guard
const getStorageSession = () => {
  if (typeof chrome !== 'undefined' && chrome.storage) {
    return chrome.storage.session || chrome.storage.local;
  }
  return null;
};

// Clean up session concurrency guard when an automated tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  const sessionStore = getStorageSession();
  if (sessionStore) {
    sessionStore.get('automationActiveTabId', (res) => {
      if (res?.automationActiveTabId === tabId) {
        sessionStore.remove('automationActiveTabId');
        log('Cleared automationActiveTabId because tab closed:', tabId);
      }
    });
  }
});

// Register Supabase auth state change listener with complete null/unauthenticated guards
try {
  supabase.auth.onAuthStateChange((event, session) => {
    if (!session) {
      log('Auth state:', event, '| User is not logged in (session is null)');
      return;
    }
    log('Auth state:', event, '| User session active:', session.user?.email);
  });
} catch (err) {
  console.warn('[Myntra Extension Background] Error registering onAuthStateChange:', err);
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
            resolve(cookies ? cookies.map(c => ({ name: c.name, value: c.value })) : []);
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
      try {
        const res = await supabase.auth.getSession();
        return res?.data?.session ?? null;
      } catch (err) {
        console.warn('[Myntra Extension Background] Error in GET_SESSION:', err);
        return null;
      }
    }

    case 'LOGOUT': {
      try {
        const res = await supabase.auth.signOut();
        if (res?.error) {
          console.warn('[Myntra Extension Background] Logout warning:', res.error.message);
        }
        return { success: true };
      } catch (err: any) {
        console.warn('[Myntra Extension Background] Error in LOGOUT:', err);
        return { success: true };
      }
    }

    case 'CHECK_SUBSCRIPTION': {
      try {
        const sessionRes = await supabase.auth.getSession();
        const session = sessionRes?.data?.session;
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
        return subscriptionInfo || { valid: false, status: 'expired', error: 'Invalid subscription response' };
      } catch (err: any) {
        console.warn('[Myntra Extension Background] Error in CHECK_SUBSCRIPTION:', err);
        return { valid: false, status: 'expired', error: err.message || 'Subscription verification failed' };
      }
    }

    case 'GET_SELLER_CONTEXT': {
      return new Promise((resolve) => {
        const queryAndRequest = () => {
          chrome.tabs.query({ url: '*://mdirect.myntrainfo.com/*' }, (tabs) => {
            if (chrome.runtime.lastError || !tabs) {
              resolve({ status: 'ERROR', error: chrome.runtime.lastError?.message || 'No tabs response' });
              return;
            }

            if (tabs.length === 0) {
              lastActiveMyntraTabId = null;
              resolve({ status: 'NO_TAB' });
              return;
            }

            // Target the last active tab, the active tab in current window, or fallback to first tab
            let targetTab = tabs.find((t) => t.id === lastActiveMyntraTabId);
            if (!targetTab) {
              targetTab = tabs.find((t) => t.active) || tabs[0];
            }

            if (targetTab && targetTab.id) {
              lastActiveMyntraTabId = targetTab.id;
              chrome.tabs.sendMessage(targetTab.id, { type: 'GET_SELLER_CONTEXT' }, (response) => {
                if (chrome.runtime.lastError) {
                  resolve({ status: 'NOT_LOGGED_IN', error: 'Content script not responding' });
                } else {
                  resolve(response?.data || { status: 'ERROR', error: 'Invalid response from content script' });
                }
              });
            } else {
              resolve({ status: 'NO_TAB' });
            }
          });
        };

        if (lastActiveMyntraTabId !== null) {
          chrome.tabs.get(lastActiveMyntraTabId, (tab) => {
            if (chrome.runtime.lastError || !tab || !tab.url || !tab.url.includes('mdirect.myntrainfo.com')) {
              lastActiveMyntraTabId = null;
              queryAndRequest();
            } else {
              chrome.tabs.sendMessage(lastActiveMyntraTabId!, { type: 'GET_SELLER_CONTEXT' }, (response) => {
                if (chrome.runtime.lastError) {
                  queryAndRequest();
                } else {
                  resolve(response?.data || { status: 'ERROR', error: 'Invalid response from content script' });
                }
              });
            }
          });
        } else {
          queryAndRequest();
        }
      });
    }

    case 'CHECK_CONCURRENCY_GUARD': {
      const currentTabId = sender.tab?.id;
      return new Promise((resolve) => {
        const sessionStore = getStorageSession();
        if (!sessionStore) {
          resolve({ isBlocked: false });
          return;
        }
        sessionStore.get('automationActiveTabId', (res) => {
          const activeTabId = res?.automationActiveTabId;
          if (activeTabId && currentTabId && activeTabId !== currentTabId) {
            chrome.tabs.get(activeTabId, (tab) => {
              if (chrome.runtime.lastError || !tab) {
                sessionStore.remove('automationActiveTabId');
                resolve({ isBlocked: false });
              } else {
                resolve({ isBlocked: true, activeTabId });
              }
            });
          } else {
            resolve({ isBlocked: false });
          }
        });
      });
    }

    case 'SET_CONCURRENCY_GUARD': {
      const currentTabId = sender.tab?.id;
      const sessionStore = getStorageSession();
      if (sessionStore && currentTabId) {
        await sessionStore.set({ automationActiveTabId: currentTabId });
        log('Set automationActiveTabId:', currentTabId);
      }
      return { success: true };
    }

    case 'CLEAR_CONCURRENCY_GUARD': {
      const sessionStore = getStorageSession();
      if (sessionStore) {
        await sessionStore.remove('automationActiveTabId');
        log('Cleared automationActiveTabId');
      }
      return { success: true };
    }

    default:
      throw new Error(`Unsupported message type: ${type}`);
  }
}

// Forward a message to the active Myntra tab content script
async function forwardToContentScript(message: ExtensionMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs) {
        reject(new Error('No active tab response'));
        return;
      }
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
      if (tabs) {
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
      }
      resolve();
    });
  });
}
