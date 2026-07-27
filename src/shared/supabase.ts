import { createClient, SupportedStorage } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://your-supabase-project.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'your-anon-key-placeholder';

const isExtensionEnv =
  typeof chrome !== 'undefined' &&
  chrome.storage !== undefined &&
  chrome.storage.local !== undefined;

/**
 * Custom storage provider for Supabase using chrome.storage.local (with localStorage fallback).
 * Implements strict null/undefined guards to prevent unhandled TypeError exceptions when reading
 * Supabase auth tokens ('sb-<project-ref>-auth-token') on fresh installs or unauthenticated states.
 */
const chromeStorageProvider: SupportedStorage = {
  getItem: (key: string): Promise<string | null> => {
    return new Promise((resolve) => {
      if (!key) {
        resolve(null);
        return;
      }

      if (isExtensionEnv) {
        try {
          chrome.storage.local.get(key, (res) => {
            // Guard against runtime error or undefined/null result object
            if (chrome.runtime?.lastError || !res) {
              resolve(null);
              return;
            }
            resolve(res[key] ?? null);
          });
        } catch (err) {
          console.warn('[Supabase Storage] getItem exception:', err);
          resolve(null);
        }
      } else {
        try {
          resolve(localStorage.getItem(key));
        } catch {
          resolve(null);
        }
      }
    });
  },

  setItem: (key: string, value: string): Promise<void> => {
    return new Promise((resolve) => {
      if (!key) {
        resolve();
        return;
      }

      if (isExtensionEnv) {
        try {
          chrome.storage.local.set({ [key]: value }, () => {
            if (chrome.runtime?.lastError) {
              console.warn('[Supabase Storage] setItem runtime error:', chrome.runtime.lastError.message);
            }
            resolve();
          });
        } catch (err) {
          console.warn('[Supabase Storage] setItem exception:', err);
          resolve();
        }
      } else {
        try {
          localStorage.setItem(key, value);
        } catch {
          // Ignore write failure in restricted environments
        }
        resolve();
      }
    });
  },

  removeItem: (key: string): Promise<void> => {
    return new Promise((resolve) => {
      if (!key) {
        resolve();
        return;
      }

      if (isExtensionEnv) {
        try {
          chrome.storage.local.remove(key, () => {
            if (chrome.runtime?.lastError) {
              console.warn('[Supabase Storage] removeItem runtime error:', chrome.runtime.lastError.message);
            }
            resolve();
          });
        } catch (err) {
          console.warn('[Supabase Storage] removeItem exception:', err);
          resolve();
        }
      } else {
        try {
          localStorage.removeItem(key);
        } catch {
          // Ignore remove failure in restricted environments
        }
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
