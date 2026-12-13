import { get, set, del } from 'idb-keyval';
import {
  SettlementRecord,
  AppSettings,
  MasterSkuCatalogEntry,
  DisputeClaimStatus,
  ApiProviderConfig
} from '../types/settlement';
import { DEFAULT_SETTINGS } from './reconciliation';
import { DEFAULT_API_CONFIG } from './flipkartApi';
import seedDataRaw from './seedData.json';

const STORAGE_KEYS = {
  ORDERS: 'reconpilot_settlement_orders_v1',
  SKU_COSTS: 'reconpilot_sku_costs_v1',
  MASTER_SKU_CATALOG: 'reconpilot_master_sku_catalog_v2',
  DISPUTE_CLAIMS: 'reconpilot_dispute_claims_v1',
  SETTINGS: 'reconpilot_settings_v1',
  API_CONFIG: 'reconpilot_api_config_v1',
  LAST_IMPORT_REPORT: 'reconpilot_last_import_report_v1'
};

const DEFAULT_INITIAL_SKU_COSTS: Record<string, number> = {
  'D7 Men-Watches': 70,
  'D3 Men-Watches': 70,
  'D3_GLD': 75,
  'D3_BLK': 75,
  'D3_GRN': 75,
  'D7_GLD': 72,
  'D7_WHT': 72,
  'D7_GRN': 72,
  'NEW D11': 80,
  'NEW D8': 78,
  'ZAPTOE_D22': 85
};

export async function loadStoredOrders(): Promise<SettlementRecord[]> {
  try {
    const data = await get<SettlementRecord[]>(STORAGE_KEYS.ORDERS);
    if (data && Array.isArray(data) && data.length > 0) {
      return data;
    }
    // Fallback: seed data from the attached Flipkart file!
    const seed = seedDataRaw as SettlementRecord[];
    await set(STORAGE_KEYS.ORDERS, seed);
    return seed;
  } catch (err) {
    console.warn('Failed to load orders from IndexedDB, using seed data fallback', err);
    return seedDataRaw as SettlementRecord[];
  }
}

export async function saveStoredOrders(orders: SettlementRecord[]): Promise<void> {
  try {
    await set(STORAGE_KEYS.ORDERS, orders);
  } catch (err) {
    console.error('Failed to save orders to IndexedDB', err);
  }
}

/**
 * Load persistent Master SKU Cost & Tax Catalog
 * Automatically migrates from v1 storage if available, or seeds defaults.
 */
export async function loadMasterSkuCatalog(): Promise<Record<string, MasterSkuCatalogEntry>> {
  try {
    const catalog = await get<Record<string, MasterSkuCatalogEntry>>(STORAGE_KEYS.MASTER_SKU_CATALOG);
    if (catalog && typeof catalog === 'object' && Object.keys(catalog).length > 0) {
      return catalog;
    }

    // Check v1 legacy storage for migration
    const legacy = await get<Record<string, any>>(STORAGE_KEYS.SKU_COSTS);
    const initial: Record<string, MasterSkuCatalogEntry> = {};
    const sourceData = legacy && Object.keys(legacy).length > 0 ? legacy : DEFAULT_INITIAL_SKU_COSTS;

    for (const [sku, val] of Object.entries(sourceData)) {
      if (typeof val === 'number') {
        initial[sku] = {
          sku,
          landedCost: val,
          gstRate: 0.18,
          updatedAt: new Date().toISOString(),
          source: 'manual'
        };
      } else if (val && typeof val === 'object') {
        initial[sku] = {
          sku,
          landedCost: Number(val.landedCost) || 65,
          gstRate: Number(val.gstRate) !== undefined ? Number(val.gstRate) : 0.18,
          category: val.category,
          updatedAt: val.updatedAt || new Date().toISOString(),
          source: val.source || 'manual'
        };
      }
    }

    await set(STORAGE_KEYS.MASTER_SKU_CATALOG, initial);
    return initial;
  } catch (err) {
    console.warn('Failed to load Master SKU Catalog from IndexedDB, using default catalog', err);
    const fallback: Record<string, MasterSkuCatalogEntry> = {};
    for (const [sku, cost] of Object.entries(DEFAULT_INITIAL_SKU_COSTS)) {
      fallback[sku] = {
        sku,
        landedCost: cost,
        gstRate: 0.18,
        updatedAt: new Date().toISOString(),
        source: 'default'
      };
    }
    return fallback;
  }
}

