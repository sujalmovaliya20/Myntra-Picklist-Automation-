import { createClient, SupportedStorage } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://your-supabase-project.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'your-anon-key-placeholder';

const isExtensionEnv =
  typeof chrome !== 'undefined' &&
  chrome.storage !== undefined &&
  chrome.storage.local !== undefined;

/**
 * Custom storage provider for Supabase using chrome.storage.local (with localStorage fallback).
 * This allows all extension components (popup, background service worker, content scripts)
 * to share the same authentication session and token state.
 */
const chromeStorageProvider: SupportedStorage = {
  getItem: (key: string): Promise<string | null> => {
    return new Promise((resolve) => {
      if (isExtensionEnv) {
        chrome.storage.local.get(key, (res) => {
          resolve(res[key] || null);
        });
      } else {
        resolve(localStorage.getItem(key));
      }
    });
  },
  setItem: (key: string, value: string): Promise<void> => {
    return new Promise((resolve) => {
      if (isExtensionEnv) {
        chrome.storage.local.set({ [key]: value }, () => {
          resolve();
        });
      } else {
        localStorage.setItem(key, value);
        resolve();
      }
    });
  },
  removeItem: (key: string): Promise<void> => {
    return new Promise((resolve) => {
      if (isExtensionEnv) {
        chrome.storage.local.remove(key, () => {
          resolve();
        });
      } else {
        localStorage.removeItem(key);
        resolve();
      }
    });
  },
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: chromeStorageProvider,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false, // Turn off for extensions to prevent router bugs in popup
  },
});
