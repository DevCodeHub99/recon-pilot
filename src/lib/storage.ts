import { get, set, del } from 'idb-keyval';
import { SettlementRecord, AppSettings } from '../types/settlement';
import { DEFAULT_SETTINGS } from './reconciliation';
import seedDataRaw from './seedData.json';

const STORAGE_KEYS = {
  ORDERS: 'reconpilot_settlement_orders_v1',
  SKU_COSTS: 'reconpilot_sku_costs_v1',
  SETTINGS: 'reconpilot_settings_v1',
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

export async function loadStoredSkuCosts(): Promise<Record<string, number>> {
  try {
    const costs = await get<Record<string, number>>(STORAGE_KEYS.SKU_COSTS);
    if (costs && typeof costs === 'object' && Object.keys(costs).length > 0) {
      return costs;
    }
    await set(STORAGE_KEYS.SKU_COSTS, DEFAULT_INITIAL_SKU_COSTS);
    return DEFAULT_INITIAL_SKU_COSTS;
  } catch (err) {
    console.warn('Failed to load SKU costs from IndexedDB', err);
    return DEFAULT_INITIAL_SKU_COSTS;
  }
}

export async function saveStoredSkuCosts(costs: Record<string, number>): Promise<void> {
  try {
    await set(STORAGE_KEYS.SKU_COSTS, costs);
  } catch (err) {
    console.error('Failed to save SKU costs to IndexedDB', err);
  }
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

export async function resetToDemoDataset(): Promise<{
  orders: SettlementRecord[];
  skuCosts: Record<string, number>;
}> {
  const seed = seedDataRaw as SettlementRecord[];
  await set(STORAGE_KEYS.ORDERS, seed);
  await set(STORAGE_KEYS.SKU_COSTS, DEFAULT_INITIAL_SKU_COSTS);
  return {
    orders: seed,
    skuCosts: DEFAULT_INITIAL_SKU_COSTS
  };
}

export async function clearAllStoredData(): Promise<void> {
  await del(STORAGE_KEYS.ORDERS);
  await del(STORAGE_KEYS.SKU_COSTS);
  await del(STORAGE_KEYS.SETTINGS);
  await del(STORAGE_KEYS.LAST_IMPORT_REPORT);
}
