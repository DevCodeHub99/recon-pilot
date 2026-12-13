import { SettlementRecord } from '../types/settlement';

export interface RawSettlementInput {
  id?: unknown;
  orderId?: unknown;
  orderItemId?: unknown;
  neftId?: unknown;
  neftType?: unknown;
  paymentDate?: unknown;
  bankSettlementValue?: unknown;
  saleAmount?: unknown;
  totalOfferAmount?: unknown;
  myShare?: unknown;
  marketplaceFee?: unknown;
  taxes?: unknown;
  refund?: unknown;
  commission?: unknown;
  fixedFee?: unknown;
  collectionFee?: unknown;
  pickAndPackFee?: unknown;
  shippingFee?: unknown;
  reverseShippingFee?: unknown;
  tcs?: unknown;
  tds?: unknown;
  gstOnMpFee?: unknown;
  orderDate?: unknown;
  dispatchDate?: unknown;
  sku?: unknown;
  quantity?: unknown;
  category?: unknown;
  returnType?: unknown;
  returnStatus?: unknown;
  invoiceId?: unknown;
  invoiceDate?: unknown;
}

export interface NormalizationOutcome {
  records: SettlementRecord[];
  totalRows: number;
  validRows: number;
  skippedRows: number;
  duplicateRows: number;
  negativeSettlementRows: number;
  returnRows: number;
  validationWarnings: string[];
}

const MAX_WARNINGS = 20;

export function parseFiniteNumber(val: unknown, defaultVal: number = 0): number {
  if (val === null || val === undefined || val === '') return defaultVal;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? Math.round(val * 100) / 100 : defaultVal;
  }
  const clean = String(val)
    .replace(/[₹,\s]/g, '')
    .replace(/^rs\.?/i, '')
    .trim();
  if (!clean) return defaultVal;
  const num = parseFloat(clean);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : defaultVal;
}

export function parseCleanString(val: unknown, defaultVal: string = ''): string {
  if (val === null || val === undefined) return defaultVal;
  const s = String(val).trim();
  return s || defaultVal;
}

export function normalizeDateString(val: unknown, fallback?: string): string {
  const defaultDate = fallback || new Date().toISOString().split('T')[0];
  if (val === null || val === undefined || val === '') return defaultDate;
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toISOString().split('T')[0];
  }
  const str = String(val).trim();
  if (!str) return defaultDate;
  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  // ISO timestamp
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) return str.split('T')[0];
  const parsed = Date.parse(str);
  if (!isNaN(parsed)) {
    return new Date(parsed).toISOString().split('T')[0];
  }
  return str;
}

/**
 * Canonical Single-Source-of-Truth (SSOT) normalizer & validator.
 * Guarantees identical SettlementRecord structure and numeric invariants
 * across Excel/CSV uploads and Live Flipkart/Custom API responses.
 */
export function normalizeAndValidateRecords(
  rawItems: RawSettlementInput[],
  sourcePrefix: string = 'rec'
): NormalizationOutcome {
  const records: SettlementRecord[] = [];
  const seenKeys = new Set<string>();
  const validationWarnings: string[] = [];

  let duplicateRows = 0;
  let skippedRows = 0;
  let negativeSettlementRows = 0;
  let returnRows = 0;

  const pushWarning = (msg: string) => {
    if (validationWarnings.length < MAX_WARNINGS) {
      validationWarnings.push(msg);
    }
  };

  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i] || {};
    const rawOrderId = parseCleanString(raw.orderId);
    const rawOrderItemId = parseCleanString(raw.orderItemId);

    const orderId = rawOrderId || rawOrderItemId;
    if (!orderId) {
      skippedRows++;
      pushWarning(`Row ${i + 1}: Skipped because both Order ID and Order Item ID are missing.`);
      continue;
    }

    const orderItemId = rawOrderItemId || orderId;
    const sku = parseCleanString(raw.sku, 'UNKNOWN-SKU');
    if (sku === 'UNKNOWN-SKU') {
      pushWarning(`Row ${i + 1} (${orderId}): Missing SKU; defaulted to UNKNOWN-SKU.`);
    }

    const uniqueKey = `${orderId}_${orderItemId}_${sku}`;
    if (seenKeys.has(uniqueKey)) {
      duplicateRows++;
    }
    seenKeys.add(uniqueKey);

    const bankSettlementValue = parseFiniteNumber(raw.bankSettlementValue, 0);
    const saleAmount = parseFiniteNumber(raw.saleAmount, 0);
    const commission = parseFiniteNumber(raw.commission, 0);
    const fixedFee = parseFiniteNumber(raw.fixedFee, 0);
    const shippingFee = parseFiniteNumber(raw.shippingFee, 0);
    const reverseShippingFee = parseFiniteNumber(raw.reverseShippingFee, 0);
    const collectionFee = parseFiniteNumber(raw.collectionFee, 0);
    const pickAndPackFee = parseFiniteNumber(raw.pickAndPackFee, 0);

    const explicitMpFee = parseFiniteNumber(raw.marketplaceFee, NaN);
    const marketplaceFee = Number.isFinite(explicitMpFee)
      ? explicitMpFee
      : Math.round((commission + fixedFee + shippingFee + reverseShippingFee) * 100) / 100;

    const taxes = parseFiniteNumber(raw.taxes, 0);
    const refund = parseFiniteNumber(raw.refund, 0);
    const tcs = raw.tcs !== undefined ? parseFiniteNumber(raw.tcs, 0) : undefined;
    const tds = raw.tds !== undefined ? parseFiniteNumber(raw.tds, 0) : undefined;
    const gstOnMpFee =
      raw.gstOnMpFee !== undefined ? parseFiniteNumber(raw.gstOnMpFee, 0) : undefined;

    const rawQty = parseFiniteNumber(raw.quantity, 1);
    const quantity = Math.max(1, Math.round(rawQty));

    const returnType = parseCleanString(raw.returnType, 'NA');
    const orderDate = normalizeDateString(raw.orderDate);
    const paymentDate = normalizeDateString(raw.paymentDate, orderDate);

    if (bankSettlementValue < 0) {
      negativeSettlementRows++;
    }
    if (returnType !== 'NA' && returnType !== '') {
      returnRows++;
    }

    const record: SettlementRecord = {
      id: parseCleanString(raw.id) || `${sourcePrefix}_${orderId}_${orderItemId}_${i}`,
      orderId,
      orderItemId,
      neftId: parseCleanString(raw.neftId) || undefined,
      neftType: parseCleanString(raw.neftType) || undefined,
      paymentDate,
      bankSettlementValue,
      saleAmount,
      marketplaceFee,
      taxes,
      refund,
      commission,
      fixedFee,
      collectionFee,
      pickAndPackFee,
      shippingFee,
      reverseShippingFee,
      ...(tcs !== undefined ? { tcs } : {}),
      ...(tds !== undefined ? { tds } : {}),
      ...(gstOnMpFee !== undefined ? { gstOnMpFee } : {}),
      orderDate,
      dispatchDate: parseCleanString(raw.dispatchDate) || undefined,
      sku,
      quantity,
      category: parseCleanString(raw.category) || undefined,
      returnType: returnType || 'NA',
      returnStatus: parseCleanString(raw.returnStatus) || undefined,
      invoiceId: parseCleanString(raw.invoiceId) || undefined,
      invoiceDate: parseCleanString(raw.invoiceDate) || undefined
    };

    records.push(record);
  }

  return {
    records,
    totalRows: rawItems.length,
    validRows: records.length,
    skippedRows,
    duplicateRows,
    negativeSettlementRows,
    returnRows,
    validationWarnings
  };
}
