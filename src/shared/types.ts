export interface AutomationSettings {
  isEnabled: boolean;
  autoPrint: boolean;
  autoConfirm: boolean;
  speed: number;
}

export interface PrinterSettings {
  deviceId: string;
  labelFormat: string;
  dpi: number;
  paperWidth: number;
  paperHeight: number;
}

export interface CoverIdBarcodeSettings {
  prefix: string;
  defaultCoverId: string;
  autoSubmit: boolean;
  minLength: number;
  validateCheckDigit: boolean;
}

export interface AdvancedSettings {
  developerMode: boolean;
  logLevel: 'info' | 'warn' | 'error' | 'debug';
  customEndpoint: string;
}

export interface FabPosition {
  x: number;
  y: number;
}

export interface ExtensionSettings {
  automation: AutomationSettings;
  printer: PrinterSettings;
  coverIdBarcode: CoverIdBarcodeSettings;
  advanced: AdvancedSettings;
  fabPosition: FabPosition;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  automation: {
    isEnabled: false,
    autoPrint: false,
    autoConfirm: false,
    speed: 3,
  },
  printer: {
    deviceId: '',
    labelFormat: 'zpl',
    dpi: 203,
    paperWidth: 4,
    paperHeight: 6,
  },
  coverIdBarcode: {
    prefix: 'MYN-',
    defaultCoverId: 'MYN-COVER-01',
    autoSubmit: true,
    minLength: 8,
    validateCheckDigit: false,
  },
  advanced: {
    developerMode: false,
    logLevel: 'info',
    customEndpoint: '',
  },
  fabPosition: {
    x: 20,
    y: 20,
  },
};

export type MessageType =
  | 'GET_SETTINGS'
  | 'SAVE_SETTINGS'
  | 'GET_COOKIES'
  | 'GET_TAB_STATUS'
  | 'START_AUTOMATION'
  | 'STOP_AUTOMATION'
  | 'UPDATE_FAB_POSITION'
  | 'AUTOMATION_STATUS_CHANGE'
  | 'CHECK_SUBSCRIPTION'
  | 'GET_SESSION'
  | 'LOGOUT'
  | 'GET_SELLER_CONTEXT'
  | 'SELLER_CONTEXT_UPDATED'
  | 'CHECK_CONCURRENCY_GUARD'
  | 'SET_CONCURRENCY_GUARD'
  | 'CLEAR_CONCURRENCY_GUARD';

export interface ExtensionMessage<T = any> {
  type: MessageType;
  payload?: T;
}

export interface MessageResponse<T = any> {
  success: boolean;
  error?: string;
  data?: T;
}

export interface SubscriptionInfo {
  userId: string;
  email: string;
  status: 'trial' | 'active' | 'expired';
  trialEnd: string;
  valid: boolean;
  daysLeft: number;
}

export interface SellerContext {
  status: 'CONNECTED' | 'NOT_LOGGED_IN' | 'NO_TAB' | 'ERROR';
  storePartnerId?: string;
  warehouseId?: string;
  sellerId?: string;
  error?: string;
}


