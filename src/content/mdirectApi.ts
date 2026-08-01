/**
 * API Client Module for Myntra Direct (partnersapi.myntrainfo.com)
 *
 * Implements exact captured endpoints, methods, headers, and payloads with credentials: 'include'.
 */

import { getXsrfToken } from './xsrfInterceptor';

export const BASE_DOMAIN = 'https://partnersapi.myntrainfo.com';

export class MDirectApiError extends Error {
  public status: number;
  public statusText: string;
  public isAuthError: boolean;
  public responseBody?: any;

  constructor(message: string, status: number, statusText: string, responseBody?: any) {
    super(message);
    this.name = 'MDirectApiError';
    this.status = status;
    this.statusText = statusText;
    this.isAuthError = status === 401 || status === 403;
    this.responseBody = responseBody;
  }
}

interface ApiFetchOptions extends RequestInit {
  serviceHeader?: string;
  xsrfToken?: string | null;
}

export interface ApiFetchResult<T = any> {
  status: number;
  statusText: string;
  data: T;
}

/**
 * Base fetch wrapper with credentials: 'include' and common headers.
 */
async function apiFetch<T = any>(
  endpointPath: string,
  options: ApiFetchOptions = {}
): Promise<ApiFetchResult<T>> {
  const method = (options.method || 'GET').toUpperCase();
  const url = endpointPath.startsWith('http') ? endpointPath : `${BASE_DOMAIN}${endpointPath}`;

  const headers: Record<string, string> = {
    'accept': 'application/json',
    'x-myntra-app-name': 'mdirect',
    'x-myntra-client-id': 'mdirect',
    'x-requested-with': 'XMLHttpRequest',
  };

  if (method === 'PUT') {
    headers['content-type'] = 'application/json';
  }

  if (options.serviceHeader) {
    headers['x-myntra-mdirect-service'] = options.serviceHeader;
  }

  if (options.xsrfToken) {
    headers['x-myntra-xsrf-token'] = options.xsrfToken;
  }

  if (options.headers) {
    Object.assign(headers, options.headers);
  }

  const response = await fetch(url, {
    credentials: 'include',
    ...options,
    headers,
  });

  let responseData: any = null;
  try {
    const text = await response.text();
    if (text) {
      try {
        responseData = JSON.parse(text);
      } catch {
        responseData = text;
      }
    }
  } catch (_err) {
    responseData = null;
  }

  if (!response.ok) {
    let message = `HTTP ${response.status}: ${response.statusText}`;
    if (responseData && typeof responseData === 'object') {
      message = responseData.message || responseData.error || responseData.errorMessage || message;
    } else if (typeof responseData === 'string' && responseData.trim()) {
      message = responseData;
    }
    throw new MDirectApiError(message, response.status, response.statusText, responseData);
  }

  return {
    status: response.status,
    statusText: response.statusText,
    data: responseData as T,
  };
}

/**
 * Step 0: setWarehouse(warehouseId: number)
 * Run once per automation session, before step 1
 * GET /api/mdirect/partners/setWarehouse?warehouseId={warehouseId}
 * header: x-myntra-mdirect-service: vms.partners.setWarehouse
 */
export async function setWarehouse(warehouseId: number): Promise<ApiFetchResult> {
  return await apiFetch(`/api/mdirect/partners/setWarehouse?warehouseId=${warehouseId}`, {
    method: 'GET',
    serviceHeader: 'vms.partners.setWarehouse',
  });
}

export interface GeneratePicklistResult {
  picklistId: string;
  picklistBarcode?: string;
  status: number;
  raw: any;
}

/**
 * Step 1: generatePicklist(orderIds: string[], warehouseId: number)
 * PUT /api/mdirect/orders/generatePicklistOrderWise
 * header: x-myntra-mdirect-service: genie.orders.generatePicklistOrderWise
 * body: { picklistCreationWithOrdersRequest: { uniqueGroupKeys: orderIds, priority: false }, warehouseId }
 *
 * Real response shape:
 * {
 *   "orderPickListResponse": {
 *     "status": { "statusCode": 3, "statusMessage": "Success", "statusType": "SUCCESS", "totalCount": 1 },
 *     "data": {
 *       "orderPicklist": {
 *         "id": 21111302,
 *         "barcode": "OP21111302",
 *         "orderPicklistStatus": "CREATED",
 *         "partnerId": 89315,
 *         "warehouseId": 91971,
 *         ...
 *       }
 *     }
 *   }
 * }
 */
