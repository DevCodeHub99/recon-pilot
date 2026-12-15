import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_API_CONFIG,
  DEFAULT_FIELD_MAPPINGS,
  SAMPLE_FLIPKART_SANDBOX_PAYLOAD,
  validateApiConfig,
  normalizeApiPayload
} from '../src/lib/flipkartApi';
import { ApiProviderConfig } from '../src/types/settlement';

function makeValidClientCredsConfig(
  overrides: Partial<ApiProviderConfig> = {}
): ApiProviderConfig {
  return {
    ...DEFAULT_API_CONFIG,
    enabled: true,
    authMode: 'client_credentials',
    appId: 'app-123',
    appSecret: 'secret-456',
    fieldMapping: { ...DEFAULT_FIELD_MAPPINGS.flipkart_v3_shipments },
    ...overrides
  };
}

describe('flipkartApi', () => {
  describe('validateApiConfig', () => {
    it('returns no errors for valid client_credentials and bearer_token configs', () => {
      assert.deepEqual(validateApiConfig(makeValidClientCredsConfig()), []);

      const bearerConfig = makeValidClientCredsConfig({
        authMode: 'bearer_token',
        appId: '',
        appSecret: '',
        accessToken: 'bearer-xyz',
        httpMethod: 'GET',
        requestBodyJson: '{not-checked-for-get'
      });
      assert.deepEqual(validateApiConfig(bearerConfig), []);
    });

    it('validates baseUrl, corsProxyUrl, endpointPath, and auth credentials', () => {
      const invalid = makeValidClientCredsConfig({
        baseUrl: 'ftp://api.flipkart.net',
        transportMode: 'custom_proxy',
        corsProxyUrl: 'not-a-url',
        endpointPath: '   ',
        appId: '',
        appSecret: ''
      });

      const errors = validateApiConfig(invalid);
      assert.deepEqual(errors, [
        'Base URL must be a valid http:// or https:// URL.',
        'Custom CORS Proxy URL must be a valid http:// or https:// URL.',
        'API Endpoint Path is required (e.g. /sellers/v3/shipments/filter/).',
        'App ID is required for Client Credentials OAuth.',
        'App Secret is required for Client Credentials OAuth.'
      ]);
    });

    it('requires accessToken in bearer_token mode and validates optional corsProxyUrl in builtin_proxy mode', () => {
      const errors = validateApiConfig(
        makeValidClientCredsConfig({
          authMode: 'bearer_token',
          accessToken: '   ',
          transportMode: 'builtin_proxy',
          corsProxyUrl: 'invalid-proxy'
        })
      );

      assert.deepEqual(errors, [
        'CORS Proxy URL must be a valid http:// or https:// URL.',
        'Bearer Access Token is required for Direct Token mode.'
      ]);
    });

    it('validates POST requestBodyJson, customHeadersJson object shape, and fieldMapping IDs', () => {
      const invalidJsonErrors = validateApiConfig(
        makeValidClientCredsConfig({
          httpMethod: 'POST',
          requestBodyJson: '{bad-json',
          customHeadersJson: '["not-an-object"]',
          fieldMapping: {
            ...DEFAULT_FIELD_MAPPINGS.flipkart_v3_shipments,
            orderId: '',
            orderItemId: '   '
          }
        })
      );

      assert.deepEqual(invalidJsonErrors, [
        'POST Request Body must be valid JSON.',
        'Custom Headers must be a valid JSON object.',
        'Field mapping must specify at least Order ID or Order Item ID.'
      ]);

      const unparseableHeaders = validateApiConfig(
        makeValidClientCredsConfig({
          customHeadersJson: '{bad'
        })
      );
      assert.deepEqual(unparseableHeaders, ['Custom Headers must be valid JSON.']);
    });
  });

  describe('normalizeApiPayload & SAMPLE_FLIPKART_SANDBOX_PAYLOAD', () => {
    it('flattens and normalizes SAMPLE_FLIPKART_SANDBOX_PAYLOAD using DEFAULT_API_CONFIG', () => {
      const outcome = normalizeApiPayload(SAMPLE_FLIPKART_SANDBOX_PAYLOAD, DEFAULT_API_CONFIG);

      assert.equal(outcome.totalRows, 2);
      assert.equal(outcome.validRows, 2);
      assert.equal(outcome.skippedRows, 0);
      assert.equal(outcome.duplicateRows, 0);
      assert.deepEqual(outcome.validationWarnings, []);

      assert.deepEqual(outcome.records[0], {
        id: 'api_0_OD432100001',
        orderId: 'OD432100001',
        orderItemId: 'OI432100001',
        neftId: 'FK-SBX-SHP-1001',
        neftType: undefined,
        paymentDate: '2026-12-10',
        bankSettlementValue: 382.5,
        saleAmount: 382.5,
        marketplaceFee: 116.5,
        taxes: 18.2,
        refund: 0,
        commission: 49.9,
        fixedFee: 18,
        collectionFee: 0,
        pickAndPackFee: 0,
        shippingFee: 48.6,
        reverseShippingFee: 0,
        orderDate: '2026-12-09',
        dispatchDate: undefined,
        sku: 'D7 Men-Watches',
        quantity: 1,
        category: 'Watches',
        returnType: 'NA',
        returnStatus: undefined,
        invoiceId: undefined,
        invoiceDate: undefined
      });

      assert.equal(outcome.records[1].id, 'api_1_OD432100002');
      assert.equal(outcome.records[1].orderId, 'OD432100002');
      assert.equal(outcome.records[1].orderItemId, 'OI432100002');
      assert.equal(outcome.records[1].sku, 'D3_BLK');
      assert.equal(outcome.records[1].quantity, 2);
      assert.equal(outcome.records[1].saleAmount, 675);
      assert.equal(outcome.records[1].bankSettlementValue, 675);
      assert.equal(outcome.records[1].marketplaceFee, 190.8);
      assert.equal(outcome.records[1].neftId, 'FK-SBX-SHP-1001');
    });

    it('supports root array payloads when recordsPath is empty and nested dot-paths', () => {
      const rootArrayConfig: ApiProviderConfig = {
        ...DEFAULT_API_CONFIG,
        fieldMapping: {
          ...DEFAULT_FIELD_MAPPINGS.flipkart_settlement_json,
          recordsPath: ''
        }
      };

      const rootOutcome = normalizeApiPayload(
        [
          {
            orderId: 'OD-ROOT-1',
            orderItemId: 'OI-ROOT-1',
            sku: 'SKU-ROOT',
            saleAmount: 300,
            bankSettlementValue: 250
          }
        ],
        rootArrayConfig
      );
      assert.equal(rootOutcome.validRows, 1);
      assert.equal(rootOutcome.records[0].orderId, 'OD-ROOT-1');

      const nestedConfig: ApiProviderConfig = {
        ...DEFAULT_API_CONFIG,
        fieldMapping: {
          ...DEFAULT_FIELD_MAPPINGS.custom_json,
          recordsPath: 'payload.items'
        }
      };
      const nestedOutcome = normalizeApiPayload(
        {
          payload: {
            items: [
              {
                order_id: 'OD-NEST-1',
                order_item_id: 'OI-NEST-1',
                sku: 'SKU-NEST',
                sale_amount: 600,
                bank_settlement_value: 500
              }
            ]
          }
        },
        nestedConfig
      );
      assert.equal(nestedOutcome.validRows, 1);
      assert.equal(nestedOutcome.records[0].saleAmount, 600);
      assert.equal(nestedOutcome.records[0].bankSettlementValue, 500);
    });

    it('throws descriptive errors when recordsPath or root payload is not an array', () => {
      assert.throws(
        () => normalizeApiPayload({ shipments: { not: 'an-array' } }, DEFAULT_API_CONFIG),
        /Expected an array at JSON path "shipments", but received object\./
      );

      const emptyPathConfig: ApiProviderConfig = {
        ...DEFAULT_API_CONFIG,
        fieldMapping: { ...DEFAULT_FIELD_MAPPINGS.flipkart_settlement_json, recordsPath: '' }
      };
      assert.throws(
        () => normalizeApiPayload({ data: [] }, emptyPathConfig),
        /Expected JSON response root to be an array when Records Path is empty\./
      );
    });
  });
});
