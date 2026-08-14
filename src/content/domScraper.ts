/**
 * DOM Scraper & Native Interaction Helpers for Myntra Direct Packing Page
 */

// Helper to reliably update React-controlled HTMLInputElements
export function setNativeInputValue(element: HTMLInputElement, value: string): void {
  const valueSetter = Object.getOwnPropertyDescriptor(element, 'value')?.set;
  const prototype = Object.getPrototypeOf(element);
  const prototypeValueSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;

  if (prototypeValueSetter && valueSetter !== prototypeValueSetter) {
    prototypeValueSetter.call(element, value);
  } else if (valueSetter) {
    valueSetter.call(element, value);
  } else {
    element.value = value;
  }

  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

// Helper to dispatch Enter key events on input elements
export function dispatchEnterKey(element: HTMLElement): void {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true })
  );
  element.dispatchEvent(
    new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true })
  );
}

const getHostDoc = () => (typeof window !== 'undefined' && window.document ? window.document : document);

// Locate "Scan Product ID" / SKU input field
export function findScanInput(): HTMLInputElement | null {
  const doc = getHostDoc();
  const selectors = [
    'input[placeholder*="Scan" i]',
    'input[placeholder*="Product" i]',
    'input[placeholder*="SKU" i]',
    'input[id*="scan" i]',
    'input[id*="sku" i]',
    'input[name*="sku" i]',
    'input[name*="scan" i]',
    '#productId',
    '#skuCode',
    '.scan-input input',
    'input[type="text"]',
  ];

  for (const sel of selectors) {
    const el = doc.querySelector<HTMLInputElement>(sel);
    if (el) return el;
  }
  return null;
}

// Locate "PASS" / "QC PASS" button
export function findPassButton(): HTMLElement | null {
  const doc = getHostDoc();
  const buttons = Array.from(doc.querySelectorAll<HTMLElement>('button, a, div[role="button"], span'));
  for (const btn of buttons) {
    const txt = (btn.textContent || '').trim().toUpperCase();
    if (txt === 'PASS' || txt === 'QC PASS' || txt.includes('MARK PASS') || txt.includes('PASS ITEM')) {
      return btn;
    }
  }
  return null;
}

// Locate "Cover ID" / Bag / Packet input field
export function findCoverIdInput(): HTMLInputElement | null {
  const doc = getHostDoc();
  const selectors = [
    'input[placeholder*="Cover" i]',
    'input[placeholder*="Bag" i]',
    'input[placeholder*="Packet" i]',
    'input[placeholder*="Barcode" i]',
    'input[id*="cover" i]',
    'input[id*="bag" i]',
    'input[name*="cover" i]',
    '#coverId',
    '#bagBarcode',
  ];

  for (const sel of selectors) {
    const el = doc.querySelector<HTMLInputElement>(sel);
    if (el) return el;
  }
  return null;
}

// Locate "CLEAR ALL" button
export function findClearAllButton(): HTMLElement | null {
  const doc = getHostDoc();
  const buttons = Array.from(doc.querySelectorAll<HTMLElement>('button, a, div[role="button"], span'));
  for (const btn of buttons) {
    const txt = (btn.textContent || '').trim().toUpperCase();
    if (txt === 'CLEAR ALL' || txt === 'CLEAR' || txt.includes('RESET')) {
      return btn;
    }
  }
  return null;
}

// Locate any error banner / error message element on page
export function findErrorBanner(): string | null {
  const doc = getHostDoc();
  const errorEls = Array.from(
    doc.querySelectorAll<HTMLElement>(
      '.error, .error-message, .alert-danger, [role="alert"], .notification-error, .toast-error'
    )
  );
  for (const el of errorEls) {
    const txt = (el.textContent || '').trim();
    if (txt) return txt;
  }
  return null;
}

// Helper to poll for a element or state condition with timeout
export async function waitForCondition<T>(
  fn: () => T | null,
  timeoutMs: number = 5000,
  intervalMs: number = 300
): Promise<T | null> {
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    const res = fn();
    if (res) return res;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return null;
}

export interface ParsedSkuResult {
  valid: string[];
  invalid: string[];
  totalParsed: number;
}

/**
 * Parses raw text input into valid Myntra SKU codes vs invalid/excluded entries.
 * Myntra SKUs follow uppercase alphanumeric pattern (10-25 chars, e.g. TMTHTRPT139660460).
 */
export function parseSkuList(rawText: string): ParsedSkuResult {
  const tokens = rawText.split(/\s+/).map((s) => s.trim()).filter(Boolean);
  const valid: string[] = [];
  const invalid: string[] = [];

  const skuPattern = /^[A-Z0-9]{10,25}$/;

  for (const token of tokens) {
    const cleaned = token.toUpperCase().trim();
    if (skuPattern.test(cleaned)) {
      valid.push(cleaned);
    } else {
      invalid.push(token);
    }
  }

  return { valid, invalid, totalParsed: tokens.length };
}