export async function saveMasterSkuCatalog(catalog: Record<string, MasterSkuCatalogEntry>): Promise<void> {
  try {
    await set(STORAGE_KEYS.MASTER_SKU_CATALOG, catalog);
    // Also sync to legacy key for any remaining dependencies
    await set(STORAGE_KEYS.SKU_COSTS, catalog);
  } catch (err) {
    console.error('Failed to save Master SKU Catalog to IndexedDB', err);
  }
}

/**
 * Dispute claim statuses for discrepancy tracking
 */
export async function loadDisputeClaims(): Promise<Record<string, DisputeClaimStatus>> {
  try {
    const claims = await get<Record<string, DisputeClaimStatus>>(STORAGE_KEYS.DISPUTE_CLAIMS);
    return claims && typeof claims === 'object' ? claims : {};
  } catch (err) {
    console.warn('Failed to load dispute claims from IndexedDB', err);
    return {};
  }
}

export async function saveDisputeClaims(claims: Record<string, DisputeClaimStatus>): Promise<void> {
  try {
    await set(STORAGE_KEYS.DISPUTE_CLAIMS, claims);
  } catch (err) {
    console.error('Failed to save dispute claims to IndexedDB', err);
  }
}

// Backward-compatible wrappers
export async function loadStoredSkuCosts(): Promise<Record<string, any>> {
  return loadMasterSkuCatalog();
}

export async function saveStoredSkuCosts(costs: Record<string, any>): Promise<void> {
  return saveMasterSkuCatalog(costs);
}

export async function loadStoredSettings(): Promise<AppSettings> {
  try {
    const saved = await get<AppSettings>(STORAGE_KEYS.SETTINGS);
    if (saved) {
      return { ...DEFAULT_SETTINGS, ...saved };
    }
    return DEFAULT_SETTINGS;
  } catch (err) {
    console.warn('Failed to load settings from IndexedDB', err);
    return DEFAULT_SETTINGS;
  }
}

export async function saveStoredSettings(settings: AppSettings): Promise<void> {
  try {
    await set(STORAGE_KEYS.SETTINGS, settings);
  } catch (err) {
    console.error('Failed to save settings to IndexedDB', err);
  }
}

export async function loadApiConfig(): Promise<ApiProviderConfig> {
  try {
    const saved = await get<ApiProviderConfig>(STORAGE_KEYS.API_CONFIG);
    if (saved) {
      return {
        ...DEFAULT_API_CONFIG,
        ...saved,
        fieldMapping: {
          ...DEFAULT_API_CONFIG.fieldMapping,
          ...(saved.fieldMapping || {})
        }
      };
    }
    return { ...DEFAULT_API_CONFIG };
  } catch (err) {
    console.warn('Failed to load API config from IndexedDB', err);
    return { ...DEFAULT_API_CONFIG };
  }
}

export async function saveApiConfig(config: ApiProviderConfig): Promise<void> {
  try {
    await set(STORAGE_KEYS.API_CONFIG, config);
  } catch (err) {
    console.error('Failed to save API config to IndexedDB', err);
  }
}

export async function resetToDemoDataset(): Promise<{
  orders: SettlementRecord[];
  skuCosts: Record<string, MasterSkuCatalogEntry>;
}> {
  const seed = seedDataRaw as SettlementRecord[];
  const initial: Record<string, MasterSkuCatalogEntry> = {};
  for (const [sku, cost] of Object.entries(DEFAULT_INITIAL_SKU_COSTS)) {
    initial[sku] = {
      sku,
      landedCost: cost,
      gstRate: 0.18,
      updatedAt: new Date().toISOString(),
      source: 'default'
    };
  }
  await set(STORAGE_KEYS.ORDERS, seed);
  await set(STORAGE_KEYS.MASTER_SKU_CATALOG, initial);
  return {
    orders: seed,
    skuCosts: initial
  };
}

/**
 * Clear ONLY settlement orders, keeping the Master SKU Cost Catalog intact!
 * Sellers will NOT lose their 2,100+ product landed costs when uploading a new month.
 */
export async function clearStoredOrdersOnly(): Promise<void> {
  await del(STORAGE_KEYS.ORDERS);
  await del(STORAGE_KEYS.LAST_IMPORT_REPORT);
}

/**
 * Full clear if the seller explicitly wants to reset everything including SKU costs.
 */
export async function clearAllStoredData(): Promise<void> {
  await del(STORAGE_KEYS.ORDERS);
  await del(STORAGE_KEYS.SKU_COSTS);
  await del(STORAGE_KEYS.MASTER_SKU_CATALOG);
  await del(STORAGE_KEYS.DISPUTE_CLAIMS);
  await del(STORAGE_KEYS.SETTINGS);
  await del(STORAGE_KEYS.API_CONFIG);
  await del(STORAGE_KEYS.LAST_IMPORT_REPORT);
}