export async function generatePicklist(
  orderIds: string[],
  warehouseId: number
): Promise<GeneratePicklistResult> {
  const res = await apiFetch('/api/mdirect/orders/generatePicklistOrderWise', {
    method: 'PUT',
    serviceHeader: 'genie.orders.generatePicklistOrderWise',
    body: JSON.stringify({
      picklistCreationWithOrdersRequest: {
        uniqueGroupKeys: orderIds,
        priority: false,
      },
      warehouseId,
    }),
  });

  // Target confirmed real capture shape
  const orderPicklist = res.data?.orderPickListResponse?.data?.orderPicklist;

  let rawId = orderPicklist?.id;
  let picklistBarcode = orderPicklist?.barcode ? String(orderPicklist.barcode) : undefined;

  // Fallbacks for general object/array shapes
  if (!rawId && rawId !== 0) {
    const dataArr = Array.isArray(res.data?.data)
      ? res.data.data
      : Array.isArray(res.data)
      ? res.data
      : [res.data];

    rawId = dataArr?.[0]?.id || res.data?.id || res.data?.picklistId;
    if (!picklistBarcode) {
      picklistBarcode = dataArr?.[0]?.barcode || res.data?.barcode;
    }
  }

  if (!rawId && rawId !== 0) {
    const rawDump = typeof res.data === 'object' ? JSON.stringify(res.data) : String(res.data);
    throw new Error(
      `Failed to extract picklistId from generatePicklist response. HTTP Status: ${res.status}. Response Body: ${rawDump}`
    );
  }

  const picklistId = String(rawId);

  return {
    picklistId,
    picklistBarcode,
    status: res.status,
    raw: res.data,
  };
}

export interface PicklistLine {
  sellerPacketId: number;
  skuId: string;
  consolidationGroupKey: string;
  storePartnerId: number;
}

export interface FetchPicklistStatusResult {
  picklistId: string;
  orderPicklistLines: PicklistLine[];
  partnerId: number;
  createdBy: string;
  status: number;
  raw: any;
}

/**
 * Step 2: fetchPicklistStatus(picklistId: string)
 * GET /api/mdirect/packets/{picklistId}
 * header: x-myntra-mdirect-service: genie.orders.getPicklist
 * extract: data[0].orderPicklistLines[] -> array of { sellerPacketId, skuId, consolidationGroupKey, storePartnerId }, data[0].partnerId, data[0].createdBy
 */
export async function fetchPicklistStatus(picklistId: string): Promise<FetchPicklistStatusResult> {
  const res = await apiFetch(`/api/mdirect/packets/${encodeURIComponent(picklistId)}`, {
    method: 'GET',
    serviceHeader: 'genie.orders.getPicklist',
  });

  const dataArr = Array.isArray(res.data?.data)
    ? res.data.data
    : Array.isArray(res.data)
    ? res.data
    : [res.data];

  const firstItem = dataArr?.[0] || res.data?.orderPicklist || {};
  const partnerId = Number(firstItem.partnerId || 0);
  const createdBy = String(firstItem.createdBy || '');

  const rawLines = firstItem.orderPicklistLines || res.data?.orderPicklistLines || [];
  const orderPicklistLines: PicklistLine[] = Array.isArray(rawLines)
    ? rawLines.map((line: any) => ({
        sellerPacketId: Number(line.sellerPacketId),
        skuId: String(line.skuId || line.skuCode || ''),
        consolidationGroupKey: String(line.consolidationGroupKey || ''),
        storePartnerId: Number(line.storePartnerId || partnerId || 0),
      }))
    : [];

  return {
    picklistId,
    orderPicklistLines,
    partnerId,
    createdBy,
    status: res.status,
    raw: res.data,
  };
}

export interface FetchSkuMappingResult {
  refId: string;
  sellerPacketId: number;
  skuId: string;
  status: number;
  raw: any;
}

/**
 * Step 3: fetchSkuMapping(picklistId: string, skuCode: string, warehouseId: number)
 * GET /api/mdirect/packets/{picklistId}/items?skuCode={skuCode}&warehouseId={warehouseId}
 * header: x-myntra-mdirect-service: genie.orders.getPacketAndStyleDetailsByPicklistAndSku
 * extract from response: data.packetInfo.packetItems[0].refId (direct field, use as-is), .sellerPacketId, .skuId
 */
