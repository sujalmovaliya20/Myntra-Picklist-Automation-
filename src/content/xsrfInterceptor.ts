/**
 * Interception mechanism to capture x-myntra-xsrf-token header from page fetch/XHR network traffic.
 */

let capturedXsrfToken: string | null = null;
let isInterceptorInitialized = false;

export function initXsrfInterceptor(): void {
  if (isInterceptorInitialized || typeof window === 'undefined') return;
  isInterceptorInitialized = true;

  // 1. Listen for postMessage events from main world script
  window.addEventListener('message', (event: MessageEvent) => {
    if (event.data && event.data.type === 'MYNTRA_XSRF_TOKEN_CAPTURED' && event.data.token) {
      capturedXsrfToken = String(event.data.token);
      console.log('[XSRF Interceptor] Captured x-myntra-xsrf-token:', capturedXsrfToken);
    }
  });

  // 2. Inject main world script via chrome.runtime.getURL
  try {
    const s = document.createElement('script');
    s.src = chrome.runtime.getURL('injected/xsrf-interceptor.js');
    s.onload = () => s.remove();
    (document.head || document.documentElement).appendChild(s);
  } catch (err) {
    console.warn('[XSRF Interceptor] Script injection failed:', err);
  }
}

/**
 * Returns the captured XSRF token or falls back to reading document cookies.
 * Returns null if token is unavailable.
 */
export function getXsrfToken(): string | null {
  if (capturedXsrfToken) {
    return capturedXsrfToken;
  }

  if (typeof document !== 'undefined' && document.cookie) {
    const cookies = document.cookie.split(';');
    for (const cookie of cookies) {
      const [name, val] = cookie.trim().split('=');
      if (
        name &&
        (name.toLowerCase() === 'xsrf-token' ||
          name.toLowerCase() === 'x-myntra-xsrf-token' ||
          name.toLowerCase() === '_csrf')
      ) {
        if (val) {
          capturedXsrfToken = decodeURIComponent(val);
          return capturedXsrfToken;
        }
      }
    }
  }

  return null;
}
