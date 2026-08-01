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

  // 2. Inject main world script to patch window.fetch and XMLHttpRequest.prototype.setRequestHeader
  try {
    const scriptEl = document.createElement('script');
    scriptEl.textContent = `
      (function() {
        if (window.__myntra_xsrf_interceptor_injected) return;
        window.__myntra_xsrf_interceptor_injected = true;

        // Intercept XHR
        var origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
        XMLHttpRequest.prototype.setRequestHeader = function(header, value) {
          if (header && header.toLowerCase() === 'x-myntra-xsrf-token' && value) {
            window.postMessage({ type: 'MYNTRA_XSRF_TOKEN_CAPTURED', token: value }, '*');
          }
          return origSetHeader.apply(this, arguments);
        };

        // Intercept Fetch
        var origFetch = window.fetch;
        window.fetch = async function(input, init) {
          if (init && init.headers) {
            var token = null;
            if (typeof init.headers.get === 'function') {
              token = init.headers.get('x-myntra-xsrf-token') || init.headers.get('X-Myntra-Xsrf-Token');
            } else if (typeof init.headers === 'object') {
              for (var key in init.headers) {
                if (key.toLowerCase() === 'x-myntra-xsrf-token') {
                  token = init.headers[key];
                  break;
                }
              }
            }
            if (token) {
              window.postMessage({ type: 'MYNTRA_XSRF_TOKEN_CAPTURED', token: token }, '*');
            }
          }
          var response = await origFetch.apply(this, arguments);
          try {
            if (response && response.headers && typeof response.headers.get === 'function') {
              var respToken = response.headers.get('x-myntra-xsrf-token') || response.headers.get('X-Myntra-Xsrf-Token');
              if (respToken) {
                window.postMessage({ type: 'MYNTRA_XSRF_TOKEN_CAPTURED', token: respToken }, '*');
              }
            }
          } catch (e) {}
          return response;
        };
      })();
    `;
    (document.head || document.documentElement).appendChild(scriptEl);
    scriptEl.remove();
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
