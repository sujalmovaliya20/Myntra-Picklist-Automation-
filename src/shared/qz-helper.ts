import qz from 'qz-tray';

// Set to true in production when you have a purchased QZ Tray license
// Keep false for development to run QZ Tray in anonymous mode (prompts a one-time dialog but prints successfully)
const ENABLE_SECURE_SIGNING = false;

// TODO: USER_CAPTURE - If ENABLE_SECURE_SIGNING is set to true, replace this placeholder
// with your own purchased public certificate (.crt) from QZ Tray.
const QZ_CERTIFICATE = `
-----BEGIN CERTIFICATE-----
MIIBlzCCATACAQAwDQYJKoZIhvcNAQEFBQAwNzEWMBQGA1UEAxMNcXpfaW5kdXN0
cmllczEOMAwGA1UECxMFZGV2ZWwxDTALBgNVBAoTBHF6aW8wHhcNMTcwNDA2MDUw
MDAwWhcNMjcwNDA2MDUwMDAwWjA3MRYwFAYDVQQDEw1xel9pbmR1c3RyaWVzMQ4w
DAYDVQQLEwVkZXZlbDENMAsGA1UEChMEcXppbzCBnzANBgkqhkiG9w0BAQEFAAOB
jQAwgYkCgYEAtv/96fFvj7a9YVb9r85k1+P1XN/2z6v6pW2a1e3v9z7m0N7N8G0S
z9YwV1i1d9s8n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6
b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6
b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6b3Z7n9Z6
-----END CERTIFICATE-----
`;

// Setup signing callbacks in browser context
if (typeof window !== 'undefined') {
  qz.security.setCertificatePromise((resolve) => {
    if (ENABLE_SECURE_SIGNING) {
      resolve(QZ_CERTIFICATE);
    } else {
      // Resolve to null to suppress QZ Tray's internal "Failed to get certificate: undefined" warning logs
      resolve(null);
    }
  });

  if (ENABLE_SECURE_SIGNING) {
    qz.security.setSignaturePromise((toSign) => {
      return new Promise((resolve, reject) => {
        // In extensions, we fetch signatures from our local/production Next.js backend hub
        fetch('http://localhost:3000/api/qz/sign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ request: toSign }),
        })
          .then((res) => {
            if (!res.ok) throw new Error('Signing backend offline');
            return res.json();
          })
          .then((data) => resolve(data.signature))
          .catch((err) => {
            console.warn('[QZ Helper] Signing failed, falling back to empty signature for local mode:', err);
            // Return empty signature locally to prompt manual accept warning instead of crashing
            resolve('');
          });
      });
    });
  }
}


/**
 * Connect to the local QZ Tray instance if not active
 */
export async function connectQZ(): Promise<void> {
  if (qz.websocket.isActive()) {
    return;
  }
  try {
    await qz.websocket.connect();
  } catch (err: any) {
    throw new Error('QZ Tray is not running. Please start the QZ Tray application locally.');
  }
}

/**
 * Disconnect from the local QZ Tray instance
 */
export async function disconnectQZ(): Promise<void> {
  if (qz.websocket.isActive()) {
    await qz.websocket.disconnect();
  }
}

/**
 * Query the list of installed printers on the system
 */
export async function fetchInstalledPrinters(): Promise<string[]> {
  await connectQZ();
  return await qz.printers.find();
}

/**
 * Dispatch a PDF print request (as base64 or URL) to the specified printer
 */
export async function printPDFLabel(printerName: string, base64Pdf: string): Promise<void> {
  await connectQZ();
  const config = qz.configs.create(printerName);
  const data = [
    {
      type: 'pixel',
      format: 'pdf',
      flavor: 'base64',
      data: base64Pdf,
    },
  ];
  await qz.print(config, data);
}

/**
 * Dispatch raw ZPL commands (Zebra/TSC) to the specified printer
 */
export async function printRawLabel(printerName: string, zplCommands: string): Promise<void> {
  await connectQZ();
  const config = qz.configs.create(printerName);
  const data = [
    {
      type: 'raw',
      format: 'command',
      flavor: 'plain',
      data: zplCommands,
    },
  ];
  await qz.print(config, data);
}
