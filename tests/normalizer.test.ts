import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseFiniteNumber,
  parseCleanString,
  normalizeDateString,
  normalizeAndValidateRecords
} from '../src/lib/normalizer';

describe('normalizer', () => {
  describe('parseFiniteNumber', () => {
    it('parses finite numbers and rounds to 2 decimal places', () => {
      assert.equal(parseFiniteNumber(499), 499);
      assert.equal(parseFiniteNumber(123.456), 123.46);
      assert.equal(parseFiniteNumber(-45.129), -45.13);
      assert.equal(parseFiniteNumber(0), 0);
    });

    it('parses currency-formatted strings (INR symbols, commas, Rs.)', () => {
      assert.equal(parseFiniteNumber('₹1,234.56'), 1234.56);
      assert.equal(parseFiniteNumber('Rs. 500.5'), 500.5);
      assert.equal(parseFiniteNumber('rs 99.995'), 100);
      assert.equal(parseFiniteNumber(' -₹ 250.25 '), -250.25);
    });

    it('returns defaultVal for null, undefined, empty, non-finite, or non-numeric values', () => {
      assert.equal(parseFiniteNumber(null), 0);
      assert.equal(parseFiniteNumber(undefined, 10), 10);
      assert.equal(parseFiniteNumber('', 5), 5);
      assert.equal(parseFiniteNumber('   ', 7), 7);
      assert.equal(parseFiniteNumber(NaN, 1), 1);
      assert.equal(parseFiniteNumber(Infinity, 2), 2);
      assert.equal(parseFiniteNumber(-Infinity, 3), 3);
      assert.equal(parseFiniteNumber('abc', 4), 4);
    });
  });

  describe('parseCleanString', () => {
    it('trims strings and stringifies primitives', () => {
      assert.equal(parseCleanString('  OD123  '), 'OD123');
      assert.equal(parseCleanString(42), '42');
      assert.equal(parseCleanString(false), 'false');
    });

    it('returns defaultVal for null, undefined, or whitespace-only strings', () => {
      assert.equal(parseCleanString(null), '');
      assert.equal(parseCleanString(undefined, 'NA'), 'NA');
      assert.equal(parseCleanString('   ', 'UNKNOWN'), 'UNKNOWN');
    });
  });

  describe('normalizeDateString', () => {
    beforeEach(() => {
      mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-15T10:00:00.000Z') });
    });

    afterEach(() => {
      mock.timers.reset();
    });

    it('normalizes YYYY-MM-DD, ISO timestamps, Date objects, and parseable date strings', () => {
      assert.equal(normalizeDateString('2026-12-10'), '2026-12-10');
      assert.equal(normalizeDateString('2026-12-10T14:30:00.000Z'), '2026-12-10');
      assert.equal(normalizeDateString(new Date('2026-11-05T00:00:00.000Z')), '2026-11-05');
      assert.equal(normalizeDateString('2026-12-01'), '2026-12-01');
    });

    it('uses fallback or deterministic current date when empty or nullish', () => {
      assert.equal(normalizeDateString(null), '2026-12-15');
      assert.equal(normalizeDateString(undefined, '2026-10-01'), '2026-10-01');
      assert.equal(normalizeDateString('   ', '2026-10-02'), '2026-10-02');
    });

    it('returns stringified value for invalid Date instances and unparseable text', () => {
      assert.equal(normalizeDateString(new Date('invalid-date')), 'Invalid Date');
      assert.equal(normalizeDateString('not-a-date'), 'not-a-date');
    });
  });

  describe('normalizeAndValidateRecords', () => {
    beforeEach(() => {
      mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-15T10:00:00.000Z') });
    });

    afterEach(() => {
      mock.timers.reset();
    });

    it('normalizes valid records, computes marketplaceFee when omitted, and preserves optional tax fields', () => {
      const outcome = normalizeAndValidateRecords(
        [
          {
            orderId: ' OD1001 ',
            orderItemId: ' OI1001 ',
            sku: ' SKU-A ',
            saleAmount: '₹499.00',
            bankSettlementValue: 382.5,
            commission: 49.9,
            fixedFee: 18,
            shippingFee: 48.6,
            reverseShippingFee: 0,
            tcs: 4.99,
            tds: 0.5,
            gstOnMpFee: 20.97,
            orderDate: '2026-12-09',
            quantity: 2,
            returnType: 'NA',
            category: 'Watches'
          }
        ],
        'xls'
      );

      assert.equal(outcome.totalRows, 1);
      assert.equal(outcome.validRows, 1);
      assert.equal(outcome.skippedRows, 0);
      assert.equal(outcome.duplicateRows, 0);
      assert.equal(outcome.negativeSettlementRows, 0);
      assert.equal(outcome.returnRows, 0);
      assert.deepEqual(outcome.validationWarnings, []);

      assert.deepEqual(outcome.records[0], {
        id: 'xls_OD1001_OI1001_0',
        orderId: 'OD1001',
        orderItemId: 'OI1001',
        neftId: undefined,
        neftType: undefined,
        paymentDate: '2026-12-09',
        bankSettlementValue: 382.5,
        saleAmount: 499,
        marketplaceFee: 116.5,
        taxes: 0,
        refund: 0,
        commission: 49.9,
        fixedFee: 18,
        collectionFee: 0,
        pickAndPackFee: 0,
        shippingFee: 48.6,
        reverseShippingFee: 0,
        tcs: 4.99,
        tds: 0.5,
        gstOnMpFee: 20.97,
        orderDate: '2026-12-09',
        dispatchDate: undefined,
        sku: 'SKU-A',
        quantity: 2,
        category: 'Watches',
        returnType: 'NA',
        returnStatus: undefined,
        invoiceId: undefined,
        invoiceDate: undefined
      });
    });

    it('preserves explicit marketplaceFee (including 0) and omits undefined optional tax fields', () => {
      const outcome = normalizeAndValidateRecords([
        {
          orderId: 'OD2001',
          sku: 'SKU-B',
          commission: 50,
          marketplaceFee: 0,
          quantity: 0
        }
      ]);

      assert.equal(outcome.validRows, 1);
      const rec = outcome.records[0];
      assert.equal(rec.orderItemId, 'OD2001');
      assert.equal(rec.marketplaceFee, 0);
      assert.equal(rec.quantity, 1);
      assert.equal('tcs' in rec, false);
      assert.equal('tds' in rec, false);
      assert.equal('gstOnMpFee' in rec, false);
    });

    it('skips rows missing both orderId and orderItemId and tracks duplicates, returns, and negative payouts', () => {
      const outcome = normalizeAndValidateRecords([
        { sku: 'NO-ORDER' },
        { orderItemId: 'OI-ONLY', bankSettlementValue: -120, returnType: 'Customer Return' },
        { orderItemId: 'OI-ONLY', sku: 'UNKNOWN-SKU', bankSettlementValue: 100 }
      ]);

      assert.equal(outcome.totalRows, 3);
      assert.equal(outcome.validRows, 2);
      assert.equal(outcome.skippedRows, 1);
      assert.equal(outcome.duplicateRows, 1);
      assert.equal(outcome.negativeSettlementRows, 1);
      assert.equal(outcome.returnRows, 1);
      assert.equal(outcome.records[0].orderId, 'OI-ONLY');
      assert.equal(outcome.records[0].sku, 'UNKNOWN-SKU');
      assert.deepEqual(outcome.validationWarnings, [
        'Row 1: Skipped because both Order ID and Order Item ID are missing.',
        'Row 2 (OI-ONLY): Missing SKU; defaulted to UNKNOWN-SKU.',
        'Row 3 (OI-ONLY): Missing SKU; defaulted to UNKNOWN-SKU.'
      ]);
    });

    it('caps validationWarnings at 20 entries and handles empty input', () => {
      const empty = normalizeAndValidateRecords([]);
      assert.deepEqual(empty, {
        records: [],
        totalRows: 0,
        validRows: 0,
        skippedRows: 0,
        duplicateRows: 0,
        negativeSettlementRows: 0,
        returnRows: 0,
        validationWarnings: []
      });

      const manyInvalid = Array.from({ length: 25 }, () => ({}));
      const outcome = normalizeAndValidateRecords(manyInvalid);
      assert.equal(outcome.skippedRows, 25);
      assert.equal(outcome.validationWarnings.length, 20);
    });
  });
});
