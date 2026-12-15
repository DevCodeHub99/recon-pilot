import {
  ApiDataPreset,
  ApiEnvironment,
  ApiFieldMapping,
  ApiProviderConfig,
  ApiSyncTestResult,
  ParseResult
} from '../types/settlement';
import { normalizeAndValidateRecords, RawSettlementInput } from './normalizer';

export const FLIPKART_ENV_BASE_URLS: Record<ApiEnvironment, string> = {
  sandbox: 'https://sandbox-api.flipkart.net',
  production: 'https://api.flipkart.net',
  custom: ''
};

export const DEFAULT_FIELD_MAPPINGS: Record<ApiDataPreset, ApiFieldMapping> = {
  flipkart_v3_shipments: {
    recordsPath: 'shipments',
    orderId: 'orderId',
    orderItemId: 'orderItemId',
    sku: 'sku',
    saleAmount: 'priceComponents.totalPrice',
    bankSettlementValue: 'priceComponents.totalPrice',
    commission: 'commission',
    fixedFee: 'fixedFee',
    shippingFee: 'shippingFee',
    reverseShippingFee: 'reverseShippingFee',
    marketplaceFee: 'marketplaceFee',
    taxes: 'taxes',
    refund: 'refund',
    quantity: 'quantity',
    returnType: 'returnType',
    orderDate: 'orderDate',
    paymentDate: 'dispatchDate',
    neftId: 'shipmentId',
    category: 'category'
  },
  flipkart_settlement_json: {
    recordsPath: 'data',
    orderId: 'orderId',
    orderItemId: 'orderItemId',
    sku: 'sku',
    saleAmount: 'saleAmount',
    bankSettlementValue: 'bankSettlementValue',
    commission: 'commission',
    fixedFee: 'fixedFee',
    shippingFee: 'shippingFee',
    reverseShippingFee: 'reverseShippingFee',
    marketplaceFee: 'marketplaceFee',
    taxes: 'taxes',
    refund: 'refund',
    quantity: 'quantity',
    returnType: 'returnType',
    orderDate: 'orderDate',
    paymentDate: 'paymentDate',
    neftId: 'neftId',
    category: 'category'
  },
  custom_json: {
    recordsPath: 'records',
    orderId: 'order_id',
    orderItemId: 'order_item_id',
    sku: 'sku',
    saleAmount: 'sale_amount',
    bankSettlementValue: 'bank_settlement_value',
    commission: 'commission',
    fixedFee: 'fixed_fee',
    shippingFee: 'shipping_fee',
    reverseShippingFee: 'reverse_shipping_fee',
    marketplaceFee: 'marketplace_fee',
    taxes: 'taxes',
    refund: 'refund',
    quantity: 'quantity',
    returnType: 'return_type',
    orderDate: 'order_date',
    paymentDate: 'payment_date',
    neftId: 'neft_id',
    category: 'category'
  }
};

export const PRESET_DEFAULTS: Record<
  ApiDataPreset,
  { endpointPath: string; httpMethod: 'GET' | 'POST'; requestBodyJson: string }
> = {
  flipkart_v3_shipments: {
    endpointPath: '/sellers/v3/shipments/filter/',
    httpMethod: 'POST',
    requestBodyJson: JSON.stringify(
      {
        filter: {
          type: 'postDispatch',
          states: ['SHIPPED', 'DELIVERED']
        },
        pagination: {
          pageSize: 20
        }
      },
      null,
      2
    )
  },
  flipkart_settlement_json: {
    endpointPath: '/sellers/v2/settlements',
    httpMethod: 'GET',
    requestBodyJson: ''
  },
  custom_json: {
    endpointPath: '/api/flipkart/settlements',
    httpMethod: 'GET',
    requestBodyJson: ''
  }
};

export const DEFAULT_API_CONFIG: ApiProviderConfig = {
  enabled: false,
  environment: 'sandbox',
  transportMode: 'builtin_proxy',
  baseUrl: FLIPKART_ENV_BASE_URLS.sandbox,
  corsProxyUrl: '',
  authMode: 'client_credentials',
  appId: '',
  appSecret: '',
  accessToken: '',
  tokenExpiresAt: undefined,
  scope: 'Seller_Api',
  preset: 'flipkart_v3_shipments',
  endpointPath: PRESET_DEFAULTS.flipkart_v3_shipments.endpointPath,
  httpMethod: PRESET_DEFAULTS.flipkart_v3_shipments.httpMethod,
  requestBodyJson: PRESET_DEFAULTS.flipkart_v3_shipments.requestBodyJson,
  customHeadersJson: '',
  maxPages: 10,
  fieldMapping: { ...DEFAULT_FIELD_MAPPINGS.flipkart_v3_shipments }
};

