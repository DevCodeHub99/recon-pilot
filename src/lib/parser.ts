import * as XLSX from 'xlsx';
import { SettlementRecord, ParseResult, ColumnMapping } from '../types/settlement';

// Alias dictionary for intelligent Flipkart column mapping
const COLUMN_ALIASES: Record<keyof ColumnMapping, string[]> = {
  orderId: ['order id', 'orderid', 'order_id', 'order no', 'suborder id'],
  orderItemId: ['order item id', 'orderitemid', 'order_item_id', 'item id'],
  sku: ['seller sku', 'sku', 'product sku', 'fsn', 'seller_sku', 'item sku'],
  saleAmount: [
    'sale amount (rs.)',
    'sale amount',
    'customer paid',
    'sale amount (rs)',
    'item price',
    'gross sales'
  ],
  bankSettlementValue: [
    'bank settlement value (rs.) = sum(j:r)',
    'bank settlement value (rs.)',
    'bank settlement value',
    'net settlement',
    'settlement value',
    'bank settlement value (rs) = sum(j:r)',
    'net amount'
  ],
  commission: ['commission (rs.)', 'commission', 'commission (rs)', 'commission fee'],
  fixedFee: ['fixed fee  (rs.)', 'fixed fee (rs.)', 'fixed fee', 'fixed fee (rs)'],
  shippingFee: ['shipping fee (rs.)', 'shipping fee', 'shipping fee (rs)', 'forward shipping fee'],
  reverseShippingFee: [
    'reverse shipping fee (rs.)',
    'reverse shipping fee',
    'reverse shipping fee (rs)',
    'reverse shipping'
  ],
  marketplaceFee: [
    'marketplace fee (rs.) = sum (v:ai)',
    'marketplace fee (rs.)',
    'marketplace fee',
    'total marketplace fee'
  ],
  taxes: ['taxes (rs.)', 'taxes', 'taxes (rs)', 'total taxes', 'tax'],
  refund: ['refund (rs.)', 'refund', 'refund (rs)', 'refund amount'],
  orderDate: ['order date', 'ordered date', 'order_date'],
  paymentDate: ['payment date', 'settlement date', 'neft date', 'payment_date'],
  quantity: ['quantity', 'qty', 'units', 'item quantity'],
  returnType: ['return type', 'return_type', 'return category']
};

function normalizeHeaderName(name: string): string {
  if (!name) return '';
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[\n\r\t]/g, '');
}

/**
 * Scan sheet rows to detect header row and match columns
 */
function detectHeaders(
  rows: any[][]
): {
  headerRowIndex: number;
  mapping: Partial<Record<keyof ColumnMapping, number>>;
  headerNames: Record<keyof ColumnMapping, string>;
} {
  let bestScore = -1;
  let bestRowIndex = 1; // standard Flipkart files have headers in row index 1 (Row 2 in Excel)
  let bestMapping: Partial<Record<keyof ColumnMapping, number>> = {};
  let bestHeaderNames: Partial<Record<keyof ColumnMapping, string>> = {};

  const maxScanRows = Math.min(rows.length, 10);

  for (let r = 0; r < maxScanRows; r++) {
    const row = rows[r] || [];
    let matchCount = 0;
    const currentMapping: Partial<Record<keyof ColumnMapping, number>> = {};
    const currentHeaderNames: Partial<Record<keyof ColumnMapping, string>> = {};

    for (let c = 0; c < row.length; c++) {
      const cellVal = normalizeHeaderName(String(row[c] || ''));
      if (!cellVal) continue;

      for (const [key, aliases] of Object.entries(COLUMN_ALIASES) as [
        keyof ColumnMapping,
        string[]
      ][]) {
        if (currentMapping[key] !== undefined) continue;

        const isMatch = aliases.some(
          (alias) => cellVal === alias || cellVal.startsWith(alias) || cellVal.includes(alias)
        );

        if (isMatch) {
          currentMapping[key] = c;
          currentHeaderNames[key] = String(row[c]).trim();
          matchCount++;
          break;
        }
      }
    }

    // Must at least match Order ID or SKU or Sale Amount
    if (
      (currentMapping.orderId !== undefined || currentMapping.sku !== undefined) &&
      matchCount > bestScore
    ) {
      bestScore = matchCount;
      bestRowIndex = r;
      bestMapping = currentMapping;
      bestHeaderNames = currentHeaderNames;
    }
  }

  return {
    headerRowIndex: bestRowIndex,
    mapping: bestMapping,
    headerNames: bestHeaderNames as Record<keyof ColumnMapping, string>
  };
}

function parseNumber(val: any, defaultVal: number = 0): number {
  if (val === null || val === undefined || val === '') return defaultVal;
  if (typeof val === 'number') return isNaN(val) ? defaultVal : val;
  const clean = String(val).replace(/,/g, '').trim();
  const num = parseFloat(clean);
  return isNaN(num) ? defaultVal : num;
}

function parseString(val: any, defaultVal: string = ''): string {
  if (val === null || val === undefined) return defaultVal;
  return String(val).trim();
}

/**
 * Parse an uploaded Excel or CSV file buffer
 */
