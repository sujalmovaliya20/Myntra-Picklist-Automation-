import { getSettings } from '../shared/storage';
import { ExtensionSettings } from '../shared/types';
import {
  findScanInput,
  findPassButton,
  findCoverIdInput,
  findClearAllButton,
  findErrorBanner,
  setNativeInputValue,
  dispatchEnterKey,
  waitForCondition,
} from './domScraper';

export type StepId = 1 | 2 | 3 | 4 | 5;
export type StepStatus = 'pending' | 'active' | 'done' | 'failed';
export type EngineStatus = 'idle' | 'running' | 'paused' | 'completed' | 'failed';

export interface StepInfo {
  id: StepId;
  title: string;
  subtext?: string;
  status: StepStatus;
  detail?: string;
}

export interface LogEntry {
  id: string;
  time: string;
  message: string;
  type: 'info' | 'success' | 'warn' | 'error';
}

export interface AutomationConfig {
  skuInputText: string;
  skuList: string[];
}

export interface WarehouseContext {
  warehouseId: number | null;
  rawWarehouseId: string | null;
  warehouseName: string | null;
  ownerId: string | null;
}

export interface SkippedOrderInfo {
  id: string;
  orderId: string;
  skuId?: string;
  reason: string;
  time: string;
}

export interface FailedSkuInfo {
  sku: string;
  reason: string;
  timestamp: string;
}

export interface BatchSummary {
  total: number;
  succeeded: number;
  skipped: number;
  halted: boolean;
  haltReason?: string;
}

/**
 * Reads dynamic warehouse and seller context strictly from localStorage on mdirect.myntrainfo.com.
 */
export function readWarehouseContext(): WarehouseContext {
  let rawWarehouseId: string | null = null;
  let warehouseName: string | null = null;
  let ownerId: string | null = null;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      rawWarehouseId = localStorage.getItem('warehouseId') || localStorage.getItem('warehouse_id');
      warehouseName = localStorage.getItem('warehouseName') || localStorage.getItem('warehouse_name');
      ownerId = localStorage.getItem('ownerId') || localStorage.getItem('owner_id') || localStorage.getItem('sellerId');
    }
  } catch (err) {
    console.warn('[AutomationEngine] Could not read localStorage:', err);
  }

  let parsedId: number | null = null;
  if (rawWarehouseId) {
    const match = rawWarehouseId.match(/\d+/);
    if (match) {
      parsedId = parseInt(match[0], 10);
    }
  }

  return {
    warehouseId: parsedId,
    rawWarehouseId: rawWarehouseId ? String(rawWarehouseId).trim() : null,
    warehouseName: warehouseName ? String(warehouseName).trim() : null,
    ownerId: ownerId ? String(ownerId).trim() : null,
  };
}

export interface EngineState {
  status: EngineStatus;
  steps: StepInfo[];
  logs: LogEntry[];
  currentStepId: StepId | null;
  config: AutomationConfig;
  settings: ExtensionSettings | null;
  warehouseContext: WarehouseContext;
  skippedOrders: SkippedOrderInfo[];
  packedSkus: string[];
  failedSkus: FailedSkuInfo[];
  summary: BatchSummary;
}

const INITIAL_STEPS: StepInfo[] = [
  { id: 1, title: '1. Scan Product ID', status: 'pending', subtext: 'Fill SKU code into scan input' },
  { id: 2, title: '2. Render Item Card', status: 'pending', subtext: 'Wait for item lookup & PASS button' },
  { id: 3, title: '3. QC Pass', status: 'pending', subtext: 'Click PASS button' },
  { id: 4, title: '4. Fill Cover ID', status: 'pending', subtext: 'Populate Bag / Cover ID' },
  { id: 5, title: '5. Clear & Reset', status: 'pending', subtext: 'Confirm pack success & clear' },
];

export class AutomationEngine {
  private state: EngineState;
  private listeners: Set<(state: EngineState) => void> = new Set();
  private abortController: AbortController | null = null;
  private manualConfirmationResolver: (() => void) | null = null;

  public isAwaitingManualConfirmation(): boolean {
    return this.manualConfirmationResolver !== null;
  }

  public confirmCurrentOrder(): void {
    if (this.manualConfirmationResolver) {
      const resolve = this.manualConfirmationResolver;
      this.manualConfirmationResolver = null;
      resolve();
    }
  }

  constructor() {
    this.state = {
      status: 'idle',
      steps: JSON.parse(JSON.stringify(INITIAL_STEPS)),
      logs: [],
      currentStepId: null,
      config: {
        skuInputText: '',
        skuList: [],
      },
      settings: null,
      warehouseContext: readWarehouseContext(),
      skippedOrders: [],
      packedSkus: [],
      failedSkus: [],
      summary: {
        total: 0,
        succeeded: 0,
        skipped: 0,
        halted: false,
      },
    };

    this.refreshSettings();
    this.loadSessionState();
  }