export async function fetchSkuMapping(
  picklistId: string,
  skuCode: string,
  warehouseId: number
): Promise<FetchSkuMappingResult> {
  const res = await apiFetch(
    `/api/mdirect/packets/${encodeURIComponent(picklistId)}/items?skuCode=${encodeURIComponent(skuCode)}&warehouseId=${warehouseId}`,
    {
      method: 'GET',
      serviceHeader: 'genie.orders.getPacketAndStyleDetailsByPicklistAndSku',
    }
  );

  const packetInfo = res.data?.data?.packetInfo || res.data?.packetInfo || res.data;
  const packetItems = packetInfo?.packetItems || [];
  const firstItem = packetItems[0] || {};

  const refId = firstItem.refId ? String(firstItem.refId) : '';
  const sellerPacketId = Number(firstItem.sellerPacketId || 0);
  const skuId = String(firstItem.skuId || skuCode);

  if (!refId) {
    const rawDump = typeof res.data === 'object' ? JSON.stringify(res.data) : String(res.data);
    throw new Error(
      `Failed to extract refId from fetchSkuMapping response for SKU "${skuCode}". HTTP Status: ${res.status}. Response Body: ${rawDump}`
    );
  }

  return {
    refId,
    sellerPacketId,
    skuId,
    status: res.status,
    raw: res.data,
  };
}

export interface QcPassResult {
  sellerPacketId: number;
  refId: string;
  status: number;
  raw: any;
}

/**
 * Step 4: qcPass(sellerPacketId: number, refId: string, userLogin: string)
 * PUT /api/mdirect/packets/items/qcpass
 * header: x-myntra-mdirect-service: packman.orders.markItemsQCPass
 * body: { sellerPacketId, clientId: "FulfilmentOrder", packetItems: [{ refId, userLogin }] }
 */
export async function qcPass(
  sellerPacketId: number,
  refId: string,
  userLogin: string
): Promise<QcPassResult> {
  const res = await apiFetch('/api/mdirect/packets/items/qcpass', {
    method: 'PUT',
    serviceHeader: 'packman.orders.markItemsQCPass',
    body: JSON.stringify({
      sellerPacketId,
      clientId: 'FulfilmentOrder',
      packetItems: [{ refId, userLogin }],
    }),
  });

  return {
    sellerPacketId,
    refId,
    status: res.status,
    raw: res.data,
  };
}

export interface MarkReadyToShipResult {
  sellerPacketId: number;
  packetBarcode: string;
  refId: string;
  status: number;
  raw: any;
}

/**
 * Step 5: markReadyToShip(sellerPacketId: number, packetBarcode: string, refId: string)
 * PUT /api/mdirect/packets/{sellerPacketId}/ready-to-ship
 * header: x-myntra-mdirect-service: packman.orders.markReadyToDispatch
 * body: { sellerPacketId, packetBarcode, clientId: "FulfilmentOrder", packetItems: [{ refId }] }
 * packetBarcode sourced from user's Default Cover ID setting (chrome.storage.local)
 */
export async function markReadyToShip(
  sellerPacketId: number,
  packetBarcode: string,
  refId: string
): Promise<MarkReadyToShipResult> {
  const res = await apiFetch(`/api/mdirect/packets/${sellerPacketId}/ready-to-ship`, {
    method: 'PUT',
    serviceHeader: 'packman.orders.markReadyToDispatch',
    body: JSON.stringify({
      sellerPacketId,
      packetBarcode,
      clientId: 'FulfilmentOrder',
      packetItems: [{ refId }],
    }),
  });

  return {
    sellerPacketId,
    packetBarcode,
    refId,
    status: res.status,
    raw: res.data,
  };
}

export interface GetInvoiceResult {
  storePartnerId: number;
  sellerId: number;
  sellerOrderId: string;
  status: number;
  invoiceData: any;
  raw: any;
}

/**
 * Step 6: getInvoice(storePartnerId: number, sellerId: number, sellerOrderId: string)
 * GET /api/mdirect/orders/getPacketInvoice/{storePartnerId}?sellerId={sellerId}&campaignEnriched=false&sellerOrderId={sellerOrderId}
 * REQUIRES x-myntra-xsrf-token header via getXsrfToken() — if null, halt with Activity Log message asking user to click around the page once first
 */
export async function getInvoice(
  storePartnerId: number,
  sellerId: number,
  sellerOrderId: string
): Promise<GetInvoiceResult> {
  const token = getXsrfToken();
  if (!token) {
    throw new Error('XSRF_TOKEN_MISSING');
  }

  const res = await apiFetch(
    `/api/mdirect/orders/getPacketInvoice/${storePartnerId}?sellerId=${sellerId}&campaignEnriched=false&sellerOrderId=${encodeURIComponent(sellerOrderId)}`,
    {
      method: 'GET',
      xsrfToken: token,
    }
  );

  return {
    storePartnerId,
    sellerId,
    sellerOrderId,
    status: res.status,
    invoiceData: res.data,
    raw: res.data,
  };
}
