import {
  SettlementRecord,
  ReconciledOrder,
  SkuCostConfig,
  SkuMetric,
  ReconciliationSummary,
  AppSettings,
  DiscrepancyStatus,
  MarginHealth,
  DisputeClaimStatus,
  AutoMappingSummary,
  MasterSkuCatalogEntry
} from '../types/settlement';

export const DEFAULT_SETTINGS: AppSettings = {
  discrepancyThreshold: 0.50, // ₹0.50 tolerance
  defaultLandedCost: 65,     // default landed cost per unit in ₹
  defaultGstRate: 0.18,      // 18% standard GST rate
  profitMode: 'accounting',  // default 'accounting' (True GST-Adjusted Profit)
  includeGstInExpected: false,
  includeCollectionFeeInExpected: false,
  theme: 'dark'
};

/**
 * Analyze how many SKUs in the imported report are auto-mapped from the saved Master SKU Catalog
 * vs newly detected SKUs that require custom landed costs.
 */
export function analyzeAutoMapping(
  records: SettlementRecord[],
  catalog: Record<string, any>
): AutoMappingSummary {
  const uniqueSkus = Array.from(new Set(records.map((r) => r.sku).filter(Boolean)));
  const newSkusList: string[] = [];
  let autoMappedCount = 0;

  for (const sku of uniqueSkus) {
    const entry = catalog[sku];
    const hasCost = typeof entry === 'number' ? true : typeof entry?.landedCost === 'number';
    if (hasCost) {
      autoMappedCount++;
    } else {
      newSkusList.push(sku);
    }
  }

  const totalSkusInReport = uniqueSkus.length;
  const newSkusCount = newSkusList.length;
  const autoMappedPercentage =
    totalSkusInReport > 0 ? Math.round((autoMappedCount / totalSkusInReport) * 1000) / 10 : 100;

  return {
    totalSkusInReport,
    autoMappedCount,
    newSkusCount,
    autoMappedPercentage,
    newSkusList,
    autoInferredCategoryCount: 0
  };
}

/**
 * Reconcile a list of raw settlement records with Master SKU Catalog & dispute claims.
 * Computes both:
 * 1. Cashflow Net Profit = Actual Payout - COGS
 * 2. True Accounting Net Profit (OMS Guru Formula):
 *    Settlement Amount - COG - Tax On Invoice + TCS On Invoice + Tax On Channel Fee - Expenses + Incomes
 */