  private saveSessionState() {
    if (typeof chrome !== 'undefined' && chrome.storage?.session) {
      try {
        chrome.storage.session.set({
          packedSkus: this.state.packedSkus,
          failedSkus: this.state.failedSkus,
        });
      } catch {}
    }
  }

  private loadSessionState() {
    if (typeof chrome !== 'undefined' && chrome.storage?.session) {
      try {
        chrome.storage.session.get(['packedSkus', 'failedSkus'], (res) => {
          if (res?.packedSkus && Array.isArray(res.packedSkus)) {
            this.state.packedSkus = res.packedSkus;
          }
          if (res?.failedSkus && Array.isArray(res.failedSkus)) {
            this.state.failedSkus = res.failedSkus;
          }
          this.notify();
        });
      } catch {}
    }
  }

  public async refreshSettings(): Promise<ExtensionSettings> {
    const loaded = await getSettings();
    this.state.settings = loaded;
    this.state.warehouseContext = readWarehouseContext();
    this.notify();
    return loaded;
  }

  public getState(): EngineState {
    return this.state;
  }

  public subscribe(listener: (state: EngineState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((listener) => listener({ ...this.state }));
  }

  private addLog(message: string, type: LogEntry['type'] = 'info') {
    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0] + '.' + String(now.getMilliseconds()).padStart(3, '0');
    const entry: LogEntry = {
      id: Math.random().toString(36).substring(2, 9),
      time: timeStr,
      message,
      type,
    };
    this.state.logs = [...this.state.logs, entry];
    this.notify();
  }

