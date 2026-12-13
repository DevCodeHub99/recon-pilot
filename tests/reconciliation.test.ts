import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  analyzeAutoMapping,
  reconcileOrders,
  calculateReconciliationSummary,
  aggregateSkuMetrics
} from '../src/lib/reconciliation';
import { SettlementRecord, AppSettings } from '../src/types/settlement';

function makeRecord(overrides: Partial<SettlementRecord> = {}): SettlementRecord {
  return {
    id: 'rec_1',
    orderId: 'OD1',
    orderItemId: 'OI1',
    paymentDate: '2026-12-10',
    bankSettlementValue: 382.5,
    saleAmount: 499,
    marketplaceFee: 116.5,
    taxes: 10,
    refund: 0,
    commission: 49.9,
    fixedFee: 18,
    collectionFee: 10,
    pickAndPackFee: 0,
    shippingFee: 48.6,
    reverseShippingFee: 0,
    tcs: 4.99,
    tds: 0.5,
    gstOnMpFee: 20.97,
    orderDate: '2026-12-09',
    sku: 'SKU-1',
    quantity: 1,
    category: 'Watches',
    returnType: 'NA',
    ...overrides
  };
}

describe('reconciliation', () => {
  describe('analyzeAutoMapping', () => {
    it('counts unique SKUs, distinguishes numeric and object catalog entries, and computes percentage', () => {
      const records = [
        makeRecord({ sku: 'SKU-1' }),
        makeRecord({ id: 'rec_2', orderId: 'OD2', sku: 'SKU-1' }),
        makeRecord({ id: 'rec_3', orderId: 'OD3', sku: 'SKU-2' }),
        makeRecord({ id: 'rec_4', orderId: 'OD4', sku: 'SKU-NEW' })
      ];
      const catalog = {
        'SKU-1': 120,
        'SKU-2': { landedCost: 200, gstRate: 0.12 }
      };

      const summary = analyzeAutoMapping(records, catalog);
      assert.deepEqual(summary, {
        totalSkusInReport: 3,
        autoMappedCount: 2,
        newSkusCount: 1,
        autoMappedPercentage: 66.7,
        newSkusList: ['SKU-NEW'],
        autoInferredCategoryCount: 0
      });
    });

    it('returns 100% and zero counts for empty records', () => {
      assert.deepEqual(analyzeAutoMapping([], { 'SKU-1': 100 }), {
        totalSkusInReport: 0,
        autoMappedCount: 0,
        newSkusCount: 0,
        autoMappedPercentage: 100,
        newSkusList: [],
        autoInferredCategoryCount: 0
      });
    });
  });

  describe('reconcileOrders', () => {
    it('computes expectedPayout, discrepancyStatus, GST-adjusted netProfit, and cashflowProfit', () => {
      const record = makeRecord({
        bankSettlementValue: 382.5,
        saleAmount: 499,
        commission: 49.9,
        shippingFee: 48.6,
        fixedFee: 18,
        tcs: 4.99,
        gstOnMpFee: 20.97,
        quantity: 2
      });

      const [reconciled] = reconcileOrders(
        [record],
        { 'SKU-1': { landedCost: 100, gstRate: 0.18 } },
        DEFAULT_SETTINGS,
        { OD1: 'CLAIM_RAISED' }
      );

      assert.equal(reconciled.expectedPayout, 382.5);
      assert.equal(reconciled.gap, 0);
      assert.equal(reconciled.discrepancyStatus, 'RECONCILED');
      assert.equal(reconciled.costSource, 'catalog');
      assert.equal(reconciled.isCustomCostConfigured, true);
      assert.equal(reconciled.cogs, 200);
      assert.equal(reconciled.taxOnInvoice, 76.12);
      assert.equal(reconciled.tcsCredit, 4.99);
      assert.equal(reconciled.taxOnChannelFee, 20.97);
      assert.equal(reconciled.netTaxImpact, 50.16);
      assert.equal(reconciled.netProfit, 132.34);
      assert.equal(reconciled.profitMarginPercent, 26.5);
      assert.equal(reconciled.isLossMaking, false);
      assert.equal(reconciled.cashflowProfit, 182.5);
      assert.equal(reconciled.cashflowProfitMarginPercent, 36.6);
      assert.equal(reconciled.disputeStatus, 'CLAIM_RAISED');
      assert.equal(reconciled.claimReason, '');
    });

    it('applies includeCollectionFeeInExpected, includeGstInExpected, and negative refunds', () => {
      const customSettings: AppSettings = {
        ...DEFAULT_SETTINGS,
        includeCollectionFeeInExpected: true,
        includeGstInExpected: true
      };
      const record = makeRecord({
        saleAmount: 500,
        commission: 50,
        shippingFee: 40,
        fixedFee: 10,
        collectionFee: 15,
        gstOnMpFee: 18,
        refund: -50,
        bankSettlementValue: 317
      });

      const [reconciled] = reconcileOrders([record], {}, customSettings);
      assert.equal(reconciled.expectedPayout, 317);
      assert.equal(reconciled.gap, 0);
      assert.equal(reconciled.discrepancyStatus, 'RECONCILED');
      assert.equal(reconciled.costSource, 'default');
      assert.equal(reconciled.landedCost, DEFAULT_SETTINGS.defaultLandedCost);
    });

    it('infers landedCost and gstRate from category averages when SKU is not in catalog', () => {
      const record = makeRecord({ sku: 'NEW-WATCH', category: 'Watches' });
      const catalog = {
        'WATCH-A': { landedCost: 100, gstRate: 0.12, category: 'Watches' },
        'WATCH-B': { landedCost: 150, gstRate: 0.12, category: 'Watches' }
      };

      const [reconciled] = reconcileOrders([record], catalog, DEFAULT_SETTINGS);
      assert.equal(reconciled.costSource, 'category_inferred');
      assert.equal(reconciled.isCustomCostConfigured, false);
      assert.equal(reconciled.landedCost, 125);
      assert.equal(reconciled.gstRate, 0.12);
    });

    it('detects UNDERPAID and OVERPAID discrepancies and assigns specific claimReasons', () => {
      const reverseShipOrder = makeRecord({
        id: 'r1',
        orderId: 'OD-REV',
        bankSettlementValue: 200,
        reverseShippingFee: 60,
        returnType: 'Customer Return'
      });
      const excessFixedOrder = makeRecord({
        id: 'r2',
        orderId: 'OD-FIX',
        bankSettlementValue: 200,
        fixedFee: 25
      });
      const zeroPayoutDelivered = makeRecord({
        id: 'r3',
        orderId: 'OD-ZERO',
        bankSettlementValue: 0,
        fixedFee: 1,
        returnType: 'NA'
      });
      const highTaxOrder = makeRecord({
        id: 'r4',
        orderId: 'OD-TAX',
        bankSettlementValue: 300,
        fixedFee: 1,
        taxes: 40
      });
      const overpaidOrder = makeRecord({
        id: 'r5',
        orderId: 'OD-OVER',
        bankSettlementValue: 400
      });

      const results = reconcileOrders([
        reverseShipOrder,
        excessFixedOrder,
        zeroPayoutDelivered,
        highTaxOrder,
        overpaidOrder
      ]);

      assert.equal(results[0].discrepancyStatus, 'UNDERPAID');
      assert.equal(
        results[0].claimReason,
        'Reverse Shipping debited (₹60.00) for Customer Return'
      );

      assert.equal(results[1].discrepancyStatus, 'UNDERPAID');
      assert.equal(results[1].claimReason, 'Excess Fixed Fee debited (₹25.00)');

      assert.equal(results[2].discrepancyStatus, 'UNDERPAID');
      assert.equal(results[2].claimReason, 'Delivered order with zero or negative payout');

      assert.equal(results[3].discrepancyStatus, 'UNDERPAID');
      assert.equal(
        results[3].claimReason,
        'High tax deduction (₹40.00) exceeds standard slab'
      );

      assert.equal(results[4].discrepancyStatus, 'OVERPAID');
      assert.equal(results[4].gap, 17.5);
      assert.equal(results[4].claimReason, '');
    });

    it('handles zero saleAmount and non-positive quantity safely without NaN', () => {
      const record = makeRecord({
        saleAmount: 0,
        bankSettlementValue: -50,
        quantity: 0,
        commission: 0,
        shippingFee: 0,
        fixedFee: 0,
        tcs: 0,
        gstOnMpFee: 0
      });

      const [reconciled] = reconcileOrders([record], { 'SKU-1': 50 });
      assert.equal(reconciled.cogs, 50);
      assert.equal(reconciled.taxOnInvoice, 0);
      assert.equal(reconciled.profitMarginPercent, 0);
      assert.equal(reconciled.cashflowProfitMarginPercent, 0);
      assert.equal(reconciled.netProfit, -100);
      assert.equal(reconciled.isLossMaking, true);
    });
  });

  describe('calculateReconciliationSummary', () => {
    it('handles empty orders array cleanly', () => {
      const summary = calculateReconciliationSummary([]);
      assert.equal(summary.totalOrders, 0);
      assert.equal(summary.reconciliationRate, 100);
      assert.equal(summary.profitMarginPercent, 0);
      assert.equal(summary.netProfit, 0);
      assert.equal(summary.totalCombinedProfit, 0);
    });

    it('aggregates mixed settled and pending orders across dual pipeline', () => {
      const settled = reconcileOrders([
        makeRecord({ id: 's1', orderId: 'OD1', bankSettlementValue: 382.5, returnType: 'NA' })
      ])[0];
      const pending = reconcileOrders([
        makeRecord({
          id: 'p1',
          orderId: 'OD2',
          bankSettlementValue: 0,
          returnType: 'Logistics Return'
        })
      ])[0];

      const summary = calculateReconciliationSummary([settled, pending]);
      assert.equal(summary.totalOrders, 2);
      assert.equal(summary.forwardOrders, 1);
      assert.equal(summary.returnOrders, 1);
      assert.equal(summary.reconciledCount, 1);
      assert.equal(summary.underpaidCount, 1);
      assert.equal(summary.reconciliationRate, 50);
      assert.equal(summary.settledOrdersCount, 1);
      assert.equal(summary.expectedOrdersCount, 1);
      assert.equal(summary.settledSettlementAmount, 382.5);
      assert.equal(summary.expectedSettlementAmount, 382.5);
    });

    it('populates expected pipeline from full expected totals when 100% of orders are settled', () => {
      const orders = reconcileOrders([
        makeRecord({ id: 's1', orderId: 'OD1', bankSettlementValue: 382.5, quantity: 2 })
      ]);

      const summary = calculateReconciliationSummary(orders);
      assert.equal(summary.settledOrdersCount, 1);
      assert.equal(summary.expectedOrdersCount, 1);
      assert.equal(summary.expectedCogsUnits, 2);
      assert.equal(summary.expectedSettlementAmount, summary.expectedPayout);
      assert.equal(summary.expectedCogs, summary.totalCogs);
    });
  });

  describe('aggregateSkuMetrics', () => {
    it('aggregates by SKU, separates sold vs returned units, classifies marginHealth, and sorts by grossSales desc', () => {
      const orders = reconcileOrders(
        [
          makeRecord({
            id: '1',
            orderId: 'OD1',
            sku: 'HEALTHY-SKU',
            saleAmount: 1000,
            bankSettlementValue: 900,
            commission: 50,
            shippingFee: 30,
            fixedFee: 20,
            quantity: 2,
            returnType: 'NA'
          }),
          makeRecord({
            id: '2',
            orderId: 'OD2',
            sku: 'LOSS-SKU',
            saleAmount: 200,
            bankSettlementValue: -40,
            commission: 20,
            shippingFee: 40,
            fixedFee: 10,
            quantity: 1,
            returnType: 'Customer Return'
          })
        ],
        {
          'HEALTHY-SKU': { landedCost: 100, gstRate: 0.18 },
          'LOSS-SKU': { landedCost: 100, gstRate: 0.18 }
        }
      );

      const metrics = aggregateSkuMetrics(orders, {
        'HEALTHY-SKU': { landedCost: 100, gstRate: 0.18 },
        'LOSS-SKU': { landedCost: 100, gstRate: 0.18 }
      });

      assert.equal(metrics.length, 2);
      assert.equal(metrics[0].sku, 'HEALTHY-SKU');
      assert.equal(metrics[0].unitsSold, 2);
      assert.equal(metrics[0].unitsReturned, 0);
      assert.equal(metrics[0].marginHealth, 'HEALTHY');
      assert.equal(metrics[0].isConfiguredInCatalog, true);

      assert.equal(metrics[1].sku, 'LOSS-SKU');
      assert.equal(metrics[1].unitsSold, 0);
      assert.equal(metrics[1].unitsReturned, 1);
      assert.equal(metrics[1].isLossMaking, true);
      assert.equal(metrics[1].marginHealth, 'LOSS');
    });
  });
});
