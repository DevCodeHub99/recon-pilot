import React, { useState, useMemo, useRef, useEffect } from 'react';
import { SkuMetric } from '../../types/settlement';
import { formatINR, formatPercent } from '../../lib/formatters';
import {
  Search,
  Check,
  Download,
  Upload,
  X,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Percent,
  Scale,
  Layers,
  HelpCircle,
  FileSpreadsheet
} from 'lucide-react';
import * as XLSX from 'xlsx';

const GST_SLABS = [
  { value: 0, label: '0% (Exempt)' },
  { value: 0.05, label: '5%' },
  { value: 0.12, label: '12%' },
  { value: 0.18, label: '18% (Standard)' },
  { value: 0.28, label: '28%' }
];

interface SkuCostingManagerProps {
  skuMetrics: SkuMetric[];
  skuCosts: Record<string, any>;
  onUpdateCost: (sku: string, cost: number, gstRate?: number) => void;
  onBulkUpdateCosts: (costs: Record<string, any>) => void;
  defaultCost: number;
  initialFilter?: 'ALL' | 'CONFIGURED' | 'UNCONFIGURED';
  onNavigateToAnalytics?: () => void;
}

export const SkuCostingManager: React.FC<SkuCostingManagerProps> = ({
  skuMetrics,
  skuCosts,
  onUpdateCost,
  onBulkUpdateCosts,
  defaultCost,
  initialFilter = 'ALL',
  onNavigateToAnalytics
}) => {
  const [search, setSearch] = useState('');
  const [tabFilter, setTabFilter] = useState<'ALL' | 'CONFIGURED' | 'UNCONFIGURED'>(initialFilter);
  const [localCosts, setLocalCosts] = useState<Record<string, number>>({});
  const [localGst, setLocalGst] = useState<Record<string, number>>({});
  const [savedSkus, setSavedSkus] = useState<Record<string, boolean>>({});
  const [bulkVal, setBulkVal] = useState<string>('70');
  const [bulkGst, setBulkGst] = useState<number>(0.18);

  const bulkImportInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialFilter) {
      setTabFilter(initialFilter);
    }
  }, [initialFilter]);

  // Counts of configured vs unconfigured
  const { configuredCount, unconfiguredCount } = useMemo(() => {
    let conf = 0;
    let unconf = 0;
    for (const s of skuMetrics) {
      const entry = skuCosts[s.sku];
      const isConf = typeof entry === 'number' || (entry && typeof entry.landedCost === 'number');
      if (isConf) conf++;
      else unconf++;
    }
    return { configuredCount: conf, unconfiguredCount: unconf };
  }, [skuMetrics, skuCosts]);

  const skus = useMemo(() => {
    return skuMetrics.filter((s) => {
      // Search match
      const matchesSearch = s.sku.toLowerCase().includes(search.toLowerCase()) ||
        (s.category && s.category.toLowerCase().includes(search.toLowerCase()));
      if (!matchesSearch) return false;

      // Tab filter
      const entry = skuCosts[s.sku];
      const isConf = typeof entry === 'number' || (entry && typeof entry.landedCost === 'number');
      if (tabFilter === 'CONFIGURED' && !isConf) return false;
      if (tabFilter === 'UNCONFIGURED' && isConf) return false;

      return true;
    });
  }, [skuMetrics, search, tabFilter, skuCosts]);

  const handleCostChange = (sku: string, val: string) => {
    const num = parseFloat(val);
    setLocalCosts((prev) => ({
      ...prev,
      [sku]: isNaN(num) ? 0 : num
    }));
  };

  const handleGstChange = (sku: string, gstVal: number) => {
    setLocalGst((prev) => ({
      ...prev,
      [sku]: gstVal
    }));

    const cost = getEffectiveCost(sku);
    onUpdateCost(sku, cost, gstVal);
    flashSaved(sku);
  };

  const getEffectiveCost = (sku: string): number => {
    if (localCosts[sku] !== undefined) return localCosts[sku];
    const entry = skuCosts[sku];
    if (typeof entry === 'number') return entry;
    if (entry && typeof entry.landedCost === 'number') return entry.landedCost;
    return defaultCost;
  };

  const getEffectiveGst = (sku: string): number => {
    if (localGst[sku] !== undefined) return localGst[sku];
    const entry = skuCosts[sku];
    if (entry && typeof entry.gstRate === 'number') return entry.gstRate;
    return 0.18;
  };

  const isSkuInCatalog = (sku: string): boolean => {
    const entry = skuCosts[sku];
    return typeof entry === 'number' || (entry && typeof entry.landedCost === 'number');
  };

  const flashSaved = (sku: string) => {
    setSavedSkus((prev) => ({ ...prev, [sku]: true }));
    setTimeout(() => {
      setSavedSkus((prev) => {
        const next = { ...prev };
        delete next[sku];
        return next;
      });
    }, 2000);
  };

  // Seamless auto-save cost on blur or Enter
  const triggerAutoSave = (sku: string) => {
    const cost = getEffectiveCost(sku);
    const gst = getEffectiveGst(sku);
    onUpdateCost(sku, cost, gst);
    flashSaved(sku);
  };

  // 1-Click Excel/CSV Bulk Import for 2,100+ SKUs
  const handleBulkImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json<any>(sheet);

        if (!json || json.length === 0) {
          alert('The uploaded spreadsheet contains no data rows.');
          return;
        }

        const updated: Record<string, any> = { ...skuCosts };
        let updatedCount = 0;

        for (const row of json) {
          const keys = Object.keys(row);
          const skuKey = keys.find((k) =>
            /^(seller\s*sku|sku|product\s*sku|fsn|item\s*sku|product\s*id)$/i.test(k.trim())
          );
          const costKey = keys.find((k) =>
            /^(landed\s*cost|cost|unit\s*cost|price|cogs|supplier\s*cost)$/i.test(k.trim())
          );
          const gstKey = keys.find((k) =>
            /^(gst|gst\s*rate|gst\s*slab|tax\s*rate|gst\s*%|tax\s*%)$/i.test(k.trim())
          );
          const categoryKey = keys.find((k) => /^(category|product\s*category|vertical)$/i.test(k.trim()));

          if (skuKey && row[skuKey]) {
            const sku = String(row[skuKey]).trim();
            const costVal = costKey && !isNaN(parseFloat(row[costKey])) ? parseFloat(row[costKey]) : defaultCost;
            let gstVal = 0.18;
            if (gstKey && row[gstKey] !== undefined) {
              const rawGst = parseFloat(String(row[gstKey]).replace('%', ''));
              if (!isNaN(rawGst)) {
                gstVal = rawGst > 1 ? rawGst / 100 : rawGst;
              }
            }

            updated[sku] = {
              landedCost: costVal,
              gstRate: gstVal,
              category: categoryKey && row[categoryKey] ? String(row[categoryKey]).trim() : undefined,
              updatedAt: new Date().toISOString(),
              source: 'bulk_import'
            };
            updatedCount++;
          }
        }

        if (updatedCount > 0) {
          onBulkUpdateCosts(updated);
          setLocalCosts({});
          setLocalGst({});
          alert(`🎉 Successfully imported and updated ${updatedCount.toLocaleString('en-IN')} SKUs in your Master Cost Catalog!`);
        } else {
          alert('Could not detect SKU or Cost columns. Please ensure column headers include "Seller SKU" and "Landed Cost".');
        }
      } catch (err: any) {
        console.error('Failed to import cost sheet', err);
        alert('Failed to parse cost sheet: ' + (err?.message || 'Invalid format'));
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  // 1-Click Auto-Fill for all unconfigured SKUs using category averages
  const handleApplyCategoryAverages = () => {
    const categoryStats: Record<string, { total: number; count: number; gstRate: number }> = {};
    for (const s of skuMetrics) {
      if (isSkuInCatalog(s.sku)) {
        const cost = getEffectiveCost(s.sku);
        const gst = getEffectiveGst(s.sku);
        const cat = s.category || 'General';
        if (!categoryStats[cat]) {
          categoryStats[cat] = { total: 0, count: 0, gstRate: gst };
        }
        categoryStats[cat].total += cost;
        categoryStats[cat].count += 1;
      }
    }

    const updated: Record<string, any> = { ...skuCosts };
    let filledCount = 0;

    for (const s of skuMetrics) {
      if (!isSkuInCatalog(s.sku)) {
        const cat = s.category || 'General';
        const stats = categoryStats[cat];
        const cost = stats && stats.count > 0 ? Math.round((stats.total / stats.count) * 100) / 100 : defaultCost;
        const gst = stats ? stats.gstRate : 0.18;

        updated[s.sku] = {
          landedCost: cost,
          gstRate: gst,
          category: s.category,
          updatedAt: new Date().toISOString(),
          source: 'category_inferred'
        };
        filledCount++;
      }
    }

    if (filledCount > 0) {
      onBulkUpdateCosts(updated);
      alert(`Auto-filled ${filledCount} unconfigured SKUs using category average costs & GST slabs.`);
    } else {
      alert('All SKUs already have custom landed costs configured!');
    }
  };

  const handleApplyBulk = () => {
    const num = parseFloat(bulkVal);
    if (isNaN(num) || num < 0) {
      alert('Please enter a valid non-negative cost amount.');
      return;
    }

    const updated: Record<string, any> = { ...skuCosts };
    for (const s of skuMetrics) {
      const existing = updated[s.sku];
      const gst = existing && typeof existing === 'object' && typeof existing.gstRate === 'number'
        ? existing.gstRate
        : bulkGst;

      updated[s.sku] = {
        landedCost: num,
        gstRate: gst,
        updatedAt: new Date().toISOString(),
        source: 'manual'
      };
    }

    onBulkUpdateCosts(updated);
    setLocalCosts({});
    alert(`Applied landed cost of ₹${num.toFixed(2)} to all ${skuMetrics.length} SKUs.`);
  };

  const handleApplyBulkGst = (gstVal: number) => {
    const updated: Record<string, any> = { ...skuCosts };
    for (const s of skuMetrics) {
      const cost = getEffectiveCost(s.sku);
      updated[s.sku] = {
        landedCost: cost,
        gstRate: gstVal,
        updatedAt: new Date().toISOString(),
        source: 'manual'
      };
    }
    onBulkUpdateCosts(updated);
    setLocalGst({});
    alert(`Applied ${(gstVal * 100).toFixed(0)}% GST slab to all ${skuMetrics.length} SKUs.`);
  };

  const handleExportCostSheet = () => {
    const data = skuMetrics.map((s) => ({
      'Seller SKU': s.sku,
      'Category': s.category,
      'Current Landed Cost (Rs.)': getEffectiveCost(s.sku),
      'GST Rate (%)': getEffectiveGst(s.sku) * 100,
      'Master Catalog Status': isSkuInCatalog(s.sku) ? 'Configured' : 'Default / Inferred',
      'Units Sold': s.unitsSold,
      'Gross Sales': s.grossSales,
      'Actual Payout': s.actualPayout,
      'True Net Profit': s.netProfit,
      'Margin (%)': s.profitMargin
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Master_SKU_Catalog');
    XLSX.writeFile(wb, `Flipkart_Master_SKU_Catalog_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="sku-costing-manager">
      {/* Top Banner with Instructions & Quick Presets */}
      <div
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: 24,
          marginBottom: 24,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 20
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '1.25rem' }}>⚖️</span>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              SKU Costing &amp; GST Slab Manager
            </h3>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4, maxWidth: 620 }}>
            Configure both <strong>Landed Cost</strong> and <strong>GST Slab (%)</strong> to calculate true net profit using the formula:{' '}
            <code style={{ fontSize: 11, background: 'var(--bg-muted)', padding: '2px 6px', borderRadius: 4 }}>
              Settlement - COGS - Output GST + TCS + ITC on Fees
            </code>.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          {onNavigateToAnalytics && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onNavigateToAnalytics}
              style={{ padding: '6px 12px' }}
            >
              <TrendingUp size={14} />
              <span>View SKU P&amp;L</span>
              <ArrowRight size={14} />
            </button>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>
              Bulk Cost:
            </span>
            <input
              type="number"
              className="input-field input-currency"
              value={bulkVal}
              onChange={(e) => setBulkVal(e.target.value)}
              style={{ width: 75, height: 32 }}
            />
            <button className="btn btn-primary btn-sm" onClick={handleApplyBulk} style={{ padding: '4px 10px' }}>
              Set All
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>
              Bulk GST:
            </span>
            <select
              className="select-field"
              value={bulkGst}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setBulkGst(v);
                handleApplyBulkGst(v);
              }}
              style={{ height: 32, fontSize: 12, padding: '0 8px' }}
            >
              {GST_SLABS.map((slab) => (
                <option key={slab.value} value={slab.value}>
                  {slab.label}
                </option>
              ))}
            </select>
          </div>

          {/* Hidden File Input for Master SKU Sheet Import */}
          <input
            ref={bulkImportInputRef}
            type="file"
            accept=".xlsx,.csv,.xls"
            style={{ display: 'none' }}
            onChange={handleBulkImportFile}
          />

          <button
            className="btn btn-secondary btn-sm"
            onClick={() => bulkImportInputRef.current?.click()}
            style={{ padding: '4px 12px', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}
            title="Import Excel or CSV with 2,100+ product landed costs & GST rates"
          >
            <Upload size={13} />
            <span>Import Cost Sheet</span>
          </button>

          <button
            className="btn btn-secondary btn-sm"
            onClick={handleExportCostSheet}
            style={{ padding: '4px 12px', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}
            title="Export Master SKU Cost & Tax Catalog to Excel"
          >
            <Download size={13} />
            <span>Export Catalog</span>
          </button>
        </div>
      </div>

      {/* Editable SKU Cost Table with Seamless Auto-Save & Tabs */}
      <div className="table-card">
        {/* Filter Tabs for Large Catalogs */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
            padding: '12px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-subtle)'
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${tabFilter === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTabFilter('ALL')}
            style={{ fontSize: 12 }}
          >
            All Products ({skuMetrics.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tabFilter === 'CONFIGURED' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTabFilter('CONFIGURED')}
            style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--success)' }} />
            <span>Saved in Master Catalog ({configuredCount})</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tabFilter === 'UNCONFIGURED' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTabFilter('UNCONFIGURED')}
            style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--warning-text)' }} />
            <span>Unconfigured ({unconfiguredCount})</span>
          </button>

          {unconfiguredCount > 0 && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleApplyCategoryAverages}
              style={{ marginLeft: 'auto', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}
              title="Automatically inherit cost & GST from similar products in the same category"
            >
              <Sparkles size={13} color="var(--primary)" />
              <span>Auto-Fill {unconfiguredCount} from Category Averages</span>
            </button>
          )}
        </div>

        <div className="table-header-bar">
          <div className="table-title-area">
            <h2>Active Product Catalog ({skus.length} SKUs)</h2>
            <p>Inline landed cost &amp; GST slab configuration with live OMS profit simulation</p>
          </div>

          <div className="search-bar">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              placeholder="Search SKU or category…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: 220, height: 34 }}
            />
            {search && (
              <button
                className="search-clear-btn"
                onClick={() => setSearch('')}
                title="Clear search"
              >
                <X size={11} />
              </button>
            )}
          </div>
        </div>

        <div className="table-scroll-container">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ minWidth: 160 }}>Seller SKU</th>
                <th style={{ width: 95 }}>Status</th>
                <th className="text-right" style={{ width: 65 }}>Units</th>
                <th className="text-right">Gross Sales</th>
                <th className="text-right">Payout</th>
                <th className="text-right" style={{ minWidth: 125 }}>Landed Cost</th>
                <th style={{ width: 115 }}>GST Slab</th>
                <th className="text-right">Output GST</th>
                <th className="text-right">ITC Fee</th>
                <th className="text-right" style={{ minWidth: 110 }}>True Net Profit</th>
                <th className="text-right" style={{ width: 80 }}>Margin</th>
              </tr>
            </thead>
            <tbody>
              {skus.map((item) => {
                const cost = getEffectiveCost(item.sku);
                const gst = getEffectiveGst(item.sku);
                const isInCat = isSkuInCatalog(item.sku);

                const simulatedCogs = (item.unitsSold || 1) * cost;
                const simulatedTaxOnInvoice = item.grossSales > 0 ? item.grossSales - (item.grossSales / (1 + gst)) : 0;
                const simulatedTcs = item.tcsCredit || 0;
                const simulatedItc = item.taxOnChannelFee || 0;

                // OMS Guru True Profit Formula
                const simulatedAccountingProfit = Math.round(
                  (item.actualPayout - simulatedCogs - simulatedTaxOnInvoice + simulatedTcs + simulatedItc) * 100
                ) / 100;

                const simulatedMargin =
                  item.grossSales > 0 ? (simulatedAccountingProfit / item.grossSales) * 100 : 0;
                const isLoss = simulatedAccountingProfit < 0;
                const isSaved = savedSkus[item.sku];

                return (
                  <tr key={item.sku} className={isLoss ? 'highlight-danger' : undefined}>
                    <td className="sku-cell">
                      <div>{item.sku}</div>
                      <div className="sku-sub">{item.category}</div>
                    </td>
                    <td>
                      {isInCat ? (
                        <span className="badge-tag success" style={{ fontSize: 10, padding: '2px 6px' }}>
                          In Catalog
                        </span>
                      ) : (
                        <span className="badge-tag warning" style={{ fontSize: 10, padding: '2px 6px' }}>
                          Default
                        </span>
                      )}
                    </td>
                    <td className="text-right tabular-nums">{item.unitsSold}</td>
                    <td className="text-right tabular-nums">{formatINR(item.grossSales)}</td>
                    <td className="text-right tabular-nums" style={{ fontWeight: 600 }}>
                      {formatINR(item.actualPayout)}
                    </td>
                    <td className="text-right">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
                        {isSaved && (
                          <span className="badge-saved">
                            <Check size={10} />
                            <span>Saved</span>
                          </span>
                        )}
                        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>₹</span>
                        <input
                          type="number"
                          step="0.5"
                          className="input-field input-currency"
                          value={cost}
                          onChange={(e) => handleCostChange(item.sku, e.target.value)}
                          onBlur={() => triggerAutoSave(item.sku)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          style={{
                            width: 72,
                            height: 28,
                            padding: '0 6px',
                            borderColor: isSaved ? 'var(--success)' : undefined
                          }}
                        />
                      </div>
                    </td>
                    <td>
                      <select
                        className="select-field"
                        value={gst}
                        onChange={(e) => handleGstChange(item.sku, parseFloat(e.target.value))}
                        style={{ height: 28, fontSize: 11, padding: '0 6px', width: '100%' }}
                      >
                        {GST_SLABS.map((slab) => (
                          <option key={slab.value} value={slab.value}>
                            {slab.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="text-right tabular-nums" style={{ color: 'var(--color-danger)' }}>
                      - {formatINR(simulatedTaxOnInvoice)}
                    </td>
                    <td className="text-right tabular-nums" style={{ color: 'var(--color-success)' }}>
                      + {formatINR(simulatedItc)}
                    </td>
                    <td
                      className="text-right tabular-nums"
                      style={{
                        fontWeight: 700,
                        color: isLoss ? 'var(--danger-text)' : 'var(--success-text)'
                      }}
                    >
                      {formatINR(simulatedAccountingProfit, { showSign: true })}
                    </td>
                    <td
                      className="text-right tabular-nums"
                      style={{
                        fontWeight: 600,
                        color: isLoss ? 'var(--danger-text)' : 'var(--success-text)'
                      }}
                    >
                      {formatPercent(simulatedMargin)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

