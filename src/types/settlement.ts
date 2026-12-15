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

  // Global Standard: True GST-Adjusted Net Profit (OMS Guru / UniReco / EasyReco standard)
  // True Net Profit = Settlement Amount - COG - Tax On Invoice + TCS On Invoice + Tax On Channel Fee - Expenses + Incomes
  netProfit: number;          // True Net Profit (SSOT)
  profitMarginPercent: number;// (True Net Profit / Sale Amount) * 100
  isLossMaking: boolean;      // True Net Profit < 0
  claimReason?: string;       // Root cause reason for underpayment claim

  // Dispute & Claim Tracking (Flipkart SPF Claims)
  disputeStatus?: DisputeClaimStatus;
  disputeTicketId?: string;
  disputeNotes?: string;

  // Cost Configuration Metadata
  isCustomCostConfigured?: boolean;
  costSource?: 'catalog' | 'default' | 'category_inferred';

  // Tax Breakdown Components
  gstRate: number;            // e.g. 0.18 for 18%
  taxOnInvoice: number;       // Output GST liability on product invoice (- deduction)
  tcsCredit: number;          // TCS deducted by MP, claimable in GST cash ledger (+ credit)
  taxOnChannelFee: number;    // GST charged on MP fees, claimable as Input Tax Credit (+ ITC)
  netTaxImpact: number;       // Output GST - TCS - ITC (Net tax payable to Government)

  // Secondary cashflow reference (for audit comparison)
  cashflowProfit: number;     // Actual Payout - COGS
  cashflowProfitMarginPercent: number;
}

export type DisputeClaimStatus = 'NEW' | 'CLAIM_RAISED' | 'UNDER_REVIEW' | 'RESOLVED';
export type ImportMode = 'REPLACE' | 'APPEND';
export type DatasetOrigin = 'demo' | 'excel' | 'api' | 'empty';

export interface MasterSkuCatalogEntry {
  sku: string;
  landedCost: number;
  gstRate: number;
  packagingCost?: number;
  category?: string;
  updatedAt: string;
  source?: 'manual' | 'bulk_import' | 'auto_mapped' | 'category_inferred' | 'default';
}

export interface AutoMappingSummary {
  totalSkusInReport: number;
  autoMappedCount: number;
  newSkusCount: number;
  autoMappedPercentage: number;
  newSkusList: string[];
  autoInferredCategoryCount: number;
}

export interface SkuCostConfig {
  sku: string;
  landedCost: number;
  gstRate?: number;           // e.g. 0.18 (18%), 0.12 (12%), 0.05 (5%), 0 (Exempt)
  category?: string;
  updatedAt?: string;
}

export type MarginHealth = 'HEALTHY' | 'MODERATE' | 'THIN' | 'LOSS';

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

  // Catalog status
  isConfiguredInCatalog: boolean;
  costSource: 'catalog' | 'default' | 'category_inferred';

  // Global Standard: True Net Profit
  netProfit: number;          // True Net Profit after GST & ITC
  profitMargin: number;       // Real margin percentage
  isLossMaking: boolean;      // netProfit < 0
  lossMakingOrdersCount: number;
  marginHealth: MarginHealth;

  // Tax & Accounting Breakdown
  gstRate: number;
  taxOnInvoice: number;       // Output GST
  tcsCredit: number;          // TCS credit
  taxOnChannelFee: number;    // ITC credit
  netTaxImpact: number;       // Output GST - TCS - ITC

  // Secondary cashflow reference
  cashflowProfit: number;     // Bank Settlement - COGS
  cashflowProfitMargin: number;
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

  // Global Standard: True Net Profit
  netProfit: number;          // True Net Profit (SSOT)
  profitMarginPercent: number;// True Profit Margin %
  lossMakingOrdersCount: number;
  lossMakingAmount: number;

  // Discrepancy & Claims
  totalDiscrepanciesCount: number;
  underpaidCount: number;
  underpaidAmount: number;    // Absolute sum of underpaid gap
  overpaidCount: number;
  overpaidAmount: number;
  reconciledCount: number;
  reconciliationRate: number; // percentage

  // Tax & Compliance Breakdown
  totalTaxOnInvoice: number;  // Total Output GST
  totalTcsCredit: number;     // Total TCS credit
  totalTaxOnChannelFee: number; // Total ITC credit
  netTaxImpact: number;       // Total Output GST - TCS - ITC (Real Tax Liability)

  // Secondary cashflow reference
  cashflowNetProfit: number;  // Bank Settlement - COGS
  cashflowProfitMarginPercent: number;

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
  activeDataSource?: 'excel' | 'api';
}

export type ApiEnvironment = 'sandbox' | 'production' | 'custom';
export type ApiAuthMode = 'client_credentials' | 'bearer_token';
export type ApiDataPreset = 'flipkart_v3_shipments' | 'flipkart_settlement_json' | 'custom_json';
export type ApiTransportMode = 'builtin_proxy' | 'direct' | 'custom_proxy';

export interface ApiFieldMapping {
  recordsPath: string; // Dot-path to array in JSON response (empty if root is array)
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
  quantity: string;
  returnType: string;
  orderDate: string;
  paymentDate: string;
  neftId: string;
  category: string;
}

export interface ApiProviderConfig {
  enabled: boolean;
  environment: ApiEnvironment;
  transportMode: ApiTransportMode;
  baseUrl: string;
  corsProxyUrl?: string;
  authMode: ApiAuthMode;
  appId: string;
  appSecret: string;
  accessToken: string;
  tokenExpiresAt?: string;
  scope: string;
  preset: ApiDataPreset;
  endpointPath: string;
  httpMethod: 'GET' | 'POST';
  requestBodyJson?: string;
  customHeadersJson?: string;
  maxPages?: number;
  fieldMapping: ApiFieldMapping;
  lastSyncAt?: string;
  lastSyncStatus?: 'SUCCESS' | 'ERROR';
  lastSyncMessage?: string;
  lastSyncCount?: number;
}

export interface ApiSyncTestResult {
  ok: boolean;
  statusCode?: number;
  message: string;
  tokenAcquired?: boolean;
  tokenExpiresAt?: string;
  rawCount: number;
  validCount: number;
  skippedCount: number;
  duplicateCount: number;
  sampleRecords: SettlementRecord[];
  validationWarnings: string[];
}

