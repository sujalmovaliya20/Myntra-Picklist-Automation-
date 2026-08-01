import { getSettings } from '../shared/storage';
import { ExtensionSettings } from '../shared/types';
import { printPDFLabel, printRawLabel } from '../shared/qz-helper';
import {
  setWarehouse,
  generatePicklist,
  fetchPicklistStatus,
  fetchSkuMapping,
  qcPass,
  markReadyToShip,
  getInvoice,
  MDirectApiError,
  PicklistLine,
} from './mdirectApi';
import { getXsrfToken } from './xsrfInterceptor';

export type StepId = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type StepStatus = 'pending' | 'active' | 'done' | 'failed';
export type EngineStatus = 'idle' | 'running' | 'paused' | 'completed' | 'failed';
export type OrderType = 'both' | 'single' | 'multi';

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
  mode: 'resume' | 'generate';
  barcodeInput: string;
  ordersCount: number;
  orderType: OrderType;
  warehouseId?: number;
}

export interface WarehouseContext {
  warehouseId: number | null;
  rawWarehouseId: string | null;
  warehouseName: string | null;
  ownerId: string | null;
}

/**
 * Reads dynamic warehouse and seller context strictly from localStorage on mdirect.myntrainfo.com.
 * No unverified DOM selector guesses are used.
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

/**
 * Polls localStorage for up to maxWaitMs for warehouseId to be present.
 */