export function reconcileOrders(
  records: SettlementRecord[],
  skuCosts: Record<string, any> = {},
  settings: AppSettings = DEFAULT_SETTINGS,
  disputeClaims: Record<string, DisputeClaimStatus> = {}
): ReconciledOrder[] {
  const defaultGstRate = settings.defaultGstRate !== undefined ? settings.defaultGstRate : 0.18;
  const defaultLandedCost = settings.defaultLandedCost !== undefined ? settings.defaultLandedCost : 65;

  // Pre-calculate category averages from known catalog entries for smart auto-inference
  const categoryAverages: Record<string, { totalCost: number; count: number; gstRate: number }> = {};
  for (const [sku, entry] of Object.entries(skuCosts)) {
    const cost = typeof entry === 'number' ? entry : entry?.landedCost;
    const cat = typeof entry === 'object' ? entry?.category : undefined;
    const gst = typeof entry === 'object' && entry?.gstRate !== undefined ? entry.gstRate : defaultGstRate;
    if (typeof cost === 'number' && cat) {
      if (!categoryAverages[cat]) {
        categoryAverages[cat] = { totalCost: 0, count: 0, gstRate: gst };
      }
      categoryAverages[cat].totalCost += cost;
      categoryAverages[cat].count += 1;
    }
  }

  return records.map((record) => {
    const saleAmount = record.saleAmount || 0;
    const comm = Math.abs(record.commission || 0);
    const ship = Math.abs(record.shippingFee || 0);
    const fixed = Math.abs(record.fixedFee || 0);
    const collection = Math.abs(record.collectionFee || 0);
    const gstMp = Math.abs(record.gstOnMpFee || 0);
    const refund = record.refund || 0; // negative or 0

    // Expected Payout = Customer Paid - Commission - Shipping Fee - Fixed Fee
    let expectedPayout = saleAmount - comm - ship - fixed;

    if (settings.includeCollectionFeeInExpected) {
      expectedPayout -= collection;
    }
    if (settings.includeGstInExpected) {
      expectedPayout -= gstMp;
    }
    if (refund < 0) {
      expectedPayout += refund;
    }

    expectedPayout = Math.round(expectedPayout * 100) / 100;

    const actualPayout = Math.round(record.bankSettlementValue * 100) / 100;
    const gap = Math.round((actualPayout - expectedPayout) * 100) / 100;

    let discrepancyStatus: DiscrepancyStatus = 'RECONCILED';
    if (gap < -settings.discrepancyThreshold) {
      discrepancyStatus = 'UNDERPAID';
    } else if (gap > settings.discrepancyThreshold) {
      discrepancyStatus = 'OVERPAID';
    }

    // Landed cost & GST rate lookup: Auto-map from Master SKU Catalog
    let landedCost = defaultLandedCost;
    let gstRate = defaultGstRate;
    let isCustomCostConfigured = false;
    let costSource: 'catalog' | 'default' | 'category_inferred' = 'default';

    const costEntry = skuCosts[record.sku];
    if (typeof costEntry === 'number') {
      landedCost = costEntry;
      isCustomCostConfigured = true;
      costSource = 'catalog';
    } else if (costEntry && typeof costEntry === 'object' && typeof costEntry.landedCost === 'number') {
      landedCost = costEntry.landedCost;
      if (typeof costEntry.gstRate === 'number') gstRate = costEntry.gstRate;
      isCustomCostConfigured = true;
      costSource = 'catalog';
    } else if (record.category && categoryAverages[record.category]) {
      // Smart category average inference
      const catAvg = categoryAverages[record.category];
      landedCost = Math.round((catAvg.totalCost / catAvg.count) * 100) / 100;
      gstRate = catAvg.gstRate;
      costSource = 'category_inferred';
    }

    const quantity = record.quantity > 0 ? record.quantity : 1;
    const cogs = Math.round(quantity * landedCost * 100) / 100;

    // Global Standard: True GST-Adjusted Accounting Profit Formula:
    // Profit = Settlement Amount - COG - Tax On Invoice + TCS On Invoice + Tax On Channel Fee - Expenses + Incomes
    // Output GST liability on product invoice (- deduction to Government)
    const taxOnInvoice =
      saleAmount > 0
        ? Math.round((saleAmount - saleAmount / (1 + gstRate)) * 100) / 100
        : 0;

    // TCS (1% GST withheld at source, deposited to seller's GST cash ledger)
    const tcsCredit = Math.round(Math.abs(record.tcs || 0) * 100) / 100;

    // Tax on Channel Fees (18% GST charged on Flipkart fees, fully claimable as ITC in GSTR-2B)
    const taxOnChannelFee = Math.round(Math.abs(record.gstOnMpFee || 0) * 100) / 100;

    // Net Tax Impact = Output GST - TCS - ITC (Real net cash tax payable to Government)
    const netTaxImpact = Math.round((taxOnInvoice - tcsCredit - taxOnChannelFee) * 100) / 100;

    // True Net Profit (Single Source of Truth)
    const netProfit = Math.round(
      (actualPayout - cogs - taxOnInvoice + tcsCredit + taxOnChannelFee) * 100
    ) / 100;

    let profitMarginPercent = 0;
    if (saleAmount > 0) {
      profitMarginPercent = Math.round((netProfit / saleAmount) * 1000) / 10;
    }
    const isLossMaking = netProfit < 0;

    // Secondary cashflow reference (Bank Settlement - COGS)
    const cashflowProfit = Math.round((actualPayout - cogs) * 100) / 100;
    let cashflowProfitMarginPercent = 0;
    if (saleAmount > 0) {
      cashflowProfitMarginPercent = Math.round((cashflowProfit / saleAmount) * 1000) / 10;
    }

    // Dispute claim status (persisted across monthly imports)
    const disputeStatus: DisputeClaimStatus = disputeClaims[record.orderId] || 'NEW';

    // Determine reason for dispute / claim
    let claimReason = '';
    if (discrepancyStatus === 'UNDERPAID') {
      if (record.reverseShippingFee && record.reverseShippingFee !== 0) {
        claimReason = `Reverse Shipping debited (₹${Math.abs(record.reverseShippingFee).toFixed(2)}) for ${record.returnType || 'Return'}`;
      } else if (Math.abs(record.fixedFee) > 2.0) {
        claimReason = `Excess Fixed Fee debited (₹${Math.abs(record.fixedFee).toFixed(2)})`;
      } else if (actualPayout <= 0 && saleAmount > 0 && record.returnType === 'NA') {
        claimReason = 'Delivered order with zero or negative payout';
      } else if (record.taxes && Math.abs(record.taxes) > 15) {
        claimReason = `High tax deduction (₹${Math.abs(record.taxes).toFixed(2)}) exceeds standard slab`;
      } else {
        claimReason = `Settlement shortfall of ₹${Math.abs(gap).toFixed(2)} (Expected ₹${expectedPayout.toFixed(2)} vs Paid ₹${actualPayout.toFixed(2)})`;
      }
    }

    return {
      ...record,
      expectedPayout,
      gap,
      discrepancyStatus,
      landedCost,
      cogs,
      netProfit,
      profitMarginPercent,
      isLossMaking,
      claimReason,
      disputeStatus,
      isCustomCostConfigured,
      costSource,
      gstRate,
      taxOnInvoice,
      tcsCredit,
      taxOnChannelFee,
      netTaxImpact,
      cashflowProfit,
      cashflowProfitMarginPercent
    };
  });
}