  public addSkippedOrder(orderId: string, reason: string, skuId?: string) {
    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];
    const entry: SkippedOrderInfo = {
      id: Math.random().toString(36).substring(2, 9),
      orderId,
      skuId,
      reason,
      time: timeStr,
    };
    this.state.skippedOrders = [...this.state.skippedOrders, entry];
    this.state.summary.skipped++;
    this.notify();
  }

  public addFailedSku(sku: string, reason: string) {
    const timeStr = new Date().toLocaleTimeString();
    const entry: FailedSkuInfo = {
      sku,
      reason,
      timestamp: timeStr,
    };
    this.state.failedSkus = [...this.state.failedSkus, entry];
    this.addSkippedOrder(sku, reason, sku);
    this.saveSessionState();
    this.notify();
  }

  public addPackedSku(sku: string) {
    this.state.packedSkus = [...this.state.packedSkus, sku];
    this.saveSessionState();
    this.notify();
  }

  public retryFailedSkus() {
    const toRetry = this.state.failedSkus.map((f) => f.sku);
    if (toRetry.length === 0) return;
    this.state.failedSkus = [];
    this.saveSessionState();
    this.startAutomation({
      skuInputText: toRetry.join('\n'),
      skuList: toRetry,
    });
  }

  public clearLogs() {
    this.state.logs = [];
    this.state.skippedOrders = [];
    this.notify();
  }

  public setConfig(updates: Partial<AutomationConfig>) {
    this.state.config = { ...this.state.config, ...updates };
    this.notify();
  }

  private updateStepStatus(stepId: StepId, status: StepStatus, detail?: string) {
    this.state.steps = this.state.steps.map((s) => {
      if (s.id === stepId) {
        return { ...s, status, detail: detail ?? s.detail };
      }
      return s;
    });
    if (status === 'active') {
      this.state.currentStepId = stepId;
    }
    this.notify();
  }

  private getBaseStepDelayMs(): number {
    const speed = this.state.settings?.automation.speed || 3;
    switch (speed) {
      case 1: return 2500;
      case 2: return 1800;
      case 3: return 1500;
      case 4: return 1000;
      case 5: return 500;
      default: return 1500;
    }
  }

  private getRandomizedStepDelayMs(): number {
    const baseDelay = this.getBaseStepDelayMs();
    const delay = baseDelay + Math.floor(Math.random() * 1000) - 300;
    return Math.max(100, delay);
  }

  private async checkConcurrencyGuard(): Promise<boolean> {
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      try {
        return new Promise<boolean>((resolve) => {
          chrome.runtime.sendMessage({ type: 'CHECK_CONCURRENCY_GUARD' }, (res) => {
            if (chrome.runtime.lastError || !res) {
              resolve(false);
            } else {
              resolve(!!res.data?.isBlocked);
            }
          });
        });
      } catch {
        return false;
      }
    }
    return false;
  }

  private async setConcurrencyGuard(): Promise<void> {
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      try {
        chrome.runtime.sendMessage({ type: 'SET_CONCURRENCY_GUARD' });
      } catch {}
    }
  }

  private async clearConcurrencyGuard(): Promise<void> {
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      try {
        chrome.runtime.sendMessage({ type: 'CLEAR_CONCURRENCY_GUARD' });
      } catch {}
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, ms);
      if (this.abortController) {
        this.abortController.signal.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new Error('AUTOMATION_ABORTED'));
        });
      }
    });
  }

  private async getDefaultCoverId(): Promise<string> {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      return new Promise((resolve) => {
        chrome.storage.local.get(['settings', 'defaultCoverId'], (result) => {
          if (result?.defaultCoverId) {
            resolve(String(result.defaultCoverId));
            return;
          }
          if (result?.settings?.coverIdBarcode?.defaultCoverId) {
            resolve(String(result.settings.coverIdBarcode.defaultCoverId));
            return;
          }
          if (this.state.settings?.coverIdBarcode?.defaultCoverId) {
            resolve(String(this.state.settings.coverIdBarcode.defaultCoverId));
            return;
          }
          if (this.state.settings?.coverIdBarcode?.prefix) {
            resolve(String(this.state.settings.coverIdBarcode.prefix));
            return;
          }
          resolve('MYN-COVER-01');
        });
      });
    }
    return (
      this.state.settings?.coverIdBarcode?.defaultCoverId ||
      this.state.settings?.coverIdBarcode?.prefix ||
      'MYN-COVER-01'
    );
  }

  public async startAutomation(config?: Partial<AutomationConfig>) {
    if (config) {
      this.setConfig(config);
    }

    if (this.state.status === 'running') return;

    await this.refreshSettings();

    // 1. Master Toggle hard gate
    if (!this.state.settings?.automation?.isEnabled) {
      this.state.status = 'failed';
      this.addLog('Automation is disabled. Enable the Master Toggle in the extension popup to run.', 'error');
      this.notify();
      return;
    }

    // 2. Concurrency guard check
    const isBlocked = await this.checkConcurrencyGuard();
    if (isBlocked) {
      this.state.status = 'failed';
      this.addLog(
        'Automation already running in another tab. Only one active session is recommended — close the other panel first.',
        'error'
      );
      this.notify();
      return;
    }

    await this.setConcurrencyGuard();

    this.abortController = new AbortController();
    this.state.status = 'running';
    this.state.steps = JSON.parse(JSON.stringify(INITIAL_STEPS));
    this.state.skippedOrders = [];

    // Parse SKU codes
    let skuCodes = this.state.config.skuList;
    if ((!skuCodes || skuCodes.length === 0) && this.state.config.skuInputText) {
      skuCodes = this.state.config.skuInputText.split(/\s+/).map((s) => s.trim()).filter(Boolean);
    }

    this.state.summary = { total: skuCodes.length, succeeded: 0, skipped: 0, halted: false };
    this.notify();

    if (!skuCodes || skuCodes.length === 0) {
      this.state.status = 'failed';
      this.addLog('No SKU codes provided. Please paste SKU codes into the text area and click Parse SKU List.', 'error');
      await this.clearConcurrencyGuard();
      this.notify();
      return;
    }

    const defaultCoverId = await this.getDefaultCoverId();

    this.addLog(
      `Starting Bulk Pack automation loop for ${skuCodes.length} SKU(s) [Default Cover ID: ${defaultCoverId}]...`,
      'info'
    );

    try {
      for (let i = 0; i < skuCodes.length; i++) {
        const skuCode = skuCodes[i];
        this.addLog(`Processing SKU ${i + 1}/${skuCodes.length}: ${skuCode}`, 'info');

        // Randomized step delay before each SKU iteration
        await this.delay(this.getRandomizedStepDelayMs());

        try {
          // Step 1: Scan Product ID
          this.updateStepStatus(1, 'active', `Scanning SKU ${skuCode}...`);
          const scanInput = findScanInput();
          if (!scanInput) {
            const reason = 'Could not find "Scan Product ID" input field on page';
            this.addFailedSku(skuCode, reason);
            this.addLog(`✗ FAILED: ${skuCode} — ${reason}`, 'error');
            this.updateStepStatus(1, 'failed', reason);
            continue;
          }

          setNativeInputValue(scanInput, skuCode);
          dispatchEnterKey(scanInput);
          this.updateStepStatus(1, 'done', `Scanned ${skuCode}`);

          // Step 2: Render Item Card / PASS button
          this.updateStepStatus(2, 'active', 'Waiting for item lookup...');
          const passBtn = await waitForCondition(() => findPassButton(), 5000, 300);

          if (!passBtn) {
            const errBanner = findErrorBanner();
            const reason = errBanner || 'Item lookup failed / PASS button not rendered';
            this.addFailedSku(skuCode, reason);
            this.addLog(`✗ FAILED: ${skuCode} — ${reason}`, 'error');
            this.updateStepStatus(2, 'failed', 'Lookup Failed');
            continue;
          }
          this.updateStepStatus(2, 'done', 'Item Ready');

          // Auto-Confirm check: pause for manual confirmation if disabled
          if (!this.state.settings?.automation?.autoConfirm) {
            this.state.status = 'paused';
            this.updateStepStatus(3, 'pending', `Awaiting manual confirm for SKU ${skuCode}`);
            this.addLog(
              `[Auto-Confirm OFF] Paused before QC Pass for SKU ${skuCode}. Click "Confirm & Continue" in panel to proceed.`,
              'info'
            );
            this.notify();

            await new Promise<void>((resolve, reject) => {
              this.manualConfirmationResolver = resolve;
              if (this.abortController) {
                this.abortController.signal.addEventListener('abort', () => {
                  this.manualConfirmationResolver = null;
                  reject(new Error('AUTOMATION_ABORTED'));
                });
              }
            });

            this.state.status = 'running';
            this.notify();
          }

          // Step 3: QC Pass
          this.updateStepStatus(3, 'active', 'Clicking PASS button...');
          passBtn.click();
          this.updateStepStatus(3, 'done', 'QC Pass Clicked');

          // Step 4: Fill Cover ID
          this.updateStepStatus(4, 'active', `Filling Cover ID ${defaultCoverId}...`);
          const coverInput = await waitForCondition(() => findCoverIdInput(), 4000, 300);
          if (coverInput) {
            setNativeInputValue(coverInput, defaultCoverId);
            dispatchEnterKey(coverInput);
            this.updateStepStatus(4, 'done', `Cover ID ${defaultCoverId} Entered`);
          } else {
            this.updateStepStatus(4, 'done', 'Cover ID Auto-filled / Not required');
          }

          // Step 5: Clear & Reset
          this.updateStepStatus(5, 'active', 'Clearing for next item...');
          const clearBtn = await waitForCondition(() => findClearAllButton(), 4000, 300);
          if (clearBtn) {
            clearBtn.click();
          }
          this.updateStepStatus(5, 'done', 'Item Packed & Cleared');

          this.addPackedSku(skuCode);
          this.state.summary.succeeded = this.state.packedSkus.length;
          this.addLog(`✓ Packed: ${skuCode}`, 'success');
          this.notify();
        } catch (skuErr: any) {
          if (skuErr.message === 'AUTOMATION_ABORTED') {
            throw skuErr;
          }
          const reason = skuErr.message || 'Item scan / pack failed';
          this.addFailedSku(skuCode, reason);
          this.addLog(`✗ FAILED: ${skuCode} — ${reason}`, 'error');
          continue;
        }
      }

      // Complete
      this.state.status = 'completed';
      this.state.currentStepId = null;
      this.addLog(
        `Batch complete: ${this.state.packedSkus.length} packed, ${this.state.failedSkus.length} failed. See Failed SKUs panel for details.`,
        'info'
      );
      await this.clearConcurrencyGuard();
      this.notify();
    } catch (err: any) {
      this.state.summary.halted = true;
      this.state.summary.haltReason = err.message || 'Technical Error';

      if (err.message === 'AUTOMATION_ABORTED') {
        this.state.status = 'paused';
        this.addLog('Automation run was paused by user.', 'warn');
      } else {
        this.state.status = 'failed';
        if (this.state.currentStepId) {
          this.updateStepStatus(this.state.currentStepId, 'failed', err.message || 'Error occurred');
        }
        this.addLog(
          `Batch complete: ${this.state.packedSkus.length} packed, ${this.state.failedSkus.length} failed. See Failed SKUs panel for details.`,
          'error'
        );
      }
      await this.clearConcurrencyGuard();
      this.notify();
    }
  }

  public async stopAutomation() {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.manualConfirmationResolver = null;
    this.state.status = 'paused';
    await this.clearConcurrencyGuard();
    this.addLog('Stop command issued. Halting automation engine.', 'warn');
    this.notify();
  }

  public async resetEngine() {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.manualConfirmationResolver = null;
    this.state.status = 'idle';
    this.state.steps = JSON.parse(JSON.stringify(INITIAL_STEPS));
    this.state.currentStepId = null;
    this.state.skippedOrders = [];
    this.state.summary = { total: 0, succeeded: 0, skipped: 0, halted: false };
    await this.clearConcurrencyGuard();
    this.addLog('Engine reset to idle state.', 'info');
    this.notify();
  }
}

// Global instance in content script context
export const globalAutomationEngine = new AutomationEngine();