function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function resolveTargetUrl(baseUrl: string, path: string): string {
  const cleanBase = baseUrl.trim().replace(/\/+$/, '');
  const cleanPath = path.trim().startsWith('/') ? path.trim() : `/${path.trim()}`;
  return `${cleanBase}${cleanPath}`;
}

export function resolveEffectiveUrl(
  baseUrl: string,
  path: string,
  corsProxyUrl?: string,
  transportMode: ApiProviderConfig['transportMode'] = 'builtin_proxy'
): string {
  const targetUrl = resolveTargetUrl(baseUrl, path);
  if (transportMode === 'custom_proxy' && corsProxyUrl && corsProxyUrl.trim()) {
    const proxy = corsProxyUrl.trim().replace(/\/+$/, '');
    return `${proxy}/${targetUrl}`;
  }
  return targetUrl;
}

async function performTransportFetch(
  config: ApiProviderConfig,
  targetUrl: string,
  method: 'GET' | 'POST',
  headers: Record<string, string>,
  body?: string
): Promise<{ status: number; text: string }> {
  const mode = config.transportMode || 'builtin_proxy';

  if (mode === 'builtin_proxy') {
    const proxyRes = await fetch('/api/flipkart-proxy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        targetUrl,
        method,
        headers,
        body
      })
    });

    const text = await proxyRes.text();
    const isHtml =
      text.trim().startsWith('<') ||
      (proxyRes.headers.get('content-type') || '').toLowerCase().includes('text/html');
    if (proxyRes.status === 404 && (isHtml || !text.trim())) {
      throw new Error(
        'Built-in /api/flipkart-proxy is unavailable on static-only hosting (or restart npm run dev if running locally).'
      );
    }
    return { status: proxyRes.status, text };
  }

  const effectiveUrl =
    mode === 'custom_proxy' && config.corsProxyUrl?.trim()
      ? `${config.corsProxyUrl.trim().replace(/\/+$/, '')}/${targetUrl}`
      : targetUrl;

  const res = await fetch(effectiveUrl, {
    method,
    headers,
    body: method !== 'GET' ? body : undefined
  });
  const text = await res.text();
  return { status: res.status, text };
}

export function validateApiConfig(config: ApiProviderConfig): string[] {
  const errors: string[] = [];

  if (!config.baseUrl.trim() || !isValidHttpUrl(config.baseUrl)) {
    errors.push('Base URL must be a valid http:// or https:// URL.');
  } else if ((config.transportMode || 'builtin_proxy') === 'builtin_proxy') {
    const parsedBase = new URL(config.baseUrl.trim());
    if (
      parsedBase.protocol !== 'https:' ||
      (parsedBase.hostname !== 'api.flipkart.net' && parsedBase.hostname !== 'sandbox-api.flipkart.net')
    ) {
      errors.push(
        'Built-in /api/flipkart-proxy only permits https://api.flipkart.net or https://sandbox-api.flipkart.net. Switch Transport Mode to Direct Fetch for custom hosts.'
      );
    }
  }

  if (config.transportMode === 'custom_proxy' && (!config.corsProxyUrl || !isValidHttpUrl(config.corsProxyUrl))) {
    errors.push('Custom CORS Proxy URL must be a valid http:// or https:// URL.');
  } else if (config.corsProxyUrl && config.corsProxyUrl.trim() && !isValidHttpUrl(config.corsProxyUrl)) {
    errors.push('CORS Proxy URL must be a valid http:// or https:// URL.');
  }

  if (!config.endpointPath.trim()) {
    errors.push('API Endpoint Path is required (e.g. /sellers/v3/shipments/filter/).');
  }

  if (config.authMode === 'client_credentials') {
    if (!config.appId.trim()) errors.push('App ID is required for Client Credentials OAuth.');
    if (!config.appSecret.trim()) errors.push('App Secret is required for Client Credentials OAuth.');
  } else if (!config.accessToken.trim()) {
    errors.push('Bearer Access Token is required for Direct Token mode.');
  }

  if (config.httpMethod === 'POST' && config.requestBodyJson && config.requestBodyJson.trim()) {
    try {
      JSON.parse(config.requestBodyJson);
    } catch {
      errors.push('POST Request Body must be valid JSON.');
    }
  }

  if (config.customHeadersJson && config.customHeadersJson.trim()) {
    try {
      const parsed = JSON.parse(config.customHeadersJson);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        errors.push('Custom Headers must be a valid JSON object.');
      }
    } catch {
      errors.push('Custom Headers must be valid JSON.');
    }
  }

  if (!config.fieldMapping.orderId.trim() && !config.fieldMapping.orderItemId.trim()) {
    errors.push('Field mapping must specify at least Order ID or Order Item ID.');
  }

  return errors;
}

