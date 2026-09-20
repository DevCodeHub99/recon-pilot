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
  netProfit: number;          // Actual Payout - COGS (Cashflow Net Profit)
  profitMarginPercent: number;// (Net Profit / Sale Amount) * 100
  isLossMaking: boolean;      // netProfit < 0
  claimReason?: string;       // Root cause reason for underpayment claim

  // OMS Guru True GST-Adjusted Profit Formula Fields:
  // Profit = Settlement Amount - COG - Tax On Invoice + TCS On Invoice + Tax On Channel Fee - Expenses + Incomes
  gstRate: number;            // e.g. 0.18 for 18%
  taxOnInvoice: number;       // Output GST liability on product invoice
  tcsCredit: number;          // TCS deducted by MP, claimable in GST cash ledger (+ credit)
  taxOnChannelFee: number;    // GST charged on MP fees, claimable as Input Tax Credit (+ ITC)
  accountingNetProfit: number;// True Accounting Profit: Settlement - COGS - TaxOnInvoice + TCS + TaxOnChannelFee
  accountingProfitMarginPercent: number; // (accountingNetProfit / Sale Amount) * 100
  isAccountingLossMaking: boolean;
}

export interface SkuCostConfig {
  sku: string;
  landedCost: number;
  gstRate?: number;           // e.g. 0.18 (18%), 0.12 (12%), 0.05 (5%), 0 (Exempt)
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
  netProfit: number;          // Cashflow profit
  profitMargin: number;
  lossMakingOrdersCount: number;
  isLossMaking: boolean;

  // True accounting profit metrics
  gstRate: number;
  taxOnInvoice: number;
  tcsCredit: number;
  taxOnChannelFee: number;
  accountingNetProfit: number;
  accountingProfitMargin: number;
  isAccountingLossMaking: boolean;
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
  netProfit: number;          // Cashflow profit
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

  // True GST-Adjusted Accounting Profit (OMS Guru standard)
  totalTaxOnInvoice: number;
  totalTcsCredit: number;
  totalTaxOnChannelFee: number;
  totalAccountingNetProfit: number;
  accountingProfitMarginPercent: number;
  accountingLossMakingOrdersCount: number;

  // Dual pipeline breakdowns (Payment Received vs Expected / Pending)
  settledOrdersCount: number;
  settledCogsUnits: number;
  settledSettlementAmount: number;
  settledCogs: number;
  settledTaxOnInvoice: number;
  settledTcsCredit: number;
  settledTaxOnChannelFee: number;
  settledOrderProfit: number;

  expectedOrdersCount: number;
  expectedCogsUnits: number;
  expectedSettlementAmount: number;
  expectedCogs: number;
  expectedTaxOnInvoice: number;
  expectedTcsCredit: number;
  expectedTaxOnChannelFee: number;
  expectedOrderProfit: number;

  // Combined Total Profit (Net Profit + Expected Profit)
  totalCombinedProfit: number;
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
  defaultGstRate: number;       // default GST rate e.g. 0.18 (18%)
  profitMode: 'accounting' | 'cashflow'; // default 'accounting'
  includeGstInExpected: boolean;// whether to deduct GST on MP fee in Expected Payout
  includeCollectionFeeInExpected: boolean;
  theme: 'dark' | 'light' | 'system';
}

