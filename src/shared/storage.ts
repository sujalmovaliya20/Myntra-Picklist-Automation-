import { ExtensionSettings, DEFAULT_SETTINGS } from './types';

const isExtensionEnv =
  typeof chrome !== 'undefined' &&
  chrome.storage !== undefined &&
  chrome.storage.local !== undefined;

/**
 * Retrieves all stored settings, merging with default values if they are missing.
 * Implements guards to handle uninitialized storage or undefined result callbacks gracefully.
 */
export const getSettings = (): Promise<ExtensionSettings> => {
  return new Promise((resolve) => {
    if (isExtensionEnv) {
      try {
        chrome.storage.local.get('settings', (result) => {
          if (chrome.runtime?.lastError || !result) {
            resolve(DEFAULT_SETTINGS);
            return;
          }
          const stored = result.settings || {};
          resolve({
            automation: { ...DEFAULT_SETTINGS.automation, ...stored.automation },
            printer: { ...DEFAULT_SETTINGS.printer, ...stored.printer },
            coverIdBarcode: { ...DEFAULT_SETTINGS.coverIdBarcode, ...stored.coverIdBarcode },
            advanced: { ...DEFAULT_SETTINGS.advanced, ...stored.advanced },
            fabPosition: { ...DEFAULT_SETTINGS.fabPosition, ...stored.fabPosition },
          });
        });
      } catch (err) {
        console.warn('[Storage] Error in getSettings:', err);
        resolve(DEFAULT_SETTINGS);
      }
    } else {
      const local = localStorage.getItem('myntra_ext_settings');
      if (local) {
        try {
          const parsed = JSON.parse(local);
          resolve({
            automation: { ...DEFAULT_SETTINGS.automation, ...parsed.automation },
            printer: { ...DEFAULT_SETTINGS.printer, ...parsed.printer },
            coverIdBarcode: { ...DEFAULT_SETTINGS.coverIdBarcode, ...parsed.coverIdBarcode },
            advanced: { ...DEFAULT_SETTINGS.advanced, ...parsed.advanced },
            fabPosition: { ...DEFAULT_SETTINGS.fabPosition, ...parsed.fabPosition },
          });
        } catch {
          resolve(DEFAULT_SETTINGS);
        }
      } else {
        resolve(DEFAULT_SETTINGS);
      }
    }
  });
};

/**
 * Overwrites all settings in the store.
 */
export const saveSettings = (settings: ExtensionSettings): Promise<void> => {
  return new Promise((resolve) => {
    if (isExtensionEnv) {
      try {
        chrome.storage.local.set({ settings }, () => {
          resolve();
        });
      } catch (err) {
        console.warn('[Storage] Error in saveSettings:', err);
        resolve();
      }
    } else {
      localStorage.setItem('myntra_ext_settings', JSON.stringify(settings));
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'myntra_ext_settings',
          newValue: JSON.stringify(settings),
        })
      );
      resolve();
    }
  });
};

/**
 * Updates a portion of the settings.
 */
export const updateSettings = async (updates: Partial<ExtensionSettings>): Promise<ExtensionSettings> => {
  const current = await getSettings();
  const updated: ExtensionSettings = {
    automation: { ...current.automation, ...updates.automation },
    printer: { ...current.printer, ...updates.printer },
    coverIdBarcode: { ...current.coverIdBarcode, ...updates.coverIdBarcode },
    advanced: { ...current.advanced, ...updates.advanced },
    fabPosition: { ...current.fabPosition, ...updates.fabPosition },
  };
  await saveSettings(updated);
  return updated;
};

/**
 * Listens for settings updates and triggers a callback with the new values.
 * Returns a function to clean up/remove the listener.
 */
export const onSettingsChanged = (callback: (settings: ExtensionSettings) => void): (() => void) => {
  if (isExtensionEnv) {
    const listener = (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => {
      if (areaName === 'local' && changes?.settings?.newValue) {
        callback(changes.settings.newValue as ExtensionSettings);
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  } else {
    const listener = (e: StorageEvent) => {
      if (e.key === 'myntra_ext_settings' && e.newValue) {
        try {
          callback(JSON.parse(e.newValue));
        } catch (err) {
          console.error('Error parsing storage event fallback data', err);
        }
      }
    };
    window.addEventListener('storage', listener);
    return () => window.removeEventListener('storage', listener);
  }
};
