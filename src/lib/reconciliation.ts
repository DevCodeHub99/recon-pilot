import {
  SettlementRecord,
  ReconciledOrder,
  SkuCostConfig,
  SkuMetric,
  ReconciliationSummary,
  AppSettings,
  DiscrepancyStatus
} from '../types/settlement';

export const DEFAULT_SETTINGS: AppSettings = {
  discrepancyThreshold: 0.50, // ₹0.50 tolerance
  defaultLandedCost: 65,     // default landed cost per unit in ₹
  includeGstInExpected: false,
  includeCollectionFeeInExpected: false,
  theme: 'dark'
};

/**
 * Reconcile a list of raw settlement records with SKU landed costs & settings.
 */
export function reconcileOrders(
  records: SettlementRecord[],
  skuCosts: Record<string, number>,
  settings: AppSettings = DEFAULT_SETTINGS
): ReconciledOrder[] {
  return records.map((record) => {
    const saleAmount = record.saleAmount || 0;
    const comm = Math.abs(record.commission || 0);
    const ship = Math.abs(record.shippingFee || 0);
    const fixed = Math.abs(record.fixedFee || 0);
    const collection = Math.abs(record.collectionFee || 0);
    const gstMp = Math.abs(record.gstOnMpFee || 0);
    const refund = record.refund || 0; // negative or 0

    // Core formula: Expected Payout = Customer Paid - Commission - Shipping Fee - Fixed Fee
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

    // Landed cost lookup: exact match or default
    const landedCost =
      skuCosts[record.sku] !== undefined
        ? skuCosts[record.sku]
        : settings.defaultLandedCost;

    const quantity = record.quantity > 0 ? record.quantity : 1;
    const cogs = Math.round(quantity * landedCost * 100) / 100;
    const netProfit = Math.round((actualPayout - cogs) * 100) / 100;

    let profitMarginPercent = 0;
    if (saleAmount > 0) {
      profitMarginPercent = Math.round((netProfit / saleAmount) * 1000) / 10;
    }

    const isLossMaking = netProfit < 0;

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
      claimReason
    };
  });
}

/**
 * Aggregate top-level metrics for dashboard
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

  let underpaidCount = 0;
  let underpaidAmount = 0;
  let overpaidCount = 0;
  let overpaidAmount = 0;
  let reconciledCount = 0;

  let lossMakingOrdersCount = 0;
  let lossMakingAmount = 0;

  let forwardOrders = 0;
  let returnOrders = 0;

  for (const order of orders) {
    grossSales += order.saleAmount || 0;
    totalMarketplaceFees += order.marketplaceFee || 0;
    totalTaxes += order.taxes || 0;
    totalRefunds += order.refund || 0;
    totalCogs += order.cogs || 0;
    actualPayout += order.bankSettlementValue || 0;
    expectedPayout += order.expectedPayout || 0;
    netProfit += order.netProfit || 0;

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
  }

  const totalOrders = orders.length;
  const totalDiscrepanciesCount = underpaidCount + overpaidCount;
  const reconciliationRate =
    totalOrders > 0
      ? Math.round((reconciledCount / totalOrders) * 1000) / 10
      : 100;

  const profitMarginPercent =
    grossSales > 0 ? Math.round((netProfit / grossSales) * 1000) / 10 : 0;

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
    netProfit: Math.round(netProfit * 100) / 100,
    profitMarginPercent,
    totalDiscrepanciesCount,
    underpaidCount,
    underpaidAmount: Math.round(underpaidAmount * 100) / 100,
    overpaidCount,
    overpaidAmount: Math.round(overpaidAmount * 100) / 100,
    reconciledCount,
    reconciliationRate,
    lossMakingOrdersCount,
    lossMakingAmount: Math.round(lossMakingAmount * 100) / 100
  };
}

/**
 * Aggregate SKU performance metrics
 */
export function aggregateSkuMetrics(
  orders: ReconciledOrder[],
  skuCosts: Record<string, number>,
  defaultCost: number = 65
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
    lossMakingOrdersCount: number;
  }>();

  for (const o of orders) {
    const sku = o.sku || 'UNKNOWN-SKU';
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
      lossMakingOrdersCount: 0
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
    curr.netProfit += o.netProfit || 0;

    if (o.isLossMaking) {
      curr.lossMakingOrdersCount++;
    }

    map.set(sku, curr);
  }

  const results: SkuMetric[] = [];
  for (const [sku, d] of map.entries()) {
    const landedCostPerUnit =
      skuCosts[sku] !== undefined ? skuCosts[sku] : defaultCost;

    const profitMargin =
      d.grossSales > 0
        ? Math.round((d.netProfit / d.grossSales) * 1000) / 10
        : 0;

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
      landedCostPerUnit,
      totalCogs: Math.round(d.totalCogs * 100) / 100,
      actualPayout: Math.round(d.actualPayout * 100) / 100,
      netProfit: Math.round(d.netProfit * 100) / 100,
      profitMargin,
      lossMakingOrdersCount: d.lossMakingOrdersCount,
      isLossMaking: d.netProfit < 0
    });
  }

  // Sort descending by Gross Sales by default
  return results.sort((a, b) => b.grossSales - a.grossSales);
}
