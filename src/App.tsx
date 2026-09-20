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
  ParseResult
} from './types/settlement';

import {
  reconcileOrders,
  calculateReconciliationSummary,
  aggregateSkuMetrics,
  DEFAULT_SETTINGS
} from './lib/reconciliation';

import {
  loadStoredOrders,
  saveStoredOrders,
  loadStoredSkuCosts,
  saveStoredSkuCosts,
  loadStoredSettings,
  saveStoredSettings,
  resetToDemoDataset,
  clearAllStoredData
} from './lib/storage';

export const App: React.FC = () => {
  const [currentRoute, setCurrentRoute] = useState<NavRoute>('dashboard');
  const [discrepancyTab, setDiscrepancyTab] = useState<string>('ALL');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Core data states
  const [orders, setOrders] = useState<SettlementRecord[]>([]);
  const [skuCosts, setSkuCosts] = useState<Record<string, any>>({});
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  // Modal audit state
  const [auditOrder, setAuditOrder] = useState<ReconciledOrder | null>(null);

  // Load initial data from IndexedDB or seed file
  useEffect(() => {
    async function init() {
      try {
        const [savedOrders, savedCosts, savedSettings] = await Promise.all([
          loadStoredOrders(),
          loadStoredSkuCosts(),
          loadStoredSettings()
        ]);

        setOrders(savedOrders);
        setSkuCosts(savedCosts);
        setSettings(savedSettings);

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

  // Memoized deterministic reconciliation calculations
  const reconciledOrders = useMemo(() => {
    return reconcileOrders(orders, skuCosts, settings);
  }, [orders, skuCosts, settings]);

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
    let newEntry: any = cost;
    if (gstRate !== undefined) {
      newEntry = {
        landedCost: cost,
        gstRate
      };
    } else if (existing && typeof existing === 'object') {
      newEntry = {
        ...existing,
        landedCost: cost
      };
    }
    const updated = { ...skuCosts, [sku]: newEntry };
    setSkuCosts(updated);
    saveStoredSkuCosts(updated);
  };

  const handleBulkUpdateCosts = (updatedCosts: Record<string, any>) => {
    setSkuCosts(updatedCosts);
    saveStoredSkuCosts(updatedCosts);
  };

  const handleImportSuccess = (newRecords: SettlementRecord[], report: ParseResult) => {
    setOrders(newRecords);
    saveStoredOrders(newRecords);
    setCurrentRoute('dashboard');
  };

  const handleResetDemo = async () => {
    setIsLoading(true);
    const { orders: demoOrders, skuCosts: demoCosts } = await resetToDemoDataset();
    setOrders(demoOrders);
    setSkuCosts(demoCosts);
    setIsLoading(false);
    alert('Attached Flipkart sample dataset reloaded successfully (1,250 transactions)!');
  };

  const handleClearData = async () => {
    await clearAllStoredData();
    setOrders([]);
    setSkuCosts({});
    alert('All stored records cleared.');
  };

  const handleUpdateSettings = (newSettings: AppSettings) => {
    setSettings(newSettings);
    saveStoredSettings(newSettings);
  };

  const handleNavigate = (route: NavRoute, options?: { tab?: string }) => {
    if (options?.tab) {
      setDiscrepancyTab(options.tab);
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
          onResetDemo={handleResetDemo}
          totalOrdersCount={orders.length}
        />

        <main className="page-wrapper">
          {currentRoute === 'dashboard' && (
            <DashboardView
              orders={searchedOrders}
              summary={summary}
              skuMetrics={skuMetrics}
              onSelectOrder={setAuditOrder}
              onNavigate={handleNavigate}
            />
          )}

          {currentRoute === 'settlement' && (
            <SettlementUploadView
              onImportSuccess={handleImportSuccess}
              onResetDemo={handleResetDemo}
              currentRecordsCount={orders.length}
            />
          )}

          {currentRoute === 'analytics' && (
            <SkuAnalyticsView
              skuMetrics={skuMetrics}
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
            />
          )}

          {currentRoute === 'discrepancy' && (
            <DiscrepancyReportView
              orders={searchedOrders}
              summary={summary}
              onSelectOrder={setAuditOrder}
              initialTab={discrepancyTab}
            />
          )}

          {currentRoute === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onResetDemo={handleResetDemo}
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