/**
 * Aggregate top-level metrics for dashboard with dual pipeline (Payment Received vs Expected Pending)
 * matching OMS Guru / UniReco / EasyReco specification.
 */
export function calculateReconciliationSummary(orders: ReconciledOrder[]): ReconciliationSummary {
  let grossSales = 0;
  let totalMarketplaceFees = 0;
  let totalTaxes = 0;
  let totalRefunds = 0;
  let totalCogs = 0;
  let actualPayout = 0;
  let expectedPayout = 0;
  let netProfit = 0;
  let cashflowNetProfit = 0;

  let totalTaxOnInvoice = 0;
  let totalTcsCredit = 0;
  let totalTaxOnChannelFee = 0;

  let underpaidCount = 0;
  let underpaidAmount = 0;
  let overpaidCount = 0;
  let overpaidAmount = 0;
  let reconciledCount = 0;

  let lossMakingOrdersCount = 0;
  let lossMakingAmount = 0;

  let forwardOrders = 0;
  let returnOrders = 0;

  // Dual Pipeline metrics (Payment Received vs Payment Pending / Not Received)
  let settledOrdersCount = 0;
  let settledCogsUnits = 0;
  let settledSettlementAmount = 0;
  let settledCogs = 0;
  let settledTaxOnInvoice = 0;
  let settledTcsCredit = 0;
  let settledTaxOnChannelFee = 0;

  let expectedOrdersCount = 0;
  let expectedCogsUnits = 0;
  let expectedSettlementAmount = 0;
  let expectedCogs = 0;
  let expectedTaxOnInvoice = 0;
  let expectedTcsCredit = 0;
  let expectedTaxOnChannelFee = 0;

  for (const order of orders) {
    const sale = order.saleAmount || 0;
    const actual = order.bankSettlementValue || 0;
    const exp = order.expectedPayout || 0;
    const qty = order.quantity || 1;

    grossSales += sale;
    totalMarketplaceFees += order.marketplaceFee || 0;
    totalTaxes += order.taxes || 0;
    totalRefunds += order.refund || 0;
    totalCogs += order.cogs || 0;
    actualPayout += actual;
    expectedPayout += exp;
    netProfit += order.netProfit || 0;
    cashflowNetProfit += order.cashflowProfit || 0;

    totalTaxOnInvoice += order.taxOnInvoice || 0;
    totalTcsCredit += order.tcsCredit || 0;
    totalTaxOnChannelFee += order.taxOnChannelFee || 0;

    if (order.returnType && order.returnType !== 'NA') {
      returnOrders++;
    } else {
      forwardOrders++;
    }

    if (order.discrepancyStatus === 'UNDERPAID') {
      underpaidCount++;
      underpaidAmount += Math.abs(order.gap);
    } else if (order.discrepancyStatus === 'OVERPAID') {
      overpaidCount++;
      overpaidAmount += order.gap;
    } else {
      reconciledCount++;
    }

    if (order.isLossMaking) {
      lossMakingOrdersCount++;
      lossMakingAmount += Math.abs(order.netProfit);
    }

    // Dual Pipeline classification:
    // If order has received positive bank settlement, it's a "Payment Received Unit".
    // If payout is zero/negative (pending/held/shortfall), it belongs to "Payment Not Received Unit".
    if (actual > 0) {
      settledOrdersCount++;
      settledCogsUnits += qty;
      settledSettlementAmount += actual;
      settledCogs += order.cogs || 0;
      settledTaxOnInvoice += order.taxOnInvoice || 0;
      settledTcsCredit += order.tcsCredit || 0;
      settledTaxOnChannelFee += order.taxOnChannelFee || 0;
    } else {
      expectedOrdersCount++;
      expectedCogsUnits += qty;
      // For payment not received, expected settlement is the expected payout
      expectedSettlementAmount += Math.max(0, exp);
      expectedCogs += order.cogs || 0;
      expectedTaxOnInvoice += order.taxOnInvoice || 0;
      expectedTcsCredit += order.tcsCredit || 0;
      expectedTaxOnChannelFee += order.taxOnChannelFee || 0;
    }
  }

  // If the dataset has 0 negative/zero payout records (e.g. 100% already settled file),
  // populate Expected column with the full expected pipeline for comparison against actuals.
  if (expectedOrdersCount === 0 && orders.length > 0) {
    expectedOrdersCount = orders.length;
    expectedCogsUnits = orders.reduce((sum, o) => sum + (o.quantity || 1), 0);
    expectedSettlementAmount = expectedPayout;
    expectedCogs = totalCogs;
    expectedTaxOnInvoice = totalTaxOnInvoice;
    expectedTcsCredit = totalTcsCredit;
    expectedTaxOnChannelFee = totalTaxOnChannelFee;
  }

  const settledOrderProfit = Math.round(
    (settledSettlementAmount - settledCogs - settledTaxOnInvoice + settledTcsCredit + settledTaxOnChannelFee) * 100
  ) / 100;

  const expectedOrderProfit = Math.round(
    (expectedSettlementAmount - expectedCogs - expectedTaxOnInvoice + expectedTcsCredit + expectedTaxOnChannelFee) * 100
  ) / 100;

  const totalCombinedProfit = Math.round((settledOrderProfit + expectedOrderProfit) * 100) / 100;

  const totalOrders = orders.length;
  const totalDiscrepanciesCount = underpaidCount + overpaidCount;
  const reconciliationRate =
    totalOrders > 0
      ? Math.round((reconciledCount / totalOrders) * 1000) / 10
      : 100;

  const profitMarginPercent =
    grossSales > 0 ? Math.round((netProfit / grossSales) * 1000) / 10 : 0;

  const cashflowProfitMarginPercent =
    grossSales > 0 ? Math.round((cashflowNetProfit / grossSales) * 1000) / 10 : 0;

  const netTaxImpact = Math.round((totalTaxOnInvoice - totalTcsCredit - totalTaxOnChannelFee) * 100) / 100;

  return {
    totalOrders,
    forwardOrders,
    returnOrders,
    grossSales: Math.round(grossSales * 100) / 100,
    totalMarketplaceFees: Math.round(totalMarketplaceFees * 100) / 100,
    totalTaxes: Math.round(totalTaxes * 100) / 100,
    totalRefunds: Math.round(totalRefunds * 100) / 100,
    totalCogs: Math.round(totalCogs * 100) / 100,
    actualPayout: Math.round(actualPayout * 100) / 100,
    expectedPayout: Math.round(expectedPayout * 100) / 100,

    // Global Standard: True Net Profit
    netProfit: Math.round(netProfit * 100) / 100,
    profitMarginPercent,
    lossMakingOrdersCount,
    lossMakingAmount: Math.round(lossMakingAmount * 100) / 100,

    // Discrepancies
    totalDiscrepanciesCount,
    underpaidCount,
    underpaidAmount: Math.round(underpaidAmount * 100) / 100,
    overpaidCount,
    overpaidAmount: Math.round(overpaidAmount * 100) / 100,
    reconciledCount,
    reconciliationRate,

    // Tax & Compliance Breakdown
    totalTaxOnInvoice: Math.round(totalTaxOnInvoice * 100) / 100,
    totalTcsCredit: Math.round(totalTcsCredit * 100) / 100,
    totalTaxOnChannelFee: Math.round(totalTaxOnChannelFee * 100) / 100,
    netTaxImpact,

    // Secondary cashflow reference
    cashflowNetProfit: Math.round(cashflowNetProfit * 100) / 100,
    cashflowProfitMarginPercent,

    // Dual Pipeline breakdowns
    settledOrdersCount,
    settledCogsUnits,
    settledSettlementAmount: Math.round(settledSettlementAmount * 100) / 100,
    settledCogs: Math.round(settledCogs * 100) / 100,
    settledTaxOnInvoice: Math.round(settledTaxOnInvoice * 100) / 100,
    settledTcsCredit: Math.round(settledTcsCredit * 100) / 100,
    settledTaxOnChannelFee: Math.round(settledTaxOnChannelFee * 100) / 100,
    settledOrderProfit,

    expectedOrdersCount,
    expectedCogsUnits,
    expectedSettlementAmount: Math.round(expectedSettlementAmount * 100) / 100,
    expectedCogs: Math.round(expectedCogs * 100) / 100,
    expectedTaxOnInvoice: Math.round(expectedTaxOnInvoice * 100) / 100,
    expectedTcsCredit: Math.round(expectedTcsCredit * 100) / 100,
    expectedTaxOnChannelFee: Math.round(expectedTaxOnChannelFee * 100) / 100,
    expectedOrderProfit,

    totalCombinedProfit
  };
}

