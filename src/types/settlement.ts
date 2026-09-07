export type DiscrepancyStatus = 'UNDERPAID' | 'OVERPAID' | 'RECONCILED';

export interface SettlementRecord {
  id: string;
  orderId: string;
  orderItemId: string;
  neftId?: string;
  neftType?: string;
  paymentDate: string;
  bankSettlementValue: number; // Actual net payout
  saleAmount: number;         // Customer Paid / Gross Sale
  totalOfferAmount?: number;
  myShare?: number;
  marketplaceFee: number;     // Total Flipkart fee charged
  taxes: number;              // Total taxes (GST + TCS + TDS)
  refund: number;
  commission: number;
  fixedFee: number;
  collectionFee: number;
  pickAndPackFee: number;
  shippingFee: number;
  reverseShippingFee: number;
  tcs?: number;
  tds?: number;
  gstOnMpFee?: number;
  orderDate: string;
  dispatchDate?: string;
  sku: string;
  quantity: number;
  category?: string;
  returnType: string;         // 'NA' | 'Customer Return' | 'Logistics Return'
  returnStatus?: string;
  invoiceId?: string;
  invoiceDate?: string;
}

export interface ReconciledOrder extends SettlementRecord {
  expectedPayout: number;     // Customer Paid - Commission - Shipping - Fixed Fee
  gap: number;                // Actual Payout - Expected Payout
  discrepancyStatus: DiscrepancyStatus;
  landedCost: number;         // Landed cost per unit
  cogs: number;               // Quantity * LandedCost
  netProfit: number;          // Actual Payout - COGS
  profitMarginPercent: number;// (Net Profit / Sale Amount) * 100
  isLossMaking: boolean;      // netProfit < 0
  claimReason?: string;       // Root cause reason for underpayment claim
}

export interface SkuCostConfig {
  sku: string;
  landedCost: number;
  category?: string;
  updatedAt?: string;
}

export interface SkuMetric {
  sku: string;
  category: string;
  unitsSold: number;
  unitsReturned: number;
  grossSales: number;
  totalMarketplaceFees: number;
  commission: number;
  fixedFee: number;
  shippingFee: number;
  reverseShippingFee: number;
  taxes: number;
  refunds: number;
  landedCostPerUnit: number;
  totalCogs: number;
  actualPayout: number;
  netProfit: number;
  profitMargin: number;
  lossMakingOrdersCount: number;
  isLossMaking: boolean;
}

export interface ReconciliationSummary {
  totalOrders: number;
  forwardOrders: number;
  returnOrders: number;
  grossSales: number;
  totalMarketplaceFees: number;
  totalTaxes: number;
  totalRefunds: number;
  totalCogs: number;
  actualPayout: number;
  expectedPayout: number;
  netProfit: number;
  profitMarginPercent: number;
  totalDiscrepanciesCount: number;
  underpaidCount: number;
  underpaidAmount: number;    // Absolute sum of underpaid gap
  overpaidCount: number;
  overpaidAmount: number;
  reconciledCount: number;
  reconciliationRate: number; // percentage
  lossMakingOrdersCount: number;
  lossMakingAmount: number;
}

export interface ColumnMapping {
  orderId: string;
  orderItemId: string;
  sku: string;
  saleAmount: string;
  bankSettlementValue: string;
  commission: string;
  fixedFee: string;
  shippingFee: string;
  reverseShippingFee: string;
  marketplaceFee: string;
  taxes: string;
  refund: string;
  orderDate: string;
  paymentDate: string;
  quantity: string;
  returnType: string;
}

export interface ParseResult {
  records: SettlementRecord[];
  sheets: string[];
  selectedSheet: string;
  detectedHeaderRow: number;
  columnMapping: Partial<ColumnMapping>;
  totalRows: number;
  validRows: number;
  skippedRows: number;
  duplicateRows: number;
  negativeSettlementRows: number;
  returnRows: number;
  fileName: string;
  fileSize: number;
}

export interface AppSettings {
  discrepancyThreshold: number; // default 0.50
  defaultLandedCost: number;    // default for unconfigured SKUs
  includeGstInExpected: boolean;// whether to deduct GST on MP fee in Expected Payout
  includeCollectionFeeInExpected: boolean;
  theme: 'dark' | 'light' | 'system';
}