export function getByPath(obj: unknown, path: string): unknown {
  if (!path || !obj || typeof obj !== 'object') return undefined;
  const parts = path.split('.').filter(Boolean);
  let cur: any = obj;
  for (const part of parts) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    if (!Object.prototype.hasOwnProperty.call(cur, part)) return undefined;
    cur = cur[part];
  }
  return cur;
}

function isTokenExpired(tokenExpiresAt?: string): boolean {
  if (!tokenExpiresAt) return true;
  const ts = Date.parse(tokenExpiresAt);
  if (isNaN(ts)) return true;
  // Refresh 5 minutes before actual expiry
  return Date.now() >= ts - 5 * 60 * 1000;
}

/**
 * Fetch an OAuth access token from Flipkart's OAuth service:
 * GET /oauth-service/oauth/token?grant_type=client_credentials&scope=Seller_Api
 * Authorization: Basic base64(appId:appSecret)
 */
export async function fetchFlipkartOAuthToken(
  config: ApiProviderConfig
): Promise<{ accessToken: string; tokenExpiresAt: string }> {
  const scope = encodeURIComponent(config.scope.trim() || 'Seller_Api');
  const tokenPath = `/oauth-service/oauth/token?grant_type=client_credentials&scope=${scope}`;
  const targetUrl = resolveTargetUrl(config.baseUrl, tokenPath);

  const basicCreds = btoa(`${config.appId.trim()}:${config.appSecret.trim()}`);
  const { status, text } = await performTransportFetch(config, targetUrl, 'GET', {
    Authorization: `Basic ${basicCreds}`,
    Accept: 'application/json'
  });

  if (text.trim().startsWith('<')) {
    throw new Error(
      'Flipkart OAuth returned an HTML login page instead of JSON. Verify App ID / App Secret and Basic Auth headers.'
    );
  }

  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`OAuth endpoint returned non-JSON response (HTTP ${status}).`);
  }

  if (status < 200 || status >= 300 || !data.access_token) {
    throw new Error(
      data.error_description || data.error || `OAuth token request failed (HTTP ${status}).`
    );
  }

  // Flipkart tokens default to ~60 days (5184000s) if expires_in is omitted
  const expiresInSec = typeof data.expires_in === 'number' ? data.expires_in : 5184000;
  const tokenExpiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();

  return {
    accessToken: String(data.access_token),
    tokenExpiresAt
  };
}

/**
 * Extract raw items from any JSON response (array root, dot-path, or Flipkart v3 shipments with nested orderItems)
 * and pass them through the canonical SSOT normalizer.
 */
export function normalizeApiPayload(
  payload: unknown,
  config: ApiProviderConfig
): ReturnType<typeof normalizeAndValidateRecords> {
  const mapping = config.fieldMapping;
  let container: unknown = payload;

  if (mapping.recordsPath.trim()) {
    container = getByPath(payload, mapping.recordsPath.trim());
  }

  if (!Array.isArray(container)) {
    throw new Error(
      mapping.recordsPath.trim()
        ? `Expected an array at JSON path "${mapping.recordsPath}", but received ${typeof container}.`
        : 'Expected JSON response root to be an array when Records Path is empty.'
    );
  }

  // Flatten Flipkart v3 shipments if items contain nested orderItems[]
  const flatItems: any[] = [];
  for (const item of container) {
    if (item && typeof item === 'object' && Array.isArray((item as any).orderItems)) {
      const parent = item as any;
      for (const orderItem of parent.orderItems) {
        if (!orderItem || typeof orderItem !== 'object') continue;
        flatItems.push({
          ...parent,
          ...orderItem,
          shipmentId: parent.shipmentId,
          dispatchDate:
            parent.dispatchDate ||
            orderItem.dispatchDate ||
            parent.updatedAt ||
            parent.dispatchByDate
        });
      }
    } else {
      flatItems.push(item);
    }
  }

  const rawInputs: RawSettlementInput[] = flatItems.map((item, idx) => ({
    id: `api_${idx}_${getByPath(item, mapping.orderId) || ''}`,
    orderId: getByPath(item, mapping.orderId),
    orderItemId: getByPath(item, mapping.orderItemId),
    sku: getByPath(item, mapping.sku),
    saleAmount: getByPath(item, mapping.saleAmount),
    bankSettlementValue: getByPath(item, mapping.bankSettlementValue),
    commission: getByPath(item, mapping.commission),
    fixedFee: getByPath(item, mapping.fixedFee),
    shippingFee: getByPath(item, mapping.shippingFee),
    reverseShippingFee: getByPath(item, mapping.reverseShippingFee),
    marketplaceFee: getByPath(item, mapping.marketplaceFee),
    taxes: getByPath(item, mapping.taxes),
    refund: getByPath(item, mapping.refund),
    quantity: getByPath(item, mapping.quantity),
    returnType: getByPath(item, mapping.returnType),
    orderDate: getByPath(item, mapping.orderDate),
    paymentDate: getByPath(item, mapping.paymentDate),
    neftId: getByPath(item, mapping.neftId),
    category: getByPath(item, mapping.category)
  }));

  return normalizeAndValidateRecords(rawInputs, 'api');
}