/**
 * Aggregate SKU performance metrics with True Accounting Profit as SSOT
 */
export function aggregateSkuMetrics(
  orders: ReconciledOrder[],
  skuCosts: Record<string, any> = {},
  defaultCost: number = 65,
  defaultGstRate: number = 0.18
): SkuMetric[] {
  const map = new Map<string, {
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
    totalCogs: number;
    actualPayout: number;
    netProfit: number;
    cashflowProfit: number;
    lossMakingOrdersCount: number;
    taxOnInvoice: number;
    tcsCredit: number;
    taxOnChannelFee: number;
    gstRate: number;
    landedCostPerUnit: number;
  }>();

  for (const o of orders) {
    const sku = o.sku || 'UNKNOWN-SKU';
    
    // Resolve cost and GST for this SKU
    let landedCost = defaultCost;
    let gstRate = defaultGstRate;
    const costEntry = skuCosts[sku];
    if (typeof costEntry === 'number') {
      landedCost = costEntry;
    } else if (costEntry && typeof costEntry === 'object') {
      if (typeof costEntry.landedCost === 'number') landedCost = costEntry.landedCost;
      if (typeof costEntry.gstRate === 'number') gstRate = costEntry.gstRate;
    }

    const curr = map.get(sku) || {
      category: o.category || 'General',
      unitsSold: 0,
      unitsReturned: 0,
      grossSales: 0,
      totalMarketplaceFees: 0,
      commission: 0,
      fixedFee: 0,
      shippingFee: 0,
      reverseShippingFee: 0,
      taxes: 0,
      refunds: 0,
      totalCogs: 0,
      actualPayout: 0,
      netProfit: 0,
      cashflowProfit: 0,
      lossMakingOrdersCount: 0,
      taxOnInvoice: 0,
      tcsCredit: 0,
      taxOnChannelFee: 0,
      gstRate,
      landedCostPerUnit: landedCost
    };

    const isReturn = o.returnType && o.returnType !== 'NA';
    if (isReturn) {
      curr.unitsReturned += o.quantity || 1;
    } else {
      curr.unitsSold += o.quantity || 1;
    }

    curr.grossSales += o.saleAmount || 0;
    curr.totalMarketplaceFees += o.marketplaceFee || 0;
    curr.commission += Math.abs(o.commission || 0);
    curr.fixedFee += Math.abs(o.fixedFee || 0);
    curr.shippingFee += Math.abs(o.shippingFee || 0);
    curr.reverseShippingFee += Math.abs(o.reverseShippingFee || 0);
    curr.taxes += o.taxes || 0;
    curr.refunds += o.refund || 0;
    curr.totalCogs += o.cogs || 0;
    curr.actualPayout += o.bankSettlementValue || 0;

    // True Net Profit
    curr.netProfit += o.netProfit || 0;
    curr.cashflowProfit += o.cashflowProfit || 0;

    curr.taxOnInvoice += o.taxOnInvoice || 0;
    curr.tcsCredit += o.tcsCredit || 0;
    curr.taxOnChannelFee += o.taxOnChannelFee || 0;

    if (o.isLossMaking) {
      curr.lossMakingOrdersCount++;
    }

    map.set(sku, curr);
  }

  const results: SkuMetric[] = [];
  for (const [sku, d] of map.entries()) {
    const profitMargin =
      d.grossSales > 0
        ? Math.round((d.netProfit / d.grossSales) * 1000) / 10
        : 0;

    const cashflowProfitMargin =
      d.grossSales > 0
        ? Math.round((d.cashflowProfit / d.grossSales) * 1000) / 10
        : 0;

    const netTaxImpact = Math.round((d.taxOnInvoice - d.tcsCredit - d.taxOnChannelFee) * 100) / 100;

    let marginHealth: MarginHealth = 'HEALTHY';
    if (d.netProfit < 0) {
      marginHealth = 'LOSS';
    } else if (profitMargin < 5) {
      marginHealth = 'THIN';
    } else if (profitMargin < 15) {
      marginHealth = 'MODERATE';
    }

    results.push({
      sku,
      category: d.category,
      unitsSold: d.unitsSold,
      unitsReturned: d.unitsReturned,
      grossSales: Math.round(d.grossSales * 100) / 100,
      totalMarketplaceFees: Math.round(d.totalMarketplaceFees * 100) / 100,
      commission: Math.round(d.commission * 100) / 100,
      fixedFee: Math.round(d.fixedFee * 100) / 100,
      shippingFee: Math.round(d.shippingFee * 100) / 100,
      reverseShippingFee: Math.round(d.reverseShippingFee * 100) / 100,
      taxes: Math.round(d.taxes * 100) / 100,
      refunds: Math.round(d.refunds * 100) / 100,
      landedCostPerUnit: d.landedCostPerUnit,
      totalCogs: Math.round(d.totalCogs * 100) / 100,
      actualPayout: Math.round(d.actualPayout * 100) / 100,

      // Catalog status
      isConfiguredInCatalog: typeof skuCosts[sku] === 'number' || typeof skuCosts[sku]?.landedCost === 'number',
      costSource: (typeof skuCosts[sku] === 'number' || typeof skuCosts[sku]?.landedCost === 'number') ? 'catalog' : 'default',

      // Global Standard: True Net Profit
      netProfit: Math.round(d.netProfit * 100) / 100,
      profitMargin,
      isLossMaking: d.netProfit < 0,
      lossMakingOrdersCount: d.lossMakingOrdersCount,
      marginHealth,

      // Tax & Compliance Breakdown
      gstRate: d.gstRate,
      taxOnInvoice: Math.round(d.taxOnInvoice * 100) / 100,
      tcsCredit: Math.round(d.tcsCredit * 100) / 100,
      taxOnChannelFee: Math.round(d.taxOnChannelFee * 100) / 100,
      netTaxImpact,

      // Secondary cashflow reference
      cashflowProfit: Math.round(d.cashflowProfit * 100) / 100,
      cashflowProfitMargin
    });
  }

  // Sort descending by Gross Sales by default
  return results.sort((a, b) => b.grossSales - a.grossSales);
}


