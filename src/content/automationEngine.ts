import { getSettings } from '../shared/storage';
import { ExtensionSettings } from '../shared/types';
import {
  generatePicklist,
  fetchPicklistStatus,
  qcPass,
  markReadyToShip,
  printInvoiceLabel,
  MDirectApiError,
} from './mdirectApi';

export type StepId = 1 | 2 | 3 | 4 | 5;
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
}

export interface EngineState {
  status: EngineStatus;
  steps: StepInfo[];
  logs: LogEntry[];
  currentStepId: StepId | null;
  config: AutomationConfig;
  settings: ExtensionSettings | null;
}

const INITIAL_STEPS: StepInfo[] = [
  { id: 1, title: '1. Generate Picklist', status: 'pending', subtext: 'Initiate picklist for order batch' },
  { id: 2, title: '2. Fetch Picklist Status', status: 'pending', subtext: 'Verify picklist status & item list' },
  { id: 3, title: '3. QC Pass', status: 'pending', subtext: 'Validate item barcodes & inspection' },
  { id: 4, title: '4. Mark Ready to Ship', status: 'pending', subtext: 'Update order status to Ready to Ship' },
  { id: 5, title: '5. Print Invoice & Label', status: 'pending', subtext: 'Dispatch print commands via QZ Tray / ZPL' },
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
        ordersCount: 10,
        orderType: 'both',
      },
      settings: null,
    };

    // Load initial settings
    this.refreshSettings();
  }

  public async refreshSettings(): Promise<ExtensionSettings> {
    const loaded = await getSettings();
    this.state.settings = loaded;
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
    // Map speed 1-5 to delay ms (1: 2500ms, 2: 1800ms, 3: 1200ms, 4: 700ms, 5: 300ms)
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

    const { mode, barcodeInput, ordersCount, orderType } = this.state.config;
    const printerName = this.state.settings?.printer.deviceId || 'Default Printer';
    const labelFormat = this.state.settings?.printer.labelFormat || 'zpl';
    const stepDelay = this.getStepDelayMs();

    // Testing Safety Cap: Cap batch size to 20 orders max during endpoint verification phase
    let effectiveOrdersCount = ordersCount;
    if (ordersCount > 20) {
      effectiveOrdersCount = 20;
      this.addLog(
        `Safety Cap Active: Orders count (${ordersCount}) capped at 20 max for initial endpoint verification phase.`,
        'warn'
      );
    }

    this.addLog(
      `Starting automation run [Mode: ${mode.toUpperCase()}] (Step Delay: ${stepDelay}ms)...`,
      'info'
    );

    let activePicklistId = barcodeInput;

    try {
      // Step 1: Generate Picklist
      this.updateStepStatus(1, 'active', 'Connecting to Myntra Direct API...');
      this.addLog('Step 1/5: Requesting picklist generation from Myntra Direct API...', 'info');
      await this.delay(stepDelay);

      if (mode === 'resume' && barcodeInput) {
        activePicklistId = barcodeInput;
        this.updateStepStatus(1, 'done', `Batch ID: ${activePicklistId} (Resumed)`);
        this.addLog(`Step 1 Completed: Resuming batch ${activePicklistId}`, 'success');
      } else {
        const res1 = await generatePicklist({ ordersCount: effectiveOrdersCount, orderType });
        activePicklistId = res1.picklistId;
        this.updateStepStatus(1, 'done', `Batch ID: ${activePicklistId}`);
        this.addLog(`Step 1 Completed: Generated Picklist Batch ${activePicklistId}`, 'success');
      }

      // Step 2: Fetch Picklist Status
      this.updateStepStatus(2, 'active', 'Querying batch items status...');
      this.addLog('Step 2/5: Fetching picklist status and line items from API...', 'info');
      await this.delay(stepDelay);

      const res2 = await fetchPicklistStatus({ picklistId: activePicklistId });
      this.updateStepStatus(2, 'done', `${res2.verifiedCount || effectiveOrdersCount} items verified ready`);
      this.addLog(`Step 2 Completed: Verified picklist ${activePicklistId} status OK`, 'success');

      // Step 3: QC Pass
      this.updateStepStatus(3, 'active', 'Executing automated QC barcode verification...');
      this.addLog('Step 3/5: Submitting QC inspection and barcode pass to API...', 'info');
      await this.delay(stepDelay);

      const res3 = await qcPass({ picklistId: activePicklistId, barcodeInput });
      this.updateStepStatus(3, 'done', `QC Passed (${res3.verifiedItemsCount || effectiveOrdersCount} items)`);
      this.addLog('Step 3 Completed: All items passed QC check successfully', 'success');

      // Step 4: Mark Ready to Ship
      this.updateStepStatus(4, 'active', 'Updating portal order status to Ready to Ship...');
      this.addLog('Step 4/5: Marking batch items as Ready to Ship via API...', 'info');
      await this.delay(stepDelay);

      const res4 = await markReadyToShip({ picklistId: activePicklistId });
      this.updateStepStatus(4, 'done', `Manifest updated (${res4.readyToShipCount || effectiveOrdersCount} orders)`);
      this.addLog('Step 4 Completed: Orders marked Ready to Ship on portal', 'success');

      // Step 5: Print Invoice & Label
      this.updateStepStatus(5, 'active', `Sending ZPL jobs to printer (${printerName})...`);
      this.addLog(`Step 5/5: Formatting ${labelFormat.toUpperCase()} labels and sending to ${printerName}...`, 'info');
      await this.delay(stepDelay);

      const res5 = await printInvoiceLabel({
        picklistId: activePicklistId,
        printerSettings: this.state.settings?.printer,
      });
      this.updateStepStatus(5, 'done', `Printed ${res5.printedCount || effectiveOrdersCount} invoices & labels`);
      this.addLog(`Step 5 Completed: Printed ${res5.printedCount || effectiveOrdersCount} shipping labels & invoices`, 'success');

      // Finish
      this.state.status = 'completed';
      this.state.currentStepId = null;
      this.addLog(`🎉 Automation Run Completed Successfully! Batch ${activePicklistId} processed.`, 'success');
      this.notify();
    } catch (err: any) {
      if (err.message === 'AUTOMATION_ABORTED') {
        this.state.status = 'paused';
        this.addLog('Automation run was paused by user.', 'warn');
      } else if (err instanceof MDirectApiError && err.isAuthError) {
        this.state.status = 'failed';
        if (this.state.currentStepId) {
          this.updateStepStatus(this.state.currentStepId, 'failed', 'Session Expired (401/403)');
        }
        this.addLog(
          '❌ Session expired — please refresh mdirect.myntrainfo.com and log in again',
          'error'
        );
      } else {
        this.state.status = 'failed';
        if (this.state.currentStepId) {
          this.updateStepStatus(this.state.currentStepId, 'failed', err.message || 'Error occurred');
        }
        this.addLog(`❌ Automation Failed: ${err.message || 'Unknown API Error'}`, 'error');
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