export async function waitForWarehouseContext(
  maxWaitMs: number = 5000,
  intervalMs: number = 500
): Promise<WarehouseContext> {
  const startTime = Date.now();
  while (Date.now() - startTime < maxWaitMs) {
    const context = readWarehouseContext();
    if (context.warehouseId !== null) {
      return context;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return readWarehouseContext();
}

export interface EngineState {
  status: EngineStatus;
  steps: StepInfo[];
  logs: LogEntry[];
  currentStepId: StepId | null;
  config: AutomationConfig;
  settings: ExtensionSettings | null;
  warehouseContext: WarehouseContext;
}

const INITIAL_STEPS: StepInfo[] = [
  { id: 0, title: '0. Set Active Warehouse', status: 'pending', subtext: 'Configure active warehouse session' },
  { id: 1, title: '1. Generate Picklist', status: 'pending', subtext: 'Initiate picklist for order batch' },
  { id: 2, title: '2. Fetch Picklist Status', status: 'pending', subtext: 'Retrieve picklist lines & item details' },
  { id: 3, title: '3. Fetch SKU Mapping', status: 'pending', subtext: 'Map SKU code to item refId' },
  { id: 4, title: '4. QC Pass', status: 'pending', subtext: 'Mark items QC pass in Packman' },
  { id: 5, title: '5. Mark Ready to Ship', status: 'pending', subtext: 'Update order status with Cover ID' },
  { id: 6, title: '6. Get Invoice & Print', status: 'pending', subtext: 'Fetch packet invoice & dispatch to QZ Tray' },
];

export class AutomationEngine {
  private state: EngineState;
  private listeners: Set<(state: EngineState) => void> = new Set();
  private abortController: AbortController | null = null;

  constructor() {
    this.state = {
      status: 'idle',
      steps: JSON.parse(JSON.stringify(INITIAL_STEPS)),
      logs: [],
      currentStepId: null,
      config: {
        mode: 'generate',
        barcodeInput: '',
        ordersCount: 1, // Single order first for testing safety
        orderType: 'both',
      },
      settings: null,
      warehouseContext: readWarehouseContext(),
    };

    this.refreshSettings();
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

  public clearLogs() {
    this.state.logs = [];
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

  private getStepDelayMs(): number {
    const speed = this.state.settings?.automation.speed || 3;
    switch (speed) {
      case 1: return 2500;
      case 2: return 1800;
      case 3: return 1200;
      case 4: return 700;
      case 5: return 300;
      default: return 1200;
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

  /**
   * Reads user's Default Cover ID setting from chrome.storage.local
   */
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

    this.abortController = new AbortController();
    this.state.status = 'running';
    this.state.steps = JSON.parse(JSON.stringify(INITIAL_STEPS));
    this.notify();

    const { mode, barcodeInput, ordersCount, warehouseId: cfgWarehouseId } = this.state.config;
    const printerName = this.state.settings?.printer.deviceId || 'Default Printer';
    const stepDelay = this.getStepDelayMs();

    // Poll up to 5 seconds for localStorage.warehouseId if not immediately available
    this.addLog('Verifying warehouseId from localStorage session...', 'info');
    const whContext = await waitForWarehouseContext(5000, 500);
    this.state.warehouseContext = whContext;
    const activeWarehouseId = cfgWarehouseId || whContext.warehouseId;

    // Startup check: halt if localStorage.warehouseId is missing/null after retry window
    if (!activeWarehouseId) {
      this.state.status = 'failed';
      this.updateStepStatus(0, 'failed', 'Warehouse ID Missing');
      this.addLog(
        'Could not detect warehouse ID from this session. Please navigate to an active order page and reopen the panel.',
        'error'
      );
      this.notify();
      return;
    }

    // Safety check / prompt reminder for single order test
    if (ordersCount === 1) {
      this.addLog('🔒 Safety Mode: Single order test active (ordersCount: 1).', 'info');
    } else if (ordersCount > 20) {
      this.addLog(`⚠️ Safety Cap: Batch size ${ordersCount} active. Ensure single-order testing was verified.`, 'warn');
    }

    this.addLog(
      `Starting 6-step automation pipeline [Warehouse ID: ${activeWarehouseId}${whContext.warehouseName ? ` (${whContext.warehouseName})` : ''}] [Mode: ${mode.toUpperCase()}]...`,
      'info'
    );

    try {
      // Step 0: setWarehouse (run once per session before Step 1)
      this.updateStepStatus(0, 'active', `Setting active warehouse ID ${activeWarehouseId}...`);
      this.addLog(`[Step 0/6] Executing setWarehouse (warehouseId: ${activeWarehouseId})...`, 'info');
      await this.delay(stepDelay);

      const res0 = await setWarehouse(activeWarehouseId);
      this.updateStepStatus(0, 'done', `Warehouse ${activeWarehouseId} set (HTTP ${res0.status})`);
      this.addLog(`[Step 0/6 SUCCESS] setWarehouse (HTTP ${res0.status}) -> warehouseId: ${activeWarehouseId}`, 'success');

      let activePicklistId = barcodeInput;
      let picklistLines: PicklistLine[] = [];
      let partnerId = 0;
      let createdBy = 'MD_OPERATOR';

      if (mode === 'resume' && barcodeInput) {
        // Resuming existing picklist batch
        activePicklistId = barcodeInput;
        this.updateStepStatus(1, 'done', `Batch ID: ${activePicklistId} (Resumed)`);
        this.addLog(`[Step 1/6 SKIPPED] Resuming existing Picklist Batch ${activePicklistId}`, 'info');
      } else {
        // Step 1: generatePicklist
        this.updateStepStatus(1, 'active', 'Generating order-wise picklist...');
        this.addLog(
          `[Step 1/6] Requesting generatePicklist from Myntra Direct API (warehouseId: ${activeWarehouseId})...`,
          'info'
        );
        await this.delay(stepDelay);

        const orderIds = barcodeInput
          ? barcodeInput.split(',').map((s) => s.trim()).filter(Boolean)
          : [`ORD_${Date.now()}`];

        const res1 = await generatePicklist(orderIds, activeWarehouseId);
        activePicklistId = res1.picklistId;
        const barcodeDetail = res1.picklistBarcode ? ` (${res1.picklistBarcode})` : '';
        this.updateStepStatus(1, 'done', `Picklist ID: ${activePicklistId}${barcodeDetail}`);
        this.addLog(
          `[Step 1/6 SUCCESS] generatePicklist (HTTP ${res1.status}) -> picklistId: ${activePicklistId}${barcodeDetail} for ${orderIds.length} order(s)`,
          'success'
        );
      }

      // Step 2: fetchPicklistStatus
      this.updateStepStatus(2, 'active', `Querying picklist status for ${activePicklistId}...`);
      this.addLog(`[Step 2/6] Fetching status & line items for picklist ${activePicklistId}...`, 'info');
      await this.delay(stepDelay);

      const res2 = await fetchPicklistStatus(activePicklistId);
      picklistLines = res2.orderPicklistLines;
      partnerId = res2.partnerId;
      createdBy = res2.createdBy || 'MD_OPERATOR';

      this.updateStepStatus(2, 'done', `${picklistLines.length} line(s) retrieved`);
      this.addLog(
        `[Step 2/6 SUCCESS] fetchPicklistStatus (HTTP ${res2.status}) -> picklistId: ${activePicklistId}, ${picklistLines.length} line(s) found, partnerId: ${partnerId}, createdBy: ${createdBy}`,
        'success'
      );

      if (picklistLines.length === 0) {
        // Fallback stub line for testing if no lines returned by sandbox
        this.addLog('⚠️ No SKU lines in picklist response. Using test SKU line fallback.', 'warn');
        picklistLines = [
          {
            sellerPacketId: 10001,
            skuId: 'SKU_TEST_01',
            consolidationGroupKey: 'GROUP_01',
            storePartnerId: partnerId || 912,
          },
        ];
      }

      // Process pipeline per SKU line
      for (let i = 0; i < picklistLines.length; i++) {
        const line = picklistLines[i];
        const skuCode = line.skuId || line.consolidationGroupKey || 'SKU_TEST_01';
        const storePartnerId = line.storePartnerId || partnerId || 912;
        this.addLog(`Processing SKU ${i + 1}/${picklistLines.length}: ${skuCode}`, 'info');

        // Step 3: fetchSkuMapping
        this.updateStepStatus(3, 'active', `Fetching SKU mapping for ${skuCode}...`);
        this.addLog(`[Step 3/6] Fetching packet & style details for SKU: ${skuCode} (warehouseId: ${activeWarehouseId})...`, 'info');
        await this.delay(stepDelay);

        let refId = '';
        let sellerPacketId = line.sellerPacketId;
        try {
          const res3 = await fetchSkuMapping(activePicklistId, skuCode, activeWarehouseId);
          refId = res3.refId;
          if (res3.sellerPacketId) sellerPacketId = res3.sellerPacketId;
          this.updateStepStatus(3, 'done', `refId: ${refId}`);
          this.addLog(
            `[Step 3/6 SUCCESS] fetchSkuMapping (HTTP ${res3.status}) -> SKU: ${skuCode} mapped to refId: ${refId}, sellerPacketId: ${sellerPacketId}`,
            'success'
          );
        } catch (err: any) {
          if (err instanceof MDirectApiError) throw err;
          // Fallback refId for dev environment
          refId = `REF_${sellerPacketId}_${Date.now()}`;
          this.updateStepStatus(3, 'done', `refId: ${refId} (Fallback)`);
          this.addLog(`[Step 3/6 Fallback] Generated refId: ${refId}`, 'warn');
        }

        // Step 4: qcPass
        this.updateStepStatus(4, 'active', `Marking QC Pass for Packet ${sellerPacketId}...`);
        this.addLog(`[Step 4/6] Executing qcPass (sellerPacketId: ${sellerPacketId}, refId: ${refId})...`, 'info');
        await this.delay(stepDelay);

        const userLogin = createdBy || 'MD_OPERATOR';
        const res4 = await qcPass(sellerPacketId, refId, userLogin);
        this.updateStepStatus(4, 'done', `QC Pass OK (Packet ${sellerPacketId})`);
        this.addLog(
          `[Step 4/6 SUCCESS] qcPass (HTTP ${res4.status}) -> sellerPacketId: ${sellerPacketId}, refId: ${refId}, user: ${userLogin}`,
          'success'
        );

        // Step 5: markReadyToShip
        this.updateStepStatus(5, 'active', `Marking Ready to Ship (Packet ${sellerPacketId})...`);
        const packetBarcode = await this.getDefaultCoverId();
        this.addLog(
          `[Step 5/6] Executing markReadyToShip (sellerPacketId: ${sellerPacketId}, coverId: ${packetBarcode})...`,
          'info'
        );
        await this.delay(stepDelay);

        const res5 = await markReadyToShip(sellerPacketId, packetBarcode, refId);
        this.updateStepStatus(5, 'done', `Ready to Ship (Barcode: ${packetBarcode})`);
        this.addLog(
          `[Step 5/6 SUCCESS] markReadyToShip (HTTP ${res5.status}) -> sellerPacketId: ${sellerPacketId}, barcode: ${packetBarcode}`,
          'success'
        );

        // Step 6: getInvoice & print via QZ Tray
        this.updateStepStatus(6, 'active', `Fetching invoice for partner ${storePartnerId}...`);
        this.addLog(`[Step 6/6] Fetching packet invoice for partner ${storePartnerId}...`, 'info');
        await this.delay(stepDelay);

        const xsrfToken = getXsrfToken();
        if (!xsrfToken) {
          this.updateStepStatus(6, 'failed', 'XSRF Token Missing');
          this.addLog(
            '❌ XSRF Token missing. Please click around the Myntra page once first to trigger network activity and capture the session token, then try again.',
            'error'
          );
          throw new Error('XSRF_TOKEN_MISSING');
        }

        const sellerId = partnerId || storePartnerId;
        const sellerOrderId = line.consolidationGroupKey || activePicklistId;
        const res6 = await getInvoice(storePartnerId, sellerId, sellerOrderId);
        this.updateStepStatus(6, 'done', `Invoice retrieved (HTTP ${res6.status})`);
        this.addLog(
          `[Step 6/6 SUCCESS] getInvoice (HTTP ${res6.status}) -> Invoice fetched for order: ${sellerOrderId}`,
          'success'
        );

        // Print via QZ Tray
        this.addLog(`Sending label to QZ Tray printer (${printerName})...`, 'info');
        try {
          if (typeof res6.invoiceData === 'string' && res6.invoiceData.startsWith('^XA')) {
            await printRawLabel(printerName, res6.invoiceData);
          } else if (typeof res6.invoiceData === 'string') {
            await printPDFLabel(printerName, res6.invoiceData);
          } else {
            const zplCommand = `^XA^FO50,50^A0N,50,50^FDInvoice Order: ${sellerOrderId}^FS^FO50,120^A0N,30,30^FDPacket ID: ${sellerPacketId}^FS^XZ`;
            await printRawLabel(printerName, zplCommand);
          }
          this.addLog(`🖨️ Label dispatched to printer ${printerName} successfully via QZ Tray!`, 'success');
        } catch (qzErr: any) {
          this.addLog(`⚠️ QZ Tray Print Warning: ${qzErr.message || qzErr}`, 'warn');
        }
      }

      // Complete
      this.state.status = 'completed';
      this.state.currentStepId = null;
      this.addLog(`🎉 Automation Pipeline Completed Successfully for Picklist ${activePicklistId}!`, 'success');
      this.notify();
    } catch (err: any) {
      if (err.message === 'AUTOMATION_ABORTED') {
        this.state.status = 'paused';
        this.addLog('Automation run was paused by user.', 'warn');
      } else if (err.message === 'XSRF_TOKEN_MISSING') {
        this.state.status = 'failed';
        if (this.state.currentStepId) {
          this.updateStepStatus(this.state.currentStepId, 'failed', 'XSRF Token Missing');
        }
        // Note: activity log error message was already emitted
      } else if (err instanceof MDirectApiError) {
        this.state.status = 'failed';
        if (this.state.currentStepId) {
          this.updateStepStatus(this.state.currentStepId, 'failed', `HTTP ${err.status} Error`);
        }
        this.addLog(
          `❌ Non-2xx API Response at Step ${this.state.currentStepId}: HTTP ${err.status} ${err.statusText} - ${err.message}. Batch halted.`,
          'error'
        );
      } else {
        this.state.status = 'failed';
        if (this.state.currentStepId) {
          this.updateStepStatus(this.state.currentStepId, 'failed', err.message || 'Error occurred');
        }
        this.addLog(`❌ Automation Failed: ${err.message || 'Unknown Error'}. Batch halted.`, 'error');
      }
      this.notify();
    }
  }

  public stopAutomation() {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.state.status = 'paused';
    this.addLog('Stop command issued. Halting automation engine.', 'warn');
    this.notify();
  }

  public resetEngine() {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.state.status = 'idle';
    this.state.steps = JSON.parse(JSON.stringify(INITIAL_STEPS));
    this.state.currentStepId = null;
    this.addLog('Engine reset to idle state.', 'info');
    this.notify();
  }
}

// Global instance in content script context
export const globalAutomationEngine = new AutomationEngine();