export async function parseSettlementFile(
  file: File,
  preferredSheet?: string
): Promise<ParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: true,
    raw: false,
    dateNF: 'yyyy-mm-dd'
  });

  const sheets = workbook.SheetNames;
  if (!sheets || sheets.length === 0) {
    throw new Error('The uploaded workbook contains no sheets.');
  }

  // Automatic sheet detection: prefer sheet with 'order' in name
  let targetSheetName = preferredSheet || '';
  if (!targetSheetName || !sheets.includes(targetSheetName)) {
    const ordersSheet = sheets.find((s) => s.toLowerCase().includes('order'));
    targetSheetName = ordersSheet || sheets[0];
  }

  const sheet = workbook.Sheets[targetSheetName];
  if (!sheet) {
    throw new Error(`Sheet "${targetSheetName}" could not be read.`);
  }

  // Convert to 2D array
  const rawRows: any[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    blankrows: false
  });

  if (rawRows.length === 0) {
    throw new Error(`Sheet "${targetSheetName}" is empty.`);
  }

  const { headerRowIndex, mapping, headerNames } = detectHeaders(rawRows);

  if (mapping.orderId === undefined && mapping.sku === undefined) {
    throw new Error(
      'Could not detect standard Flipkart settlement columns (Order ID or SKU missing). Please ensure you uploaded a valid Flipkart settlement report.'
    );
  }

  const records: SettlementRecord[] = [];
  const seenIds = new Set<string>();
  let duplicateCount = 0;
  let skippedCount = 0;
  let negativeCount = 0;
  let returnCount = 0;

  // Process data rows starting after detected header row
  for (let r = headerRowIndex + 1; r < rawRows.length; r++) {
    const row = rawRows[r] || [];

    const orderId = mapping.orderId !== undefined ? parseString(row[mapping.orderId]) : '';
    if (!orderId) {
      skippedCount++;
      continue;
    }

    const orderItemId =
      mapping.orderItemId !== undefined
        ? parseString(row[mapping.orderItemId], orderId)
        : orderId;

    const sku =
      mapping.sku !== undefined
        ? parseString(row[mapping.sku], 'UNKNOWN-SKU')
        : 'UNKNOWN-SKU';

    const uniqueKey = `${orderId}_${orderItemId}_${sku}`;
    if (seenIds.has(uniqueKey)) {
      duplicateCount++;
    }
    seenIds.add(uniqueKey);

    const bankSettlementValue =
      mapping.bankSettlementValue !== undefined
        ? parseNumber(row[mapping.bankSettlementValue])
        : 0;

    const saleAmount =
      mapping.saleAmount !== undefined ? parseNumber(row[mapping.saleAmount]) : 0;

    const commission =
      mapping.commission !== undefined ? parseNumber(row[mapping.commission]) : 0;

    const fixedFee =
      mapping.fixedFee !== undefined ? parseNumber(row[mapping.fixedFee]) : 0;

    const shippingFee =
      mapping.shippingFee !== undefined ? parseNumber(row[mapping.shippingFee]) : 0;

    const reverseShippingFee =
      mapping.reverseShippingFee !== undefined
        ? parseNumber(row[mapping.reverseShippingFee])
        : 0;

    const marketplaceFee =
      mapping.marketplaceFee !== undefined
        ? parseNumber(row[mapping.marketplaceFee])
        : commission + fixedFee + shippingFee + reverseShippingFee;

    const taxes = mapping.taxes !== undefined ? parseNumber(row[mapping.taxes]) : 0;
    const refund = mapping.refund !== undefined ? parseNumber(row[mapping.refund]) : 0;

    const quantity =
      mapping.quantity !== undefined
        ? Math.max(1, Math.round(parseNumber(row[mapping.quantity], 1)))
        : 1;

    const returnType =
      mapping.returnType !== undefined
        ? parseString(row[mapping.returnType], 'NA')
        : 'NA';

    const orderDate =
      mapping.orderDate !== undefined
        ? parseString(row[mapping.orderDate])
        : new Date().toISOString().split('T')[0];

    const paymentDate =
      mapping.paymentDate !== undefined
        ? parseString(row[mapping.paymentDate])
        : orderDate;

    if (bankSettlementValue < 0) {
      negativeCount++;
    }

    if (returnType !== 'NA' && returnType !== '') {
      returnCount++;
    }

    records.push({
      id: `${orderId}_${orderItemId}_${r}`,
      orderId,
      orderItemId,
      sku,
      saleAmount,
      bankSettlementValue,
      commission,
      fixedFee,
      shippingFee,
      reverseShippingFee,
      marketplaceFee,
      taxes,
      refund,
      quantity,
      returnType: returnType || 'NA',
      orderDate,
      paymentDate,
      collectionFee: 0,
      pickAndPackFee: 0
    });
  }

  return {
    records,
    sheets,
    selectedSheet: targetSheetName,
    detectedHeaderRow: headerRowIndex + 1, // 1-based index for human readability
    columnMapping: headerNames,
    totalRows: rawRows.length - (headerRowIndex + 1),
    validRows: records.length,
    skippedRows: skippedCount,
    duplicateRows: duplicateCount,
    negativeSettlementRows: negativeCount,
    returnRows: returnCount,
    fileName: file.name,
    fileSize: file.size
  };
}