async function executeApiRequest(
  config: ApiProviderConfig,
  bearerToken: string,
  overrideUrl?: string,
  overrideMethod?: 'GET' | 'POST'
): Promise<{ status: number; json: unknown }> {
  const targetUrl = overrideUrl || resolveTargetUrl(config.baseUrl, config.endpointPath);
  const method = overrideMethod || config.httpMethod;
  const customHeaders: Record<string, string> =
    config.customHeadersJson && config.customHeadersJson.trim()
      ? JSON.parse(config.customHeadersJson)
      : {};

  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `Bearer ${bearerToken}`,
    ...customHeaders
  };

  let body: string | undefined;
  if (method === 'POST') {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    if (!overrideUrl && config.requestBodyJson && config.requestBodyJson.trim()) {
      body = config.requestBodyJson;
    }
  }

  const { status, text } = await performTransportFetch(
    config,
    targetUrl,
    method,
    headers,
    body
  );
  if (text.trim().startsWith('<')) {
    throw new Error(
      `Endpoint returned HTML instead of JSON (HTTP ${status}). Check endpoint path, token, or transport mode.`
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Endpoint returned non-JSON response (HTTP ${status}).`);
  }

  return { status, json };
}

/**
 * Test connection & preview normalized records, or execute a full live sync.
 */
export async function syncFromApiProvider(config: ApiProviderConfig): Promise<{
  parseResult: ParseResult;
  testResult: ApiSyncTestResult;
  updatedConfig: ApiProviderConfig;
}> {
  const validationErrors = validateApiConfig(config);
  if (validationErrors.length > 0) {
    throw new Error(validationErrors[0]);
  }

  let activeToken = config.accessToken.trim();
  let tokenExpiresAt = config.tokenExpiresAt;
  let tokenAcquired = false;

  if (
    config.authMode === 'client_credentials' &&
    (!activeToken || isTokenExpired(tokenExpiresAt))
  ) {
    const tokenRes = await fetchFlipkartOAuthToken(config);
    activeToken = tokenRes.accessToken;
    tokenExpiresAt = tokenRes.tokenExpiresAt;
    tokenAcquired = true;
  }

  let { status, json } = await executeApiRequest(config, activeToken);

  // Automatic 401 retry using client_credentials if possible
  if (status === 401 && config.authMode === 'client_credentials') {
    const tokenRes = await fetchFlipkartOAuthToken(config);
    activeToken = tokenRes.accessToken;
    tokenExpiresAt = tokenRes.tokenExpiresAt;
    tokenAcquired = true;
    const retry = await executeApiRequest(config, activeToken);
    status = retry.status;
    json = retry.json;
  }

  if (status < 200 || status >= 300) {
    const errMsg =
      (json as any)?.message || (json as any)?.error_description || (json as any)?.error || `HTTP ${status}`;
    throw new Error(`API request failed (${status}): ${errMsg}`);
  }

  // Follow Flipkart cursor pagination (hasMore + nextPageUrl) up to user-configured maxPages
  let mergedJson: any = json;
  if (
    json &&
    typeof json === 'object' &&
    Array.isArray((json as any).shipments) &&
    (json as any).hasMore &&
    typeof (json as any).nextPageUrl === 'string'
  ) {
    const allShipments = [...(json as any).shipments];
    let nextUrl: string | undefined = (json as any).nextPageUrl;
    let page = 1;
    const maxPages = Math.max(1, Math.min(100, Number(config.maxPages) || 10));

    while (nextUrl && page < maxPages) {
      const resolvedNext = nextUrl.startsWith('http')
        ? nextUrl
        : resolveTargetUrl(config.baseUrl, nextUrl);
      const nextRes = await executeApiRequest(config, activeToken, resolvedNext, 'GET');
      if (nextRes.status < 200 || nextRes.status >= 300) break;
      const nextObj = nextRes.json as any;
      if (!nextObj || !Array.isArray(nextObj.shipments) || nextObj.shipments.length === 0) break;
      allShipments.push(...nextObj.shipments);
      nextUrl = nextObj.hasMore && typeof nextObj.nextPageUrl === 'string' ? nextObj.nextPageUrl : undefined;
      page++;
    }

    mergedJson = { ...(json as any), shipments: allShipments };
  }

  const normalized = normalizeApiPayload(mergedJson, config);
  const nowIso = new Date().toISOString();

  const updatedConfig: ApiProviderConfig = {
    ...config,
    accessToken: activeToken,
    tokenExpiresAt,
    lastSyncAt: nowIso,
    lastSyncStatus: 'SUCCESS',
    lastSyncMessage: `Synced ${normalized.validRows} records (${normalized.skippedRows} skipped)`,
    lastSyncCount: normalized.validRows
  };

  const parseResult: ParseResult = {
    records: normalized.records,
    sheets: [`API:${config.environment.toUpperCase()}`],
    selectedSheet: config.endpointPath,
    detectedHeaderRow: 1,
    columnMapping: {
      orderId: config.fieldMapping.orderId,
      orderItemId: config.fieldMapping.orderItemId,
      sku: config.fieldMapping.sku,
      saleAmount: config.fieldMapping.saleAmount,
      bankSettlementValue: config.fieldMapping.bankSettlementValue
    },
    totalRows: normalized.totalRows,
    validRows: normalized.validRows,
    skippedRows: normalized.skippedRows,
    duplicateRows: normalized.duplicateRows,
    negativeSettlementRows: normalized.negativeSettlementRows,
    returnRows: normalized.returnRows,
    fileName: `${config.environment.toUpperCase()} API (${config.endpointPath})`,
    fileSize: JSON.stringify(json).length
  };

  const testResult: ApiSyncTestResult = {
    ok: true,
    statusCode: status,
    message: `Connected (HTTP ${status}) — normalized ${normalized.validRows} valid records.`,
    tokenAcquired,
    tokenExpiresAt,
    rawCount: normalized.totalRows,
    validCount: normalized.validRows,
    skippedCount: normalized.skippedRows,
    duplicateCount: normalized.duplicateRows,
    sampleRecords: normalized.records.slice(0, 5),
    validationWarnings: normalized.validationWarnings
  };

  return { parseResult, testResult, updatedConfig };
}

/**
 * Sample Flipkart Sandbox JSON payload for dry-run mapping verification without network calls.
 */
export const SAMPLE_FLIPKART_SANDBOX_PAYLOAD = {
  shipments: [
    {
      shipmentId: 'FK-SBX-SHP-1001',
      dispatchDate: '2026-12-10',
      orderItems: [
        {
          orderId: 'OD432100001',
          orderItemId: 'OI432100001',
          sku: 'D7 Men-Watches',
          quantity: 1,
          orderDate: '2026-12-09',
          returnType: 'NA',
          category: 'Watches',
          priceComponents: {
            sellingPrice: 499,
            totalPrice: 382.5
          },
          commission: 49.9,
          fixedFee: 18,
          shippingFee: 48.6,
          reverseShippingFee: 0,
          taxes: 18.2,
          refund: 0
        },
        {
          orderId: 'OD432100002',
          orderItemId: 'OI432100002',
          sku: 'D3_BLK',
          quantity: 2,
          orderDate: '2026-12-09',
          returnType: 'NA',
          category: 'Watches',
          priceComponents: {
            sellingPrice: 898,
            totalPrice: 675.0
          },
          commission: 89.8,
          fixedFee: 36,
          shippingFee: 65,
          reverseShippingFee: 0,
          taxes: 32.4,
          refund: 0
        }
      ]
    }
  ]
};
