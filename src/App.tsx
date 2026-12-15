import React, { useState, useEffect, useMemo } from 'react';
import { NavRoute, Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { DashboardView } from './components/dashboard/DashboardView';
import { SettlementUploadView } from './components/settlement/SettlementUploadView';
import { SkuAnalyticsView } from './components/analytics/SkuAnalyticsView';
import { SkuCostingManager } from './components/costing/SkuCostingManager';
import { DiscrepancyReportView } from './components/discrepancy/DiscrepancyReportView';
import { SettingsView } from './components/settings/SettingsView';
import { OrderAuditModal } from './components/common/OrderAuditModal';

import {
  SettlementRecord,
  ReconciledOrder,
  AppSettings,
  ParseResult,
  DisputeClaimStatus,
  AutoMappingSummary,
  ImportMode,
  ApiProviderConfig,
  DatasetOrigin
} from './types/settlement';

import {
  reconcileOrders,
  calculateReconciliationSummary,
  aggregateSkuMetrics,
  analyzeAutoMapping,
  DEFAULT_SETTINGS
} from './lib/reconciliation';

import {
  loadStoredOrders,
  saveStoredOrders,
  loadMasterSkuCatalog,
  saveMasterSkuCatalog,
  loadDisputeClaims,
  saveDisputeClaims,
  loadStoredSettings,
  saveStoredSettings,
  loadApiConfig,
  saveApiConfig,
  loadDatasetOrigin,
  saveDatasetOrigin,
  clearStoredOrdersOnly,
  clearAllStoredData
} from './lib/storage';
import { DEFAULT_API_CONFIG, syncFromApiProvider } from './lib/flipkartApi';

export const App: React.FC = () => {
  const [currentRoute, setCurrentRoute] = useState<NavRoute>('dashboard');
  const [discrepancyTab, setDiscrepancyTab] = useState<string>('ALL');
  const [costingInitialFilter, setCostingInitialFilter] = useState<'ALL' | 'CONFIGURED' | 'UNCONFIGURED'>('ALL');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Core data states
  const [orders, setOrders] = useState<SettlementRecord[]>([]);
  const [skuCosts, setSkuCosts] = useState<Record<string, any>>({});
  const [disputeClaims, setDisputeClaims] = useState<Record<string, DisputeClaimStatus>>({});
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [apiConfig, setApiConfig] = useState<ApiProviderConfig>(DEFAULT_API_CONFIG);
  const [datasetOrigin, setDatasetOrigin] = useState<DatasetOrigin>('empty');
  const [isSyncingApi, setIsSyncingApi] = useState(false);
  const [apiSyncError, setApiSyncError] = useState<string | null>(null);
  const [autoMappingSummary, setAutoMappingSummary] = useState<AutoMappingSummary | null>(null);

  // Modal audit state
  const [auditOrder, setAuditOrder] = useState<ReconciledOrder | null>(null);

  // Load initial data from IndexedDB or seed file
  useEffect(() => {
    async function init() {
      try {
        const [savedCatalog, savedClaims, savedSettings, savedApiConfig, savedOrigin] = await Promise.all([
          loadMasterSkuCatalog(),
          loadDisputeClaims(),
          loadStoredSettings(),
          loadApiConfig(),
          loadDatasetOrigin()
        ]);

        let savedOrders = await loadStoredOrders();
        let activeOrigin: DatasetOrigin =
          savedOrders.length === 0 ? 'empty' : savedOrigin;

        // Clear any legacy demo data from earlier sessions so only real user data is shown
        if (activeOrigin === 'demo') {
          savedOrders = [];
          activeOrigin = 'empty';
          await saveStoredOrders([]);
          await saveDatasetOrigin('empty');
        }

        setOrders(savedOrders);
        setDatasetOrigin(activeOrigin);
        setSkuCosts(savedCatalog);
        setDisputeClaims(savedClaims);
        setSettings(savedSettings);
        setApiConfig(savedApiConfig);

        // Calculate auto-mapping summary for initial dataset
        if (savedOrders.length > 0) {
          const summary = analyzeAutoMapping(savedOrders, savedCatalog);
          setAutoMappingSummary(summary);
        }

        const currentTheme = savedSettings.theme === 'light' ? 'light' : 'dark';
        setTheme(currentTheme);
        document.documentElement.setAttribute('data-theme', currentTheme);
      } catch (err) {
        console.error('Initialization error', err);
      } finally {
        setIsLoading(false);
      }
    }
    init();
  }, []);

  // Sync theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Memoized deterministic reconciliation calculations with Master SKU Catalog & Dispute Claims
  const reconciledOrders = useMemo(() => {
    return reconcileOrders(orders, skuCosts, settings, disputeClaims);
  }, [orders, skuCosts, settings, disputeClaims]);

  const summary = useMemo(() => {
    return calculateReconciliationSummary(reconciledOrders);
  }, [reconciledOrders]);

  const skuMetrics = useMemo(() => {
    return aggregateSkuMetrics(
      reconciledOrders,
      skuCosts,
      settings.defaultLandedCost,
      settings.defaultGstRate || 0.18
    );
  }, [reconciledOrders, skuCosts, settings.defaultLandedCost, settings.defaultGstRate]);

  // Filtered orders when global search query is entered in header
  const searchedOrders = useMemo(() => {
    if (!searchQuery.trim()) return reconciledOrders;
    const q = searchQuery.toLowerCase().trim();
    return reconciledOrders.filter(
      (o) =>
        o.orderId.toLowerCase().includes(q) ||
        o.sku.toLowerCase().includes(q) ||
        (o.neftId || '').toLowerCase().includes(q) ||
        (o.orderItemId || '').toLowerCase().includes(q)
    );
  }, [reconciledOrders, searchQuery]);

  // Handlers
  const handleToggleTheme = () => {
    const nextTheme: 'dark' | 'light' = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    const updatedSettings: AppSettings = { ...settings, theme: nextTheme };
    setSettings(updatedSettings);
    saveStoredSettings(updatedSettings);
  };

  const handleUpdateSkuCost = (sku: string, cost: number, gstRate?: number) => {
    const existing = skuCosts[sku];
    let newEntry: any = {
      sku,
      landedCost: cost,
      gstRate: gstRate !== undefined ? gstRate : (existing?.gstRate !== undefined ? existing.gstRate : 0.18),
      category: existing?.category,
      updatedAt: new Date().toISOString(),
      source: 'manual'
    };
    const updated = { ...skuCosts, [sku]: newEntry };
    setSkuCosts(updated);
    saveMasterSkuCatalog(updated);
  };

  const handleBulkUpdateCosts = (updatedCosts: Record<string, any>) => {
    setSkuCosts(updatedCosts);
    saveMasterSkuCatalog(updatedCosts);
  };

  const handleUpdateDisputeStatus = (orderId: string, status: DisputeClaimStatus) => {
    const next = { ...disputeClaims, [orderId]: status };
    setDisputeClaims(next);
    saveDisputeClaims(next);
  };

  const handleImportSuccess = (newRecords: SettlementRecord[], report: ParseResult, mode: 'REPLACE' | 'APPEND' = 'REPLACE') => {
    const incomingOrigin: DatasetOrigin = report.sheets?.[0]?.startsWith('API:') ? 'api' : 'excel';
    let finalRecords: SettlementRecord[] = [];

    // Only append when existing data is from the same real source (never mix demo data with live/excel)
    const canAppend =
      mode === 'APPEND' &&
      datasetOrigin !== 'demo' &&
      datasetOrigin !== 'empty' &&
      datasetOrigin === incomingOrigin;

    if (canAppend) {
      // Deduplicate orders by orderId + orderItemId
      const map = new Map<string, SettlementRecord>();
      for (const o of orders) {
        map.set(`${o.orderId}_${o.orderItemId}`, o);
      }
      for (const r of newRecords) {
        map.set(`${r.orderId}_${r.orderItemId}`, r);
      }
      finalRecords = Array.from(map.values());
    } else {
      finalRecords = newRecords;
    }

    setOrders(finalRecords);
    saveStoredOrders(finalRecords);
    setDatasetOrigin(incomingOrigin);
    saveDatasetOrigin(incomingOrigin);

    // Analyze auto-mapping against Master SKU Catalog
    const mapping = analyzeAutoMapping(finalRecords, skuCosts);
    setAutoMappingSummary(mapping);

    // If new SKUs detected, stay on settlement view to let user review the banner, or jump to dashboard if all mapped
    if (mapping.newSkusCount === 0) {
      setCurrentRoute('dashboard');
    }
  };

  const handleClearOrdersOnly = async () => {
    await clearStoredOrdersOnly();
    setOrders([]);
    setDatasetOrigin('empty');
    setAutoMappingSummary(null);
    alert('Settlement orders cleared. Your Master SKU Cost & Tax Catalog remains safely preserved in your browser!');
  };

  const handleClearData = async () => {
    await clearAllStoredData();
    setOrders([]);
    setDatasetOrigin('empty');
    setSkuCosts({});
    setDisputeClaims({});
    setAutoMappingSummary(null);
    alert('All stored records and Master SKU Catalog cleared.');
  };

  const handleUpdateSettings = (newSettings: AppSettings) => {
    setSettings(newSettings);
    saveStoredSettings(newSettings);
  };

  const handleUpdateApiConfig = (newApiConfig: ApiProviderConfig) => {
    setApiConfig(newApiConfig);
    saveApiConfig(newApiConfig);
    setApiSyncError(null);

    // Switching to Live API mode immediately clears any dummy demo dataset so only live data is shown
    if (newApiConfig.enabled && datasetOrigin === 'demo') {
      setOrders([]);
      saveStoredOrders([]);
      setDatasetOrigin('empty');
      saveDatasetOrigin('empty');
      setAutoMappingSummary(null);
    }
  };

  const handleDashboardApiSync = async () => {
    setIsSyncingApi(true);
    setApiSyncError(null);
    try {
      const { parseResult, updatedConfig } = await syncFromApiProvider(apiConfig);
      setApiConfig(updatedConfig);
      saveApiConfig(updatedConfig);
      handleImportSuccess(parseResult.records, parseResult, 'REPLACE');
    } catch (err: any) {
      setApiSyncError(err?.message || 'Live API sync failed.');
    } finally {
      setIsSyncingApi(false);
    }
  };

  const handleNavigate = (route: NavRoute, options?: { tab?: string; costingFilter?: 'ALL' | 'CONFIGURED' | 'UNCONFIGURED' }) => {
    if (options?.tab) {
      setDiscrepancyTab(options.tab);
    }
    if (options?.costingFilter) {
      setCostingInitialFilter(options.costingFilter);
    }
    setCurrentRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (isLoading) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          width: '100vw',
          backgroundColor: 'var(--bg-primary)',
          color: 'var(--text-primary)',
          gap: 16
        }}
      >
        <div className="pulse-dot" style={{ width: 24, height: 24 }} />
        <h2 style={{ fontSize: 18, fontWeight: 700 }}>Loading ReconPilot Flipkart Suite…</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
          Parsing settlements and preparing local database
        </p>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Sidebar */}
      <Sidebar
        currentRoute={currentRoute}
        onRouteChange={(route) => handleNavigate(route)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        discrepancyCount={summary.underpaidCount}
        lossMakingCount={summary.lossMakingOrdersCount}
        totalOrdersCount={orders.length}
      />

      {/* Main Content Area */}
      <div className="main-content">
        <Header
          currentRoute={currentRoute}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          totalOrdersCount={orders.length}
          datasetOrigin={datasetOrigin}
          apiEnabled={apiConfig.enabled}
        />

        <main className="page-wrapper">
          {currentRoute === 'dashboard' && (
            <DashboardView
              orders={searchedOrders}
              summary={summary}
              skuMetrics={skuMetrics}
              onSelectOrder={setAuditOrder}
              onNavigate={handleNavigate}
              apiEnabled={apiConfig.enabled}
              isSyncingApi={isSyncingApi}
              apiSyncError={apiSyncError}
              onSyncApiNow={handleDashboardApiSync}
            />
          )}

          {currentRoute === 'settlement' && (
            <SettlementUploadView
              onImportSuccess={handleImportSuccess}
              currentRecordsCount={orders.length}
              masterCatalogCount={Object.keys(skuCosts).length}
              autoMappingSummary={autoMappingSummary}
              apiConfig={apiConfig}
              onUpdateApiConfig={handleUpdateApiConfig}
              onNavigateToSettings={() => handleNavigate('settings')}
              onNavigateToCosting={(filter) => {
                if (filter) setCostingInitialFilter(filter as any);
                handleNavigate('costing');
              }}
              onNavigateToDashboard={() => handleNavigate('dashboard')}
            />
          )}

          {currentRoute === 'analytics' && (
            <SkuAnalyticsView
              skuMetrics={skuMetrics}
              orders={searchedOrders}
              onUpdateCost={handleUpdateSkuCost}
              onSelectOrder={setAuditOrder}
              onNavigateToCosting={(sku) => {
                if (sku) setSearchQuery(sku);
                handleNavigate('costing');
              }}
            />
          )}

          {currentRoute === 'costing' && (
            <SkuCostingManager
              skuMetrics={skuMetrics}
              skuCosts={skuCosts}
              onUpdateCost={handleUpdateSkuCost}
              onBulkUpdateCosts={handleBulkUpdateCosts}
              defaultCost={settings.defaultLandedCost}
              initialFilter={costingInitialFilter}
              onNavigateToAnalytics={() => handleNavigate('analytics')}
            />
          )}

          {currentRoute === 'discrepancy' && (
            <DiscrepancyReportView
              orders={searchedOrders}
              summary={summary}
              onSelectOrder={setAuditOrder}
              initialTab={discrepancyTab}
              onUpdateDisputeStatus={handleUpdateDisputeStatus}
            />
          )}

          {currentRoute === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              apiConfig={apiConfig}
              onUpdateApiConfig={handleUpdateApiConfig}
              onClearOrdersOnly={handleClearOrdersOnly}
              onClearData={handleClearData}
            />
          )}
        </main>
      </div>

      {/* Deterministic Audit Modal with Financial Waterfall */}
      {auditOrder && (
        <OrderAuditModal
          order={auditOrder}
          onClose={() => setAuditOrder(null)}
          onNavigateToCosting={(sku) => {
            setSearchQuery(sku);
            handleNavigate('costing');
          }}
        />
      )}
    </div>
  );
};
