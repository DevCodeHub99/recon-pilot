import * as XLSX from 'xlsx';
import { ParseResult, ColumnMapping } from '../types/settlement';
import { normalizeAndValidateRecords, RawSettlementInput } from './normalizer';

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
  reverseShippingFee: [
    'reverse shipping fee (rs.)',
    'reverse shipping fee',
    'reverse shipping fee (rs)',
    'reverse shipping'
  ],
  shippingFee: ['shipping fee (rs.)', 'shipping fee', 'shipping fee (rs)', 'forward shipping fee'],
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

  const rawInputs: RawSettlementInput[] = [];

  // Process data rows starting after detected header row
  for (let r = headerRowIndex + 1; r < rawRows.length; r++) {
    const row = rawRows[r] || [];
    rawInputs.push({
      id: `${parseString(mapping.orderId !== undefined ? row[mapping.orderId] : '')}_${parseString(mapping.orderItemId !== undefined ? row[mapping.orderItemId] : '')}_${r}`,
      orderId: mapping.orderId !== undefined ? row[mapping.orderId] : '',
      orderItemId: mapping.orderItemId !== undefined ? row[mapping.orderItemId] : '',
      sku: mapping.sku !== undefined ? row[mapping.sku] : '',
      saleAmount: mapping.saleAmount !== undefined ? row[mapping.saleAmount] : 0,
      bankSettlementValue:
        mapping.bankSettlementValue !== undefined ? row[mapping.bankSettlementValue] : 0,
      commission: mapping.commission !== undefined ? row[mapping.commission] : 0,
      fixedFee: mapping.fixedFee !== undefined ? row[mapping.fixedFee] : 0,
      shippingFee: mapping.shippingFee !== undefined ? row[mapping.shippingFee] : 0,
      reverseShippingFee:
        mapping.reverseShippingFee !== undefined ? row[mapping.reverseShippingFee] : 0,
      marketplaceFee:
        mapping.marketplaceFee !== undefined ? row[mapping.marketplaceFee] : undefined,
      taxes: mapping.taxes !== undefined ? row[mapping.taxes] : 0,
      refund: mapping.refund !== undefined ? row[mapping.refund] : 0,
      quantity: mapping.quantity !== undefined ? row[mapping.quantity] : 1,
      returnType: mapping.returnType !== undefined ? row[mapping.returnType] : 'NA',
      orderDate: mapping.orderDate !== undefined ? row[mapping.orderDate] : undefined,
      paymentDate: mapping.paymentDate !== undefined ? row[mapping.paymentDate] : undefined
    });
  }

  const normalized = normalizeAndValidateRecords(rawInputs, 'xls');

  return {
    records: normalized.records,
    sheets,
    selectedSheet: targetSheetName,
    detectedHeaderRow: headerRowIndex + 1, // 1-based index for human readability
    columnMapping: headerNames,
    totalRows: normalized.totalRows,
    validRows: normalized.validRows,
    skippedRows: normalized.skippedRows,
    duplicateRows: normalized.duplicateRows,
    negativeSettlementRows: normalized.negativeSettlementRows,
    returnRows: normalized.returnRows,
    fileName: file.name,
    fileSize: file.size
  };
}
