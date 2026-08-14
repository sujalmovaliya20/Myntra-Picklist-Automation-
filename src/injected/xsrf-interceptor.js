/**
 * Main-world script injected into Myntra pages to capture the x-myntra-xsrf-token header.
 * Runs in page context to intercept window.fetch and XMLHttpRequest.prototype.setRequestHeader.
 */
(function () {
  if (window.__myntra_xsrf_interceptor_injected) return;
  window.__myntra_xsrf_interceptor_injected = true;

  // Intercept XHR
  var origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.setRequestHeader = function (header, value) {
    if (header && header.toLowerCase() === 'x-myntra-xsrf-token' && value) {
      window.postMessage({ type: 'MYNTRA_XSRF_TOKEN_CAPTURED', token: value }, '*');
    }
    return origSetHeader.apply(this, arguments);
  };

  // Intercept Fetch
  var origFetch = window.fetch;
  window.fetch = async function (input, init) {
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
        var respToken =
          response.headers.get('x-myntra-xsrf-token') ||
          response.headers.get('X-Myntra-Xsrf-Token');
        if (respToken) {
          window.postMessage({ type: 'MYNTRA_XSRF_TOKEN_CAPTURED', token: respToken }, '*');
        }
      }
    } catch (e) {}
    return response;
  };
})();
